#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <ArduinoJson.h>
#include <Preferences.h>

// Tu mat dong bo voi dashboard 3D:
// https://slyvie2702.github.io/smart-refrigerator-iot-project/
//
// Ca hai dung broker.emqx.io, topic iot/smartfridge/esp32/telemetry.
// Wokwi la cam bien that trong mo phong (2 DS18B20 + cong tac cua).
// Trang 3D gui lai nhiet do / cua moi 2 giay. Neu cam bien Wokwi khong doi,
// mach lay trang thai do de bat den va coi, roi publish nguoc len dashboard.
// Keo DS18B20 hoac gat cong tac thi Wokwi thanh nguon du lieu.
//
// Node-RED phan biet hai ben bang field source / device / doorOpenSeconds.
// ACK van tat coi tren mach, topic iot/smartfridge/esp32/control.
//
// Buoc 1 nang cap:
// - DS18B20 thu hai dat o gioang cua, chung bus OneWire GPIO 4.
//   Phan biet loi / cua bang dia chi ROM (deviceID trong diagram.json),
//   neu khong khop thi lay theo thu tu tren bus (index 0 = loi, 1 = cua).
// - Canh bao DOOR_SEAL_LEAK: cua dong ma nhiet cua cao hon loi qua
//   sealDelta (mac dinh 3 C) lien tuc trong sealLeakSec (mac dinh 120 s).
// - Doi nguong tu xa bang JSON {"cmd":"SET",...} tren topic control,
//   luu vao NVS (Preferences) de khoi dong lai van giu.

// DEMO_MODE = 1: canh bao gioang ho chi can 20 s thay vi 120 s.
// Co the bat bang build_flags = -DDEMO_MODE=1 trong platformio.ini.
#ifndef DEMO_MODE
#define DEMO_MODE 0
#endif

constexpr int PIN_DS18B20 = 4;
constexpr int PIN_DOOR_SWITCH = 18;
constexpr int PIN_COOLING_LED = 26;
constexpr int PIN_ALARM_LED = 14;
constexpr int PIN_BUZZER = 27;

constexpr float COOLING_THRESHOLD_C = 0.0f;
constexpr unsigned long TEMP_SAMPLE_MS = 1000;
constexpr unsigned long TELEMETRY_INTERVAL_MS = 2000;
constexpr unsigned long HTTP_MIN_GAP_MS = 2000;
constexpr unsigned long SENSOR_RESCAN_MS = 5000;
constexpr float LOCAL_TEMP_STEP_C = 0.15f;
// Tre (hysteresis) khi tat canh bao gioang, tranh nhay qua lai quanh nguong
constexpr float SEAL_HYST_C = 0.5f;

// Gia tri mac dinh cua nguong (doi duoc tu xa)
constexpr float DEFAULT_TEMP_HIGH_C = 7.0f;     // tren muc nay: COOLING_INEFFECTIVE
constexpr float DEFAULT_SEAL_DELTA_C = 3.0f;    // SEAL_DELTA_C
constexpr uint16_t DEFAULT_DOOR_OPEN_SEC = 15;  // cua mo qua lau
#if DEMO_MODE
constexpr uint16_t DEFAULT_SEAL_LEAK_SEC = 20;  // SEAL_LEAK_MS = 20000 khi demo
#else
constexpr uint16_t DEFAULT_SEAL_LEAK_SEC = 120; // SEAL_LEAK_MS = 120000
#endif

// Gioi han hop le khi doi nguong tu xa
constexpr float TEMP_HIGH_MIN = 1.0f;
constexpr float TEMP_HIGH_MAX = 15.0f;
constexpr float SEAL_DELTA_MIN = 0.5f;
constexpr float SEAL_DELTA_MAX = 15.0f;
constexpr int DOOR_OPEN_SEC_MIN = 5;
constexpr int DOOR_OPEN_SEC_MAX = 600;
constexpr int SEAL_LEAK_SEC_MIN = 5;
constexpr int SEAL_LEAK_SEC_MAX = 1800;

// 6 byte giua cua dia chi ROM, trung voi attr deviceID trong diagram.json.
// Dia chi day du: 28 (familyCode) + 6 byte nay + CRC.
const uint8_t CORE_SENSOR_ID[6] = {0x01, 0x02, 0x03, 0x04, 0x05, 0x06};
const uint8_t DOOR_SENSOR_ID[6] = {0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F};

const char *WIFI_SSID = "Wokwi-GUEST";
const char *WIFI_PASSWORD = "";

const char *SERVER_URL = "https://demo-nodered.eton.vn/api/nhom2/tumat";
const char *DEVICE_ID = "esp32_tumat";
const char *WEB_DEVICE_ID = "ESP32-SmartFridge-01";

const char *MQTT_HOST = "broker.emqx.io";
constexpr uint16_t MQTT_PORT = 1883;
const char *TOPIC_TELEMETRY = "iot/smartfridge/esp32/telemetry";
const char *TOPIC_COMMAND = "iot/smartfridge/esp32/control";

OneWire oneWire(PIN_DS18B20);
DallasTemperature sensors(&oneWire);
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);
Preferences prefs;

struct Thresholds {
    float tempHigh;
    float sealDelta;
    uint16_t doorOpenSec;
    uint16_t sealLeakSec;
};
Thresholds cfg = {DEFAULT_TEMP_HIGH_C, DEFAULT_SEAL_DELTA_C, DEFAULT_DOOR_OPEN_SEC, DEFAULT_SEAL_LEAK_SEC};
String cmdStatus = "";

// Gia tri dang dung (cam bien Wokwi hoac trang 3D)
float temperatureC = 4.0f;      // nhiet do loi, cung la field temperature
bool temperatureValid = false;
float tempDoorC = 4.0f;
bool tempDoorValid = false;
bool doorLeftOpen = false;
bool doorRightOpen = false;
bool coolingOn = false;
bool alarmAcknowledged = false;
bool buzzerPhase = false;
String currentAlarm = "NONE";
String previousAlarm = "";

// Cam bien tren mach
DeviceAddress coreAddr;
DeviceAddress doorAddr;
bool coreAddrOk = false;
bool doorAddrOk = false;
int sensorCount = 0;
unsigned long lastRescanMs = 0;

float sensorTempC = 4.0f;       // DS18B20 loi
bool sensorTempValid = false;
float doorSensorTempC = 4.0f;   // DS18B20 cua
bool doorSensorValid = false;
bool haveLastLocal = false;
float lastLocalTempC = 4.0f;
float lastLocalDoorTempC = 4.0f;
bool lastLocalDoor = false;

bool remoteActive = false;
float remoteTempC = 4.0f;
bool remoteHasDoorTemp = false;
float remoteDoorTempC = 4.0f;
bool remoteDoorLeft = false;
bool remoteDoorRight = false;
bool haveHumidity = false;
int humidityPct = 63;

// Trang thai canh bao
bool hotNow = false;
bool doorLateNow = false;
bool sealTiming = false;
bool sealLeakActive = false;
unsigned long sealSinceMs = 0;

unsigned long doorOpenedAtMs = 0;
unsigned long lastTempSampleMs = 0;
unsigned long lastTelemetryMs = 0;
unsigned long lastHttpMs = 0;
unsigned long lastMqttAttemptMs = 0;
unsigned long lastWifiAttemptMs = 0;
unsigned long lastBuzzerToggleMs = 0;
bool telemetryNeedsPublish = true;
bool httpNeedsPost = true;
bool buzzerReady = false;

bool anyDoorOpen() {
    return doorLeftOpen || doorRightOpen;
}

bool isValidTemp(float value) {
    return value != DEVICE_DISCONNECTED_C && value >= -55.0f && value <= 125.0f;
}

void markDirty() {
    telemetryNeedsPublish = true;
    httpNeedsPost = true;
}

void buzzerOn() {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
    tone(PIN_BUZZER, 2200);
#else
    if (!buzzerReady) {
        ledcSetup(0, 2200, 8);
        ledcAttachPin(PIN_BUZZER, 0);
        buzzerReady = true;
    }
    ledcWriteTone(0, 2200);
#endif
}

void buzzerOff() {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
    noTone(PIN_BUZZER);
#else
    if (buzzerReady) {
        ledcWriteTone(0, 0);
    }
#endif
}

// ---------- Nguong va NVS ----------

void loadThresholds() {
    prefs.begin("tumat", true);
    cfg.tempHigh = prefs.getFloat("tHigh", DEFAULT_TEMP_HIGH_C);
    cfg.sealDelta = prefs.getFloat("sDelta", DEFAULT_SEAL_DELTA_C);
    cfg.doorOpenSec = prefs.getUShort("dOpen", DEFAULT_DOOR_OPEN_SEC);
    cfg.sealLeakSec = prefs.getUShort("sLeak", DEFAULT_SEAL_LEAK_SEC);
    prefs.end();

    // Gia tri trong NVS hong thi quay ve mac dinh
    if (!(cfg.tempHigh >= TEMP_HIGH_MIN && cfg.tempHigh <= TEMP_HIGH_MAX)) cfg.tempHigh = DEFAULT_TEMP_HIGH_C;
    if (!(cfg.sealDelta >= SEAL_DELTA_MIN && cfg.sealDelta <= SEAL_DELTA_MAX)) cfg.sealDelta = DEFAULT_SEAL_DELTA_C;
    if (cfg.doorOpenSec < DOOR_OPEN_SEC_MIN || cfg.doorOpenSec > DOOR_OPEN_SEC_MAX) cfg.doorOpenSec = DEFAULT_DOOR_OPEN_SEC;
    if (cfg.sealLeakSec < SEAL_LEAK_SEC_MIN || cfg.sealLeakSec > SEAL_LEAK_SEC_MAX) cfg.sealLeakSec = DEFAULT_SEAL_LEAK_SEC;
}

void saveThresholds() {
    prefs.begin("tumat", false);
    prefs.putFloat("tHigh", cfg.tempHigh);
    prefs.putFloat("sDelta", cfg.sealDelta);
    prefs.putUShort("dOpen", cfg.doorOpenSec);
    prefs.putUShort("sLeak", cfg.sealLeakSec);
    prefs.end();
}

void printThresholds() {
    Serial.printf("[CONFIG] tempHigh=%.1f C, sealDelta=%.1f C, doorOpenSec=%u s, sealLeakSec=%u s\n",
                  cfg.tempHigh, cfg.sealDelta, cfg.doorOpenSec, cfg.sealLeakSec);
}

// ---------- Canh bao ----------

String alertText() {
    if (!temperatureValid && !remoteActive) {
        return "SENSOR ERROR";
    }
    const String doorSec = String(cfg.doorOpenSec) + "s";
    if (hotNow && doorLateNow) {
        return "HIGH TEMPERATURE & DOOR OPEN > " + doorSec;
    }
    if (hotNow && sealLeakActive) {
        return "HIGH TEMPERATURE & DOOR SEAL LEAK";
    }
    if (hotNow) {
        return "HIGH TEMPERATURE – COOLING INEFFECTIVE";
    }
    if (doorLateNow) {
        return "DOOR OPEN > " + doorSec + " – CLOSE DOOR";
    }
    if (sealLeakActive) {
        // Khong dung chu "DOOR OPEN" de flow Telegram cu khong hieu nham la cua mo
        return "DOOR SEAL LEAK – CHECK GASKET";
    }
    return "NORMAL";
}

// Thu tu uu tien: mat cam bien loi > qua nhiet > cua mo lau > gioang ho
String getAlarmCode() {
    if (!temperatureValid) {
        return "SENSOR_ERROR";
    }
    if (hotNow) {
        return "COOLING_INEFFECTIVE";
    }
    if (doorLateNow) {
        return "DOOR_OPEN_TOO_LONG";
    }
    if (sealLeakActive) {
        return "DOOR_SEAL_LEAK";
    }
    return "NONE";
}

void updateAlarmFlags(unsigned long nowMs) {
    hotNow = temperatureValid && temperatureC > cfg.tempHigh;
    doorLateNow = anyDoorOpen() && (nowMs - doorOpenedAtMs >= (unsigned long)cfg.doorOpenSec * 1000UL);

    bool sealCond = false;
    if (!anyDoorOpen() && temperatureValid && tempDoorValid) {
        const float delta = tempDoorC - temperatureC;
        const float limit = sealLeakActive ? cfg.sealDelta - SEAL_HYST_C : cfg.sealDelta;
        sealCond = delta > limit;
    }
    if (sealCond) {
        if (!sealTiming) {
            sealTiming = true;
            sealSinceMs = nowMs;
            Serial.printf("[SEAL] Cua dong, chenh lech %.1f C > %.1f C. Bat dau dem %u s\n",
                          tempDoorC - temperatureC, cfg.sealDelta, cfg.sealLeakSec);
        }
        sealLeakActive = nowMs - sealSinceMs >= (unsigned long)cfg.sealLeakSec * 1000UL;
    } else {
        if (sealTiming && !sealLeakActive) {
            Serial.println("[SEAL] Chenh lech ve binh thuong, huy dem.");
        }
        sealTiming = false;
        sealLeakActive = false;
    }
}

unsigned long sealSuspectSeconds(unsigned long nowMs) {
    return sealTiming ? (nowMs - sealSinceMs) / 1000UL : 0;
}

// ---------- JSON ----------

String buildPayload() {
#if ARDUINOJSON_VERSION_MAJOR >= 7
    JsonDocument doc;
#else
    StaticJsonDocument<1024> doc;
#endif
    const unsigned long nowMs = millis();
    doc["device"] = DEVICE_ID;
    doc["source"] = "wokwi";
    if (temperatureValid) {
        doc["temperature"] = serialized(String(temperatureC, 1));
        doc["tempCore"] = serialized(String(temperatureC, 1));
    } else {
        doc["temperature"] = nullptr;
        doc["tempCore"] = nullptr;
    }
    if (tempDoorValid) {
        doc["tempDoor"] = serialized(String(tempDoorC, 1));
    } else {
        doc["tempDoor"] = nullptr;
    }
    if (temperatureValid && tempDoorValid) {
        doc["tempDelta"] = serialized(String(tempDoorC - temperatureC, 1));
    } else {
        doc["tempDelta"] = nullptr;
    }
    // Trang thai cam bien that tren mach (khong phu thuoc trang 3D)
    doc["coreSensorOk"] = sensorTempValid;
    doc["doorSensorOk"] = doorSensorValid;
    // wokwi: cam bien tren mach, 3d: trang 3D gui kem tempDoor, none: khong biet
    doc["tempDoorSource"] = !tempDoorValid ? "none" : (remoteActive ? "3d" : "wokwi");
    doc["dataSource"] = remoteActive ? "3d" : "wokwi";
    if (haveHumidity) {
        doc["humidity"] = humidityPct;
    }
    doc["cooling"] = coolingOn ? "ON" : "OFF";
    const bool buzzerOnNow = currentAlarm != "NONE" && !alarmAcknowledged;
    doc["buzzer"] = buzzerOnNow ? "ON" : "OFF";
    doc["doorStatus"] = anyDoorOpen() ? "OPEN" : "CLOSED";
    doc["doorLeft"] = doorLeftOpen ? "OPEN" : "CLOSED";
    doc["doorRight"] = doorRightOpen ? "OPEN" : "CLOSED";
    doc["alarm"] = currentAlarm;
    doc["alarm_acknowledged"] = alarmAcknowledged;
    doc["alert"] = alertText();
    doc["sealSuspectSec"] = sealSuspectSeconds(nowMs);

#if ARDUINOJSON_VERSION_MAJOR >= 7
    JsonObject th = doc["thresholds"].to<JsonObject>();
#else
    JsonObject th = doc.createNestedObject("thresholds");
#endif
    th["tempHigh"] = serialized(String(cfg.tempHigh, 1));
    th["sealDelta"] = serialized(String(cfg.sealDelta, 1));
    th["doorOpenSec"] = cfg.doorOpenSec;
    th["sealLeakSec"] = cfg.sealLeakSec;
    if (cmdStatus.length() > 0) {
        doc["cmdStatus"] = cmdStatus;
    }

    String payload;
    serializeJson(doc, payload);
    return payload;
}

// ---------- Lenh tu xa ----------

void handleRemoteCommand(const String &message) {
    if (message.equalsIgnoreCase("ACK")) {
        alarmAcknowledged = true;
        markDirty();
        Serial.println("[ALARM] Da xac nhan tu xa. LED do van sang, coi tat.");
    } else if (message.equalsIgnoreCase("RESET_ACK")) {
        alarmAcknowledged = false;
        markDirty();
        Serial.println("[ALARM] Da bo xac nhan. Coi keu lai neu su co con.");
    } else if (message.equalsIgnoreCase("GET")) {
        cmdStatus = "GET_OK";
        markDirty();
    } else if (message.equalsIgnoreCase("DEFAULTS")) {
        cfg = {DEFAULT_TEMP_HIGH_C, DEFAULT_SEAL_DELTA_C, DEFAULT_DOOR_OPEN_SEC, DEFAULT_SEAL_LEAK_SEC};
        saveThresholds();
        cmdStatus = "DEFAULTS_OK";
        printThresholds();
        markDirty();
    }
}

// Doc mot so trong JSON va kiem tra khoang. Tra ve false neu sai.
bool readNumberField(JsonVariant value, float minV, float maxV, float &out) {
    if (!value.is<float>() && !value.is<int>()) {
        return false;
    }
    const float v = value.as<float>();
    if (isnan(v) || v < minV || v > maxV) {
        return false;
    }
    out = v;
    return true;
}

// {"cmd":"SET","tempHigh":6.5,"sealDelta":3,"doorOpenSec":15,"sealLeakSec":120}
// Chi doi cac field co gui. Mot field sai thi bo ca lenh (khong doi gi).
void applySetCommand(JsonVariant doc) {
    Thresholds next = cfg;
    int changed = 0;
    float v = 0;

    if (!doc["tempHigh"].isNull()) {
        if (!readNumberField(doc["tempHigh"], TEMP_HIGH_MIN, TEMP_HIGH_MAX, v)) {
            cmdStatus = "SET_ERR tempHigh 1..15";
            markDirty();
            Serial.println("[CONFIG] Bo lenh SET: " + cmdStatus);
            return;
        }
        next.tempHigh = roundf(v * 10.0f) / 10.0f;
        changed++;
    }
    if (!doc["sealDelta"].isNull()) {
        if (!readNumberField(doc["sealDelta"], SEAL_DELTA_MIN, SEAL_DELTA_MAX, v)) {
            cmdStatus = "SET_ERR sealDelta 0.5..15";
            markDirty();
            Serial.println("[CONFIG] Bo lenh SET: " + cmdStatus);
            return;
        }
        next.sealDelta = roundf(v * 10.0f) / 10.0f;
        changed++;
    }
    if (!doc["doorOpenSec"].isNull()) {
        if (!readNumberField(doc["doorOpenSec"], DOOR_OPEN_SEC_MIN, DOOR_OPEN_SEC_MAX, v)) {
            cmdStatus = "SET_ERR doorOpenSec 5..600";
            markDirty();
            Serial.println("[CONFIG] Bo lenh SET: " + cmdStatus);
            return;
        }
        next.doorOpenSec = (uint16_t)lroundf(v);
        changed++;
    }
    if (!doc["sealLeakSec"].isNull()) {
        if (!readNumberField(doc["sealLeakSec"], SEAL_LEAK_SEC_MIN, SEAL_LEAK_SEC_MAX, v)) {
            cmdStatus = "SET_ERR sealLeakSec 5..1800";
            markDirty();
            Serial.println("[CONFIG] Bo lenh SET: " + cmdStatus);
            return;
        }
        next.sealLeakSec = (uint16_t)lroundf(v);
        changed++;
    }

    if (changed == 0) {
        cmdStatus = "SET_ERR no field";
        markDirty();
        Serial.println("[CONFIG] Lenh SET khong co field nao.");
        return;
    }

    cfg = next;
    saveThresholds();
    cmdStatus = "SET_OK";
    printThresholds();
    markDirty();
}

void handleJsonCommand(const String &message) {
#if ARDUINOJSON_VERSION_MAJOR >= 7
    JsonDocument doc;
#else
    StaticJsonDocument<384> doc;
#endif
    if (deserializeJson(doc, message)) {
        Serial.println("[MQTT] Lenh JSON loi cu phap, bo qua.");
        return;
    }
    String command = doc["cmd"] | "";
    if (command.length() == 0) {
        command = doc["command"] | "";
    }
    command.trim();
    if (command.equalsIgnoreCase("SET")) {
        applySetCommand(doc.as<JsonVariant>());
    } else {
        handleRemoteCommand(command);
    }
}

void handleNodeRedResponse(const String &body) {
    const int key = body.indexOf("\"command\"");
    if (key < 0) {
        return;
    }
    if (body.indexOf("RESET_ACK", key) >= 0) {
        handleRemoteCommand("RESET_ACK");
        return;
    }
    if (body.indexOf("\"ACK\"", key) >= 0) {
        handleRemoteCommand("ACK");
    }
}

bool jsonDoorOpen(JsonVariant value) {
    const char *text = value.as<const char *>();
    return text != nullptr && String(text).equalsIgnoreCase("OPEN");
}

void applyDashboardMessage(const String &message) {
#if ARDUINOJSON_VERSION_MAJOR >= 7
    JsonDocument doc;
#else
    StaticJsonDocument<768> doc;
#endif
    if (deserializeJson(doc, message)) {
        return;
    }

    const char *device = doc["device"] | "";
    const char *source = doc["source"] | "";
    if (strcmp(source, "wokwi") == 0 || strcmp(device, DEVICE_ID) == 0) {
        return;
    }

    const bool fromDashboard = doc["doorOpenSeconds"].is<int>() || strcmp(device, WEB_DEVICE_ID) == 0;
    if (!fromDashboard || !doc["temperature"].is<float>()) {
        return;
    }

    remoteTempC = roundf(doc["temperature"].as<float>() * 10.0f) / 10.0f;
    // Trang 3D hien chi gui mot nhiet do. Neu sau nay gui them tempDoor thi dung,
    // con khong thi nhiet do cua = khong biet (null) va bo qua canh bao gioang.
    remoteHasDoorTemp = doc["tempDoor"].is<float>();
    if (remoteHasDoorTemp) {
        remoteDoorTempC = roundf(doc["tempDoor"].as<float>() * 10.0f) / 10.0f;
    }
    remoteDoorLeft = jsonDoorOpen(doc["doorLeft"]);
    remoteDoorRight = jsonDoorOpen(doc["doorRight"]);
    if (doc["humidity"].is<int>()) {
        humidityPct = doc["humidity"].as<int>();
        haveHumidity = true;
    }
    remoteActive = true;
    markDirty();
    Serial.printf("[SYNC] Dashboard 3D: %.1f C, cua trai %s, cua phai %s\n",
                  remoteTempC,
                  remoteDoorLeft ? "OPEN" : "CLOSED",
                  remoteDoorRight ? "OPEN" : "CLOSED");
}

// ---------- Cam bien DS18B20 ----------

// So 6 byte giua cua ROM voi deviceID (ca hai chieu, phong khi Wokwi dao thu tu byte)
bool romMatches(const DeviceAddress addr, const uint8_t id[6]) {
    bool forward = true;
    bool reverse = true;
    for (int i = 0; i < 6; i++) {
        if (addr[1 + i] != id[i]) forward = false;
        if (addr[1 + i] != id[5 - i]) reverse = false;
    }
    return forward || reverse;
}

void printAddress(const DeviceAddress addr) {
    for (int i = 0; i < 8; i++) {
        Serial.printf("%02X", addr[i]);
    }
}

// Quet bus, gan vai tro loi / cua theo ROM. Khong khop thi gan theo thu tu.
void scanSensors() {
    sensors.begin();
    sensors.setResolution(10);
    sensorCount = sensors.getDeviceCount();
    coreAddrOk = false;
    doorAddrOk = false;

    DeviceAddress found[4];
    bool used[4] = {false, false, false, false};
    int n = 0;
    for (int i = 0; i < sensorCount && n < 4; i++) {
        if (sensors.getAddress(found[n], i)) {
            n++;
        }
    }

    for (int i = 0; i < n; i++) {
        if (!coreAddrOk && romMatches(found[i], CORE_SENSOR_ID)) {
            memcpy(coreAddr, found[i], sizeof(DeviceAddress));
            coreAddrOk = true;
            used[i] = true;
        } else if (!doorAddrOk && romMatches(found[i], DOOR_SENSOR_ID)) {
            memcpy(doorAddr, found[i], sizeof(DeviceAddress));
            doorAddrOk = true;
            used[i] = true;
        }
    }
    // Du phong: cam bien chua nhan ra thi lay theo index (truoc cho loi, sau cho cua)
    for (int i = 0; i < n; i++) {
        if (used[i]) continue;
        if (!coreAddrOk) {
            memcpy(coreAddr, found[i], sizeof(DeviceAddress));
            coreAddrOk = true;
            used[i] = true;
        } else if (!doorAddrOk) {
            memcpy(doorAddr, found[i], sizeof(DeviceAddress));
            doorAddrOk = true;
            used[i] = true;
        }
    }

    Serial.printf("[SENSOR] Tim thay %d DS18B20 tren GPIO %d\n", n, PIN_DS18B20);
    if (coreAddrOk) {
        Serial.print("[SENSOR] Loi: ");
        printAddress(coreAddr);
        Serial.println();
    }
    if (doorAddrOk) {
        Serial.print("[SENSOR] Cua: ");
        printAddress(doorAddr);
        Serial.println();
    } else {
        Serial.println("[SENSOR] Khong co cam bien cua. Bo qua canh bao gioang.");
    }
}

void readSensorTemperature() {
    const unsigned long nowMs = millis();
    if ((!coreAddrOk || !doorAddrOk) && nowMs - lastRescanMs >= SENSOR_RESCAN_MS) {
        lastRescanMs = nowMs;
        scanSensors();
    }

    sensors.requestTemperatures();

    const float coreValue = coreAddrOk ? sensors.getTempC(coreAddr) : DEVICE_DISCONNECTED_C;
    if (!isValidTemp(coreValue)) {
        if (sensorTempValid) {
            Serial.println("[SENSOR] Khong doc duoc DS18B20 loi!");
        }
        sensorTempValid = false;
        coreAddrOk = false;   // quet lai bus o lan sau
    } else {
        if (!sensorTempValid || fabsf(coreValue - sensorTempC) >= LOCAL_TEMP_STEP_C) {
            Serial.printf("[SENSOR] DS18B20 loi: %.1f C\n", coreValue);
        }
        sensorTempC = coreValue;
        sensorTempValid = true;
    }

    const float doorValue = doorAddrOk ? sensors.getTempC(doorAddr) : DEVICE_DISCONNECTED_C;
    if (!isValidTemp(doorValue)) {
        if (doorSensorValid) {
            Serial.println("[SENSOR] Mat DS18B20 cua! Van chay logic loi.");
        }
        doorSensorValid = false;
        doorAddrOk = false;
    } else {
        if (!doorSensorValid || fabsf(doorValue - doorSensorTempC) >= LOCAL_TEMP_STEP_C) {
            Serial.printf("[SENSOR] DS18B20 cua: %.1f C\n", doorValue);
        }
        doorSensorTempC = doorValue;
        doorSensorValid = true;
    }
}

void publishTelemetry() {
    if (!mqttClient.connected()) {
        return;
    }

    const String payload = buildPayload();
    const bool sent = mqttClient.publish(TOPIC_TELEMETRY, payload.c_str(), true);
    if (sent) {
        Serial.print("[MQTT] Telemetry: ");
        Serial.println(payload);
        telemetryNeedsPublish = false;
        cmdStatus = "";   // ket qua lenh chi gui mot lan
    } else {
        Serial.println("[MQTT] Gui telemetry that bai; se thu lai.");
    }
    lastTelemetryMs = millis();
}

void postToNodeRed() {
    if (WiFi.status() != WL_CONNECTED) {
        return;
    }

    const String payload = buildPayload();
    WiFiClientSecure client;
    client.setInsecure();

    HTTPClient http;
    if (!http.begin(client, SERVER_URL)) {
        Serial.println("Cannot connect to Node-RED");
        return;
    }

    http.addHeader("Content-Type", "application/json");
    http.setTimeout(2000);
    http.setConnectTimeout(2000);

    const int httpCode = http.POST(payload);
    if (httpCode > 0) {
        handleNodeRedResponse(http.getString());
    } else {
        Serial.print("HTTP POST failed: ");
        Serial.println(http.errorToString(httpCode));
    }
    http.end();
}

void mqttCallback(char *topic, byte *payload, unsigned int length) {
    String message;
    message.reserve(length);
    for (unsigned int i = 0; i < length; i++) {
        message += static_cast<char>(payload[i]);
    }
    message.trim();

    if (String(topic) == TOPIC_COMMAND) {
        Serial.print("[MQTT] Lenh: ");
        Serial.println(message);
        if (message.startsWith("{")) {
            handleJsonCommand(message);
        } else {
            handleRemoteCommand(message);
        }
        return;
    }

    if (String(topic) == TOPIC_TELEMETRY) {
        applyDashboardMessage(message);
    }
}

void startWiFi() {
    Serial.println("[WiFi] Dang ket noi Wokwi-GUEST...");
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD, 6);
    lastWifiAttemptMs = millis();
}

void keepNetworkAlive(unsigned long nowMs) {
    if (WiFi.status() != WL_CONNECTED) {
        if (nowMs - lastWifiAttemptMs >= 15000) {
            startWiFi();
        }
        return;
    }

    if (!mqttClient.connected() && nowMs - lastMqttAttemptMs >= 5000) {
        lastMqttAttemptMs = nowMs;
        String clientId = "wokwi-fridge-" + String((uint32_t)(ESP.getEfuseMac() & 0xFFFFFF), HEX);
        Serial.print("[MQTT] Dang ket noi ");
        Serial.println(MQTT_HOST);

        if (mqttClient.connect(clientId.c_str())) {
            mqttClient.subscribe(TOPIC_TELEMETRY);
            mqttClient.subscribe(TOPIC_COMMAND);
            Serial.print("[MQTT] Subscribe ");
            Serial.print(TOPIC_TELEMETRY);
            Serial.print(" va ");
            Serial.println(TOPIC_COMMAND);
            telemetryNeedsPublish = true;
        } else {
            Serial.print("[MQTT] Ket noi that bai, state=");
            Serial.println(mqttClient.state());
        }
    }
}

void rememberDoorOpened(unsigned long nowMs, bool wasOpen) {
    const bool openNow = anyDoorOpen();
    if (openNow && !wasOpen) {
        doorOpenedAtMs = nowMs;
    } else if (!openNow) {
        doorOpenedAtMs = 0;
    }
}

void setup() {
    Serial.begin(115200);
    delay(200);

    pinMode(PIN_DOOR_SWITCH, INPUT_PULLUP);
    pinMode(PIN_COOLING_LED, OUTPUT);
    pinMode(PIN_ALARM_LED, OUTPUT);
    pinMode(PIN_BUZZER, OUTPUT);
    digitalWrite(PIN_COOLING_LED, LOW);
    digitalWrite(PIN_ALARM_LED, LOW);
    buzzerOff();

    loadThresholds();

    scanSensors();
    lastRescanMs = millis();
    readSensorTemperature();

    lastLocalDoor = digitalRead(PIN_DOOR_SWITCH) == HIGH;
    lastLocalTempC = sensorTempValid ? sensorTempC : temperatureC;
    lastLocalDoorTempC = doorSensorValid ? doorSensorTempC : tempDoorC;
    haveLastLocal = true;
    doorLeftOpen = lastLocalDoor;
    doorOpenedAtMs = doorLeftOpen ? millis() : 0;

    mqttClient.setServer(MQTT_HOST, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setKeepAlive(30);
    mqttClient.setSocketTimeout(3);
    // Ban tin dai hon (2 nhiet do + thresholds) nen tang buffer
    mqttClient.setBufferSize(1024);

    Serial.println();
    Serial.println("========================================");
    Serial.println(" TU MAT DONG BO WOKWI + DASHBOARD 3D");
    Serial.println(" Broker: broker.emqx.io");
    Serial.println(" Topic: iot/smartfridge/esp32/telemetry");
    Serial.println(" 2 DS18B20: loi tu + gioang cua (GPIO 4)");
    Serial.println(" Nhiet do > 0C: Cooling. > tempHigh hoac cua mo lau: coi");
    Serial.println(" Cua dong ma cua - loi > sealDelta lau: DOOR_SEAL_LEAK");
#if DEMO_MODE
    Serial.println(" DEMO_MODE: dem gioang ho 20 s");
#endif
    Serial.println(" Keo cam bien Wokwi hoac thanh truot tren trang 3D");
    Serial.println("========================================");
    printThresholds();

    startWiFi();
}

void loop() {
    const unsigned long nowMs = millis();
    const bool wasOpen = anyDoorOpen();
    bool localChanged = false;
    const bool doorSensorWasValid = doorSensorValid;

    if (nowMs - lastTempSampleMs >= TEMP_SAMPLE_MS) {
        lastTempSampleMs = nowMs;
        readSensorTemperature();
        if (sensorTempValid && fabsf(sensorTempC - lastLocalTempC) >= LOCAL_TEMP_STEP_C) {
            lastLocalTempC = sensorTempC;
            localChanged = true;
        }
        if (doorSensorValid && fabsf(doorSensorTempC - lastLocalDoorTempC) >= LOCAL_TEMP_STEP_C) {
            lastLocalDoorTempC = doorSensorTempC;
            localChanged = true;
        }
    }

    const bool switchOpen = digitalRead(PIN_DOOR_SWITCH) == HIGH;
    if (switchOpen != lastLocalDoor) {
        lastLocalDoor = switchOpen;
        localChanged = true;
    }

    if (localChanged) {
        if (remoteActive) {
            Serial.println("[SYNC] Cam bien Wokwi doi. Dung gia tri tai mach.");
        }
        remoteActive = false;
    }

    if (remoteActive) {
        temperatureC = remoteTempC;
        temperatureValid = true;
        tempDoorValid = remoteHasDoorTemp;
        if (remoteHasDoorTemp) {
            tempDoorC = remoteDoorTempC;
        }
        doorLeftOpen = remoteDoorLeft;
        doorRightOpen = remoteDoorRight;
    } else {
        temperatureValid = sensorTempValid;
        if (sensorTempValid) {
            temperatureC = sensorTempC;
        }
        tempDoorValid = doorSensorValid;
        if (doorSensorValid) {
            tempDoorC = doorSensorTempC;
        }
        doorLeftOpen = switchOpen;
        doorRightOpen = false;
    }

    rememberDoorOpened(nowMs, wasOpen);

    bool stateChanged = localChanged || (doorSensorWasValid != doorSensorValid);

    if (!temperatureValid) {
        if (!coolingOn) {
            coolingOn = true;
            stateChanged = true;
        }
    } else {
        const bool shouldCool = temperatureC > COOLING_THRESHOLD_C;
        if (coolingOn != shouldCool) {
            coolingOn = shouldCool;
            Serial.printf("[CONTROL] %.1f C => COOLING %s\n", temperatureC, coolingOn ? "ON" : "OFF");
            stateChanged = true;
        }
    }

    updateAlarmFlags(nowMs);
    currentAlarm = getAlarmCode();
    if (currentAlarm != previousAlarm) {
        Serial.print("[ALARM] ");
        Serial.println(currentAlarm);
        previousAlarm = currentAlarm;
        alarmAcknowledged = false;
        stateChanged = true;
    }
    if (currentAlarm == "NONE") {
        alarmAcknowledged = false;
    }

    digitalWrite(PIN_COOLING_LED, coolingOn ? HIGH : LOW);
    const bool alarmActive = currentAlarm != "NONE";
    digitalWrite(PIN_ALARM_LED, alarmActive ? HIGH : LOW);

    if (alarmActive && !alarmAcknowledged) {
        if (nowMs - lastBuzzerToggleMs >= 350) {
            lastBuzzerToggleMs = nowMs;
            buzzerPhase = !buzzerPhase;
            if (buzzerPhase) {
                buzzerOn();
            } else {
                buzzerOff();
            }
        }
    } else if (buzzerPhase) {
        buzzerOff();
        buzzerPhase = false;
    }

    if (stateChanged) {
        markDirty();
    }

    keepNetworkAlive(nowMs);
    if (mqttClient.connected()) {
        mqttClient.loop();
        if (telemetryNeedsPublish || nowMs - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
            publishTelemetry();
        }
    }

    if (WiFi.status() == WL_CONNECTED &&
        (httpNeedsPost || nowMs - lastHttpMs >= TELEMETRY_INTERVAL_MS) &&
        nowMs - lastHttpMs >= HTTP_MIN_GAP_MS) {
        postToNodeRed();
        lastHttpMs = nowMs;
        httpNeedsPost = false;
    }

    delay(10);
}

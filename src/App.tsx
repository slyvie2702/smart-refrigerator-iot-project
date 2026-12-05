import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import {
  Thermometer,
  Fan,
  Bell,
  DoorOpen,
  DoorClosed,
  Wifi,
  WifiOff,
  Volume2,
  VolumeX,
  RotateCcw,
  Play,
  Pause,
  Code,
  Settings,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Activity,
  Eye,
  Sliders,
  Terminal,
  Copy,
  Check,
  Zap,
  Snowflake,
  Maximize2,
  Camera,
  Send,
  Radio,
  Layers
} from 'lucide-react';
import {
  AMBIENT_TEMP_C,
  CONTROL_PIN,
  DEFAULT_THRESHOLDS,
  MQTT_BROKER_URL,
  MQTT_TOPIC_CONTROL,
  MQTT_TOPIC_HISTORY,
  MQTT_TOPIC_TELEMETRY,
  Thresholds,
  WEB_DEVICE_ID,
  WEB_SOURCE,
  WOKWI_FRESH_MS
} from './config';
import { HistoryPayload, HistorySource, parseHistoryPayload } from './types/iot';
import DoorTempGauge from './components/DoorTempGauge';
import ThresholdPanel from './components/ThresholdPanel';
import HistoryPanel from './components/HistoryPanel';

import {
  TelemetryPoint,
  MqttLogMessage,
  CameraPreset,
  computeIoTState,
  WokwiLink,
  CmdStatus,
  isWokwiFresh,
  useFridgeStore
} from './store/fridgeStore';

export * from './store/fridgeStore';

const FridgeViewport = React.lazy(() => import('./three/FridgeViewport'));

declare global {
  interface Window {
    mqtt?: any;
  }
}
// ============================================================================
// 4. ESP32 FIRMWARE SOURCE CODE MODAL CONTENT
// ============================================================================

const ESP32_FIRMWARE_CODE = `/*
 * ĐỒ ÁN MÔN HỌC: INTERNET OF THINGS (IoT)
 * PROJECT: SMART REFRIGERATOR - ESP32 MQTT NODE
 * Hardware: ESP32 DevKit V1 + Cảm biến nhiệt độ DS18B20/DHT22 + Công tắc từ MC-38 + Quạt Relay + Buzzer
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "DHT.h"

#define PIN_DHT           4
#define DHTTYPE           DHT22
#define PIN_DOOR_LEFT     18
#define PIN_DOOR_RIGHT    19
#define PIN_COOLING_RELAY 26
#define PIN_BUZZER        27
#define PIN_LED_ALARM     25

const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASS     = "YOUR_WIFI_PASSWORD";
const char* MQTT_BROKER   = "broker.emqx.io";
const int   MQTT_PORT     = 1883;
const char* TOPIC_PUB     = "iot/smartfridge/esp32/telemetry";
const char* TOPIC_SUB     = "iot/smartfridge/esp32/control";

WiFiClient espClient;
PubSubClient mqtt(espClient);
DHT dht(PIN_DHT, DHTTYPE);

unsigned long doorOpenStartMs = 0;
const unsigned long DOOR_ALARM_TIMEOUT_MS = 15000; // Cảnh báo khi mở cửa quá 15 giây

// Bảng logic điều khiển chuẩn của Đồ án IoT:
// - T <= 0°C         -> Cooling: OFF | Buzzer: OFF
// - 0°C < T <= 7°C   -> Cooling: ON  | Buzzer: OFF
// - T > 7°C          -> Cooling: ON  | Buzzer: ON (Quá 7°C Cooling vẫn giữ ON)
// - Cửa mở > 15 giây -> Buzzer: ON + Đèn cảnh báo Đỏ (Door Timeout Alarm)
void evaluateIoTControl(float T, bool doorOpenTimeout, bool &coolingOut, bool &buzzerOut) {
  if (T <= 0.0f) {
    coolingOut = false;
    buzzerOut  = doorOpenTimeout;
  } else if (T <= 7.0f) {
    coolingOut = true;
    buzzerOut  = doorOpenTimeout;
  } else {
    coolingOut = true;
    buzzerOut  = true;
  }
}

void publishTelemetry(float temp, float hum, bool doorL, bool doorR, bool cooling, bool buzzer) {
  StaticJsonDocument<256> doc;
  doc["device"]      = "ESP32-SmartFridge-01";
  doc["temperature"] = serialized(String(temp, 1));
  doc["humidity"]    = round(hum);
  doc["cooling"]     = cooling ? "ON" : "OFF";
  doc["buzzer"]      = buzzer ? "ON" : "OFF";
  doc["doorStatus"]  = (doorL || doorR) ? "OPEN" : "CLOSED";
  doc["doorLeft"]    = doorL ? "OPEN" : "CLOSED";
  doc["doorRight"]   = doorR ? "OPEN" : "CLOSED";
  doc["alert"]       = buzzer ? "HIGH TEMPERATURE – COOLING INEFFECTIVE" : "NORMAL";

  char payload[256];
  serializeJson(doc, payload);
  mqtt.publish(TOPIC_PUB, payload);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_DOOR_LEFT, INPUT_PULLUP);
  pinMode(PIN_DOOR_RIGHT, INPUT_PULLUP);
  pinMode(PIN_COOLING_RELAY, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_ALARM, OUTPUT);
  dht.begin();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(500); }
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
}

void loop() {
  if (!mqtt.connected()) {
    mqtt.connect("ESP32_SmartFridge_Node");
    mqtt.subscribe(TOPIC_SUB);
  }
  mqtt.loop();

  static unsigned long lastTick = 0;
  if (millis() - lastTick >= 2000) {
    lastTick = millis();
    float T = dht.readTemperature();
    float H = dht.readHumidity();
    if (isnan(T)) T = 4.2f;
    if (isnan(H)) H = 62.0f;

    bool doorL = (digitalRead(PIN_DOOR_LEFT) == HIGH);
    bool doorR = (digitalRead(PIN_DOOR_RIGHT) == HIGH);
    bool anyDoorOpen = (doorL || doorR);
    if (anyDoorOpen) {
      if (doorOpenStartMs == 0) doorOpenStartMs = millis();
    } else {
      doorOpenStartMs = 0;
    }
    bool doorTimeout = anyDoorOpen && ((millis() - doorOpenStartMs) > DOOR_ALARM_TIMEOUT_MS);
    bool cooling = false, buzzer = false;

    evaluateIoTControl(T, doorTimeout, cooling, buzzer);

    digitalWrite(PIN_COOLING_RELAY, cooling ? HIGH : LOW);
    digitalWrite(PIN_BUZZER,        buzzer  ? HIGH : LOW);
    digitalWrite(PIN_LED_ALARM,     buzzer  ? HIGH : LOW);

    publishTelemetry(T, H, doorL, doorR, cooling, buzzer);
  }
}`;

// ============================================================================
// 5. MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const {
    temperature,
    humidity,
    doorLeftOpen,
    doorRightOpen,
    doorOpenSeconds,
    doorTimeoutAlarm,
    cooling,
    buzzer,
    zone,
    audioAllowed,
    autoPhysics,
    faultSimulation,
    mqttStatus,
    mqttBrokerUrl,
    mqttTopicSub,
    mqttTopicPub,
    history,
    mqttLogs,
    setTemperature,
    setHumidity,
    toggleLeftDoor,
    toggleRightDoor,
    setDoors,
    tickDoorTimer,
    triggerDoorTimeoutTest,
    setAudioAllowed,
    setAutoPhysics,
    setFaultSimulation,
    setMqttConfig,
    setMqttStatus,
    appendHistorySample,
    addMqttLog,
    clearMqttLogs,
    tempDoor,
    thresholds,
    thresholdsFrom,
    thresholdsAt,
    sealFaultSim,
    sealSuspectSec,
    sealLeak,
    wokwiLink,
    cmdStatus,
    remoteHistory,
    historySource,
    historyAt,
    mqttClientId,
    mqttTopicHistory,
    setSealFaultSim,
    setRemoteHistory
  } = useFridgeStore();

  const [activeTab, setActiveTab] = useState<'controls' | 'mqtt' | 'firmware'>('controls');
  const [brokerInput, setBrokerInput] = useState(mqttBrokerUrl);
  const [topicSubInput, setTopicSubInput] = useState(mqttTopicSub);
  const [topicPubInput, setTopicPubInput] = useState(mqttTopicPub);
  const [customJsonTemp, setCustomJsonTemp] = useState('8.4');
  const [copiedCode, setCopiedCode] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const mqttClientRef = useRef<any>(null);

  // Load MQTT.js via CDN script for real WebSocket broker connections
  useEffect(() => {
    if (window.mqtt) return;
    const existing = document.getElementById('mqttjs-cdn');
    if (existing) return;
    const script = document.createElement('script');
    script.id = 'mqttjs-cdn';
    script.src = 'https://unpkg.com/mqtt@5.3.5/dist/mqtt.min.js';
    script.async = true;
    document.head.appendChild(script);
  }, []);

  // Unlock & Toggle Web Audio API for Buzzer Alarm
  const handleToggleAudio = useCallback(() => {
    if (!audioAllowed) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx && !audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      // Play short confirmation beep
      if (audioCtxRef.current) {
        const osc = audioCtxRef.current.createOscillator();
        const gain = audioCtxRef.current.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, audioCtxRef.current.currentTime);
        gain.gain.setValueAtTime(0.08, audioCtxRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtxRef.current.currentTime + 0.12);
        osc.connect(gain);
        gain.connect(audioCtxRef.current.destination);
        osc.start();
        osc.stop(audioCtxRef.current.currentTime + 0.12);
      }
      setAudioAllowed(true);
    } else {
      setAudioAllowed(false);
    }
  }, [audioAllowed, setAudioAllowed]);

  // Periodic Buzzer Alarm Sound when Buzzer === ON and Audio is Allowed
  useEffect(() => {
    if (!buzzer || !audioAllowed) return;

    const triggerAlarmBeep = () => {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.setValueAtTime(1650, now + 0.14);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    };

    triggerAlarmBeep();
    const timer = setInterval(triggerAlarmBeep, 900);
    return () => clearInterval(timer);
  }, [buzzer, audioAllowed]);

  // 1-Second Door Open Counter (Triggers audio & red light alarm when door is open > 15s)
  useEffect(() => {
    const doorTimer = setInterval(() => {
      tickDoorTimer();
    }, 1000);
    return () => clearInterval(doorTimer);
  }, [tickDoorTimer]);

  // Đóng gói & gửi bản tin telemetry hiện tại lên MQTT (dùng chung cho chu kỳ 2s và gửi ngay khi người dùng thao tác)
  const publishTelemetryNow = useCallback((logWhenSimulated: boolean = false) => {
    const updated = useFridgeStore.getState();
    const payloadObj: Record<string, unknown> = {
      device: WEB_DEVICE_ID,
      source: WEB_SOURCE,
      dataSource: '3d',
      clientId: updated.mqttClientId,
      editedAt: updated.lastLocalEditAt,
      temperature: updated.temperature,
      tempCore: updated.temperature,
      tempDoor: updated.tempDoor,
      tempDelta: Number((updated.tempDoor - updated.temperature).toFixed(1)),
      coreSensorOk: true,
      doorSensorOk: true,
      sealSuspectSec: updated.sealSuspectSec,
      humidity: updated.humidity,
      cooling: updated.cooling ? 'ON' : 'OFF',
      buzzer: updated.buzzer ? 'ON' : 'OFF',
      doorStatus: updated.doorLeftOpen || updated.doorRightOpen ? 'OPEN' : 'CLOSED',
      doorOpenSeconds: updated.doorOpenSeconds,
      doorLeft: updated.doorLeftOpen ? 'OPEN' : 'CLOSED',
      doorRight: updated.doorRightOpen ? 'OPEN' : 'CLOSED',
      alarm: updated.alarmCode,
      alarm_acknowledged: updated.alarmAcked,
      thresholds: updated.thresholds,
      alert:
        updated.doorTimeoutAlarm && updated.temperature > updated.thresholds.tempHigh
          ? `HIGH TEMPERATURE & DOOR OPEN > ${updated.thresholds.doorOpenSec}s`
          : updated.doorTimeoutAlarm
          ? `DOOR OPEN > ${updated.thresholds.doorOpenSec}s – CLOSE DOOR`
          : updated.sealLeak && updated.temperature > updated.thresholds.tempHigh
          ? 'HIGH TEMPERATURE & DOOR SEAL LEAK'
          : updated.sealLeak
          ? 'DOOR SEAL LEAK – CHECK GASKET'
          : updated.alarmCode === 'COOLING_INEFFECTIVE'
          ? 'HIGH TEMPERATURE – COOLING INEFFECTIVE'
          : 'NORMAL'
    };
    if (updated.pendingCmdStatus) {
      payloadObj.cmdStatus = updated.pendingCmdStatus;
    }
    const payloadStr = JSON.stringify(payloadObj);

    if (updated.mqttStatus === 'CONNECTED' && mqttClientRef.current) {
      try {
        mqttClientRef.current.publish(updated.mqttTopicSub, payloadStr);
        updated.addMqttLog('TX', updated.mqttTopicSub, payloadStr);
        if (updated.pendingCmdStatus) updated.clearPendingCmdStatus();
      } catch {
        // Ignore publish error
      }
    } else if (logWhenSimulated && updated.mqttStatus === 'SIMULATED') {
      updated.addMqttLog('RX', updated.mqttTopicSub, payloadStr);
      if (updated.pendingCmdStatus) updated.clearPendingCmdStatus();
    }
  }, []);

  // Gửi MQTT ngay khi người dùng bấm mở/đóng cửa (0ms) hoặc kéo thanh trượt (debounce 120ms)
  useEffect(() => {
    let sliderTimer: ReturnType<typeof setTimeout> | null = null;
    let prevControl = useFridgeStore.getState().localControlVersion;
    let prevDoor = useFridgeStore.getState().localDoorVersion;

    const unsub = useFridgeStore.subscribe((state) => {
      if (state.localDoorVersion !== prevDoor) {
        prevDoor = state.localDoorVersion;
        prevControl = state.localControlVersion;
        if (sliderTimer) {
          clearTimeout(sliderTimer);
          sliderTimer = null;
        }
        publishTelemetryNow(false);
        return;
      }
      if (state.localControlVersion !== prevControl) {
        prevControl = state.localControlVersion;
        if (sliderTimer) clearTimeout(sliderTimer);
        sliderTimer = setTimeout(() => {
          sliderTimer = null;
          publishTelemetryNow(false);
        }, 120);
      }
    });

    return () => {
      unsub();
      if (sliderTimer) clearTimeout(sliderTimer);
    };
  }, [publishTelemetryNow]);

  // Thermal Physics & Telemetry Sampling Interval (Every 2 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      const st = useFridgeStore.getState();
      let nextTemp = st.temperature;

      if (st.autoPhysics) {
        const openDoorsCount = (st.doorLeftOpen ? 1 : 0) + (st.doorRightOpen ? 1 : 0);
        if (st.faultSimulation) {
          // Compressor/cooling ineffective fault rises above 7°C
          nextTemp = Math.min(13.5, st.temperature + 0.45);
        } else if (openDoorsCount > 0) {
          // Warm ambient air enters when doors are open
          nextTemp = Math.min(12.0, st.temperature + openDoorsCount * 0.35);
        } else if (st.cooling) {
          // Cooling active brings temperature down toward -0.2°C
          nextTemp = Math.max(-0.4, st.temperature - 0.25);
        } else {
          // Cooling OFF (T <= 0°C): Natural slow thermal drift upward
          nextTemp = st.temperature + 0.15;
        }
        nextTemp = Number(nextTemp.toFixed(1));
        st.setTemperature(nextTemp, true);
      }

      // Mô hình nhiệt độ cảm biến cửa (DS18B20 thứ 2 gắn ở gioăng cửa):
      // cửa mở -> tiến về nhiệt phòng; cửa đóng -> sát nhiệt lõi (+0.8°C);
      // giả lập gioăng hỏng -> cửa đóng mà vẫn cao hơn lõi quá ngưỡng sealDelta.
      // Nếu mạch Wokwi đang online và đọc cảm biến cửa thật thì dùng giá trị của mạch, không giả lập.
      const sNow = useFridgeStore.getState();
      const realDoorSensor = isWokwiFresh(sNow.wokwiLink) && sNow.wokwiLink.tempDoorSource === 'wokwi';
      if (!realDoorSensor) {
        const s2 = useFridgeStore.getState();
        const open = s2.doorLeftOpen || s2.doorRightOpen;
        const core = s2.temperature;
        const target = open
          ? core + (s2.ambientTemp - core) * 0.55
          : s2.sealFaultSim
          ? core + s2.thresholds.sealDelta + 1.5
          : core + 0.8;
        const k = open ? 0.3 : 0.25;
        s2.setTempDoor(s2.tempDoor + (target - s2.tempDoor) * k);
      }

      const updated = useFridgeStore.getState();
      updated.appendHistorySample(updated.temperature, updated.humidity);
      publishTelemetryNow(true);
    }, 2000);

    return () => clearInterval(interval);
  }, [publishTelemetryNow]);

  // Xử lý mọi bản tin MQTT nhận được (lệnh control / telemetry / lịch sử Node-RED)
  const handleIncomingMessage = useCallback((topic: string, text: string, retained: boolean) => {
    const st = useFridgeStore.getState();

    // Nhận lệnh điều khiển từ Telegram / Node-RED Dashboard / nút trên trang (ACK, RESET_ACK, DEFAULTS, JSON SET)
    if (topic === st.mqttTopicPub) {
      if (retained) return;
      st.addMqttLog('RX', topic, text);
      if (!isWokwiFresh(st.wokwiLink)) {
        const applied = st.applyControlCommand(text);
        if (applied) publishTelemetryNow(false);
      }
      return;
    }

    let parsed: Record<string, unknown> | null = null;
    try {
      const obj = JSON.parse(text);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) parsed = obj as Record<string, unknown>;
    } catch {
      parsed = null;
    }
    // Bỏ qua bản tin do chính trang này gửi (broker trả lại vì cùng topic)
    if (parsed && parsed.clientId === st.mqttClientId) return;

    st.addMqttLog('RX', topic, text.length > 400 ? `${text.slice(0, 400)}… (${text.length} bytes)` : text);
    if (!parsed) return;

    if (topic === st.mqttTopicHistory) {
      const h = parseHistoryPayload(parsed);
      if (h) st.setRemoteHistory(h, 'mqtt');
      return;
    }
    if (topic !== st.mqttTopicSub) return;

    const isWokwi = parsed.source === 'wokwi';
    if (isWokwi) {
      st.applyWokwiTelemetry(parsed, retained);
    }
    // Bản tin retained là trạng thái cũ (có thể từ hàng giờ trước) -> chỉ lấy ngưỡng, không áp vào mô phỏng
    if (retained) return;

    // Nếu bản tin từ Wokwi chỉ đang phản hồi (mirror) lại dữ liệu 3D, hoặc người dùng vừa thao tác cục bộ
    // trong 3.5 giây qua -> không ghi đè ngược cửa/nhiệt độ để tránh hiện tượng bấm mở cửa bị giật đóng lại.
    const isWokwiMirroring3d = isWokwi && parsed.dataSource === '3d';
    const recentlyEditedLocally = Date.now() - st.lastLocalEditAt < 3500;
    // Nếu là bản tin từ một tab 3D khác đang mở ở chế độ chờ (chưa thao tác mới hơn tab này) -> bỏ qua
    const isStaleOther3dTab =
      !isWokwi &&
      st.lastLocalEditAt > 0 &&
      (typeof parsed.editedAt !== 'number' || parsed.editedAt <= st.lastLocalEditAt);
    if (isWokwiMirroring3d || recentlyEditedLocally || isStaleOther3dTab) return;

    if (typeof parsed.temperature === 'number' || typeof parsed.temperature === 'string') {
      const tVal = parseFloat(String(parsed.temperature));
      if (!Number.isNaN(tVal)) {
        st.setTemperature(tVal, true);
      }
    }
    if (typeof parsed.humidity === 'number') {
      st.setHumidity(parsed.humidity, true);
    }
    // Nhiệt cửa: lấy từ cảm biến thật trên mạch, hoặc từ một trang 3D khác
    const doorVal = parsed.tempDoor;
    if (typeof doorVal === 'number' && (!isWokwi || parsed.tempDoorSource === 'wokwi')) {
      st.setTempDoor(doorVal);
    }
    if (parsed.doorLeft === 'OPEN' || parsed.doorLeft === 'CLOSED') {
      st.setDoors(parsed.doorLeft === 'OPEN', parsed.doorRight === 'OPEN', true);
    }
  }, [publishTelemetryNow]);

  // Kết nối MQTT over WebSocket (tự kết nối lại mỗi 3 s nếu rớt mạng)
  const connectMqtt = useCallback(
    (brokerUrl: string, topicSub: string, topicPub: string) => {
      const st = useFridgeStore.getState();
      st.setMqttConfig(brokerUrl, topicSub, topicPub);

      if (mqttClientRef.current) {
        try {
          mqttClientRef.current.end(true);
        } catch {
          // Ignore cleanup error
        }
        mqttClientRef.current = null;
      }

      if (!window.mqtt) {
        st.setMqttStatus('SIMULATED');
        st.addMqttLog('SYS', 'mqtt/fallback', 'Thư viện MQTT.js chưa tải được – chạy chế độ giả lập cục bộ (Loopback Mode).');
        return;
      }

      st.setMqttStatus('CONNECTING');
      st.addMqttLog('SYS', brokerUrl, `Đang kết nối WebSocket tới ${brokerUrl}...`);

      try {
        const client = window.mqtt.connect(brokerUrl, {
          clientId: st.mqttClientId,
          connectTimeout: 8000,
          reconnectPeriod: 3000,
          keepalive: 30,
          clean: true
        });
        mqttClientRef.current = client;
        const isCurrent = () => mqttClientRef.current === client;

        client.on('connect', () => {
          if (!isCurrent()) return;
          const s = useFridgeStore.getState();
          s.setMqttStatus('CONNECTED');
          s.addMqttLog('SYS', brokerUrl, `Đã kết nối MQTT Broker. Subscribe: ${topicSub}, ${topicPub}, ${s.mqttTopicHistory}`);
          client.subscribe([topicSub, topicPub, s.mqttTopicHistory]);
        });
        client.on('reconnect', () => {
          if (!isCurrent()) return;
          useFridgeStore.getState().setMqttStatus('CONNECTING');
        });
        client.on('offline', () => {
          if (!isCurrent()) return;
          const s = useFridgeStore.getState();
          s.setMqttStatus('DISCONNECTED');
          s.addMqttLog('SYS', 'mqtt/offline', 'Mất kết nối broker – sẽ tự kết nối lại sau 3 s.');
        });
        client.on('error', (err: { message?: string }) => {
          if (!isCurrent()) return;
          useFridgeStore.getState().addMqttLog('SYS', 'mqtt/error', `Lỗi MQTT: ${err?.message || err}`);
        });
        client.on('message', (topic: string, message: Uint8Array, packet?: { retain?: boolean }) => {
          if (!isCurrent()) return;
          handleIncomingMessage(topic, message.toString(), Boolean(packet && packet.retain));
        });
      } catch {
        st.setMqttStatus('SIMULATED');
      }
    },
    [handleIncomingMessage]
  );

  // Tự kết nối khi tải trang
  useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const attempt = () => {
      const st = useFridgeStore.getState();
      if (window.mqtt || tries >= 20) {
        connectMqtt(st.mqttBrokerUrl, st.mqttTopicSub, st.mqttTopicPub);
        return;
      }
      tries += 1;
      timer = setTimeout(attempt, 500);
    };
    attempt();
    return () => {
      if (timer) clearTimeout(timer);
      if (mqttClientRef.current) {
        try {
          mqttClientRef.current.end(true);
        } catch {
          // Ignore
        }
        mqttClientRef.current = null;
      }
    };
  }, [connectMqtt]);

  const handleConnectMqtt = () => connectMqtt(brokerInput, topicSubInput, topicPubInput);

  // Gửi lệnh lên topic control (ACK / RESET_ACK / JSON SET) – firmware Wokwi xử lý
  const publishControl = useCallback((payload: string): boolean => {
    const st = useFridgeStore.getState();
    const client = mqttClientRef.current;
    if (!client || st.mqttStatus !== 'CONNECTED') {
      st.addMqttLog('SYS', st.mqttTopicPub, `Chưa kết nối broker – không gửi được lệnh: ${payload}`);
      return false;
    }
    try {
      client.publish(st.mqttTopicPub, payload);
      st.addMqttLog('TX', st.mqttTopicPub, payload);
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleDisconnectMqtt = () => {
    if (mqttClientRef.current) {
      try {
        mqttClientRef.current.end(true);
      } catch {
        // Ignore
      }
      mqttClientRef.current = null;
    }
    setMqttStatus('SIMULATED');
    addMqttLog('SYS', 'mqtt/loopback', 'Đã chuyển về chế độ mô phỏng ESP32 Loopback.');
  };

  // Simulate injecting an incoming ESP32 MQTT packet
  const handleSimulateIncomingPacket = () => {
    const tVal = parseFloat(customJsonTemp);
    const validTemp = Number.isNaN(tVal) ? 8.5 : tVal;
    setTemperature(validTemp);
    const st = computeIoTState(validTemp, thresholds.tempHigh);
    const packet = JSON.stringify({
      device: 'ESP32-SmartFridge-01',
      temperature: validTemp,
      humidity,
      cooling: st.cooling ? 'ON' : 'OFF',
      buzzer: st.buzzer ? 'ON' : 'OFF',
      doorStatus: doorLeftOpen || doorRightOpen ? 'OPEN' : 'CLOSED',
      alert: st.buzzer ? 'HIGH TEMPERATURE – COOLING INEFFECTIVE' : 'NORMAL'
    });
    addMqttLog('RX', mqttTopicSub, packet);
    appendHistorySample(validTemp, humidity);
  };

  const handleCopyFirmware = () => {
    try {
      navigator.clipboard.writeText(ESP32_FIRMWARE_CODE);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = ESP32_FIRMWARE_CODE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const anyDoorOpen = doorLeftOpen || doorRightOpen;
  // Re-render mỗi giây (tickDoorTimer) nên kiểm tra "còn online" ở đây là đủ
  const wokwiOnline = isWokwiFresh(wokwiLink);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-zinc-950">
      {/* TOP HEADER BAR */}
      <header className="border-b border-zinc-800/90 bg-zinc-900/70 backdrop-blur-md px-4 py-2.5 sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Snowflake className="w-5 h-5 text-zinc-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white">
                  SMART REFRIGERATOR – 3D IoT SIMULATOR
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  ESP32 + MQTT + Three.js
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Mô phỏng hệ thống giám sát & điều khiển tủ lạnh thông minh thời gian thực (Đồ án Internet of Things)
              </p>
            </div>
          </div>

          {/* Right Header Controls: Audio Permission & MQTT Status */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAudio}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                audioAllowed
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/50 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              {audioAllowed ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{audioAllowed ? 'Âm thanh Buzzer: BẬT' : 'Cho phép âm thanh Buzzer'}</span>
            </button>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
              {mqttStatus === 'CONNECTED' || mqttStatus === 'SIMULATED' ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-zinc-500" />
              )}
              <span className="text-zinc-400">MQTT:</span>
              <span
                className={`font-mono font-bold ${
                  mqttStatus === 'CONNECTED'
                    ? 'text-emerald-400'
                    : mqttStatus === 'SIMULATED'
                    ? 'text-cyan-400'
                    : 'text-amber-400'
                }`}
              >
                {mqttStatus === 'SIMULATED' ? 'ESP32-SIM' : mqttStatus}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* CRITICAL ALERT BANNER (Shown when T > 7°C OR Door Open > 15s) */}
      {buzzer && (
        <div className="bg-red-950/90 border-b border-red-500/80 px-4 py-2.5">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-400 animate-bounce shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold tracking-wide text-red-100">
                {doorTimeoutAlarm && temperature > thresholds.tempHigh ? (
                  <>
                    CẢNH BÁO KÉP: <span className="underline decoration-red-400">HIGH TEMPERATURE ({temperature.toFixed(1)}°C) &amp; CỬA MỞ QUÁ {thresholds.doorOpenSec} GIÂY ({doorOpenSeconds}s)</span> — Đèn đỏ &amp; Buzzer kích hoạt ON!
                  </>
                ) : doorTimeoutAlarm ? (
                  <>
                    CẢNH BÁO CỬA TỦ: <span className="underline decoration-red-400">DOOR OPEN TIMEOUT ({doorOpenSeconds}s &gt; {thresholds.doorOpenSec}s)</span> — Cửa tủ mở quá {thresholds.doorOpenSec} giây! Đèn cảnh báo đỏ &amp; Còi Buzzer đang kích hoạt ON!
                  </>
                ) : sealLeak && temperature <= thresholds.tempHigh ? (
                  <>
                    CẢNH BÁO GIOĂNG CỬA: <span className="underline decoration-orange-400">DOOR SEAL LEAK – cửa đóng nhưng nhiệt cửa {tempDoor.toFixed(1)}°C cao hơn lõi {temperature.toFixed(1)}°C quá {thresholds.sealDelta}°C</span> — Kiểm tra gioăng / cửa đóng chưa kín!
                  </>
                ) : (
                  <>
                    CẢNH BÁO ĐỒ ÁN IoT: <span className="underline decoration-red-400">HIGH TEMPERATURE – COOLING INEFFECTIVE</span> (Nhiệt độ hiện tại {temperature.toFixed(1)}°C &gt; {thresholds.tempHigh.toFixed(1)}°C — Hệ thống Cooling vẫn giữ ON, Buzzer kích hoạt ON!)
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!audioAllowed && (
                <button
                  type="button"
                  onClick={handleToggleAudio}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition"
                >
                  Bật tiếng còi cảnh báo
                </button>
              )}
              {doorTimeoutAlarm && (
                <button
                  type="button"
                  onClick={() => setDoors(false, false)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition"
                >
                  Đóng tất cả cửa ngay
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setFaultSimulation(false);
                  setDoors(false, false);
                  setTemperature(4.0);
                }}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-semibold transition"
              >
                Khôi phục nhiệt độ chuẩn (4.0°C)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT GRID: LEFT 3D VIEWPORT + RIGHT IOT CONTROL DASHBOARD */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT COLUMN (7 cols on desktop): 3D INTERACTIVE SIMULATOR + REALTIME CHART */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* 3D Canvas Container */}
          <div className="h-[440px] sm:h-[500px] w-full">
            <React.Suspense fallback={<div className="w-full h-full min-h-[420px] bg-zinc-950 rounded-2xl border border-zinc-800/90 flex flex-col items-center justify-center gap-3"><div className="w-9 h-9 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" /><p className="text-sm text-zinc-300 font-medium">Đang tải không gian 3D...</p></div>}><FridgeViewport /></React.Suspense>
          </div>

          {/* Real-time Temperature Telemetry Chart (Recharts) */}
          <div className="bg-zinc-900/90 border border-zinc-800/90 rounded-2xl p-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-white">
                  Biểu Đồ Nhiệt Độ Thời Gian Thực (Recharts Telemetry)
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Ngưỡng ngắt lạnh (0°C)
                </span>
                <span className="flex items-center gap-1 text-red-400">
                  <span className="w-2 h-2 rounded-full bg-red-400" /> Ngưỡng báo động ({thresholds.tempHigh}°C)
                </span>
                <span className="flex items-center gap-1 text-orange-400">
                  <span className="w-2 h-2 rounded-full bg-orange-400" /> Nhiệt cửa
                </span>
              </div>
            </div>

            <div className="relative h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={history} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={buzzer ? '#ef4444' : '#38bdf8'} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={buzzer ? '#ef4444' : '#38bdf8'} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="time" stroke="#71717a" tick={{ fontSize: 11 }} />
                  <YAxis
                    domain={[-6, (dataMax: number) => Math.max(15, Math.ceil(dataMax + 1))]}
                    stroke="#71717a"
                    tick={{ fontSize: 11 }}
                    unit="°C"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      borderColor: '#27272a',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}
                  />
                  <ReferenceLine
                    y={0}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    label={{ value: '0°C (Cooling OFF)', fill: '#10b981', fontSize: 10, position: 'insideBottomLeft' }}
                  />
                  <ReferenceLine
                    y={thresholds.tempHigh}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    label={{ value: `${thresholds.tempHigh}°C (Buzzer ON)`, fill: '#ef4444', fontSize: 10, position: 'insideTopLeft' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="temperature"
                    name="Nhiệt độ (°C)"
                    stroke={buzzer ? '#ef4444' : '#38bdf8'}
                    fill="url(#tempAreaGrad)"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="tempDoor"
                    name="Nhiệt cửa (°C)"
                    stroke={sealLeak ? '#f97316' : '#fb923c'}
                    strokeWidth={2}
                    strokeDasharray={sealLeak ? undefined : '5 3'}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Lịch sử từ Node-RED (MQTT retained / HTTP API) */}
          <HistoryPanel
            history={remoteHistory}
            source={historySource}
            receivedAt={historyAt}
            historyTopic={mqttTopicHistory}
            tempHigh={thresholds.tempHigh}
            onLoaded={setRemoteHistory}
          />
        </div>

        {/* RIGHT COLUMN (5 cols on desktop): REAL-TIME IOT DASHBOARD & CONTROLS */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* 4-Card KPI Telemetry Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {/* Temperature Card */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Nhiệt độ</span>
                <Thermometer className="w-4 h-4 text-cyan-400" />
              </div>
              <div
                className={`text-xl font-mono font-extrabold mt-1 ${
                  buzzer ? 'text-red-400' : cooling ? 'text-cyan-300' : 'text-emerald-300'
                }`}
              >
                {temperature > 0 ? `+${temperature.toFixed(1)}` : temperature.toFixed(1)}°C
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Độ ẩm: {humidity}% RH</div>
            </div>

            {/* Cooling Card */}
            <div
              className={`rounded-2xl p-3 border flex flex-col justify-between transition ${
                cooling
                  ? 'bg-cyan-950/40 border-cyan-500/50'
                  : 'bg-zinc-900/90 border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Cooling Fan</span>
                <Fan className={`w-4 h-4 ${cooling ? 'text-cyan-400 animate-spin' : 'text-zinc-500'}`} />
              </div>
              <div className={`text-xl font-mono font-extrabold mt-1 ${cooling ? 'text-cyan-300' : 'text-zinc-400'}`}>
                {cooling ? 'ON' : 'OFF'}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {cooling ? 'Quạt 3D đang quay' : 'Đã ngắt (T ≤ 0°C)'}
              </div>
            </div>

            {/* Buzzer Card */}
            <div
              className={`rounded-2xl p-3 border flex flex-col justify-between transition ${
                buzzer
                  ? 'bg-red-950/60 border-red-500 animate-pulse'
                  : 'bg-zinc-900/90 border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Buzzer Alarm</span>
                <Bell className={`w-4 h-4 ${buzzer ? 'text-red-400 animate-bounce' : 'text-zinc-500'}`} />
              </div>
              <div className={`text-xl font-mono font-extrabold mt-1 ${buzzer ? 'text-red-400' : 'text-zinc-400'}`}>
                {buzzer ? 'ON' : 'OFF'}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {doorTimeoutAlarm && temperature > thresholds.tempHigh
                  ? `Quá nhiệt & Mở cửa >${thresholds.doorOpenSec}s`
                  : doorTimeoutAlarm
                  ? `Cửa mở ${doorOpenSeconds}s (>${thresholds.doorOpenSec}s)`
                  : sealLeak && temperature <= thresholds.tempHigh
                  ? 'Gioăng cửa hở'
                  : buzzer
                  ? `Cảnh báo T > ${thresholds.tempHigh}°C`
                  : `An toàn (T ≤ ${thresholds.tempHigh}°C)`}
              </div>
            </div>

            {/* Door Status Card */}
            <div
              className={`rounded-2xl p-3 border flex flex-col justify-between transition ${
                anyDoorOpen
                  ? 'bg-amber-950/40 border-amber-500/50'
                  : 'bg-zinc-900/90 border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Door Status</span>
                {anyDoorOpen ? (
                  <DoorOpen className="w-4 h-4 text-amber-400" />
                ) : (
                  <DoorClosed className="w-4 h-4 text-emerald-400" />
                )}
              </div>
              <div
                className={`text-xl font-mono font-extrabold mt-1 ${
                  anyDoorOpen ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {anyDoorOpen ? 'OPEN' : 'CLOSED'}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {anyDoorOpen
                  ? `Đang mở: ${doorOpenSeconds}s / ${thresholds.doorOpenSec}s`
                  : 'Đèn LED tủ: OFF'}
              </div>
            </div>
          </div>

          {/* Cảm biến nhiệt cửa + gioăng */}
          <DoorTempGauge
            tempCore={temperature}
            tempDoor={tempDoor}
            doorOpen={anyDoorOpen}
            thresholds={thresholds}
            sealSuspectSec={wokwiOnline && wokwiLink ? Math.max(sealSuspectSec, wokwiLink.sealSuspectSec) : sealSuspectSec}
            sealLeak={sealLeak}
            sealFaultSim={sealFaultSim}
            wokwiOnline={wokwiOnline}
            onToggleSealFault={setSealFaultSim}
          />

          {/* Ngưỡng hiện tại + gửi lệnh SET/ACK */}
          <ThresholdPanel
            thresholds={thresholds}
            thresholdsFrom={thresholdsFrom}
            thresholdsAt={thresholdsAt}
            cmdStatus={cmdStatus}
            mqttConnected={mqttStatus === 'CONNECTED'}
            wokwiOnline={wokwiOnline}
            controlTopic={mqttTopicPub}
            onSend={publishControl}
          />

          {/* Navigation Tabs for Right Panel */}
          <div className="bg-zinc-900/90 border border-zinc-800/90 rounded-2xl flex-1 flex flex-col overflow-hidden shadow-xl">
            <div className="grid grid-cols-3 border-b border-zinc-800 bg-zinc-950/50 p-1 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  activeTab === 'controls'
                    ? 'bg-cyan-500 text-zinc-950 shadow'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Điều Khiển & Logic</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mqtt')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  activeTab === 'mqtt'
                    ? 'bg-cyan-500 text-zinc-950 shadow'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>MQTT WebSocket</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('firmware')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  activeTab === 'firmware'
                    ? 'bg-cyan-500 text-zinc-950 shadow'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Code ESP32</span>
              </button>
            </div>

            {/* TAB 1: IOT CONTROLS & TRUTH TABLE */}
            {activeTab === 'controls' && (
              <div className="p-4 flex flex-col gap-4 overflow-y-auto">
                {/* Temperature Control Slider */}
                <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="temp-slider" className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                      <Thermometer className="w-4 h-4 text-cyan-400" />
                      <span>Giả lập Nhiệt độ Cảm biến (T):</span>
                    </label>
                    <span className="font-mono text-sm font-extrabold px-2.5 py-0.5 rounded-lg bg-zinc-900 border border-zinc-700 text-cyan-300">
                      {temperature.toFixed(1)} °C
                    </span>
                  </div>

                  <input
                    id="temp-slider"
                    type="range"
                    min={-5}
                    max={14}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => {
                      setAutoPhysics(false);
                      setFaultSimulation(false);
                      setTemperature(parseFloat(e.target.value));
                    }}
                    className="w-full accent-cyan-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
                  />

                  <div className="flex justify-between text-[11px] font-mono text-zinc-400 mt-1">
                    <span>-5.0°C (Đông lạnh)</span>
                    <span className="text-emerald-400">0.0°C</span>
                    <span className="text-cyan-400">4.0°C</span>
                    <span className="text-red-400">{thresholds.tempHigh.toFixed(1)}°C</span>
                    <span>+14.0°C (Quá nhiệt)</span>
                  </div>

                  {/* Quick Test Zone Presets */}
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPhysics(false);
                        setFaultSimulation(false);
                        setTemperature(-1.5);
                        appendHistorySample(-1.5, humidity);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-left transition ${
                        zone === 'FREEZE_STOP'
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase text-emerald-400 font-bold">
                        Test T ≤ 0°C
                      </div>
                      <div className="text-xs font-bold mt-0.5">Đặt -1.5°C</div>
                      <div className="text-[10px] text-zinc-400">Cool OFF • Buzz OFF</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAutoPhysics(false);
                        setFaultSimulation(false);
                        setTemperature(4.0);
                        appendHistorySample(4.0, humidity);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-left transition ${
                        zone === 'OPTIMAL_COOL'
                          ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase text-cyan-400 font-bold">
                        Test 0°C &lt; T ≤ 7°C
                      </div>
                      <div className="text-xs font-bold mt-0.5">Đặt +4.0°C</div>
                      <div className="text-[10px] text-zinc-400">Cool ON • Buzz OFF</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAutoPhysics(false);
                        setFaultSimulation(false);
                        setTemperature(9.2);
                        appendHistorySample(9.2, humidity);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-left transition ${
                        zone === 'HIGH_TEMP_ALARM'
                          ? 'bg-red-950/70 border-red-500 text-red-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <div className="text-[10px] font-mono uppercase text-red-400 font-bold">
                        Test T &gt; 7°C
                      </div>
                      <div className="text-xs font-bold mt-0.5">Đặt +9.2°C</div>
                      <div className="text-[10px] text-zinc-400">Cool ON • Buzz ON</div>
                    </button>
                  </div>
                </div>

                {/* IoT Control Logic Truth Table (Live Highlighted) */}
                <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-cyan-400" />
                      <span>Bảng Trạng Thái Logic Điều Khiển IoT</span>
                    </span>
                    <span className="text-[11px] text-zinc-400">Tự động cập nhật theo T</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-800 text-zinc-400">
                          <th className="py-1.5 px-2">Điều kiện Nhiệt độ</th>
                          <th className="py-1.5 px-2 text-center">Cooling</th>
                          <th className="py-1.5 px-2 text-center">Buzzer</th>
                          <th className="py-1.5 px-2">Trạng thái Mô phỏng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/60 font-mono">
                        <tr
                          className={
                            zone === 'FREEZE_STOP'
                              ? 'bg-emerald-500/15 text-emerald-200 font-bold'
                              : 'text-zinc-400'
                          }
                        >
                          <td className="py-2 px-2">T ≤ 0°C</td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">OFF</span>
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">OFF</span>
                          </td>
                          <td className="py-2 px-2 font-sans text-[11px]">
                            Đủ độ lạnh, quạt dừng quay, đèn Cooling tắt
                          </td>
                        </tr>

                        <tr
                          className={
                            zone === 'OPTIMAL_COOL'
                              ? 'bg-cyan-500/15 text-cyan-200 font-bold'
                              : 'text-zinc-400'
                          }
                        >
                          <td className="py-2 px-2">0°C &lt; T ≤ {thresholds.tempHigh}°C</td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                              ON
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">OFF</span>
                          </td>
                          <td className="py-2 px-2 font-sans text-[11px]">
                            Quạt 3D quay, luồng khí lạnh & đèn Cooling sáng
                          </td>
                        </tr>

                        <tr
                          className={
                            zone === 'HIGH_TEMP_ALARM'
                              ? 'bg-red-500/20 text-red-200 font-bold'
                              : 'text-zinc-400'
                          }
                        >
                          <td className="py-2 px-2">T &gt; {thresholds.tempHigh}°C</td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                              ON
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-red-500/30 text-red-300 border border-red-500/50">
                              ON
                            </span>
                          </td>
                          <td className="py-2 px-2 font-sans text-[11px]">
                            HIGH TEMPERATURE – COOLING INEFFECTIVE
                          </td>
                        </tr>

                        <tr
                          className={
                            doorTimeoutAlarm
                              ? 'bg-red-500/25 text-red-200 font-bold'
                              : 'text-zinc-400'
                          }
                        >
                          <td className="py-2 px-2">Cửa mở &gt; {thresholds.doorOpenSec}s</td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                              Theo T
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-red-500/30 text-red-300 border border-red-500/50">
                              ON
                            </span>
                          </td>
                          <td className="py-2 px-2 font-sans text-[11px]">
                            Báo động âm thanh &amp; chớp đèn đỏ (Quên đóng cửa)
                          </td>
                        </tr>
                        <tr
                          className={
                            sealLeak ? 'bg-orange-500/10 text-orange-200 font-bold' : 'text-zinc-400'
                          }
                        >
                          <td className="py-2 px-2">
                            Cửa đóng, Δ cửa−lõi &gt; {thresholds.sealDelta}°C ≥ {thresholds.sealLeakSec}s
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">Theo T</span>
                          </td>
                          <td className="py-2 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-red-500/30 text-red-300 border border-red-500/50">ON</span>
                          </td>
                          <td className="py-2 px-2 font-sans text-[11px]">
                            DOOR_SEAL_LEAK – gioăng hở / cửa đóng không kín (viền cam + khí ấm thoát ra)
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Interactive Door & Thermal Physics Simulation Controls */}
                <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5 flex flex-col gap-3">
                  <div className="text-xs font-bold text-zinc-200 flex items-center justify-between">
                    <span>Điều Khiển Cửa Tủ & Mô Phỏng Nhiệt Động Học</span>
                    <span
                      className={`text-[11px] font-mono font-bold ${
                        doorTimeoutAlarm
                          ? 'text-red-400 animate-pulse'
                          : anyDoorOpen
                          ? 'text-amber-300'
                          : 'text-zinc-400'
                      }`}
                    >
                      {anyDoorOpen
                        ? `Mở cửa: ${doorOpenSeconds}s / ${thresholds.doorOpenSec}s ${doorTimeoutAlarm ? '(BÁO ĐỘNG!)' : ''}`
                        : 'Đèn trong tủ: TẮT'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={toggleLeftDoor}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 transition ${
                        doorLeftOpen
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      {doorLeftOpen ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
                      <span>{doorLeftOpen ? 'Đóng Cửa Trái' : 'Mở Cửa Trái'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleRightDoor}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 transition ${
                        doorRightOpen
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      {doorRightOpen ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
                      <span>{doorRightOpen ? 'Đóng Cửa Phải' : 'Mở Cửa Phải'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setAutoPhysics(!autoPhysics)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                        autoPhysics
                          ? 'bg-cyan-500/20 border-cyan-500 text-cyan-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      {autoPhysics ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{autoPhysics ? 'Đang chạy Vật lý Tự động' : 'Bật Tự động Nhiệt học'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFaultSimulation(!faultSimulation)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                        faultSimulation
                          ? 'bg-red-500/25 border-red-500 text-red-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{faultSimulation ? 'Đang giả lập Lỗi Làm Lạnh' : 'Giả lập Lỗi Quá Nhiệt'}</span>
                    </button>
                  </div>

                  {/* Quick Test Button for >15s Door Open Alarm */}
                  <button
                    type="button"
                    onClick={triggerDoorTimeoutTest}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 transition ${
                      doorTimeoutAlarm
                        ? 'bg-red-500/25 border-red-500 text-red-200 animate-pulse'
                        : 'bg-zinc-900 border-zinc-800 text-amber-300 hover:bg-zinc-800'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>
                      {doorTimeoutAlarm
                        ? `Đang Báo Động Mở Cửa Quá 15s (${doorOpenSeconds}s) — Click Cửa để tắt`
                        : 'Test nhanh: Giả lập Mở Cửa > 15 giây (Báo động Đèn + Âm thanh)'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: MQTT OVER WEBSOCKET INTEGRATION */}
            {activeTab === 'mqtt' && (
              <div className="p-4 flex flex-col gap-3.5 overflow-y-auto">
                <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Settings className="w-4 h-4 text-cyan-400" />
                      <span>Cấu hình MQTT Broker (WebSocket)</span>
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-cyan-300">
                      {mqttStatus}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <label htmlFor="mqtt-broker-input" className="block text-[11px] text-zinc-400 mb-1">
                        WebSocket Broker URL:
                      </label>
                      <input
                        id="mqtt-broker-input"
                        type="text"
                        value={brokerInput}
                        onChange={(e) => setBrokerInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-100 font-mono text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="mqtt-sub-input" className="block text-[11px] text-zinc-400 mb-1">
                          Subscribe Topic (ESP32 → Web):
                        </label>
                        <input
                          id="mqtt-sub-input"
                          type="text"
                          value={topicSubInput}
                          onChange={(e) => setTopicSubInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-100 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label htmlFor="mqtt-pub-input" className="block text-[11px] text-zinc-400 mb-1">
                          Publish Topic (Web → ESP32):
                        </label>
                        <input
                          id="mqtt-pub-input"
                          type="text"
                          value={topicPubInput}
                          onChange={(e) => setTopicPubInput(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-100 font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleConnectMqtt}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-bold text-xs transition"
                    >
                      Kết nối MQTT WebSocket
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectMqtt}
                      className="py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-xs transition"
                    >
                      Chế độ Loopback
                    </button>
                  </div>
                </div>

                {/* Inject Simulated ESP32 JSON Packet */}
                <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5 flex flex-col gap-2">
                  <div className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Giả lập Gói Tin JSON Gửi Từ ESP32</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      value={customJsonTemp}
                      onChange={(e) => setCustomJsonTemp(e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-100 font-mono text-xs"
                      aria-label="Nhiệt độ gói tin JSON"
                    />
                    <span className="text-xs text-zinc-400">°C</span>
                    <button
                      type="button"
                      onClick={handleSimulateIncomingPacket}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-cyan-300 font-semibold text-xs transition"
                    >
                      Bắn gói tin MQTT RX vào Simulator
                    </button>
                  </div>
                </div>

                {/* Live MQTT Packet Inspector Console */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                      <span>MQTT Telemetry Log</span>
                    </span>
                    <button
                      type="button"
                      onClick={clearMqttLogs}
                      className="text-[11px] text-zinc-400 hover:text-zinc-200"
                    >
                      Xóa log
                    </button>
                  </div>
                  <div className="h-44 overflow-y-auto font-mono text-[11px] space-y-1.5 pr-1">
                    {mqttLogs.map((item) => (
                      <div
                        key={item.id}
                        className="p-1.5 rounded bg-zinc-900/90 border border-zinc-800/80 break-all"
                      >
                        <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-0.5">
                          <span
                            className={`font-bold px-1.5 rounded ${
                              item.dir === 'RX'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : item.dir === 'TX'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {item.dir}
                          </span>
                          <span>{item.topic}</span>
                          <span>{item.time}</span>
                        </div>
                        <div className="text-zinc-300">{item.payload}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ESP32 ARDUINO C++ FIRMWARE CODE */}
            {activeTab === 'firmware' && (
              <div className="p-4 flex flex-col gap-3 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Mã nguồn ESP32 (Arduino C++ / PubSubClient)
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Đồng bộ 100% bảng logic điều khiển Cooling & Buzzer của đồ án IoT
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyFirmware}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Đã sao chép' : 'Copy Code'}</span>
                  </button>
                </div>

                <pre className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-cyan-200 overflow-x-auto max-h-[360px] leading-relaxed">
                  <code>{ESP32_FIRMWARE_CODE}</code>
                </pre>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

# Firmware ESP32 – tủ mát nhóm N02

Dự án PlatformIO / Wokwi: hai cảm biến DS18B20 (lõi tủ và cửa), công tắc cửa, LED Cooling/Alarm, còi. Telemetry và lệnh điều khiển đi qua MQTT (`broker.emqx.io`).

## File chính

- `src/main.cpp` – firmware
- `diagram.json` – sơ đồ Wokwi
- `platformio.ini` – board `esp32dev`, thư viện OneWire, DallasTemperature, PubSubClient, ArduinoJson
- `wokwi.toml` – đường dẫn firmware sau khi biên dịch
- `scenarios/` – kịch bản mô phỏng (bình thường, quá nhiệt, cửa mở, hở gioăng)

## Chạy nhanh

Mở thư mục `esp32_firmware` bằng VS Code đã cài PlatformIO và tiện ích Wokwi, chạy Build, rồi **Wokwi: Start Simulator**. Chi tiết xem `HUONG-DAN-CHAY.md` ở thư mục gốc repo.

Muốn cảnh báo hở gioăng sau 20 giây (thuận tiện khi demo), bỏ chú thích dòng `build_flags = -DDEMO_MODE=1` trong `platformio.ini`.

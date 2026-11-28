# Hướng dẫn cài đặt và chạy đồ án tủ mát thông minh (Nhóm N02)

Tài liệu này giúp chạy lại toàn bộ hệ thống trên một máy khác. Windows là môi trường chính; các lệnh tương đương cho Linux và macOS được ghi kèm.

Lấy mã nguồn:

```bash
git clone https://github.com/slyvie2702/smart-refrigerator-iot-project.git
cd smart-refrigerator-iot-project
```

## 1. Thành phần cần có

| Thành phần | Việc dùng | Gợi ý cài |
| --- | --- | --- |
| Node.js LTS **22.9 trở lên** (hoặc 24) | Node-RED 5 và trang 3D | https://nodejs.org (bản LTS) hoặc `winget install OpenJS.NodeJS.LTS` |
| Node-RED 5 | Middleware, dashboard, bot Telegram | `npm install -g --unsafe-perm node-red` |
| `node-red-node-sqlite`, `@flowfuse/node-red-dashboard` | SQLite và Dashboard 2.0 | Cài vào thư mục userDir, xem mục 3 |
| VS Code + PlatformIO IDE | Biên dịch firmware ESP32 | https://code.visualstudio.com, rồi cài tiện ích PlatformIO |
| Tiện ích Wokwi cho VS Code, hoặc wokwi.com | Mô phỏng mạch | Marketplace: “Wokwi Simulator”; cần tài khoản Wokwi |
| Trình MQTT (tùy chọn) | Gửi lệnh thử | [MQTTX](https://mqttx.app) hoặc `mosquitto-clients` |
| Git | Clone mã nguồn | https://git-scm.com hoặc `winget install Git.Git` |

Kiểm tra sau khi cài:

```powershell
node -v     # v22.x hoặc v24.x
npm -v
node-red --version    # v5.x
```

Nếu PowerShell báo không chạy được script, mở một lần:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 2. Firmware ESP32 trên Wokwi

### 2.1. Mở dự án

1. Clone repo về máy, ví dụ ra `C:\smart-refrigerator-iot-project`.
2. Mở VS Code tại thư mục `esp32_firmware` (File → Open Folder).
3. Đợi PlatformIO nạp môi trường `esp32dev`.

### 2.2. Biên dịch và chạy mô phỏng

1. Thanh PlatformIO → **Build** (hoặc biểu tượng dấu tick). Lần đầu sẽ tải platform `espressif32` và các thư viện trong `platformio.ini`.
2. Khi build xong, có file `.pio/build/esp32dev/firmware.bin` (đúng đường dẫn trong `wokwi.toml`).
3. Nhấn F1 → **Wokwi: Start Simulator** (cần đăng nhập Wokwi lần đầu).

Sơ đồ `diagram.json` gồm hai DS18B20 (lõi `deviceID` `010203040506`, cửa `0A0B0C0D0E0F`) chung bus GPIO 4, công tắc cửa GPIO 18, LED và còi. Firmware kết nối Wi-Fi `Wokwi-GUEST`, broker `broker.emqx.io:1883`, và in log trên cửa sổ Serial.

Để demo hở gioăng nhanh (20 giây thay vì 120 giây), trong `platformio.ini` bỏ chú thích dòng:

```ini
build_flags = -DDEMO_MODE=1
```

rồi Build lại.

Thư mục `scenarios/` chứa các kịch bản nhiệt độ / cửa (bình thường, quá nhiệt, cửa mở, hở gioăng) nếu dùng chạy tự động trên Wokwi.

### 2.3. Cách khác: biên dịch dòng lệnh

Windows (sau khi cài PlatformIO Core):

```powershell
cd C:\smart-refrigerator-iot-project\esp32_firmware
pio run
```

Linux / macOS:

```bash
cd esp32_firmware
pio run
```

Có thể mở `diagram.json` trên [wokwi.com](https://wokwi.com) và tải firmware đã build nếu không dùng tiện ích VS Code.

### 2.4. Linux / macOS

Các bước giống mục 2.2. Cài VS Code, tiện ích PlatformIO và Wokwi, hoặc dùng `pio run` trong terminal.

## 3. Node-RED

Phải đứng ở thư mục `node-red` khi chạy, vì file SQLite `tumat.db` được tạo tại thư mục hiện tại.

### 3.1. Cài Node-RED và hai node bổ sung (Windows)

```powershell
npm install -g --unsafe-perm node-red
cd C:\smart-refrigerator-iot-project\node-red
# Cách nhanh: chạy script (sẽ cài sqlite + dashboard vào .node-red nếu chưa có)
powershell -ExecutionPolicy Bypass -File .\start-nodered.ps1
```

Lần đầu, script hỏi `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID`. Có thể nhấn Enter để bỏ qua nếu chưa dùng bot; dashboard và MQTT vẫn chạy.

Cài thủ công (nếu không dùng script):

```powershell
cd C:\smart-refrigerator-iot-project\node-red
node-red -u .\.node-red
# Ctrl+C sau khi thư mục .node-red đã được tạo, rồi:
cd .\.node-red
npm install node-red-node-sqlite @flowfuse/node-red-dashboard
```

Trên một số máy Windows, `sqlite3` cần được phép chạy script cài native:

```powershell
npm install-scripts approve sqlite3
npm rebuild sqlite3
```

### 3.2. Linux / macOS

```bash
npm install -g --unsafe-perm node-red
cd node-red
bash start-nodered.sh
```

Hoặc:

```bash
cd node-red
mkdir -p .node-red
cp package.json .node-red/
(cd .node-red && npm install)
export TELEGRAM_BOT_TOKEN="..."    # tuỳ chọn
export TELEGRAM_CHAT_ID="..."      # tuỳ chọn
node-red -u "$(pwd)/.node-red"
```

### 3.3. Import flow và kiểm tra

1. Mở http://127.0.0.1:1880/
2. Menu ≡ → **Import** → chọn file `node-red/flows-tat-ca.json` (đủ 3 tab). Nếu editor đã có tab trùng tên, xoá tab cũ hoặc chọn **Replace**.
3. Bấm **Deploy**.
4. Kết quả mong đợi:
   - Node “Bao xong” ở tab *Nhom 2 Lich su SQLite* báo “SQLite san sang”.
   - Các node MQTT báo **connected** (nếu mạng không chặn cổng 1883).
   - Tab Telegram: node “Xu ly lenh” báo sẵn sàng nếu đã đặt token và chat id.

Hai file lẻ `N02-Node-red/flows.json` (tab tủ mát và lịch sử) và `N02-Telegram/flows.json` dùng khi chỉ import từng phần.

Editor: http://127.0.0.1:1880/

Dashboard: http://127.0.0.1:1880/dashboard/tumat

API (trình duyệt hoặc `curl`):

```text
http://127.0.0.1:1880/api/nhom2/tumat/history?minutes=120&bucket=60
http://127.0.0.1:1880/api/nhom2/tumat/events?limit=20
```

Chi tiết biến môi trường, `settings.js` và schema SQLite: `node-red/SETTINGS-NOTES.md`.

### 3.4. Telegram

1. Mở `@BotFather`, lấy token của bot (ví dụ `@iot_tumat_bot`).
2. Đặt `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` như trong `SETTINGS-NOTES.md`.
3. Khởi động lại Node-RED (script hoặc cửa sổ mới sau `setx`).
4. Nhắn cho bot:

| Lệnh | Tác dụng |
| --- | --- |
| `/help` hoặc `/start` | Danh sách lệnh |
| `/status` | Nhiệt lõi, nhiệt cửa, cửa, cảnh báo, ngưỡng |
| `/ack` | Tắt còi (đèn đỏ vẫn sáng đến khi hết sự cố) |
| `/reset` | Cho còi kêu lại nếu sự cố còn |
| `/setnguong 6.5` | Ngưỡng quá nhiệt, 1–15 °C |
| `/setgioang 3` | Chênh lệch cửa − lõi để báo hở gioăng, 0.5–15 °C |
| `/setcua 20` | Thời gian cửa mở tối đa, 5–600 giây |
| `/setthoigian 20` | Thời gian chờ báo hở gioăng, 5–1800 giây |

Chỉ chat đã khai báo mới được ra lệnh.

Muốn thử flow khi chưa có token thật, chạy `node tools/mock-telegram.js` rồi đặt `TELEGRAM_API_BASE=http://127.0.0.1:8081` và một token giả; xem chú thích đầu file `tools/mock-telegram.js`.

## 4. Trang giám sát 3D

### 4.1. Bản trực tuyến

https://slyvie2702.github.io/smart-refrigerator-iot-project/

Trang kết nối MQTT WebSocket tới `wss://broker.emqx.io:8084/mqtt`. Khi mạch Wokwi và Node-RED đang gửi telemetry / lịch sử, trang hiển thị số liệu thật.

### 4.2. Chạy local

Windows:

```powershell
cd C:\smart-refrigerator-iot-project
npm install
npm run dev
```

Linux / macOS:

```bash
npm install
npm run dev
```

Mở http://127.0.0.1:5173. Có thể sao chép `.env.example` thành `.env` để đổi broker, topic hoặc PIN form ngưỡng (mặc định `2026`, chỉ để tránh bấm nhầm).

Bản production:

```bash
npm run build
npm run preview
```

## 5. MQTT: topic và lệnh thử

Broker: `broker.emqx.io`, cổng TCP **1883**, hoặc WebSocket TLS **8084** (`wss://broker.emqx.io:8084/mqtt`).

| Topic | Ai gửi | Nội dung |
| --- | --- | --- |
| `iot/smartfridge/esp32/telemetry` | Firmware (`source":"wokwi"`), trang 3D | Nhiệt lõi / cửa, cửa, `alarm`, `thresholds`, `cmdStatus` |
| `iot/smartfridge/esp32/control` | Telegram, dashboard, trang 3D, MQTTX | `ACK`, `RESET_ACK`, `GET`, `DEFAULTS`, hoặc JSON `SET` |
| `iot/smartfridge/nhom2/history` | Node-RED, retained, mỗi 60 s | `points[]`, `doorOpensToday`, `sealLeaksToday` |

Ví dụ MQTTX: Host `broker.emqx.io`, Port `1883` (hoặc `8084` + SSL/WebSocket). Subscribe `iot/smartfridge/#`. Publish lên `iot/smartfridge/esp32/control` nội dung `ACK` hoặc:

```json
{"cmd":"SET","tempHigh":6.5,"sealLeakSec":20}
```

Với `mosquitto_pub` / `mosquitto_sub` (nên dùng cmd.exe trên Windows khi có nhiều dấu ngoặc):

```bat
mosquitto_sub -h broker.emqx.io -t "iot/smartfridge/#" -v
mosquitto_pub -h broker.emqx.io -t iot/smartfridge/esp32/control -m "ACK"
mosquitto_pub -h broker.emqx.io -t iot/smartfridge/esp32/control -m "{\"cmd\":\"SET\",\"tempHigh\":6.5}"
mosquitto_pub -h broker.emqx.io -t iot/smartfridge/esp32/control -m "GET"
```

Linux / macOS dùng cùng lệnh. Nếu cổng 1883 bị chặn, chuyển MQTTX sang `wss://broker.emqx.io:8084/mqtt`.

## 6. Thứ tự demo khuyến nghị

1. Chạy Node-RED, import flow, Deploy, mở dashboard.
2. Bật mô phỏng Wokwi, đợi Serial báo đã kết nối MQTT; dashboard có nhiệt độ.
3. Mở trang 3D (local hoặc link GitHub Pages).
4. (Tuỳ chọn) Nhắn `/status` cho bot; thử mở cửa trên Wokwi hoặc `/setthoigian 20` rồi tăng nhiệt cửa để xem cảnh báo hở gioăng.
5. Trên dashboard, bảng sự kiện và biểu đồ cập nhật sau khi có dữ liệu vài phút (hoặc bấm inject “Moi 60 s” ở tab lịch sử).

## 7. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| `node-red` không nhận lệnh | Mở terminal mới sau khi cài. Kiểm tra `npm config get prefix` đã nằm trong PATH. |
| Node SQLite đỏ, “Could not locate the bindings file” | Trong `.node-red`: `npm rebuild sqlite3`. Nếu npm chặn script: `npm install-scripts approve sqlite3` rồi rebuild. |
| Import báo thiếu `ui-chart`, `sqlite`, `ui-table` | Chưa cài hai gói ở mục 3. Cài xong, khởi động lại Node-RED. |
| MQTT không “connected”, Wokwi không gửi được telemetry | Mạng trường / công ty hay chặn cổng **1883**. Thử mạng khác hoặc 4G. Trang 3D dùng **wss:8084**, thường không bị chặn. Firmware trong repo dùng cổng 1883; nếu bắt buộc, cần đổi `MQTT_PORT` trong `main.cpp` và cấu hình broker tương ứng (một số mạng chỉ mở 8084/8083). |
| “Token sai?” trên tab Telegram | Token sai hoặc đã thu hồi. Đặt lại `TELEGRAM_BOT_TOKEN`, mở terminal mới, chạy lại Node-RED. |
| Bot trả “chat not found” hoặc im lặng | Chưa nhắn `/start`, hoặc `TELEGRAM_CHAT_ID` không khớp chat đang dùng. |
| Dashboard / biểu đồ trống | Cần có telemetry từ Wokwi hoặc bấm inject mẫu ở tab lịch sử. Biểu đồ đầy sau vài phút. |
| Trang 3D trên máy khác không gọi được API `127.0.0.1` | Đây là hành vi đúng. Lịch sử chính đi qua topic MQTT retained `iot/smartfridge/nhom2/history`. |
| Wokwi không tìm thấy `firmware.bin` | Chưa Build PlatformIO, hoặc mở sai thư mục (phải là `esp32_firmware`). |

Token Telegram không bao giờ được dán vào `flows.json` hay commit lên git.

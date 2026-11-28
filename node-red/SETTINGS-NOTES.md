# Ghi chú cấu hình Node-RED

## Biến môi trường

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | Có, nếu dùng bot | Token lấy từ `@BotFather` cho bot `@iot_tumat_bot`. **Không** ghi token vào file flow. |
| `TELEGRAM_CHAT_ID` | Có, nếu dùng bot | Mã số chat được phép gửi lệnh (chat riêng với bot). Tin từ chat khác bị bỏ qua. |
| `TELEGRAM_API_BASE` | Không | Mặc định `https://api.telegram.org`. Chỉ đổi khi dùng `tools/mock-telegram.js` để thử local. |

Thiếu token thì node "Phat hien canh bao" báo vàng và không gọi Telegram.

Cách lấy `TELEGRAM_CHAT_ID`: mở chat với bot, gửi `/start`, rồi gọi `https://api.telegram.org/bot<TOKEN>/getUpdates` trên trình duyệt (thay `<TOKEN>` bằng token của bạn). Trường `message.chat.id` chính là chat id.

PowerShell (cửa sổ hiện tại):

```powershell
$env:TELEGRAM_BOT_TOKEN = "dán-token-vào-đây"
$env:TELEGRAM_CHAT_ID   = "dán-chat-id-vào-đây"
```

Lưu lâu dài trên Windows (`setx`); phải mở cửa sổ PowerShell mới sau khi chạy:

```powershell
setx TELEGRAM_BOT_TOKEN "dán-token-vào-đây"
setx TELEGRAM_CHAT_ID   "dán-chat-id-vào-đây"
```

Linux / macOS:

```bash
export TELEGRAM_BOT_TOKEN="dán-token-vào-đây"
export TELEGRAM_CHAT_ID="dán-chat-id-vào-đây"
```

Script `start-nodered.ps1` (và `start-nodered.sh`) sẽ hỏi token nếu chưa đặt.

Nếu token từng bị lộ (đã gửi trong file), hãy vào `@BotFather` → `/mybots` → API Token → Revoke current token, rồi dùng token mới. Chat id không đổi.

## settings.js (tuỳ chọn)

File được tạo trong thư mục userDir (ví dụ `node-red/.node-red/settings.js`) sau lần chạy đầu. Flow không bắt buộc sửa file này. Các mục hữu ích:

```js
module.exports = {
    httpNodeCors: { origin: "*", methods: "GET,POST,OPTIONS" },
    credentialSecret: "doi-chuoi-nay",
    // uiHost: "0.0.0.0",  // cho máy khác trong LAN mở dashboard
};
```

## Đường dẫn SQLite

Node `sqlitedb` dùng đường dẫn tương đối `tumat.db`, tức file nằm trong **thư mục bạn đứng khi chạy `node-red`** (khuyến nghị là `node-red/tumat.db`). Muốn để chỗ khác thì mở một node SQLite → biểu tượng bút chì cạnh Database → đổi thành đường dẫn tuyệt đối (thư mục đích phải có sẵn).

Bảng được tạo tự động khi Deploy:

```sql
telemetry(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  source TEXT NOT NULL,
  temp_core REAL, temp_door REAL, temp_delta REAL,
  door_open INTEGER, cooling INTEGER, buzzer INTEGER,
  alarm TEXT, seal_leak INTEGER, humidity REAL
);
events(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  source TEXT,
  type TEXT NOT NULL,
  detail TEXT
);
```

Các `type` thường gặp: `DOOR_OPEN`, `DOOR_CLOSE`, `ALARM_START`, `ALARM_END`, `SEAL_LEAK_START`, `SEAL_LEAK_END`, `CMD_RESULT`, `ACK`, `RESET_ACK`, `SET`. Telemetry giữ 7 ngày, events giữ 30 ngày (node "Moi gio: don du lieu cu").

## MQTT client id

Các node broker để trống Client ID, Node-RED tự sinh. Tránh dùng chung một id cố định trên broker công cộng khi nhiều máy chạy cùng lúc.

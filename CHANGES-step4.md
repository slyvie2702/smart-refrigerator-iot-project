# Bước 4 – Nâng cấp trang 3D: cảm biến nhiệt cửa, gioăng hở, lịch sử, ngưỡng

## Tính năng mới
- **Cảm biến nhiệt cửa (DS18B20 #2):** thẻ đồng hồ mới hiện nhiệt cửa, nhiệt lõi, chênh lệch Δ so với ngưỡng `sealDelta`, và bộ đếm "nghi hở" (chỉ đếm khi cửa đóng).
  Màn hình trên cánh tủ 3D có thêm dòng `CỬA +x.x°C Δ+x.x`.
- **Hiệu ứng gioăng hở (DOOR_SEAL_LEAK):** viền cam nhấp nháy quanh hai cánh, gioăng phát sáng, hạt khí ấm thoát ra ở khe cửa, kèm banner đỏ và cảnh báo trên 3D.
  Khi mới "nghi hở" (Δ đã vượt ngưỡng nhưng chưa đủ `sealLeakSec`) thì viền vàng mờ.
- **Nút "Giả lập gioăng cửa hỏng":** mô phỏng cửa đóng không kín, nhiệt cửa luôn cao hơn lõi `sealDelta + 1.5 °C`.
- **Ngưỡng & điều khiển từ xa:**
  - Hiện 4 ngưỡng đọc từ bản tin của mạch Wokwi: `tempHigh`, `sealDelta`, `doorOpenSec`, `sealLeakSec`.
  - Nút ACK và RESET_ACK gửi lên topic control.
  - Form gửi `{"cmd":"SET",...}` (chỉ gửi những ngưỡng đã thay đổi), có khoá PIN.
  - Hiện câu trả lời `cmdStatus` của mạch (`SET_OK`, `SET_ERR ...`).
- **Lịch sử 2 giờ (Node-RED SQLite):** biểu đồ đường nhiệt lõi và nhiệt cửa, cột đánh dấu phút có mở cửa, số lần mở cửa và số lần hở gioăng trong ngày.
- Biểu đồ thời gian thực có thêm đường nhiệt cửa. Các đường ngưỡng, banner và bảng logic hiển thị theo ngưỡng của mạch, không còn ghi cứng 7 °C / 15 s.

## Thay đổi MQTT
- **Tự kết nối khi tải trang** và tự kết nối lại mỗi 3 s nếu rớt mạng (trước đây phải bấm Connect và không reconnect).
- **Bỏ qua bản tin của chính mình:** trang gửi kèm `clientId`; bản tin có `clientId` trùng với trang thì không xử lý.
- Bản tin trang 3D gửi có thêm `source:"web3d"`, `clientId`, `tempCore`, `tempDoor`, `tempDelta`, `sealSuspectSec`.
  Firmware cần `tempDoor` để vẫn xét được gioăng khi trang 3D đang kết nối.
- **Đọc bản tin `source:"wokwi"`:** lấy `alarm`, `buzzer`, `alarm_acknowledged`, `thresholds`, `cmdStatus`, `sealSuspectSec`, `tempDoorSource`.
  - Khi mạch online (có bản tin trong 7 s gần nhất), còi và cảnh báo gioăng **theo mạch** (đã tính ACK).
  - Khi mạch offline, trang tự tính như firmware: quá nhiệt, hoặc cửa mở quá lâu, hoặc Δ > `sealDelta` liên tục `sealLeakSec`, có trễ 0.5 °C.
- **Bản tin retained cũ:** chỉ lấy ngưỡng, không áp nhiệt độ hay trạng thái cửa cũ vào mô phỏng.

| Topic | Chiều | Nội dung |
|---|---|---|
| `iot/smartfridge/esp32/telemetry` | sub + pub | telemetry (Wokwi `source:"wokwi"`, trang `source:"web3d"`) |
| `iot/smartfridge/esp32/control` | pub | `ACK`, `RESET_ACK`, `{"cmd":"SET","tempHigh":8,"sealDelta":2.5,"doorOpenSec":15,"sealLeakSec":120}` |
| `iot/smartfridge/nhom2/history` | sub (Node-RED publish **retained**, mỗi 60 s) | lịch sử, định dạng bên dưới |

Định dạng lịch sử. API `GET http://127.0.0.1:1880/api/nhom2/tumat/history?minutes=120&bucket=60` trả cùng định dạng và phải có `Access-Control-Allow-Origin: *`:
```json
{"generatedAt":1795211929043,"bucketSec":60,
 "points":[{"t":1795211880000,"core":4.66,"door":8.13,"open":1}],
 "doorOpensToday":12,"sealLeaksToday":1}
```
`t` là epoch ms đầu mỗi phút; `core` và `door` là trung bình °C (có thể `null`); `open` = 1 nếu trong phút đó có lúc cửa mở. Các trường khác bị bỏ qua.
Nút "Tải từ API 127.0.0.1" là phương án phụ, chỉ chạy được khi Node-RED chạy trên chính máy mở trang (Chrome/Edge/Firefox). Safari, iOS và máy khác sẽ chặn, nên khi demo hãy dùng kênh MQTT.

## PIN
Mặc định `2026`. Có thể đổi bằng biến môi trường `VITE_CONTROL_PIN` lúc build, hoặc sửa `src/config.ts`.
Lưu ý: PIN **chỉ chống bấm nhầm**. PIN nằm trong mã JS công khai, broker EMQX là public, nên ai biết topic vẫn gửi lệnh được.
Firmware vẫn tự kiểm tra giới hạn của từng ngưỡng.

## File
- Mới: `src/config.ts` (topic, PIN, ngưỡng mặc định, giới hạn), `src/components/DoorTempGauge.tsx`, `src/components/ThresholdPanel.tsx`, `src/components/HistoryPanel.tsx`.
- Sửa: `src/App.tsx` (store, logic gioăng, MQTT, hiệu ứng 3D, gắn các component), `src/types/iot.ts` (kiểu và hàm đọc payload lịch sử), `src/vite-env.d.ts`, `.env.example`.

## Chạy thử trên máy
```
npm ci
npm run dev        # http://localhost:5173
npm run build      # kiểm tra kiểu và build ra dist/
```

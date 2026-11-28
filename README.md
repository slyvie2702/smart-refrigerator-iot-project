# Tủ mát thông minh giám sát nhiệt độ và cửa mở

Đồ án môn Internet of Things, nhóm N02, Trường Đại học Công Thương TP.HCM.
Đề tài 50. Giảng viên hướng dẫn: ThS. Võ Hoàng Hải.

Hệ thống dùng ESP32 và hai cảm biến DS18B20 (nhiệt lõi, nhiệt cửa) để phát hiện cửa mở quá lâu và hở gioăng. Dữ liệu đi qua MQTT tới Node-RED (lưu SQLite, dashboard, bot Telegram hai chiều) và trang giám sát 3D.

Trang 3D: https://slyvie2702.github.io/smart-refrigerator-iot-project/

Broker mặc định: `broker.emqx.io`

- `iot/smartfridge/esp32/telemetry`
- `iot/smartfridge/esp32/control`
- `iot/smartfridge/nhom2/history`

## Cấu trúc thư mục

- `esp32_firmware/` – firmware ESP32 (PlatformIO, sơ đồ Wokwi)
- `node-red/` – flow Node-RED, script khởi chạy, ghi chú cấu hình
- `src/` – mã nguồn trang giám sát 3D (React, Vite, Three.js)
- `docs/BaoCao-IoT-N02.docx` – báo cáo đồ án
- `HUONG-DAN-CHAY.md` – hướng dẫn cài đặt và chạy trên máy khác

## Chạy trang 3D trên máy

Cần Node.js 18 trở lên.

```bash
npm install
npm run dev
```

Mở địa chỉ in ra trong terminal (mặc định http://127.0.0.1:5173). Có thể sao chép `.env.example` thành `.env` nếu muốn đổi broker hoặc topic.

Phần firmware, Node-RED và Telegram xem trong `HUONG-DAN-CHAY.md`.

Token Telegram chỉ đặt bằng biến môi trường `TELEGRAM_BOT_TOKEN`, không ghi trong mã nguồn hay trong flow.

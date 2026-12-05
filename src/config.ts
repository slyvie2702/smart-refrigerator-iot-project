// Cấu hình chung cho trang 3D (có thể ghi đè bằng biến môi trường VITE_* lúc build)
const env = import.meta.env;

export const MQTT_BROKER_URL: string = env.VITE_MQTT_BROKER_URL || 'wss://broker.emqx.io:8084/mqtt';
export const MQTT_TOPIC_TELEMETRY: string = env.VITE_MQTT_TOPIC_SUB || 'iot/smartfridge/esp32/telemetry';
export const MQTT_TOPIC_CONTROL: string = env.VITE_MQTT_TOPIC_PUB || 'iot/smartfridge/esp32/control';
// Node-RED publish lịch sử (retained) lên topic này mỗi 60 s
export const MQTT_TOPIC_HISTORY: string = env.VITE_MQTT_TOPIC_HISTORY || 'iot/smartfridge/nhom2/history';
// Phương án phụ: gọi thẳng API Node-RED chạy trên máy (cần CORS; Safari/iOS sẽ chặn)
export const HISTORY_HTTP_URL: string =
  env.VITE_HISTORY_URL || 'http://127.0.0.1:1880/api/nhom2/tumat/history?minutes=120&bucket=60';

// PIN cho form đổi ngưỡng. CHỈ là bảo vệ "chống bấm nhầm": PIN nằm trong mã JS công khai
// và broker EMQX là public, ai biết topic vẫn gửi lệnh được.
export const CONTROL_PIN: string = env.VITE_CONTROL_PIN || '2026';

// Tên thiết bị trang 3D (firmware + Node-RED dùng để phân biệt với Wokwi)
export const WEB_DEVICE_ID = 'ESP32-SmartFridge-01';
export const WEB_SOURCE = 'web3d';

// Bản tin Wokwi cũ hơn mức này thì coi như mạch không còn online
export const WOKWI_FRESH_MS = 7000;

export const AMBIENT_TEMP_C = 26.5;

export interface Thresholds {
  tempHigh: number;
  sealDelta: number;
  doorOpenSec: number;
  sealLeakSec: number;
}

// Giá trị mặc định tối ưu cho demo 3D + Node-RED (có thể đổi bằng lệnh SET / Telegram)
export const DEFAULT_THRESHOLDS: Thresholds = {
  tempHigh: 7,
  sealDelta: 3,
  doorOpenSec: 15,
  sealLeakSec: 20
};

// Giới hạn khớp firmware (TEMP_HIGH_MIN/MAX, SEAL_DELTA_MIN/MAX, DOOR_OPEN_SEC_MIN/MAX, SEAL_LEAK_SEC_MIN/MAX)
export const THRESHOLD_LIMITS = {
  tempHigh: { min: 1, max: 15, step: 0.5 },
  sealDelta: { min: 0.5, max: 15, step: 0.5 },
  doorOpenSec: { min: 5, max: 600, step: 1 },
  sealLeakSec: { min: 5, max: 1800, step: 1 }
} as const;

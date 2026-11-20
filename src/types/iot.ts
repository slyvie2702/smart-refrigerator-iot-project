export type ThermalZone = 'FREEZE_STOP' | 'OPTIMAL_COOL' | 'HIGH_TEMP_ALARM';

export interface TelemetryPoint {
  time: string;
  temperature: number;
  humidity: number;
  coolingNum: number;
  buzzerNum: number;
  zone: ThermalZone;
}

export interface MqttLogMessage {
  id: string;
  time: string;
  dir: 'RX' | 'TX' | 'SYS';
  topic: string;
  payload: string;
}

export type CameraPreset = 'overview' | 'display' | 'interior' | 'angled';

// ---- Bước 4: lịch sử từ Node-RED (topic iot/smartfridge/nhom2/history, retained) ----
export interface HistoryPoint {
  t: number; // epoch ms (đầu bucket)
  core: number | null; // nhiệt lõi trung bình (°C)
  door: number | null; // nhiệt cửa trung bình (°C)
  open: number; // 1 nếu trong bucket có lúc cửa mở
}

export interface HistoryPayload {
  generatedAt: number;
  bucketSec: number;
  points: HistoryPoint[];
  doorOpensToday?: number;
  sealLeaksToday?: number;
}

export type HistorySource = 'mqtt' | 'http';

// Chuẩn hoá payload lịch sử (chấp nhận cả số dạng chuỗi), trả null nếu sai định dạng
export function parseHistoryPayload(raw: unknown): HistoryPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.points)) return null;
  const num = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const points: HistoryPoint[] = [];
  for (const p of obj.points as unknown[]) {
    if (!p || typeof p !== 'object') continue;
    const r = p as Record<string, unknown>;
    const t = num(r.t);
    if (t === null) continue;
    points.push({ t, core: num(r.core), door: num(r.door), open: num(r.open) ? 1 : 0 });
  }
  points.sort((a, b) => a.t - b.t);
  return {
    generatedAt: num(obj.generatedAt) ?? Date.now(),
    bucketSec: num(obj.bucketSec) ?? 60,
    points,
    doorOpensToday: num(obj.doorOpensToday) ?? undefined,
    sealLeaksToday: num(obj.sealLeaksToday) ?? undefined
  };
}

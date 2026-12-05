import { create } from 'zustand';
import {
  AMBIENT_TEMP_C,
  DEFAULT_THRESHOLDS,
  MQTT_BROKER_URL,
  MQTT_TOPIC_CONTROL,
  MQTT_TOPIC_HISTORY,
  MQTT_TOPIC_TELEMETRY,
  THRESHOLD_LIMITS,
  Thresholds,
  WOKWI_FRESH_MS
} from '../config';
import { HistoryPayload, HistorySource } from '../types/iot';

// ============================================================================
// 1. TYPES & IOT CONTROL LOGIC
// ============================================================================

export interface TelemetryPoint {
  time: string;
  temperature: number;
  tempDoor: number;
  humidity: number;
  coolingNum: number;
  buzzerNum: number;
  zone: 'FREEZE_STOP' | 'OPTIMAL_COOL' | 'HIGH_TEMP_ALARM';
}

export interface MqttLogMessage {
  id: string;
  time: string;
  dir: 'RX' | 'TX' | 'SYS';
  topic: string;
  payload: string;
}

export type CameraPreset = 'overview' | 'display' | 'interior' | 'angled' | 'sensors';

/**
 * CORE IoT CONTROL LOGIC (ngưỡng cao lấy từ firmware, mặc định 7°C):
 * - T <= 0°C              -> Cooling: OFF | Buzzer: OFF
 * - 0°C < T <= tempHigh   -> Cooling: ON  | Buzzer: OFF
 * - T > tempHigh          -> Cooling: ON  | Buzzer: ON  (HIGH TEMPERATURE – COOLING INEFFECTIVE)
 */
export function computeIoTState(temp: number, tempHigh: number = DEFAULT_THRESHOLDS.tempHigh): {
  cooling: boolean;
  buzzer: boolean;
  zone: 'FREEZE_STOP' | 'OPTIMAL_COOL' | 'HIGH_TEMP_ALARM';
  statusLabel: string;
} {
  const t = Number(temp.toFixed(2));
  const hi = Number(tempHigh.toFixed(1));
  if (t <= 0) {
    return {
      cooling: false,
      buzzer: false,
      zone: 'FREEZE_STOP',
      statusLabel: 'TARGET REACHED (T ≤ 0°C) – COOLING STANDBY'
    };
  } else if (t <= hi) {
    return {
      cooling: true,
      buzzer: false,
      zone: 'OPTIMAL_COOL',
      statusLabel: `NORMAL COOLING ACTIVE (0°C < T ≤ ${hi}°C)`
    };
  } else {
    // T > tempHigh: Cooling MUST remain ON while Buzzer turns ON
    return {
      cooling: true,
      buzzer: true,
      zone: 'HIGH_TEMP_ALARM',
      statusLabel: 'HIGH TEMPERATURE – COOLING INEFFECTIVE'
    };
  }
}

export function computeAlarmCode(
  temp: number,
  tempHigh: number,
  doorTimeout: boolean,
  sealLeak: boolean
): 'NONE' | 'COOLING_INEFFECTIVE' | 'DOOR_OPEN_TOO_LONG' | 'DOOR_SEAL_LEAK' {
  if (Number(temp.toFixed(2)) > Number(tempHigh.toFixed(1))) {
    return 'COOLING_INEFFECTIVE';
  }
  if (doorTimeout) {
    return 'DOOR_OPEN_TOO_LONG';
  }
  if (sealLeak) {
    return 'DOOR_SEAL_LEAK';
  }
  return 'NONE';
}

// Trạng thái mạch Wokwi nhận được qua MQTT (source:"wokwi")
export interface WokwiLink {
  at: number;
  alarm: string;
  buzzer: boolean;
  acked: boolean;
  sealSuspectSec: number;
  tempDoorSource: string;
  dataSource: string;
}

export interface CmdStatus {
  text: string;
  at: number;
}

export const isWokwiFresh = (link: WokwiLink | null): link is WokwiLink =>
  Boolean(link) && Date.now() - (link as WokwiLink).at < WOKWI_FRESH_MS;

// ============================================================================
// 2. ZUSTAND STATE STORE
// ============================================================================

interface SmartFridgeStore {
  temperature: number;
  tempDoor: number;
  humidity: number;
  ambientTemp: number;
  doorLeftOpen: boolean;
  doorRightOpen: boolean;
  doorOpenSeconds: number;
  doorTimeoutAlarm: boolean;
  cooling: boolean;
  buzzer: boolean;
  alarmCode: 'NONE' | 'COOLING_INEFFECTIVE' | 'DOOR_OPEN_TOO_LONG' | 'DOOR_SEAL_LEAK';
  alarmAcked: boolean;
  pendingCmdStatus: string;
  zone: 'FREEZE_STOP' | 'OPTIMAL_COOL' | 'HIGH_TEMP_ALARM';
  statusLabel: string;
  thresholds: Thresholds;
  thresholdsFrom: 'default' | 'wokwi' | 'local';
  thresholdsAt: number;
  sealFaultSim: boolean;
  sealSuspectSec: number;
  sealLeakLocal: boolean;
  sealLeak: boolean;
  wokwiLink: WokwiLink | null;
  cmdStatus: CmdStatus | null;
  remoteHistory: HistoryPayload | null;
  historySource: HistorySource | null;
  historyAt: number;
  audioAllowed: boolean;
  autoPhysics: boolean;
  faultSimulation: boolean;
  cameraPreset: CameraPreset;
  focusTrigger: number;
  mqttStatus: 'SIMULATED' | 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  mqttBrokerUrl: string;
  mqttTopicSub: string;
  mqttTopicPub: string;
  mqttTopicHistory: string;
  mqttClientId: string;
  lastLocalEditAt: number;
  localControlVersion: number;
  localDoorVersion: number;
  history: TelemetryPoint[];
  mqttLogs: MqttLogMessage[];
  setTemperature: (temp: number, fromRemote?: boolean) => void;
  setTempDoor: (temp: number) => void;
  setHumidity: (hum: number, fromRemote?: boolean) => void;
  toggleLeftDoor: () => void;
  toggleRightDoor: () => void;
  setDoors: (left: boolean, right: boolean, fromRemote?: boolean) => void;
  tickDoorTimer: () => void;
  triggerDoorTimeoutTest: () => void;
  setSealFaultSim: (enabled: boolean) => void;
  applyWokwiTelemetry: (data: Record<string, unknown>, retained: boolean) => void;
  applyControlCommand: (raw: string) => boolean;
  clearPendingCmdStatus: () => void;
  setRemoteHistory: (payload: HistoryPayload, source: HistorySource) => void;
  setAudioAllowed: (allowed: boolean) => void;
  setAutoPhysics: (enabled: boolean) => void;
  setFaultSimulation: (enabled: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  triggerFocus: () => void;
  setMqttConfig: (brokerUrl: string, topicSub: string, topicPub: string) => void;
  setMqttStatus: (status: 'SIMULATED' | 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR') => void;
  appendHistorySample: (temp?: number, hum?: number) => void;
  addMqttLog: (dir: 'RX' | 'TX' | 'SYS', topic: string, payload: string) => void;
  clearMqttLogs: () => void;
}

const initialTemp = 4.2;
const initialEval = computeIoTState(initialTemp);

const generateInitialHistory = (): TelemetryPoint[] => {
  const now = Date.now();
  const samples: TelemetryPoint[] = [];
  const baseTemps = [3.6, 3.8, 4.0, 4.1, 4.3, 4.5, 4.4, 4.2, 4.0, 3.9, 4.1, 4.2, 4.3, 4.1, 4.2];
  for (let i = 0; i < baseTemps.length; i++) {
    const t = baseTemps[i];
    const st = computeIoTState(t);
    const ts = new Date(now - (baseTemps.length - 1 - i) * 2000);
    samples.push({
      time: ts.toLocaleTimeString('vi-VN', { hour12: false }),
      temperature: t,
      tempDoor: Number((t + 0.8).toFixed(1)),
      humidity: 62 + (i % 3),
      coolingNum: st.cooling ? 1 : 0,
      buzzerNum: st.buzzer ? 1 : 0,
      zone: st.zone
    });
  }
  return samples;
};

type FridgeState = SmartFridgeStore;

// Buzzer hiệu lực: khi mạch Wokwi đang online thì nghe theo mạch (đã tính ACK),
// ngược lại tính trực tiếp tại giả lập 3D (có hỗ trợ ACK / RESET_ACK).
const effectiveBuzzer = (
  s: FridgeState,
  temp: number,
  doorTimeout: boolean,
  sealLeak: boolean,
  ackedOverride?: boolean
): boolean => {
  if (isWokwiFresh(s.wokwiLink)) return s.wokwiLink.buzzer;
  const acked = ackedOverride !== undefined ? ackedOverride : s.alarmAcked;
  const raw = computeIoTState(temp, s.thresholds.tempHigh).buzzer || doorTimeout || sealLeak;
  return raw && !acked;
};

const resolveAlarmAck = (
  prevAlarm: string,
  prevAcked: boolean,
  nextAlarm: 'NONE' | 'COOLING_INEFFECTIVE' | 'DOOR_OPEN_TOO_LONG' | 'DOOR_SEAL_LEAK'
): boolean => {
  if (nextAlarm === 'NONE' || nextAlarm !== prevAlarm) return false;
  return prevAcked;
};

const effectiveSealLeak = (s: FridgeState, sealLeakLocal: boolean): boolean => {
  if (isWokwiFresh(s.wokwiLink)) return s.wokwiLink.alarm === 'DOOR_SEAL_LEAK';
  return sealLeakLocal;
};

const SEAL_HYST_C = 0.5; // giống firmware

const numOr = (v: unknown, fallback: number): number => {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export const useFridgeStore = create<SmartFridgeStore>((set, get) => ({
  temperature: initialTemp,
  tempDoor: Number((initialTemp + 0.8).toFixed(1)),
  humidity: 63,
  ambientTemp: AMBIENT_TEMP_C,
  doorLeftOpen: false,
  doorRightOpen: false,
  doorOpenSeconds: 0,
  doorTimeoutAlarm: false,
  cooling: initialEval.cooling,
  buzzer: initialEval.buzzer,
  alarmCode: 'NONE',
  alarmAcked: false,
  pendingCmdStatus: '',
  zone: initialEval.zone,
  statusLabel: initialEval.statusLabel,
  thresholds: { ...DEFAULT_THRESHOLDS },
  thresholdsFrom: 'default',
  thresholdsAt: 0,
  sealFaultSim: false,
  sealSuspectSec: 0,
  sealLeakLocal: false,
  sealLeak: false,
  wokwiLink: null,
  cmdStatus: null,
  remoteHistory: null,
  historySource: null,
  historyAt: 0,
  audioAllowed: false,
  autoPhysics: false,
  faultSimulation: false,
  cameraPreset: 'overview',
  focusTrigger: 0,
  mqttStatus: 'CONNECTING',
  mqttBrokerUrl: MQTT_BROKER_URL,
  mqttTopicSub: MQTT_TOPIC_TELEMETRY,
  mqttTopicPub: MQTT_TOPIC_CONTROL,
  mqttTopicHistory: MQTT_TOPIC_HISTORY,
  mqttClientId: `web_sim_${Math.random().toString(16).slice(2, 10)}`,
  lastLocalEditAt: 0,
  localControlVersion: 0,
  localDoorVersion: 0,
  history: generateInitialHistory(),
  mqttLogs: [
    {
      id: 'init-1',
      time: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
      dir: 'SYS',
      topic: 'system/init',
      payload: 'Khởi tạo trang 3D – tự động kết nối MQTT broker khi tải trang.'
    }
  ],

  setTemperature: (temp: number, fromRemote: boolean = false) => {
    const clamped = Math.max(-8, Math.min(18, Number(temp.toFixed(1))));
    set((s) => {
      const st = computeIoTState(clamped, s.thresholds.tempHigh);
      const alarmCode = computeAlarmCode(clamped, s.thresholds.tempHigh, s.doorTimeoutAlarm, s.sealLeak);
      const alarmAcked = resolveAlarmAck(s.alarmCode, s.alarmAcked, alarmCode);
      return {
        temperature: clamped,
        cooling: st.cooling,
        alarmCode,
        alarmAcked,
        buzzer: effectiveBuzzer(s, clamped, s.doorTimeoutAlarm, s.sealLeak, alarmAcked),
        zone: st.zone,
        statusLabel: st.statusLabel,
        ...(fromRemote
          ? {}
          : {
              lastLocalEditAt: Date.now(),
              localControlVersion: s.localControlVersion + 1
            })
      };
    });
  },

  setTempDoor: (temp: number) => {
    const clamped = Math.max(-10, Math.min(40, Number(temp.toFixed(1))));
    set({ tempDoor: clamped });
  },

  setHumidity: (hum: number, fromRemote: boolean = false) => {
    const clamped = Math.max(25, Math.min(95, Math.round(hum)));
    set((s) => ({
      humidity: clamped,
      ...(fromRemote
        ? {}
        : {
            lastLocalEditAt: Date.now(),
            localControlVersion: s.localControlVersion + 1
          })
    }));
  },

  toggleLeftDoor: () => get().setDoors(!get().doorLeftOpen, get().doorRightOpen),

  toggleRightDoor: () => get().setDoors(get().doorLeftOpen, !get().doorRightOpen),

  setDoors: (left: boolean, right: boolean, fromRemote: boolean = false) =>
    set((s) => {
      const anyOpen = left || right;
      const doorTimeout = anyOpen ? s.doorTimeoutAlarm : false;
      // Mở cửa thì không còn xét "gioăng hở" (chỉ xét khi cửa đóng)
      const sealLeakLocal = anyOpen ? false : s.sealLeakLocal;
      const sealLeak = effectiveSealLeak(s, sealLeakLocal);
      const alarmCode = computeAlarmCode(s.temperature, s.thresholds.tempHigh, doorTimeout, sealLeak);
      const alarmAcked = resolveAlarmAck(s.alarmCode, s.alarmAcked, alarmCode);
      return {
        doorLeftOpen: left,
        doorRightOpen: right,
        doorOpenSeconds: anyOpen ? s.doorOpenSeconds : 0,
        doorTimeoutAlarm: doorTimeout,
        sealSuspectSec: anyOpen ? 0 : s.sealSuspectSec,
        sealLeakLocal,
        sealLeak,
        alarmCode,
        alarmAcked,
        buzzer: effectiveBuzzer(s, s.temperature, doorTimeout, sealLeak, alarmAcked),
        ...(fromRemote
          ? {}
          : {
              lastLocalEditAt: Date.now(),
              localControlVersion: s.localControlVersion + 1,
              localDoorVersion: s.localDoorVersion + 1
            })
      };
    }),

  // Chạy mỗi giây: đếm thời gian mở cửa + phát hiện gioăng hở (giống firmware)
  tickDoorTimer: () =>
    set((s) => {
      const anyOpen = s.doorLeftOpen || s.doorRightOpen;
      const th = s.thresholds;
      const doorOpenSeconds = anyOpen ? s.doorOpenSeconds + 1 : 0;
      const doorTimeoutAlarm = anyOpen && doorOpenSeconds > th.doorOpenSec;

      const delta = s.tempDoor - s.temperature;
      const limit = s.sealLeakLocal ? th.sealDelta - SEAL_HYST_C : th.sealDelta;
      const suspect = !anyOpen && delta > limit;
      const sealSuspectSec = suspect ? s.sealSuspectSec + 1 : 0;
      const sealLeakLocal = suspect && sealSuspectSec >= th.sealLeakSec;
      const sealLeak = effectiveSealLeak(s, sealLeakLocal);
      const alarmCode = computeAlarmCode(s.temperature, th.tempHigh, doorTimeoutAlarm, sealLeak);
      const alarmAcked = resolveAlarmAck(s.alarmCode, s.alarmAcked, alarmCode);
      const buzzer = effectiveBuzzer(s, s.temperature, doorTimeoutAlarm, sealLeak, alarmAcked);

      if (
        doorOpenSeconds === s.doorOpenSeconds &&
        doorTimeoutAlarm === s.doorTimeoutAlarm &&
        sealSuspectSec === s.sealSuspectSec &&
        sealLeakLocal === s.sealLeakLocal &&
        sealLeak === s.sealLeak &&
        alarmCode === s.alarmCode &&
        alarmAcked === s.alarmAcked &&
        buzzer === s.buzzer
      ) {
        return {};
      }
      return { doorOpenSeconds, doorTimeoutAlarm, sealSuspectSec, sealLeakLocal, sealLeak, alarmCode, alarmAcked, buzzer };
    }),

  triggerDoorTimeoutTest: () =>
    set((s) => {
      const tempEval = computeIoTState(s.temperature, s.thresholds.tempHigh);
      const alarmCode = computeAlarmCode(s.temperature, s.thresholds.tempHigh, true, s.sealLeak);
      return {
        doorLeftOpen: true,
        doorOpenSeconds: s.thresholds.doorOpenSec + 1,
        doorTimeoutAlarm: true,
        alarmCode,
        alarmAcked: false,
        buzzer: true,
        cooling: tempEval.cooling,
        lastLocalEditAt: Date.now(),
        localControlVersion: s.localControlVersion + 1,
        localDoorVersion: s.localDoorVersion + 1
      };
    }),

  setSealFaultSim: (sealFaultSim: boolean) =>
    set((s) => ({
      sealFaultSim,
      // Bật giả lập gioăng hỏng thì tự đóng cửa để thấy hiệu ứng
      ...(sealFaultSim ? { doorLeftOpen: false, doorRightOpen: false, doorOpenSeconds: 0, doorTimeoutAlarm: false } : {}),
      sealSuspectSec: sealFaultSim ? s.sealSuspectSec : 0,
      lastLocalEditAt: Date.now(),
      localControlVersion: s.localControlVersion + 1,
      localDoorVersion: sealFaultSim ? s.localDoorVersion + 1 : s.localDoorVersion
    })),

  // Đọc alarm / thresholds / cmdStatus từ bản tin của mạch Wokwi
  applyWokwiTelemetry: (data: Record<string, unknown>, retained: boolean) =>
    set((s) => {
      const patch: Partial<FridgeState> = {};
      const thRaw = data.thresholds;
      if (thRaw && typeof thRaw === 'object' && (!retained || s.thresholdsFrom === 'default')) {
        const r = thRaw as Record<string, unknown>;
        patch.thresholds = {
          tempHigh: numOr(r.tempHigh, s.thresholds.tempHigh),
          sealDelta: numOr(r.sealDelta, s.thresholds.sealDelta),
          doorOpenSec: numOr(r.doorOpenSec, s.thresholds.doorOpenSec),
          sealLeakSec: numOr(r.sealLeakSec, s.thresholds.sealLeakSec)
        };
        patch.thresholdsFrom = 'wokwi';
        patch.thresholdsAt = Date.now();
      }
      if (!retained && typeof data.cmdStatus === 'string' && data.cmdStatus.trim() !== '') {
        patch.cmdStatus = { text: data.cmdStatus.trim(), at: Date.now() };
      }
      if (!retained) {
        patch.wokwiLink = {
          at: Date.now(),
          alarm: typeof data.alarm === 'string' ? data.alarm : 'NONE',
          buzzer: data.buzzer === 'ON' || data.buzzer === true,
          acked: data.alarm_acknowledged === true,
          sealSuspectSec: numOr(data.sealSuspectSec, 0),
          tempDoorSource: typeof data.tempDoorSource === 'string' ? data.tempDoorSource : 'none',
          dataSource: typeof data.dataSource === 'string' ? data.dataSource : 'wokwi'
        };
      }
      const next = { ...s, ...patch } as FridgeState;
      const sealLeak = effectiveSealLeak(next, next.sealLeakLocal);
      const st = computeIoTState(next.temperature, next.thresholds.tempHigh);
      return {
        ...patch,
        sealLeak,
        cooling: st.cooling,
        zone: st.zone,
        statusLabel: st.statusLabel,
        buzzer: effectiveBuzzer(next, next.temperature, next.doorTimeoutAlarm, sealLeak)
      };
    }),

  // Xử lý lệnh điều khiển từ xa trên topic control (ACK, RESET_ACK, DEFAULTS, JSON SET)
  // giúp giả lập 3D hoạt động trực tiếp với Node-RED & Telegram không cần Wokwi.
  applyControlCommand: (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) return false;
    const now = Date.now();

    const applyCmdState = (
      s: FridgeState,
      nextThresholds: Thresholds,
      nextAcked: boolean,
      statusText: string,
      thresholdsUpdated: boolean
    ): Partial<FridgeState> => {
      const anyOpen = s.doorLeftOpen || s.doorRightOpen;
      const doorTimeoutAlarm = anyOpen && s.doorOpenSeconds > nextThresholds.doorOpenSec;
      const delta = s.tempDoor - s.temperature;
      const limit = s.sealLeakLocal ? nextThresholds.sealDelta - SEAL_HYST_C : nextThresholds.sealDelta;
      const suspect = !anyOpen && delta > limit;
      const sealLeakLocal = suspect && s.sealSuspectSec >= nextThresholds.sealLeakSec;
      const sealLeak = effectiveSealLeak(s, sealLeakLocal);
      const st = computeIoTState(s.temperature, nextThresholds.tempHigh);
      const alarmCode = computeAlarmCode(s.temperature, nextThresholds.tempHigh, doorTimeoutAlarm, sealLeak);
      const alarmAcked = alarmCode === 'NONE' ? false : nextAcked;
      const buzzer = (st.buzzer || doorTimeoutAlarm || sealLeak) && !alarmAcked;
      return {
        thresholds: nextThresholds,
        ...(thresholdsUpdated ? { thresholdsFrom: 'local' as const, thresholdsAt: now } : {}),
        doorTimeoutAlarm,
        sealLeakLocal,
        sealLeak,
        cooling: st.cooling,
        zone: st.zone,
        statusLabel: st.statusLabel,
        alarmCode,
        alarmAcked,
        buzzer,
        cmdStatus: { text: statusText, at: now },
        pendingCmdStatus: statusText
      };
    };

    const upper = trimmed.toUpperCase();
    if (upper === 'ACK') {
      set((s) => applyCmdState(s, s.thresholds, true, 'ACK_OK', false));
      return true;
    }
    if (upper === 'RESET_ACK') {
      set((s) => applyCmdState(s, s.thresholds, false, 'RESET_ACK_OK', false));
      return true;
    }
    if (upper === 'DEFAULTS') {
      set((s) => applyCmdState(s, { ...DEFAULT_THRESHOLDS }, s.alarmAcked, 'DEFAULTS_OK', true));
      return true;
    }
    if (upper === 'GET') {
      return true;
    }

    if (trimmed.startsWith('{')) {
      let obj: Record<string, unknown> | null = null;
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          obj = parsed as Record<string, unknown>;
        }
      } catch {
        return false;
      }
      if (!obj) return false;
      const cmd = String(obj.cmd || obj.command || '').trim().toUpperCase();
      if (cmd === 'ACK') {
        set((s) => applyCmdState(s, s.thresholds, true, 'ACK_OK', false));
        return true;
      }
      if (cmd === 'RESET_ACK') {
        set((s) => applyCmdState(s, s.thresholds, false, 'RESET_ACK_OK', false));
        return true;
      }
      if (cmd === 'DEFAULTS') {
        set((s) => applyCmdState(s, { ...DEFAULT_THRESHOLDS }, s.alarmAcked, 'DEFAULTS_OK', true));
        return true;
      }
      if (cmd === 'SET') {
        let handled = true;
        set((s) => {
          const next: Thresholds = { ...s.thresholds };
          let changed = 0;
          const fields: (keyof Thresholds)[] = ['tempHigh', 'sealDelta', 'doorOpenSec', 'sealLeakSec'];
          for (const key of fields) {
            if (obj![key] === undefined || obj![key] === null) continue;
            const v = Number(obj![key]);
            const lim = THRESHOLD_LIMITS[key];
            if (!Number.isFinite(v) || v < lim.min || v > lim.max) {
              const errText = `SET_ERR ${key} ${lim.min}..${lim.max}`;
              return { cmdStatus: { text: errText, at: now }, pendingCmdStatus: errText };
            }
            const isInt = key === 'doorOpenSec' || key === 'sealLeakSec';
            next[key] = isInt ? Math.round(v) : Math.round(v * 10) / 10;
            changed += 1;
          }
          if (changed === 0) {
            const errText = 'SET_ERR no field';
            return { cmdStatus: { text: errText, at: now }, pendingCmdStatus: errText };
          }
          return applyCmdState(s, next, s.alarmAcked, 'SET_OK', true);
        });
        return handled;
      }
    }
    return false;
  },

  clearPendingCmdStatus: () => set({ pendingCmdStatus: '' }),

  setRemoteHistory: (remoteHistory: HistoryPayload, historySource: HistorySource) =>
    set({ remoteHistory, historySource, historyAt: Date.now() }),

  setAudioAllowed: (audioAllowed: boolean) => set({ audioAllowed }),
  setAutoPhysics: (autoPhysics: boolean) => set({ autoPhysics }),
  setFaultSimulation: (faultSimulation: boolean) =>
    set((s) => ({
      faultSimulation,
      autoPhysics: faultSimulation ? true : s.autoPhysics
    })),

  setCameraPreset: (cameraPreset: CameraPreset) =>
    set((s) => ({
      cameraPreset,
      focusTrigger: s.focusTrigger + 1
    })),

  triggerFocus: () =>
    set((s) => ({
      focusTrigger: s.focusTrigger + 1
    })),

  setMqttConfig: (mqttBrokerUrl, mqttTopicSub, mqttTopicPub) =>
    set({ mqttBrokerUrl, mqttTopicSub, mqttTopicPub }),

  setMqttStatus: (mqttStatus) => set({ mqttStatus }),

  appendHistorySample: (overrideTemp?: number, overrideHum?: number) => {
    const state = get();
    const t = overrideTemp !== undefined ? overrideTemp : state.temperature;
    const h = overrideHum !== undefined ? overrideHum : state.humidity;
    const st = computeIoTState(t, state.thresholds.tempHigh);
    const point: TelemetryPoint = {
      time: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
      temperature: Number(t.toFixed(1)),
      tempDoor: Number(state.tempDoor.toFixed(1)),
      humidity: Math.round(h),
      coolingNum: st.cooling ? 1 : 0,
      buzzerNum: state.buzzer ? 1 : 0,
      zone: st.zone
    };
    set({
      history: [...state.history.slice(-29), point]
    });
  },

  addMqttLog: (dir, topic, payload) =>
    set((s) => ({
      mqttLogs: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
          dir,
          topic,
          payload
        },
        ...s.mqttLogs.slice(0, 34)
      ]
    })),

  clearMqttLogs: () => set({ mqttLogs: [] })
}));

import React, { useEffect, useState } from 'react';
import { BellOff, KeyRound, Lock, RotateCcw, Send, SlidersHorizontal, Unlock } from 'lucide-react';
import { CONTROL_PIN, THRESHOLD_LIMITS, Thresholds } from '../config';

interface CmdStatus {
  text: string;
  at: number;
}

interface ThresholdPanelProps {
  thresholds: Thresholds;
  thresholdsFrom: 'default' | 'wokwi' | 'local';
  thresholdsAt: number;
  cmdStatus: CmdStatus | null;
  mqttConnected: boolean;
  wokwiOnline: boolean;
  controlTopic: string;
  onSend: (payload: string) => boolean;
}

type FieldKey = keyof Thresholds;

const FIELDS: { key: FieldKey; label: string; unit: string }[] = [
  { key: 'tempHigh', label: 'Ngưỡng quá nhiệt', unit: '°C' },
  { key: 'sealDelta', label: 'Δ gioăng hở', unit: '°C' },
  { key: 'doorOpenSec', label: 'Cửa mở tối đa', unit: 's' },
  { key: 'sealLeakSec', label: 'Thời gian xác nhận hở', unit: 's' }
];

const PIN_SESSION_KEY = 'fridge3d-control-pin-ok';

const timeStr = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour12: false });

const ThresholdPanel: React.FC<ThresholdPanelProps> = ({
  thresholds,
  thresholdsFrom,
  thresholdsAt,
  cmdStatus,
  mqttConnected,
  wokwiOnline,
  controlTopic,
  onSend
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(PIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [form, setForm] = useState<Record<FieldKey, string>>(() => ({
    tempHigh: String(thresholds.tempHigh),
    sealDelta: String(thresholds.sealDelta),
    doorOpenSec: String(thresholds.doorOpenSec),
    sealLeakSec: String(thresholds.sealLeakSec)
  }));
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSent, setLastSent] = useState<{ text: string; at: number } | null>(null);

  // Khi firmware báo ngưỡng mới mà người dùng chưa sửa form thì cập nhật form theo
  useEffect(() => {
    if (dirty) return;
    setForm({
      tempHigh: String(thresholds.tempHigh),
      sealDelta: String(thresholds.sealDelta),
      doorOpenSec: String(thresholds.doorOpenSec),
      sealLeakSec: String(thresholds.sealLeakSec)
    });
  }, [thresholds, dirty]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === CONTROL_PIN) {
      setUnlocked(true);
      setPinError(false);
      setPinInput('');
      try {
        sessionStorage.setItem(PIN_SESSION_KEY, '1');
      } catch {
        // ignore
      }
    } else {
      setPinError(true);
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    try {
      sessionStorage.removeItem(PIN_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const send = (payload: string) => {
    const ok = onSend(payload);
    setLastSent({ text: ok ? payload : `KHÔNG GỬI ĐƯỢC (chưa kết nối): ${payload}`, at: Date.now() });
    return ok;
  };

  const handleSet = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd: Record<string, number | string> = { cmd: 'SET' };
    for (const f of FIELDS) {
      const lim = THRESHOLD_LIMITS[f.key];
      const v = Number(form[f.key]);
      if (!Number.isFinite(v) || v < lim.min || v > lim.max) {
        setFormError(`${f.label} phải trong khoảng ${lim.min}..${lim.max}${f.unit}`);
        return;
      }
      const isInt = f.key === 'doorOpenSec' || f.key === 'sealLeakSec';
      const val = isInt ? Math.round(v) : Math.round(v * 10) / 10;
      if (val !== thresholds[f.key]) cmd[f.key] = val;
    }
    if (Object.keys(cmd).length === 1) {
      setFormError('Không có ngưỡng nào thay đổi.');
      return;
    }
    setFormError(null);
    if (send(JSON.stringify(cmd))) setDirty(false);
  };

  const pending = lastSent && (!cmdStatus || cmdStatus.at < lastSent.at) && Date.now() - lastSent.at < 15000;

  return (
    <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5" data-testid="threshold-panel">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
          <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
          <span>Ngưỡng hiện tại & điều khiển từ xa</span>
        </div>
        <span className="text-[10px] font-mono text-zinc-500" title={thresholdsAt ? timeStr(thresholdsAt) : ''}>
          {thresholdsFrom === 'wokwi'
            ? `từ mạch Wokwi lúc ${timeStr(thresholdsAt)}`
            : thresholdsFrom === 'local'
            ? `cập nhật 3D lúc ${timeStr(thresholdsAt)}`
            : 'mặc định (giả lập 3D)'}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5 mb-3" data-testid="threshold-values">
        {FIELDS.map((f) => (
          <div key={f.key} className="bg-zinc-950/70 border border-zinc-800 rounded-lg px-2 py-1.5">
            <div className="text-[10px] text-zinc-500 leading-tight">{f.label}</div>
            <div className="font-mono text-sm font-bold text-zinc-100">
              {thresholds[f.key]}
              <span className="text-[10px] text-zinc-500 ml-0.5">{f.unit}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mb-3">
        <button
          type="button"
          onClick={() => send('ACK')}
          className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-500/50 text-amber-200 hover:bg-amber-500/25 flex items-center justify-center gap-1.5"
        >
          <BellOff className="w-3.5 h-3.5" /> ACK (tắt còi)
        </button>
        <button
          type="button"
          onClick={() => send('RESET_ACK')}
          className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-zinc-950 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> RESET_ACK
        </button>
      </div>

      {!unlocked ? (
        <form onSubmit={handleUnlock} className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-zinc-500 shrink-0" />
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value);
              setPinError(false);
            }}
            placeholder="Nhập PIN để đổi ngưỡng"
            aria-label="PIN điều khiển"
            className={`flex-1 bg-zinc-950 border rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-100 outline-none focus:border-cyan-500 ${
              pinError ? 'border-red-500' : 'border-zinc-700'
            }`}
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 text-zinc-950 hover:bg-cyan-400 flex items-center gap-1"
          >
            <KeyRound className="w-3.5 h-3.5" /> Mở khoá
          </button>
        </form>
      ) : (
        <form onSubmit={handleSet} className="flex flex-col gap-2" data-testid="threshold-form">
          <div className="grid grid-cols-2 gap-2">
            {FIELDS.map((f) => {
              const lim = THRESHOLD_LIMITS[f.key];
              return (
                <label key={f.key} className="text-[11px] text-zinc-400 flex flex-col gap-0.5">
                  <span>
                    {f.label} ({lim.min}..{lim.max}
                    {f.unit})
                  </span>
                  <input
                    type="number"
                    name={f.key}
                    min={lim.min}
                    max={lim.max}
                    step={lim.step}
                    value={form[f.key]}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, [f.key]: e.target.value }));
                      setDirty(true);
                    }}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-xs font-mono text-zinc-100 outline-none focus:border-cyan-500"
                  />
                </label>
              );
            })}
          </div>
          {formError && <div className="text-[11px] text-red-400">{formError}</div>}
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-cyan-500 text-zinc-950 hover:bg-cyan-400 flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Gửi lệnh SET
            </button>
            <button
              type="button"
              onClick={() => {
                setDirty(false);
                setFormError(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-950 border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            >
              Huỷ sửa
            </button>
            <button
              type="button"
              onClick={handleLock}
              title="Khoá lại"
              className="px-2.5 py-1.5 rounded-lg text-xs bg-zinc-950 border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
            >
              <Unlock className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}

      <div className="mt-2.5 text-[10.5px] font-mono text-zinc-500 space-y-0.5">
        <div>
          Topic: <span className="text-zinc-400">{controlTopic}</span> · MQTT {mqttConnected ? 'OK' : 'chưa kết nối'} ·{' '}
          {wokwiOnline ? 'mạch Wokwi online' : 'chế độ 3D + Node-RED'}
        </div>
        {lastSent && (
          <div data-testid="last-sent">
            Đã gửi {timeStr(lastSent.at)}: <span className="text-zinc-300">{lastSent.text}</span>
            {pending && <span className="text-amber-400"> – đang áp dụng…</span>}
          </div>
        )}
        {cmdStatus && (
          <div data-testid="cmd-status">
            Phản hồi {timeStr(cmdStatus.at)}:{' '}
            <span className={cmdStatus.text.includes('ERR') ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
              {cmdStatus.text}
            </span>
          </div>
        )}
        <div className="text-zinc-600">
          PIN chỉ chống bấm nhầm khi demo: PIN nằm trong mã JS công khai và broker EMQX là public.
        </div>
      </div>
    </div>
  );
};

export default ThresholdPanel;

import React from 'react';
import { DoorClosed, DoorOpen, ShieldAlert, ShieldCheck, Thermometer } from 'lucide-react';
import { Thresholds } from '../config';

interface DoorTempGaugeProps {
  tempCore: number;
  tempDoor: number;
  doorOpen: boolean;
  thresholds: Thresholds;
  sealSuspectSec: number;
  sealLeak: boolean;
  sealFaultSim: boolean;
  wokwiOnline: boolean;
  onToggleSealFault: (enabled: boolean) => void;
}

const GAUGE_MIN = -10;
const GAUGE_MAX = 30;

// Cung tròn 240° vẽ bằng SVG (không cần thư viện)
const polar = (cx: number, cy: number, r: number, deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
};
const arcPath = (cx: number, cy: number, r: number, startDeg: number, endDeg: number) => {
  const s = polar(cx, cy, r, endDeg);
  const e = polar(cx, cy, r, startDeg);
  const large = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y}`;
};
const valueToDeg = (v: number) => {
  const c = Math.max(GAUGE_MIN, Math.min(GAUGE_MAX, v));
  return -120 + ((c - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 240;
};

const fmt = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;

const DoorTempGauge: React.FC<DoorTempGaugeProps> = ({
  tempCore,
  tempDoor,
  doorOpen,
  thresholds,
  sealSuspectSec,
  sealLeak,
  sealFaultSim,
  wokwiOnline,
  onToggleSealFault
}) => {
  const delta = tempDoor - tempCore;
  const suspect = !sealLeak && sealSuspectSec > 0 && !doorOpen;
  const color = sealLeak ? '#f97316' : suspect ? '#facc15' : doorOpen ? '#f59e0b' : '#38bdf8';
  const deg = valueToDeg(tempDoor);
  const coreDeg = valueToDeg(tempCore);
  const deltaPct = Math.max(0, Math.min(100, (delta / (thresholds.sealDelta * 2)) * 100));
  const progressPct = Math.min(100, (sealSuspectSec / Math.max(1, thresholds.sealLeakSec)) * 100);

  let statusText = 'Gioăng kín – nhiệt cửa sát nhiệt lõi';
  if (doorOpen) statusText = 'Cửa đang mở – không xét gioăng';
  else if (sealLeak) statusText = `GIOĂNG HỞ: Δ ${fmt(delta)}°C > ${thresholds.sealDelta}°C liên tục ≥ ${thresholds.sealLeakSec}s`;
  else if (suspect) statusText = `Nghi hở gioăng: ${sealSuspectSec}s / ${thresholds.sealLeakSec}s`;

  return (
    <div
      data-testid="door-temp-gauge"
      className={`rounded-2xl p-3.5 border transition ${
        sealLeak
          ? 'bg-orange-950/50 border-orange-500 shadow-lg shadow-orange-500/20'
          : suspect
          ? 'bg-yellow-950/30 border-yellow-500/60'
          : 'bg-zinc-900/90 border-zinc-800'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
          <Thermometer className="w-4 h-4 text-orange-400" />
          <span>Cảm biến nhiệt cửa (DS18B20 #2)</span>
        </div>
        <span
          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
            wokwiOnline ? 'border-emerald-500/50 text-emerald-300' : 'border-zinc-700 text-zinc-400'
          }`}
        >
          {wokwiOnline ? 'WOKWI ONLINE' : 'GIẢ LẬP TẠI TRANG'}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <svg viewBox="0 0 120 100" className="w-32 h-28 shrink-0" aria-label="Đồng hồ nhiệt cửa">
          <path d={arcPath(60, 58, 44, -120, 120)} stroke="#27272a" strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d={arcPath(60, 58, 44, -120, deg)} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" />
          {/* vạch nhiệt lõi + ngưỡng sealDelta */}
          {(() => {
            const a = polar(60, 58, 34, coreDeg);
            const b = polar(60, 58, 52, coreDeg);
            const lim = valueToDeg(tempCore + thresholds.sealDelta);
            const c = polar(60, 58, 34, lim);
            const d = polar(60, 58, 52, lim);
            return (
              <>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#22d3ee" strokeWidth="2" />
                <line x1={c.x} y1={c.y} x2={d.x} y2={d.y} stroke="#f97316" strokeWidth="2" strokeDasharray="2 2" />
              </>
            );
          })()}
          <text x="60" y="58" textAnchor="middle" fill={color} fontSize="17" fontWeight="800" fontFamily="monospace">
            {fmt(tempDoor)}°
          </text>
          <text x="60" y="74" textAnchor="middle" fill="#a1a1aa" fontSize="9" fontFamily="monospace">
            lõi {fmt(tempCore)}°C
          </text>
          <text x="14" y="96" fill="#52525b" fontSize="8" fontFamily="monospace">{GAUGE_MIN}</text>
          <text x="96" y="96" fill="#52525b" fontSize="8" fontFamily="monospace">+{GAUGE_MAX}</text>
        </svg>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div>
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>Δ cửa − lõi</span>
              <span className="font-mono font-bold" style={{ color }} data-testid="door-delta">
                {fmt(delta)}°C / ngưỡng {thresholds.sealDelta}°C
              </span>
            </div>
            <div className="relative h-2 mt-1 rounded-full bg-zinc-800 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${deltaPct}%`, backgroundColor: color }} />
              <div className="absolute top-0 bottom-0 w-0.5 bg-orange-400" style={{ left: '50%' }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>Đếm nghi hở (cửa đóng)</span>
              <span className="font-mono">
                {sealSuspectSec}s / {thresholds.sealLeakSec}s
              </span>
            </div>
            <div className="h-1.5 mt-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full ${sealLeak ? 'bg-orange-500' : 'bg-yellow-400'}`}
                style={{ width: `${sealLeak ? 100 : progressPct}%` }}
              />
            </div>
          </div>
          <div
            className={`flex items-center gap-1.5 text-[11px] font-semibold ${
              sealLeak ? 'text-orange-300' : suspect ? 'text-yellow-300' : doorOpen ? 'text-amber-300' : 'text-emerald-300'
            }`}
            data-testid="seal-status"
          >
            {sealLeak ? (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 animate-pulse" />
            ) : doorOpen ? (
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
            ) : suspect ? (
              <DoorClosed className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{statusText}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onToggleSealFault(!sealFaultSim)}
        className={`mt-2 w-full py-1.5 rounded-lg text-xs font-semibold border transition ${
          sealFaultSim
            ? 'bg-orange-500/20 border-orange-500 text-orange-200 hover:bg-orange-500/30'
            : 'bg-zinc-950 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
        }`}
      >
        {sealFaultSim ? 'Đang giả lập gioăng hỏng – bấm để sửa gioăng' : 'Giả lập gioăng cửa hỏng (cửa đóng không kín)'}
      </button>
    </div>
  );
};

export default DoorTempGauge;

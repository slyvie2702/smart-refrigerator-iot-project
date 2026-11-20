import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Database, DownloadCloud } from 'lucide-react';
import { HISTORY_HTTP_URL } from '../config';
import { HistoryPayload, HistorySource, parseHistoryPayload } from '../types/iot';

interface HistoryPanelProps {
  history: HistoryPayload | null;
  source: HistorySource | null;
  receivedAt: number;
  historyTopic: string;
  tempHigh: number;
  onLoaded: (payload: HistoryPayload, source: HistorySource) => void;
}

const hhmm = (ms: number) =>
  new Date(ms).toLocaleTimeString('vi-VN', { hour12: false, hour: '2-digit', minute: '2-digit' });

const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, source, receivedAt, historyTopic, tempHigh, onLoaded }) => {
  const [loading, setLoading] = useState(false);
  const [httpError, setHttpError] = useState<string | null>(null);

  const data = useMemo(
    () =>
      (history?.points || []).map((p) => ({
        label: hhmm(p.t),
        core: p.core,
        door: p.door,
        open: p.open
      })),
    [history]
  );

  const fetchHttp = async () => {
    setLoading(true);
    setHttpError(null);
    try {
      const res = await fetch(HISTORY_HTTP_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseHistoryPayload(await res.json());
      if (!parsed) throw new Error('Sai định dạng JSON lịch sử');
      onLoaded(parsed, 'http');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setHttpError(
        `Không gọi được ${HISTORY_HTTP_URL} (${msg}). Kiểm tra Node-RED đang chạy và đã bật CORS; ` +
          'Safari/iOS và máy khác sẽ chặn 127.0.0.1 – dùng kênh MQTT.'
      );
    } finally {
      setLoading(false);
    }
  };

  const opensInWindow = data.filter((d) => d.open).length;

  return (
    <div className="bg-zinc-900/90 border border-zinc-800/90 rounded-2xl p-4 shadow-xl" data-testid="history-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-violet-400" />
          <h2 className="text-sm font-bold text-white">Lịch sử nhiệt độ lõi & cửa (Node-RED SQLite)</h2>
        </div>
        <button
          type="button"
          onClick={fetchHttp}
          disabled={loading}
          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-zinc-950 border border-zinc-700 text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 flex items-center gap-1"
        >
          <DownloadCloud className="w-3.5 h-3.5" /> {loading ? 'Đang tải…' : 'Tải từ API 127.0.0.1'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-[11px]">
        <div className="bg-zinc-950/70 border border-zinc-800 rounded-lg px-2 py-1.5">
          <div className="text-zinc-500">Nguồn</div>
          <div className="font-mono font-bold text-zinc-200" data-testid="history-source">
            {source === 'mqtt' ? 'MQTT retained' : source === 'http' ? 'HTTP API' : '—'}
          </div>
        </div>
        <div className="bg-zinc-950/70 border border-zinc-800 rounded-lg px-2 py-1.5">
          <div className="text-zinc-500">Cập nhật</div>
          <div className="font-mono font-bold text-zinc-200">
            {history ? hhmm(history.generatedAt) : '—'}
            {history && <span className="text-zinc-500 font-normal"> ({data.length} điểm)</span>}
          </div>
        </div>
        <div className="bg-zinc-950/70 border border-zinc-800 rounded-lg px-2 py-1.5">
          <div className="text-zinc-500">Mở cửa hôm nay</div>
          <div className="font-mono font-bold text-amber-300" data-testid="door-opens-today">
            {history?.doorOpensToday ?? '—'}
          </div>
        </div>
        <div className="bg-zinc-950/70 border border-zinc-800 rounded-lg px-2 py-1.5">
          <div className="text-zinc-500">Lần hở gioăng hôm nay</div>
          <div className="font-mono font-bold text-orange-300" data-testid="seal-leaks-today">
            {history?.sealLeaksToday ?? '—'}
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-48 flex flex-col items-center justify-center text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-xl px-4">
          <div>Chưa có dữ liệu lịch sử.</div>
          <div className="mt-1">
            Chờ Node-RED publish (retained) lên <span className="font-mono text-zinc-400">{historyTopic}</span>, hoặc bấm “Tải
            từ API” khi Node-RED chạy trên máy này.
          </div>
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="label" stroke="#71717a" tick={{ fontSize: 10 }} minTickGap={24} />
              <YAxis yAxisId="t" stroke="#71717a" tick={{ fontSize: 11 }} unit="°C" domain={['auto', 'auto']} />
              <YAxis yAxisId="o" orientation="right" hide domain={[0, 4]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '12px', fontSize: '12px' }}
                formatter={(value: unknown, name: string) =>
                  name === 'Cửa mở' ? [Number(value) ? 'có' : 'không', name] : [`${value}°C`, name]
                }
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="o" dataKey="open" name="Cửa mở" fill="#f59e0b" opacity={0.35} isAnimationActive={false} />
              <ReferenceLine yAxisId="t" y={tempHigh} stroke="#ef4444" strokeDasharray="4 4" />
              <Line
                yAxisId="t"
                type="monotone"
                dataKey="core"
                name="Lõi"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                yAxisId="t"
                type="monotone"
                dataKey="door"
                name="Cửa"
                stroke="#fb923c"
                strokeWidth={2}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-2 text-[10.5px] text-zinc-500 font-mono">
        {history && (
          <span>
            Nhận lúc {hhmm(receivedAt)} · bucket {history.bucketSec}s · {opensInWindow} bucket có mở cửa
          </span>
        )}
        {httpError && <div className="text-red-400 mt-1 font-sans">{httpError}</div>}
      </div>
    </div>
  );
};

export default HistoryPanel;

import React from 'react';
import { Html } from '@react-three/drei';
import { useFridgeStore } from '../../store/fridgeStore';
import { SensorId, useSceneStore } from '../sceneStore';
import { PARTS, SENSOR_POSITIONS } from '../dimensions';

const ANCHORS: Record<SensorId, [number, number, number]> = {
  coreProbe: [SENSOR_POSITIONS.coreProbe[0] - 0.14, SENSOR_POSITIONS.coreProbe[1] - 0.04, SENSOR_POSITIONS.coreProbe[2]],
  doorProbe: [SENSOR_POSITIONS.doorProbe[0] + 0.16, SENSOR_POSITIONS.doorProbe[1] + 0.04, SENSOR_POSITIONS.doorProbe[2]],
  reedLeft: [SENSOR_POSITIONS.reedLeft[0] - 0.14, SENSOR_POSITIONS.reedLeft[1] + 0.03, SENSOR_POSITIONS.reedLeft[2]],
  reedRight: [SENSOR_POSITIONS.reedRight[0] + 0.16, SENSOR_POSITIONS.reedRight[1] + 0.03, SENSOR_POSITIONS.reedRight[2]],
  controlBox: [
    SENSOR_POSITIONS.controlBox[0],
    SENSOR_POSITIONS.controlBox[1] + PARTS.controlBox.h + 0.04,
    SENSOR_POSITIONS.controlBox[2]
  ]
};

export const SensorTooltip: React.FC = () => {
  const hovered = useSceneStore((s) => s.hovered);
  const selected = useSceneStore((s) => s.selected);
  const xray = useSceneStore((s) => s.xray);
  const clearSelection = useSceneStore((s) => s.clearSelection);

  const temperature = useFridgeStore((s) => s.temperature);
  const tempDoor = useFridgeStore((s) => s.tempDoor);
  const doorLeftOpen = useFridgeStore((s) => s.doorLeftOpen);
  const doorRightOpen = useFridgeStore((s) => s.doorRightOpen);
  const doorOpenSeconds = useFridgeStore((s) => s.doorOpenSeconds);
  const sealLeak = useFridgeStore((s) => s.sealLeak);
  const sealSuspectSec = useFridgeStore((s) => s.sealSuspectSec);
  const cooling = useFridgeStore((s) => s.cooling);
  const buzzer = useFridgeStore((s) => s.buzzer);
  const mqttStatus = useFridgeStore((s) => s.mqttStatus);
  const thresholds = useFridgeStore((s) => s.thresholds);
  const wokwiLink = useFridgeStore((s) => s.wokwiLink);

  const delta = tempDoor - temperature;
  const doorsClosed = !(doorLeftOpen || doorRightOpen);
  const sealStatus = sealLeak
    ? 'HỞ GIOĂNG'
    : !doorsClosed
    ? 'Cửa đang mở'
    : sealSuspectSec > 0
    ? `Nghi ngờ (${sealSuspectSec}s)`
    : 'Kín (OK)';

  const sensors: {
    id: SensorId;
    title: string;
    shortVal: string;
    badgeClass: string;
    rows: [string, string][];
  }[] = [
    {
      id: 'coreProbe',
      title: 'DS18B20 Lõi (Khoang)',
      shortVal: `${temperature.toFixed(1)}°C`,
      badgeClass:
        temperature > thresholds.tempHigh
          ? 'border-red-500/80 text-red-300'
          : 'border-cyan-500/70 text-cyan-200',
      rows: [
        ['Nhiệt độ lõi', `${temperature.toFixed(1)}°C`],
        ['Ngưỡng cao', `${thresholds.tempHigh}°C`],
        ['ROM ID', '28-010203040506'],
        ['Chân bus', 'OneWire GPIO 4']
      ]
    },
    {
      id: 'doorProbe',
      title: 'DS18B20 Cửa (Gioăng)',
      shortVal: `${tempDoor.toFixed(1)}°C · ${sealLeak ? 'HỞ' : 'OK'}`,
      badgeClass: sealLeak
        ? 'border-orange-500/80 text-orange-300'
        : sealSuspectSec > 0 && doorsClosed
        ? 'border-yellow-500/80 text-yellow-200'
        : 'border-sky-500/70 text-sky-200',
      rows: [
        ['Nhiệt độ cửa', `${tempDoor.toFixed(1)}°C`],
        ['Chênh lệch Δ', `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}°C`],
        ['Gioăng cửa', sealStatus],
        ['ROM ID', '28-0A0B0C0D0E0F']
      ]
    },
    {
      id: 'reedLeft',
      title: 'Công tắc từ MC-38 (Trái)',
      shortVal: doorLeftOpen ? `MỞ (${doorOpenSeconds}s)` : 'ĐÓNG',
      badgeClass: doorLeftOpen ? 'border-amber-500/80 text-amber-200' : 'border-emerald-500/70 text-emerald-200',
      rows: [
        ['Trạng thái', doorLeftOpen ? 'HỞ MẠCH (MỞ)' : 'ĐÓNG MẠCH'],
        ['Thời gian mở', `${doorOpenSeconds}s / ${thresholds.doorOpenSec}s`],
        ['Chân GPIO', 'GPIO 18 (INPUT_PULLUP)']
      ]
    },
    {
      id: 'reedRight',
      title: 'Công tắc từ MC-38 (Phải)',
      shortVal: doorRightOpen ? `MỞ (${doorOpenSeconds}s)` : 'ĐÓNG',
      badgeClass: doorRightOpen ? 'border-amber-500/80 text-amber-200' : 'border-emerald-500/70 text-emerald-200',
      rows: [
        ['Trạng thái', doorRightOpen ? 'HỞ MẠCH (MỞ)' : 'ĐÓNG MẠCH'],
        ['Thời gian mở', `${doorOpenSeconds}s / ${thresholds.doorOpenSec}s`],
        ['Chân GPIO', 'GPIO 18 (INPUT_PULLUP)']
      ]
    },
    {
      id: 'controlBox',
      title: 'Hộp Điều Khiển ESP32',
      shortVal: `${mqttStatus} · ${buzzer ? 'ALARM' : cooling ? 'COOL' : 'IDLE'}`,
      badgeClass: buzzer ? 'border-red-500/80 text-red-200' : 'border-cyan-500/70 text-cyan-200',
      rows: [
        ['MQTT', mqttStatus],
        ['Nguồn dữ liệu', wokwiLink && Date.now() - wokwiLink.at < 8000 ? 'Wokwi ESP32' : 'Mô phỏng Web'],
        ['COOLING (GPIO26)', cooling ? 'ON (LED Xanh)' : 'OFF'],
        ['ALARM (GPIO14) / Còi (27)', buzzer ? 'BẬT' : 'TẮT']
      ]
    }
  ];

  return (
    <>
      {sensors.map((s) => {
        const isSelected = selected === s.id;
        const isHovered = hovered === s.id;
        if (!isSelected && !isHovered && !xray) return null;

        return (
          <Html
            key={s.id}
            position={ANCHORS[s.id]}
            center
            zIndexRange={[5, 0]}
            style={{ pointerEvents: isSelected ? 'auto' : 'none' }}
          >
            {isSelected ? (
              <div className="min-w-[215px] rounded-xl bg-zinc-950/95 border border-cyan-400/70 px-3 py-2 text-[11px] text-zinc-100 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-zinc-800">
                  <span className="font-bold text-cyan-300">{s.title}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSelection();
                    }}
                    className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-1">
                  {s.rows.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3">
                      <span className="text-zinc-400">{k}:</span>
                      <span className="font-mono font-semibold text-white">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className={`whitespace-nowrap rounded-md bg-zinc-950/90 border px-1.5 py-0.5 text-[10px] font-semibold shadow-lg backdrop-blur-sm ${s.badgeClass}`}
              >
                <span className="text-zinc-300 mr-1">{s.title.replace('Công tắc từ ', '').replace('Hộp Điều Khiển ', '')}:</span>
                <span className="font-mono font-bold text-white">{s.shortVal}</span>
              </div>
            )}
          </Html>
        );
      })}
    </>
  );
};

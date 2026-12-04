import * as THREE from 'three';
import { Thresholds } from '../../config';

export interface DisplayDrawParams {
  temperature: number;
  humidity: number;
  cooling: boolean;
  buzzer: boolean;
  isDoorOpen: boolean;
  doorOpenSeconds: number;
  isDoorTimeout: boolean;
  mqttStatus: string;
  tempDoor: number;
  isSealLeak: boolean;
  sealSuspectSec: number;
  thresholds: Thresholds;
}

export function drawDigitalDisplay(ctx: CanvasRenderingContext2D, p: DisplayDrawParams): void {
  const W = 512;
  const H = 256;
  ctx.clearRect(0, 0, W, H);

  // Sleek OLED Black Glass Background
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#050912');
  grad.addColorStop(1, '#0d1526');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Outer border glow
  ctx.strokeStyle = p.buzzer ? '#ef4444' : p.cooling ? '#0ea5e9' : '#10b981';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Top Header Row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('SMART FRIDGE IoT', 20, 31);

  // WiFi / MQTT Pill on top-right
  const mqttOk = p.mqttStatus === 'CONNECTED' || p.mqttStatus === 'SIMULATED';
  ctx.fillStyle = mqttOk ? '#064e3b' : '#3f3f46';
  ctx.fillRect(306, 14, 186, 24);
  ctx.fillStyle = mqttOk ? '#34d399' : '#a1a1aa';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`MQTT: ${p.mqttStatus}`, 399, 30);

  // Left Block: Core Temp + Door Temp / Delta / Humidity
  ctx.textAlign = 'left';
  ctx.fillStyle = p.buzzer ? '#f87171' : p.cooling ? '#38bdf8' : '#34d399';
  ctx.font = 'bold 64px monospace';
  const tempText = `${p.temperature > 0 ? '+' : ''}${p.temperature.toFixed(1)}°C`;
  ctx.fillText(tempText, 20, 120);

  const dDelta = p.tempDoor - p.temperature;
  ctx.fillStyle = p.isSealLeak ? '#fb923c' : p.sealSuspectSec > 0 ? '#fbbf24' : '#cbd5e1';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(
    `CỬA ${p.tempDoor > 0 ? '+' : ''}${p.tempDoor.toFixed(1)}°C  Δ${dDelta >= 0 ? '+' : ''}${dDelta.toFixed(1)}`,
    22,
    154
  );
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`RH ${p.humidity}%   MAX ${p.thresholds.tempHigh}°C`, 22, 180);

  // Vertical divider
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(278, 48);
  ctx.lineTo(278, 202);
  ctx.stroke();

  // Right Block: Status Pills (COOLING, BUZZER, DOOR)
  const drawPill = (y: number, label: string, val: string, activeColor: string, isActive: boolean) => {
    ctx.fillStyle = '#172033';
    ctx.fillRect(294, y, 198, 42);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 304, y + 26);

    ctx.fillStyle = isActive ? activeColor : '#475569';
    ctx.fillRect(392, y + 7, 92, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(val, 438, y + 26);
  };

  drawPill(52, 'COOLING', p.cooling ? 'ON' : 'OFF', '#0284c7', p.cooling);
  drawPill(104, 'BUZZER', p.buzzer ? 'ALARM' : 'OFF', '#dc2626', p.buzzer);
  drawPill(
    156,
    'DOOR',
    p.isDoorOpen ? `OPEN ${p.doorOpenSeconds}s` : 'CLOSED',
    p.isDoorTimeout ? '#dc2626' : '#d97706',
    p.isDoorOpen
  );

  // Footer warning / status bar
  ctx.fillStyle = '#0a101e';
  ctx.fillRect(14, 210, W - 28, 32);
  ctx.textAlign = 'center';
  if (p.isDoorTimeout && p.temperature > p.thresholds.tempHigh) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`! HIGH TEMP & DOOR > ${p.thresholds.doorOpenSec}s ALARM !`, W / 2, 231);
  } else if (p.isSealLeak) {
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('! SEAL LEAK - CHECK GASKET !', W / 2, 231);
  } else if (p.isDoorTimeout) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`! DOOR OPEN > ${p.thresholds.doorOpenSec}s - CLOSE DOOR !`, W / 2, 231);
  } else if (p.buzzer) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('! HIGH TEMP - COOLING INEFFECTIVE !', W / 2, 231);
  } else if (p.sealSuspectSec > 0) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`SEAL CHECK ${p.sealSuspectSec}s / ${p.thresholds.sealLeakSec}s`, W / 2, 231);
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('ESP32 TELEMETRY ACTIVE · DUAL DS18B20', W / 2, 231);
  }
}

export function createCanopySignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 768, 192);
  grad.addColorStop(0, '#042f4b');
  grad.addColorStop(0.5, '#075985');
  grad.addColorStop(1, '#083344');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 192);

  // Subtle frost highlight wave
  ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
  ctx.beginPath();
  ctx.ellipse(220, 180, 320, 90, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Border accent
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 752, 176);

  // Snowflake emblem on left
  ctx.save();
  ctx.translate(76, 96);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34);
    ctx.moveTo(-9, -22);
    ctx.lineTo(0, -30);
    ctx.lineTo(9, -22);
    ctx.stroke();
  }
  ctx.restore();

  // Brand title
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SMART COOLER · N02', 138, 92);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '600 18px monospace';
  ctx.fillText('IoT TEMPERATURE & DOOR SEAL MONITOR', 140, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

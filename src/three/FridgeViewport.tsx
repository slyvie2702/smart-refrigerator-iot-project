import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  AlertTriangle,
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cpu,
  DoorClosed,
  DoorOpen,
  Eye,
  Fan,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ScanEye,
  ShieldAlert,
  Sliders,
  Sparkles,
  Thermometer
} from 'lucide-react';
import { useFridgeStore } from '../store/fridgeStore';
import { HoverTarget, useSceneStore } from './sceneStore';
import { FridgeScene } from './FridgeScene';

const HOVER_LABELS: Record<Exclude<HoverTarget, null>, string> = {
  leftDoor: 'Cửa Kính Trái (Click để Đóng/Mở)',
  rightDoor: 'Cửa Kính Phải (Click để Đóng/Mở)',
  display: 'Màn Hình LED Hộp Đèn (Click để Focus)',
  coreProbe: 'Cảm Biến DS18B20 Lõi (Click để Xem Chi Tiết)',
  doorProbe: 'Cảm Biến DS18B20 Cửa (Click để Xem Chi Tiết)',
  reedLeft: 'Công Tắc Từ MC-38 Trái (Click để Xem Chi Tiết)',
  reedRight: 'Công Tắc Từ MC-38 Phải (Click để Xem Chi Tiết)',
  controlBox: 'Hộp Điều Khiển ESP32 + LED/Còi (Click để Xem Chi Tiết)'
};

const FridgeViewport: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);

  const temperature = useFridgeStore((s) => s.temperature);
  const humidity = useFridgeStore((s) => s.humidity);
  const zone = useFridgeStore((s) => s.zone);
  const doorLeftOpen = useFridgeStore((s) => s.doorLeftOpen);
  const doorRightOpen = useFridgeStore((s) => s.doorRightOpen);
  const doorOpenSeconds = useFridgeStore((s) => s.doorOpenSeconds);
  const doorTimeoutAlarm = useFridgeStore((s) => s.doorTimeoutAlarm);
  const cooling = useFridgeStore((s) => s.cooling);
  const buzzer = useFridgeStore((s) => s.buzzer);
  const tempDoor = useFridgeStore((s) => s.tempDoor);
  const sealLeak = useFridgeStore((s) => s.sealLeak);
  const sealFaultSim = useFridgeStore((s) => s.sealFaultSim);
  const sealSuspectSec = useFridgeStore((s) => s.sealSuspectSec);
  const autoPhysics = useFridgeStore((s) => s.autoPhysics);
  const faultSimulation = useFridgeStore((s) => s.faultSimulation);
  const thresholds = useFridgeStore((s) => s.thresholds);
  const cameraPreset = useFridgeStore((s) => s.cameraPreset);
  const mqttLogs = useFridgeStore((s) => s.mqttLogs);
  const mqttTopicSub = useFridgeStore((s) => s.mqttTopicSub);

  const setTemperature = useFridgeStore((s) => s.setTemperature);
  const toggleLeftDoor = useFridgeStore((s) => s.toggleLeftDoor);
  const toggleRightDoor = useFridgeStore((s) => s.toggleRightDoor);
  const setDoors = useFridgeStore((s) => s.setDoors);
  const setSealFaultSim = useFridgeStore((s) => s.setSealFaultSim);
  const setAutoPhysics = useFridgeStore((s) => s.setAutoPhysics);
  const setFaultSimulation = useFridgeStore((s) => s.setFaultSimulation);
  const triggerDoorTimeoutTest = useFridgeStore((s) => s.triggerDoorTimeoutTest);
  const appendHistorySample = useFridgeStore((s) => s.appendHistorySample);
  const setCameraPreset = useFridgeStore((s) => s.setCameraPreset);

  const quality = useSceneStore((s) => s.quality);
  const autoDowngraded = useSceneStore((s) => s.autoDowngraded);
  const xray = useSceneStore((s) => s.xray);
  const hovered = useSceneStore((s) => s.hovered);
  const perfStats = useSceneStore((s) => s.perfStats);
  const setQuality = useSceneStore((s) => s.setQuality);
  const toggleXray = useSceneStore((s) => s.toggleXray);
  const clearSelection = useSceneStore((s) => s.clearSelection);
  const firePulse = useSceneStore((s) => s.firePulse);

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true);
    containerRef.current?.requestFullscreen?.().catch(() => {});
  }, []);

  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) exitFullscreen();
    else enterFullscreen();
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  // Sync native fullscreen exit (Esc or browser bar) + Escape fallback for CSS-only fullscreen
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        exitFullscreen();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, exitFullscreen]);

  // Lock page scroll while in fullscreen mode
  useEffect(() => {
    document.body.style.overflow = isFullscreen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreen]);

  // Trigger cable signal pulse whenever a new telemetry log arrives on mqttTopicSub
  const lastLogIdRef = useRef<string | null>(mqttLogs[0]?.id ?? null);
  useEffect(() => {
    const latest = mqttLogs[0];
    if (!latest || latest.id === lastLogIdRef.current) return;
    lastLogIdRef.current = latest.id;
    if (latest.dir !== 'SYS' && latest.topic === mqttTopicSub) {
      firePulse();
    }
  }, [mqttLogs, mqttTopicSub, firePulse]);

  const anyDoorOpen = doorLeftOpen || doorRightOpen;
  const hoveredLabel = hovered ? HOVER_LABELS[hovered] : null;
  const deltaDoor = tempDoor - temperature;

  return (
    <div
      ref={containerRef}
      data-testid="fridge-viewport"
      data-perf={`${perfStats.fps}fps | ${perfStats.drawCalls}dc | ${perfStats.triangles}tri | ${quality}`}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-screen bg-zinc-950 overflow-hidden select-none'
          : 'relative w-full h-full min-h-[420px] bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-800/90 shadow-2xl select-none'
      }
    >
      {/* R3F WebGL Canvas */}
      <Canvas
        shadows
        dpr={quality === 'high' ? [1, 2] : 1}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05
        }}
        camera={{ position: [0.88, 1.44, 3.32], fov: 42, near: 0.05, far: 30 }}
        onPointerMissed={() => clearSelection()}
        className="w-full h-full min-h-[420px]"
      >
        <FridgeScene />
      </Canvas>

      {/* Top Overlay: Telemetry Badges & Camera/Scene Controls */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900/85 backdrop-blur-md border border-zinc-700/70 text-xs font-medium text-zinc-200 shadow-lg">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                buzzer
                  ? 'bg-red-500 animate-ping'
                  : cooling
                  ? 'bg-cyan-400 animate-pulse'
                  : 'bg-emerald-400'
              }`}
            />
            <span className="font-mono font-bold text-sm text-white">
              {temperature > 0 ? `+${temperature.toFixed(1)}` : temperature.toFixed(1)}°C
            </span>
            <span className="text-zinc-400">|</span>
            <span className="text-zinc-300">
              Door Status:{' '}
              <strong
                className={
                  doorTimeoutAlarm
                    ? 'text-red-400 animate-pulse'
                    : anyDoorOpen
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }
              >
                {anyDoorOpen ? `OPEN (${doorOpenSeconds}s / ${thresholds.doorOpenSec}s)` : 'CLOSED'}
              </strong>
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl backdrop-blur-md border text-xs font-semibold shadow-lg ${
              cooling
                ? 'bg-cyan-950/85 border-cyan-500/50 text-cyan-300'
                : 'bg-zinc-900/85 border-zinc-700/70 text-zinc-400'
            }`}
          >
            <Fan className={`w-3.5 h-3.5 ${cooling ? 'animate-spin text-cyan-400' : 'text-zinc-500'}`} />
            <span>Cooling: {cooling ? 'ON' : 'OFF'}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl backdrop-blur-md border text-xs font-semibold shadow-lg ${
              buzzer
                ? 'bg-red-950/90 border-red-500 text-red-200 animate-pulse'
                : 'bg-zinc-900/85 border-zinc-700/70 text-zinc-400'
            }`}
          >
            <Bell className={`w-3.5 h-3.5 ${buzzer ? 'text-red-400 animate-bounce' : 'text-zinc-500'}`} />
            <span>Buzzer: {buzzer ? 'ON' : 'OFF'}</span>
          </div>
        </div>

        {/* Camera Presets + X-ray + Quality + Fullscreen Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-1 bg-zinc-900/85 backdrop-blur-md border border-zinc-700/70 p-1 rounded-xl shadow-lg">
            <button
              type="button"
              onClick={() => {
                clearSelection();
                setCameraPreset('overview');
              }}
              className={`px-2 py-1 rounded-lg text-xs font-medium transition ${
                cameraPreset === 'overview'
                  ? 'bg-cyan-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Góc nhìn toàn cảnh cửa hàng tiện lợi"
            >
              Toàn cảnh
            </button>
            <button
              type="button"
              onClick={() => {
                clearSelection();
                setCameraPreset('display');
              }}
              className={`px-2 py-1 rounded-lg text-xs font-medium transition ${
                cameraPreset === 'display'
                  ? 'bg-cyan-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Cận cảnh màn hình LED trên hộp đèn"
            >
              Màn hình LED
            </button>
            <button
              type="button"
              onClick={() => {
                clearSelection();
                if (!doorLeftOpen && !doorRightOpen) {
                  toggleLeftDoor();
                  toggleRightDoor();
                }
                setCameraPreset('interior');
              }}
              className={`px-2 py-1 rounded-lg text-xs font-medium transition ${
                cameraPreset === 'interior'
                  ? 'bg-cyan-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Xem bên trong tủ, quạt dàn lạnh và đầu dò lõi"
            >
              Bên trong & Quạt
            </button>
            <button
              type="button"
              onClick={() => {
                clearSelection();
                setCameraPreset('angled');
              }}
              className={`px-2 py-1 rounded-lg text-xs font-medium transition ${
                cameraPreset === 'angled'
                  ? 'bg-cyan-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Góc nhìn nghiêng 3D"
            >
              Góc nghiêng
            </button>
            <button
              type="button"
              onClick={() => {
                clearSelection();
                setCameraPreset('sensors');
              }}
              className={`px-2 py-1 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                cameraPreset === 'sensors'
                  ? 'bg-cyan-500 text-zinc-950 font-semibold'
                  : 'text-zinc-300 hover:bg-zinc-800'
              }`}
              title="Xem bộ cảm biến DS18B20, MC-38 và hộp ESP32"
            >
              <Cpu className="w-3 h-3" />
              <span>Cảm biến</span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleXray}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1 shadow-lg backdrop-blur-md ${
              xray
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                : 'bg-zinc-900/85 border-zinc-700/70 text-zinc-300 hover:bg-zinc-800'
            }`}
            title="Làm mờ vỏ tủ để nhìn xuyên dây cáp và toàn bộ cảm biến"
          >
            <ScanEye className="w-3.5 h-3.5" />
            <span>X-ray</span>
          </button>

          <button
            type="button"
            onClick={() => setQuality(quality === 'high' ? 'low' : 'high')}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1 shadow-lg backdrop-blur-md ${
              quality === 'high'
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-zinc-900/85 border-zinc-700/70 text-zinc-300 hover:bg-zinc-800'
            }`}
            title="Chuyển chất lượng đồ họa (Cao: Bloom + AO + Sàn phản chiếu)"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{quality === 'high' ? 'Cao' : autoDowngraded ? 'Thấp (auto)' : 'Thấp'}</span>
          </button>

          <button
            type="button"
            data-testid="btn-fullscreen"
            onClick={toggleFullscreen}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1 shadow-lg backdrop-blur-md ${
              isFullscreen
                ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 hover:bg-amber-500/30'
                : 'bg-zinc-900/85 border-zinc-700/70 text-zinc-200 hover:bg-zinc-800'
            }`}
            title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Mở toàn màn hình 3D kèm bảng điều khiển nhanh'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'Thu nhỏ' : 'Full 3D'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Basic Controls Drawer (Visible in Fullscreen 3D Mode) */}
      {isFullscreen && (
        <div className="absolute top-16 right-3 z-20 pointer-events-auto">
          {!controlsOpen ? (
            <button
              type="button"
              data-testid="btn-open-quick-controls"
              onClick={() => setControlsOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950/90 backdrop-blur-md border border-cyan-500/50 text-cyan-200 text-xs font-semibold shadow-2xl hover:bg-zinc-900 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <Sliders className="w-3.5 h-3.5" />
              <span>Điều khiển nhanh</span>
            </button>
          ) : (
            <div
              data-testid="quick-controls-panel"
              className="w-72 max-h-[calc(100vh-8.5rem)] overflow-y-auto rounded-2xl bg-zinc-950/90 backdrop-blur-md border border-zinc-700/80 shadow-2xl p-3 space-y-3 text-xs text-zinc-200"
            >
              <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Điều khiển nhanh</span>
                </span>
                <button
                  type="button"
                  data-testid="btn-collapse-quick-controls"
                  onClick={() => setControlsOpen(false)}
                  className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition"
                  title="Thu gọn bảng điều khiển"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Core Temperature Slider + Quick Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300 font-semibold flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Nhiệt độ lõi (T)</span>
                  </span>
                  <span className="font-mono font-bold text-cyan-300 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-700">
                    {temperature.toFixed(1)}°C
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Điều khiển nhiệt độ lõi"
                  min={-5}
                  max={14}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => {
                    setAutoPhysics(false);
                    setFaultSimulation(false);
                    setTemperature(parseFloat(e.target.value));
                  }}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPhysics(false);
                      setFaultSimulation(false);
                      setTemperature(-1.5);
                      appendHistorySample(-1.5, humidity);
                    }}
                    className={`py-1.5 px-1 rounded-lg border text-center font-mono text-[11px] font-semibold transition ${
                      zone === 'FREEZE_STOP'
                        ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    -1.5°C
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPhysics(false);
                      setFaultSimulation(false);
                      setTemperature(4.0);
                      appendHistorySample(4.0, humidity);
                    }}
                    className={`py-1.5 px-1 rounded-lg border text-center font-mono text-[11px] font-semibold transition ${
                      zone === 'OPTIMAL_COOL'
                        ? 'bg-cyan-950/70 border-cyan-500 text-cyan-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    +4.0°C
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPhysics(false);
                      setFaultSimulation(false);
                      setTemperature(9.2);
                      appendHistorySample(9.2, humidity);
                    }}
                    className={`py-1.5 px-1 rounded-lg border text-center font-mono text-[11px] font-semibold transition ${
                      zone === 'HIGH_TEMP_ALARM'
                        ? 'bg-red-950/70 border-red-500 text-red-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    +9.2°C
                  </button>
                </div>
              </div>

              {/* Doors & MC-38 Controls */}
              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <div className="text-zinc-300 font-semibold">Cửa & Công tắc từ MC-38</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={toggleLeftDoor}
                    className={`py-1.5 px-2 rounded-lg border font-semibold transition flex items-center justify-center gap-1 ${
                      doorLeftOpen
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {doorLeftOpen ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
                    <span>Trái: {doorLeftOpen ? 'MỞ' : 'ĐÓNG'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleRightDoor}
                    className={`py-1.5 px-2 rounded-lg border font-semibold transition flex items-center justify-center gap-1 ${
                      doorRightOpen
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {doorRightOpen ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
                    <span>Phải: {doorRightOpen ? 'MỞ' : 'ĐÓNG'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={triggerDoorTimeoutTest}
                    className="py-1.5 px-2 rounded-lg border border-amber-500/40 bg-amber-950/30 hover:bg-amber-950/50 text-amber-200 font-medium transition"
                  >
                    Test mở lâu
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoors(false, false)}
                    className="py-1.5 px-2 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-medium transition"
                  >
                    Đóng cả 2
                  </button>
                </div>
              </div>

              {/* Door Gasket Sensor (DS18B20 #2) */}
              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300 font-semibold flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-orange-400" />
                    <span>Gioăng cửa</span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-300">
                    {tempDoor.toFixed(1)}°C | Δ {deltaDoor >= 0 ? '+' : ''}
                    {deltaDoor.toFixed(1)}°C
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSealFaultSim(!sealFaultSim)}
                  className={`w-full py-1.5 px-2.5 rounded-lg border font-semibold transition ${
                    sealFaultSim || sealLeak
                      ? 'bg-orange-500/20 border-orange-500 text-orange-200'
                      : sealSuspectSec > 0 && !anyDoorOpen
                      ? 'bg-yellow-500/20 border-yellow-500/70 text-yellow-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {sealFaultSim
                    ? `Đang giả lập hở (${sealSuspectSec}s / ${thresholds.sealLeakSec}s)`
                    : 'Giả lập gioăng hở'}
                </button>
              </div>

              {/* Simulation Modes & Quick Reset */}
              <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoPhysics(!autoPhysics)}
                    className={`py-1.5 px-2 rounded-lg border font-medium flex items-center justify-center gap-1 transition ${
                      autoPhysics
                        ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    {autoPhysics ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>Auto Physics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFaultSimulation(!faultSimulation)}
                    className={`py-1.5 px-2 rounded-lg border font-medium transition ${
                      faultSimulation
                        ? 'bg-red-500/20 border-red-500/70 text-red-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    Lỗi làm lạnh
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFaultSimulation(false);
                    setSealFaultSim(false);
                    setDoors(false, false);
                    setTemperature(4.0);
                    appendHistorySample(4.0, humidity);
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Khôi phục +4.0°C</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hover Tooltip for Interactive 3D Parts */}
      {hoveredLabel && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-cyan-500/95 text-zinc-950 text-xs font-semibold shadow-lg pointer-events-none flex items-center gap-1.5 z-10">
          <Eye className="w-3.5 h-3.5" />
          <span>{hoveredLabel}</span>
        </div>
      )}

      {/* Critical IoT Alert Banner */}
      {buzzer && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-[92%] max-w-lg px-4 py-2.5 rounded-xl bg-red-950/95 border-2 border-red-500 text-red-100 shadow-2xl flex items-center justify-between gap-3 pointer-events-none animate-pulse z-10">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <div>
              <div className="text-xs font-bold tracking-wider uppercase text-red-300">
                {doorTimeoutAlarm && temperature > thresholds.tempHigh
                  ? `CRITICAL IOT ALERT (T > ${thresholds.tempHigh}°C & CỬA MỞ > ${thresholds.doorOpenSec}s)`
                  : doorTimeoutAlarm
                  ? `DOOR OPEN TIMEOUT ALERT (${doorOpenSeconds}s > ${thresholds.doorOpenSec}s)`
                  : sealLeak && temperature <= thresholds.tempHigh
                  ? `DOOR SEAL LEAK (Δ ${(tempDoor - temperature).toFixed(1)}°C > ${thresholds.sealDelta}°C)`
                  : `CRITICAL IOT ALERT (T > ${thresholds.tempHigh}°C)`}
              </div>
              <div className="text-sm font-extrabold text-white">
                {doorTimeoutAlarm && temperature <= thresholds.tempHigh
                  ? `DOOR OPEN > ${thresholds.doorOpenSec}s – PLEASE CLOSE DOOR!`
                  : sealLeak && temperature <= thresholds.tempHigh
                  ? 'GIOĂNG CỬA HỞ – KIỂM TRA CỬA ĐÓNG KÍN!'
                  : 'HIGH TEMPERATURE – COOLING INEFFECTIVE'}
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 text-xs font-mono font-bold bg-red-600 text-white rounded">
            {doorTimeoutAlarm ? `DOOR: ${doorOpenSeconds}s | BUZZER: ON` : 'COOLING: ON | BUZZER: ON'}
          </span>
        </div>
      )}

      {/* Bottom 3D Interaction Bar */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/80 backdrop-blur-md border border-zinc-800 text-[11px] text-zinc-400">
          <Camera className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>Kéo: Xoay • Cuộn: Zoom • Click cửa/cảm biến: Tương tác • Double-click: Focus</span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={toggleLeftDoor}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
              doorLeftOpen
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                : 'bg-zinc-900/85 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            {doorLeftOpen ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
            <span>Cửa Trái: {doorLeftOpen ? 'OPEN' : 'CLOSED'}</span>
          </button>
          <button
            type="button"
            onClick={toggleRightDoor}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
              doorRightOpen
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                : 'bg-zinc-900/85 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            {doorRightOpen ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
            <span>Cửa Phải: {doorRightOpen ? 'OPEN' : 'CLOSED'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FridgeViewport;

import { create } from 'zustand';

export type Quality = 'high' | 'low';
export type SensorId = 'coreProbe' | 'doorProbe' | 'reedLeft' | 'reedRight' | 'controlBox';
export type HoverTarget = SensorId | 'leftDoor' | 'rightDoor' | 'display' | null;

export interface PerfStats {
  fps: number;
  drawCalls: number;
  triangles: number;
}

interface SceneState {
  quality: Quality;
  autoDowngraded: boolean;
  xray: boolean;
  hovered: HoverTarget;
  selected: SensorId | null;
  sensorFocusTrigger: number;
  pulseSeq: number;
  perfStats: PerfStats;
  setQuality: (quality: Quality) => void;
  downgradeQuality: () => void;
  toggleXray: () => void;
  setHovered: (target: HoverTarget) => void;
  selectSensor: (id: SensorId) => void;
  clearSelection: () => void;
  firePulse: () => void;
  setPerfStats: (stats: PerfStats) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  quality: 'high',
  autoDowngraded: false,
  xray: false,
  hovered: null,
  selected: null,
  sensorFocusTrigger: 0,
  pulseSeq: 0,
  perfStats: { fps: 60, drawCalls: 0, triangles: 0 },

  setQuality: (quality) => set({ quality, autoDowngraded: false }),

  downgradeQuality: () =>
    set((s) => (s.quality === 'low' ? {} : { quality: 'low', autoDowngraded: true })),

  toggleXray: () => set((s) => ({ xray: !s.xray })),

  setHovered: (hovered) => set((s) => (s.hovered === hovered ? {} : { hovered })),

  selectSensor: (id) =>
    set((s) => ({
      selected: id,
      sensorFocusTrigger: s.sensorFocusTrigger + 1
    })),

  clearSelection: () => set((s) => (s.selected === null ? {} : { selected: null })),

  firePulse: () => set((s) => ({ pulseSeq: s.pulseSeq + 1 })),

  setPerfStats: (perfStats) => set({ perfStats })
}));

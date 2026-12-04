import React, { useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { CameraPreset, useFridgeStore } from '../../store/fridgeStore';
import { SensorId, useSceneStore } from '../sceneStore';
import { COOLER, SENSOR_POSITIONS } from '../dimensions';

const PRESET_VIEWS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0.88, 1.44, 3.32], target: [0, 1.12, 0] },
  display: {
    pos: [COOLER.canopyDisplay.x + 0.02, COOLER.canopyDisplay.y + 0.02, 0.92],
    target: [COOLER.canopyDisplay.x, COOLER.canopyDisplay.y + 0.008, COOLER.canopyDisplay.z]
  },
  interior: { pos: [0, 1.12, 1.62], target: [0, 1.0, 0.02] },
  angled: { pos: [-1.45, 1.55, 2.55], target: [0, 1.06, 0] },
  sensors: { pos: [0.85, 2.35, 1.38], target: [0.06, 1.55, 0.08] }
};

const SENSOR_VIEWS: Record<
  SensorId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  coreProbe: {
    pos: [SENSOR_POSITIONS.coreProbe[0] + 0.14, SENSOR_POSITIONS.coreProbe[1] + 0.04, 0.48],
    target: [...SENSOR_POSITIONS.coreProbe]
  },
  doorProbe: {
    pos: [SENSOR_POSITIONS.doorProbe[0] + 0.24, SENSOR_POSITIONS.doorProbe[1] + 0.08, 0.68],
    target: [...SENSOR_POSITIONS.doorProbe]
  },
  reedLeft: {
    pos: [SENSOR_POSITIONS.reedLeft[0] - 0.15, SENSOR_POSITIONS.reedLeft[1] + 0.14, 0.68],
    target: [...SENSOR_POSITIONS.reedLeft]
  },
  reedRight: {
    pos: [SENSOR_POSITIONS.reedRight[0] + 0.15, SENSOR_POSITIONS.reedRight[1] + 0.14, 0.68],
    target: [...SENSOR_POSITIONS.reedRight]
  },
  controlBox: {
    pos: [SENSOR_POSITIONS.controlBox[0] + 0.22, SENSOR_POSITIONS.controlBox[1] + 0.30, 0.40],
    target: [SENSOR_POSITIONS.controlBox[0], SENSOR_POSITIONS.controlBox[1] + 0.03, SENSOR_POSITIONS.controlBox[2]]
  }
};

export const CameraRig: React.FC = () => {
  const controlsRef = useRef<CameraControls>(null);
  const cameraPreset = useFridgeStore((s) => s.cameraPreset);
  const focusTrigger = useFridgeStore((s) => s.focusTrigger);
  const selected = useSceneStore((s) => s.selected);
  const sensorFocusTrigger = useSceneStore((s) => s.sensorFocusTrigger);
  const { gl } = useThree();
  const initializedRef = useRef(false);

  // Set initial camera framing without animated sweep on mount
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || initializedRef.current) return;
    initializedRef.current = true;
    const v = PRESET_VIEWS.overview;
    ctrl.setLookAt(...v.pos, ...v.target, false);
  }, []);

  // Fly camera when preset buttons are clicked
  useEffect(() => {
    if (focusTrigger === 0) return;
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const v = PRESET_VIEWS[cameraPreset] ?? PRESET_VIEWS.overview;
    ctrl.setLookAt(...v.pos, ...v.target, true);
  }, [cameraPreset, focusTrigger]);

  // Fly camera to close-up when a sensor is clicked
  useEffect(() => {
    if (sensorFocusTrigger === 0 || !selected) return;
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const v = SENSOR_VIEWS[selected];
    if (v) {
      ctrl.setLookAt(...v.pos, ...v.target, true);
    }
  }, [selected, sensorFocusTrigger]);

  // Double-click canvas: display -> display, door open -> interior, else overview
  useEffect(() => {
    const dom = gl.domElement;
    const onDblClick = () => {
      const hovered = useSceneStore.getState().hovered;
      const st = useFridgeStore.getState();
      useSceneStore.getState().clearSelection();
      if (hovered === 'display') {
        st.setCameraPreset('display');
      } else if (st.doorLeftOpen || st.doorRightOpen) {
        st.setCameraPreset('interior');
      } else {
        st.setCameraPreset('overview');
      }
    };
    dom.addEventListener('dblclick', onDblClick);
    return () => dom.removeEventListener('dblclick', onDblClick);
  }, [gl]);

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      smoothTime={0.45}
      minAzimuthAngle={-Math.PI * 0.44}
      maxAzimuthAngle={Math.PI * 0.44}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={0.28}
      maxDistance={4.6}
      dollySpeed={0.85}
      truckSpeed={0}
    />
  );
};

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Outlines } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { useSceneStore } from '../sceneStore';
import { PARTS, SENSOR_POSITIONS } from '../dimensions';
import { createFoilTapeTexture } from '../textures/proceduralTextures';

export const DoorProbe: React.FC = () => {
  const collarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const hovered = useSceneStore((s) => s.hovered === 'doorProbe');
  const selected = useSceneStore((s) => s.selected === 'doorProbe');
  const xray = useSceneStore((s) => s.xray);
  const setHovered = useSceneStore((s) => s.setHovered);
  const selectSensor = useSceneStore((s) => s.selectSensor);

  const foil = useMemo(() => createFoilTapeTexture(), []);
  useEffect(() => () => {
    foil.map.dispose();
    foil.bumpMap.dispose();
  }, [foil]);

  const [px, py, pz] = SENSOR_POSITIONS.doorProbe;
  const { radius, length } = PARTS.ds18b20Probe;

  useFrame((state) => {
    if (!collarMatRef.current) return;
    const st = useFridgeStore.getState();
    const doorsClosed = !(st.doorLeftOpen || st.doorRightOpen);
    const suspect = !st.sealLeak && st.sealSuspectSec > 0 && doorsClosed;
    const now = state.clock.elapsedTime;

    if (st.sealLeak) {
      collarMatRef.current.color.setHex(0xf97316);
      collarMatRef.current.emissive.setHex(0xf97316);
      collarMatRef.current.emissiveIntensity = 1.4 + 1.1 * Math.sin(now * 12);
    } else if (suspect) {
      collarMatRef.current.color.setHex(0xfacc15);
      collarMatRef.current.emissive.setHex(0xfacc15);
      collarMatRef.current.emissiveIntensity = 1.1 + 0.6 * Math.sin(now * 6);
    } else if (st.tempDoor > st.thresholds.tempHigh) {
      collarMatRef.current.color.setHex(0xef4444);
      collarMatRef.current.emissive.setHex(0xef4444);
      collarMatRef.current.emissiveIntensity = 1.2;
    } else {
      collarMatRef.current.color.setHex(0x38bdf8);
      collarMatRef.current.emissive.setHex(0x0ea5e9);
      collarMatRef.current.emissiveIntensity = 1.0;
    }
  });

  const highlighted = hovered || selected;

  return (
    <group position={[px, py, pz]}>
      {/* Crinkled Aluminum Foil Mounting Tape securing probe against right edge of center mullion */}
      <mesh position={[-0.004, 0, -0.002]} rotation={[0, 0.2, 0]} renderOrder={xray ? 5 : 0}>
        <boxGeometry args={[0.024, 0.036, 0.002]} />
        <meshStandardMaterial
          map={foil.map}
          bumpMap={foil.bumpMap}
          bumpScale={0.002}
          metalness={0.85}
          roughness={0.28}
        />
      </mesh>

      {/* Heat-shrink black strain-relief boot */}
      <mesh position={[0, length / 2 + 0.008, 0]} renderOrder={xray ? 6 : 0}>
        <cylinderGeometry args={[radius * 1.15, radius * 1.25, 0.016, 14]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} />
      </mesh>

      {/* Dynamic Thermal & Seal-Leak Status Collar */}
      <mesh position={[0, length / 2 - 0.002, 0]} renderOrder={xray ? 6 : 0}>
        <cylinderGeometry args={[radius * 1.4, radius * 1.4, 0.008, 16]} />
        <meshStandardMaterial
          ref={collarMatRef}
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={1.0}
          toneMapped={false}
        />
      </mesh>

      {/* Stainless Steel Probe Body */}
      <mesh renderOrder={xray ? 6 : 0} castShadow>
        <cylinderGeometry args={[radius, radius, length, 18]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
        {highlighted && <Outlines thickness={0.003} color="#fb923c" />}
      </mesh>

      {/* Rounded Probe Tip */}
      <mesh position={[0, -length / 2, 0]} renderOrder={xray ? 6 : 0}>
        <sphereGeometry args={[radius, 14, 14]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
      </mesh>

      {/* Invisible Hit Collider */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          selectSensor('doorProbe');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('doorProbe');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = 'grab';
        }}
      >
        <cylinderGeometry args={[0.036, 0.036, 0.11, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

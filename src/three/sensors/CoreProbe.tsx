import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Outlines } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { useSceneStore } from '../sceneStore';
import { COOLER, PARTS, SENSOR_POSITIONS } from '../dimensions';

function getThermalColor(temp: number, tempHigh: number): number {
  if (temp <= 0) return 0x38bdf8; // freezing cyan
  if (temp <= tempHigh) return 0x10b981; // optimal green
  return 0xef4444; // alarm red
}

export const CoreProbe: React.FC = () => {
  const collarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const hovered = useSceneStore((s) => s.hovered === 'coreProbe');
  const selected = useSceneStore((s) => s.selected === 'coreProbe');
  const xray = useSceneStore((s) => s.xray);
  const setHovered = useSceneStore((s) => s.setHovered);
  const selectSensor = useSceneStore((s) => s.selectSensor);

  const [px, py, pz] = SENSOR_POSITIONS.coreProbe;
  const { radius, length } = PARTS.ds18b20Probe;

  useFrame((state) => {
    if (!collarMatRef.current) return;
    const st = useFridgeStore.getState();
    const hex = getThermalColor(st.temperature, st.thresholds.tempHigh);
    collarMatRef.current.color.setHex(hex);
    collarMatRef.current.emissive.setHex(hex);
    const hot = st.temperature > st.thresholds.tempHigh;
    collarMatRef.current.emissiveIntensity = hot
      ? 1.4 + 0.9 * Math.sin(state.clock.elapsedTime * 10)
      : 1.05;
  });

  const highlighted = hovered || selected;

  return (
    <group position={[px, py, pz]}>
      {/* Nylon P-Clip clamping cable to underside of shelf 3 */}
      <mesh position={[0, COOLER.shelves[2] - py - 0.008, 0]}>
        <boxGeometry args={[0.016, 0.012, 0.016]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>

      {/* Heat-shrink black strain-relief boot */}
      <mesh position={[0, length / 2 + 0.008, 0]} renderOrder={xray ? 6 : 0}>
        <cylinderGeometry args={[radius * 1.15, radius * 1.25, 0.016, 14]} />
        <meshStandardMaterial color="#0f172a" roughness={0.75} />
      </mesh>

      {/* Dynamic Thermal Color Collar Ring */}
      <mesh position={[0, length / 2 - 0.002, 0]} renderOrder={xray ? 6 : 0}>
        <cylinderGeometry args={[radius * 1.38, radius * 1.38, 0.007, 16]} />
        <meshStandardMaterial
          ref={collarMatRef}
          color="#10b981"
          emissive="#10b981"
          emissiveIntensity={1.05}
          toneMapped={false}
        />
      </mesh>

      {/* Brushed Stainless Steel DS18B20 Probe Body (Ø6x50mm) */}
      <mesh renderOrder={xray ? 6 : 0} castShadow>
        <cylinderGeometry args={[radius, radius, length, 18]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
        {highlighted && <Outlines thickness={0.003} color="#38bdf8" />}
      </mesh>

      {/* Rounded Probe Tip */}
      <mesh position={[0, -length / 2, 0]} renderOrder={xray ? 6 : 0}>
        <sphereGeometry args={[radius, 14, 14]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
      </mesh>

      {/* Generous Invisible Hit Collider for effortless click/hover */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          selectSensor('coreProbe');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('coreProbe');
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

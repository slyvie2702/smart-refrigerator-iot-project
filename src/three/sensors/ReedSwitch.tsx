import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Outlines, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { useSceneStore } from '../sceneStore';
import {
  COOLER,
  LEFT_DOOR_PIVOT,
  PARTS,
  RIGHT_DOOR_PIVOT,
  SENSOR_POSITIONS
} from '../dimensions';

interface ReedSwitchProps {
  side: 'left' | 'right';
}

export const ReedSwitchBody: React.FC<ReedSwitchProps> = ({ side }) => {
  const id = side === 'left' ? 'reedLeft' : 'reedRight';
  const pos = side === 'left' ? SENSOR_POSITIONS.reedLeft : SENSOR_POSITIONS.reedRight;
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const hovered = useSceneStore((s) => s.hovered === id);
  const selected = useSceneStore((s) => s.selected === id);
  const xray = useSceneStore((s) => s.xray);
  const setHovered = useSceneStore((s) => s.setHovered);
  const selectSensor = useSceneStore((s) => s.selectSensor);

  useFrame(() => {
    if (!ledMatRef.current) return;
    const st = useFridgeStore.getState();
    const isOpen = side === 'left' ? st.doorLeftOpen : st.doorRightOpen;
    const hex = isOpen ? 0xef4444 : 0x10b981;
    ledMatRef.current.color.setHex(hex);
    ledMatRef.current.emissive.setHex(hex);
    ledMatRef.current.emissiveIntensity = isOpen ? 1.8 : 1.0;
  });

  const { w, h, d } = PARTS.mc38;
  const highlighted = hovered || selected;

  return (
    <group position={[pos[0], pos[1], pos[2]]}>
      {/* MC-38 Fixed Switch Block */}
      <RoundedBox args={[w, h, d]} radius={0.002} smoothness={2} renderOrder={xray ? 6 : 0} castShadow>
        <meshStandardMaterial color="#f1f5f9" roughness={0.45} metalness={0.05} />
        {highlighted && <Outlines thickness={0.003} color="#38bdf8" />}
      </RoundedBox>

      {/* 2 Mounting Screw Heads */}
      {[-w * 0.34, w * 0.34].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0, d / 2 + 0.0008]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0018, 0.0018, 0.0015, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}

      {/* Reed Contact Micro-LED (Green = Closed, Red = Open) */}
      <mesh position={[0, 0, d / 2 + 0.001]} renderOrder={xray ? 7 : 0}>
        <sphereGeometry args={[0.0022, 10, 10]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#10b981"
          emissive="#10b981"
          emissiveIntensity={1.0}
          toneMapped={false}
        />
      </mesh>

      {/* Generous Invisible Hit Collider */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          selectSensor(id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = 'grab';
        }}
      >
        <boxGeometry args={[0.068, 0.048, 0.048]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

export const ReedSwitchMagnet: React.FC<ReedSwitchProps> = ({ side }) => {
  const switchPos = side === 'left' ? SENSOR_POSITIONS.reedLeft : SENSOR_POSITIONS.reedRight;
  const pivot = side === 'left' ? LEFT_DOOR_PIVOT : RIGHT_DOOR_PIVOT;
  const { w, h, d } = PARTS.mc38;

  // Local position inside CoolerDoor pivot so when door is closed (rot=0), magnet sits 8mm below switch body
  const localX = switchPos[0] - pivot[0];
  const localY = COOLER.door.height / 2 + h / 2;
  const localZ = switchPos[2] - pivot[2];

  return (
    <group position={[localX, localY, localZ]}>
      <RoundedBox args={[w, h, d]} radius={0.002} smoothness={2} castShadow>
        <meshStandardMaterial color="#e2e8f0" roughness={0.45} metalness={0.05} />
      </RoundedBox>
      {[-w * 0.34, w * 0.34].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0, d / 2 + 0.0008]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0018, 0.0018, 0.0015, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
};

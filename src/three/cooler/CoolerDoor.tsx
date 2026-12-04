import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { useSceneStore } from '../sceneStore';
import { COOLER, LEFT_DOOR_PIVOT, RIGHT_DOOR_PIVOT } from '../dimensions';
import { coolerMaterials } from './materials';
import { createPullDecalTexture } from '../textures/proceduralTextures';

interface CoolerDoorProps {
  side: 'left' | 'right';
  magnetSlot?: React.ReactNode;
  sealOutlineSlot?: React.ReactNode;
}

export const CoolerDoor: React.FC<CoolerDoorProps> = ({ side, magnetSlot, sealOutlineSlot }) => {
  const pivotRef = useRef<THREE.Group>(null);
  const setHovered = useSceneStore((s) => s.setHovered);
  const toggleLeftDoor = useFridgeStore((s) => s.toggleLeftDoor);
  const toggleRightDoor = useFridgeStore((s) => s.toggleRightDoor);

  const pullTex = useMemo(() => createPullDecalTexture(), []);

  const { width, height, thickness, frameWidth, glassGap, openAngle } = COOLER.door;
  const dir = side === 'left' ? 1 : -1;
  const pivotPos = side === 'left' ? LEFT_DOOR_PIVOT : RIGHT_DOOR_PIVOT;
  const cx = dir * (width / 2);
  const cz = thickness / 2;

  const glassW = width - frameWidth * 2;
  const glassH = height - frameWidth * 2;

  useFrame((_, delta) => {
    if (!pivotRef.current) return;
    const st = useFridgeStore.getState();
    const isOpen = side === 'left' ? st.doorLeftOpen : st.doorRightOpen;
    const targetRot = isOpen ? (side === 'left' ? -openAngle : openAngle) : 0;
    const damp = 1 - Math.exp(-7.5 * Math.min(delta, 0.1));
    pivotRef.current.rotation.y = THREE.MathUtils.lerp(
      pivotRef.current.rotation.y,
      targetRot,
      damp
    );
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (side === 'left') toggleLeftDoor();
    else toggleRightDoor();
  };

  const handlePointerOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setHovered(side === 'left' ? 'leftDoor' : 'rightDoor');
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(null);
    document.body.style.cursor = 'grab';
  };

  // Handle near inner center edge
  const handleX = cx + dir * (width / 2 - frameWidth * 0.55);

  return (
    <group ref={pivotRef} position={[pivotPos[0], pivotPos[1], pivotPos[2]]}>
      {/* Top & Bottom Stainless Hinges */}
      {[-height / 2 + 0.015, height / 2 - 0.015].map((hy, i) => (
        <mesh
          key={i}
          position={[dir * 0.012, hy, 0.008]}
          material={coolerMaterials.chrome}
          castShadow
        >
          <cylinderGeometry args={[0.013, 0.013, 0.032, 16]} />
        </mesh>
      ))}

      {/* 4-Piece Brushed Aluminum Perimeter Frame */}
      <group
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Top rail */}
        <RoundedBox
          args={[width, frameWidth, thickness]}
          position={[cx, height / 2 - frameWidth / 2, cz]}
          radius={0.004}
          smoothness={2}
          material={coolerMaterials.aluminumFrame}
          castShadow
          receiveShadow
        />
        {/* Bottom rail */}
        <RoundedBox
          args={[width, frameWidth, thickness]}
          position={[cx, -height / 2 + frameWidth / 2, cz]}
          radius={0.004}
          smoothness={2}
          material={coolerMaterials.aluminumFrame}
          castShadow
          receiveShadow
        />
        {/* Outer hinge stile */}
        <RoundedBox
          args={[frameWidth, glassH, thickness]}
          position={[dir * (frameWidth / 2), 0, cz]}
          radius={0.004}
          smoothness={2}
          material={coolerMaterials.aluminumFrame}
          castShadow
          receiveShadow
        />
        {/* Inner meeting stile */}
        <RoundedBox
          args={[frameWidth, glassH, thickness]}
          position={[dir * (width - frameWidth / 2), 0, cz]}
          radius={0.004}
          smoothness={2}
          material={coolerMaterials.aluminumFrame}
          castShadow
          receiveShadow
        />

        {/* Double-Glazed Glass (2 panes + warm-edge inner metallic spacer) */}
        <mesh position={[cx, 0, cz + glassGap / 2]} material={coolerMaterials.glassPane}>
          <boxGeometry args={[glassW, glassH, 0.004]} />
        </mesh>
        <mesh position={[cx, 0, cz - glassGap / 2]} material={coolerMaterials.glassPane}>
          <boxGeometry args={[glassW, glassH, 0.004]} />
        </mesh>
        {/* Perimeter spacer frame between panes */}
        <mesh position={[cx, glassH / 2 - 0.004, cz]} material={coolerMaterials.darkAnodized}>
          <boxGeometry args={[glassW, 0.008, glassGap]} />
        </mesh>
        <mesh position={[cx, -glassH / 2 + 0.004, cz]} material={coolerMaterials.darkAnodized}>
          <boxGeometry args={[glassW, 0.008, glassGap]} />
        </mesh>

        {/* Hollow 4-Strip Magnetic Rubber Gasket (on inner face of frame, does NOT block glass) */}
        <mesh position={[cx, height / 2 - 0.022, -0.004]} material={coolerMaterials.gasket}>
          <boxGeometry args={[width - 0.02, 0.02, 0.012]} />
        </mesh>
        <mesh position={[cx, -height / 2 + 0.022, -0.004]} material={coolerMaterials.gasket}>
          <boxGeometry args={[width - 0.02, 0.02, 0.012]} />
        </mesh>
        <mesh position={[dir * 0.022, 0, -0.004]} material={coolerMaterials.gasket}>
          <boxGeometry args={[0.02, height - 0.05, 0.012]} />
        </mesh>
        <mesh position={[dir * (width - 0.022), 0, -0.004]} material={coolerMaterials.gasket}>
          <boxGeometry args={[0.02, height - 0.05, 0.012]} />
        </mesh>

        {/* Vertical Brushed Chrome Handle + Standoffs + PULL Decal */}
        <mesh
          position={[handleX, 0.02, thickness + 0.028]}
          material={coolerMaterials.chrome}
          castShadow
        >
          <cylinderGeometry args={[0.011, 0.011, 0.56, 20]} />
        </mesh>
        {[-0.22, 0.26].map((sy, idx) => (
          <mesh
            key={idx}
            position={[handleX, sy, thickness + 0.014]}
            rotation={[Math.PI / 2, 0, 0]}
            material={coolerMaterials.chrome}
          >
            <cylinderGeometry args={[0.009, 0.009, 0.028, 12]} />
          </mesh>
        ))}
        <mesh position={[handleX, 0.34, thickness + 0.002]}>
          <planeGeometry args={[0.028, 0.056]} />
          <meshStandardMaterial map={pullTex} roughness={0.3} />
        </mesh>
      </group>

      {/* MC-38 Magnet Slot (swings with door) */}
      {magnetSlot}

      {/* Seal Leak Glow Outline Slot */}
      {sealOutlineSlot}
    </group>
  );
};

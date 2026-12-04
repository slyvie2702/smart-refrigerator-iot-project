import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { FRONT_Z, INNER_BOTTOM, INNER_TOP, INNER_WIDTH } from '../dimensions';

export const InteriorLights: React.FC = () => {
  const pointLightRef = useRef<THREE.PointLight>(null);

  const stripMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f0f9ff',
        emissive: '#bae6fd',
        emissiveIntensity: 0.9,
        toneMapped: false
      }),
    []
  );

  useEffect(() => () => stripMat.dispose(), [stripMat]);

  const stripH = INNER_TOP - INNER_BOTTOM - 0.14;
  const midY = (INNER_TOP + INNER_BOTTOM) / 2;

  useFrame((_, delta) => {
    const st = useFridgeStore.getState();
    const anyOpen = st.doorLeftOpen || st.doorRightOpen;
    const damp = 1 - Math.exp(-7.5 * Math.min(delta, 0.1));

    const targetEmissive = anyOpen ? 1.75 : 0.85;
    const targetIntensity = anyOpen ? 2.1 : 0.95;

    stripMat.emissiveIntensity = THREE.MathUtils.lerp(
      stripMat.emissiveIntensity,
      targetEmissive,
      damp
    );

    if (pointLightRef.current) {
      pointLightRef.current.intensity = THREE.MathUtils.lerp(
        pointLightRef.current.intensity,
        targetIntensity,
        damp
      );
    }
  });

  return (
    <group>
      {/* Left & Right Vertical Diffuser LED Strips inside Front Cabinet */}
      {[-INNER_WIDTH / 2 + 0.02, INNER_WIDTH / 2 - 0.02].map((sx, idx) => (
        <mesh key={idx} position={[sx, midY, FRONT_Z - 0.055]} material={stripMat}>
          <boxGeometry args={[0.014, stripH, 0.018]} />
        </mesh>
      ))}

      {/* Mullion Back Vertical LED Strip */}
      <mesh position={[0, midY, FRONT_Z - 0.048]} material={stripMat}>
        <boxGeometry args={[0.016, stripH, 0.01]} />
      </mesh>

      {/* Interior Illumination Lights */}
      <pointLight
        ref={pointLightRef}
        color="#e0f2fe"
        intensity={0.95}
        distance={2.2}
        decay={2}
        position={[0, 1.56, 0.06]}
      />
    </group>
  );
};

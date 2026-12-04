import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { createSoftParticleTexture } from '../textures/proceduralTextures';

const COUNT = 110;

export const Airflow: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const sprite = useMemo(() => createSoftParticleTexture(), []);

  useEffect(() => () => sprite.dispose(), [sprite]);

  const { positions, speeds } = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const spd = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 0.84;
      pos[i * 3 + 1] = 0.25 + Math.random() * 1.38;
      pos[i * 3 + 2] = -0.20 + Math.random() * 0.42;
      spd[i] = 0.35 + Math.random() * 0.45;
    }
    return { positions: pos, speeds: spd };
  }, []);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const { cooling } = useFridgeStore.getState();
    pointsRef.current.visible = cooling;
    if (!cooling) return;

    const dt = Math.min(delta, 0.1);
    const now = state.clock.elapsedTime;
    const attr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      let py = attr.getY(i) - speeds[i] * dt;
      let pz = attr.getZ(i) + Math.sin(now * 3 + i) * 0.0012;
      if (py < 0.25) {
        py = 1.60;
        pz = -0.20 + Math.random() * 0.42;
      }
      attr.setY(i, py);
      attr.setZ(i, pz);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={COUNT} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        map={sprite}
        color="#7dd3fc"
        size={0.036}
        transparent
        opacity={0.72}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

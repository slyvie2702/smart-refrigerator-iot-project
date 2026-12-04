import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { COOLER, FRONT_Z } from '../dimensions';
import { coolerMaterials } from './materials';
import { createSoftParticleTexture } from '../textures/proceduralTextures';

const LEAK_COUNT = 90;

interface DoorSealOutlineProps {
  side: 'left' | 'right';
}

export const DoorSealOutline: React.FC<DoorSealOutlineProps> = ({ side }) => {
  const groupRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  const { width, height, thickness } = COOLER.door;
  const dir = side === 'left' ? 1 : -1;
  const cx = dir * (width / 2);
  const z = thickness + 0.004;
  const t = 0.013;

  useFrame((state) => {
    const st = useFridgeStore.getState();
    const doorsClosed = !(st.doorLeftOpen || st.doorRightOpen);
    const sealSuspect = !st.sealLeak && st.sealSuspectSec > 0 && doorsClosed;
    const active = st.sealLeak || sealSuspect;

    if (groupRef.current) {
      groupRef.current.visible = active;
    }

    const now = state.clock.elapsedTime;
    const pulse = 0.5 + 0.5 * Math.sin(now * (st.sealLeak ? 12 : 5));

    if (matRef.current && active) {
      matRef.current.color.setHex(st.sealLeak ? 0xf97316 : 0xfacc15);
      matRef.current.opacity = st.sealLeak ? 0.45 + pulse * 0.55 : 0.18 + pulse * 0.25;
    }

    // Update shared gasket emissive once (left side drives it cleanly)
    if (side === 'left') {
      if (active) {
        coolerMaterials.gasket.emissive.setHex(st.sealLeak ? 0xea580c : 0xca8a04);
        coolerMaterials.gasket.emissiveIntensity = st.sealLeak ? 0.6 + pulse * 1.2 : 0.35;
      } else {
        coolerMaterials.gasket.emissiveIntensity = 0;
      }
    }
  });

  const sharedMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        depthWrite: false
      }),
    []
  );

  useEffect(() => () => sharedMat.dispose(), [sharedMat]);

  return (
    <group ref={groupRef} visible={false}>
      <mesh position={[cx, height / 2 - t / 2, z]}>
        <boxGeometry args={[width, t, 0.004]} />
        <primitive object={sharedMat} attach="material" ref={matRef} />
      </mesh>
      <mesh position={[cx, -height / 2 + t / 2, z]}>
        <boxGeometry args={[width, t, 0.004]} />
        <primitive object={sharedMat} attach="material" />
      </mesh>
      <mesh position={[dir * (t / 2), 0, z]}>
        <boxGeometry args={[t, height, 0.004]} />
        <primitive object={sharedMat} attach="material" />
      </mesh>
      <mesh position={[dir * (width - t / 2), 0, z]}>
        <boxGeometry args={[t, height, 0.004]} />
        <primitive object={sharedMat} attach="material" />
      </mesh>
    </group>
  );
};

export const SealLeakParticles: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);
  const sprite = useMemo(() => createSoftParticleTexture(), []);

  useEffect(() => () => sprite.dispose(), [sprite]);

  const leakBaseZ = FRONT_Z + COOLER.door.thickness + 0.01;

  const { positions, speeds } = useMemo(() => {
    const pos = new Float32Array(LEAK_COUNT * 3);
    const spd = new Float32Array(LEAK_COUNT);
    for (let i = 0; i < LEAK_COUNT; i++) {
      const r = Math.random();
      if (r < 0.72) {
        pos[i * 3] = (Math.random() - 0.5) * 0.045;
        pos[i * 3 + 1] = 0.22 + Math.random() * 1.5;
      } else {
        pos[i * 3] = (Math.random() - 0.5) * 0.96;
        pos[i * 3 + 1] = r < 0.86 ? 1.75 : 0.19;
      }
      pos[i * 3 + 2] = leakBaseZ + Math.random() * 0.35;
      spd[i] = 0.12 + Math.random() * 0.22;
    }
    return { positions: pos, speeds: spd };
  }, [leakBaseZ]);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const { sealLeak } = useFridgeStore.getState();
    pointsRef.current.visible = sealLeak;
    if (!sealLeak) return;

    const dt = Math.min(delta, 0.1);
    const now = state.clock.elapsedTime;
    const attr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;

    for (let i = 0; i < LEAK_COUNT; i++) {
      let px = attr.getX(i) + Math.sin(now * 2 + i) * 0.0012;
      let py = attr.getY(i) + speeds[i] * dt * 0.35;
      let pz = attr.getZ(i) + speeds[i] * dt;
      if (pz > leakBaseZ + 0.42) {
        const r = Math.random();
        if (r < 0.72) {
          px = (Math.random() - 0.5) * 0.045;
          py = 0.22 + Math.random() * 1.5;
        } else {
          px = (Math.random() - 0.5) * 0.96;
          py = r < 0.86 ? 1.75 : 0.19;
        }
        pz = leakBaseZ;
      }
      attr.setXYZ(i, px, py, pz);
    }
    attr.needsUpdate = true;

    if (matRef.current) {
      matRef.current.opacity = 0.55 + 0.3 * Math.sin(now * 8);
    }
  });

  return (
    <points ref={pointsRef} visible={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={LEAK_COUNT} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        ref={matRef}
        map={sprite}
        color="#fb923c"
        size={0.052}
        transparent
        opacity={0.85}
        depthWrite={false}
      />
    </points>
  );
};

import React, { useRef } from 'react';
import { ContactShadows, PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO } from '@react-three/postprocessing';
import { useSceneStore } from './sceneStore';
import { Lighting } from './Lighting';
import { StoreRoom } from './environment/StoreRoom';
import { Cooler } from './cooler/Cooler';
import { SensorKit } from './sensors/SensorKit';
import { CameraRig } from './camera/CameraRig';

declare global {
  interface Window {
    __FRIDGE_PERF__?: { fps: number; drawCalls: number; triangles: number; quality: string };
  }
}

const PerfSampler: React.FC = () => {
  const { gl } = useThree();
  const framesRef = useRef(0);
  const accTimeRef = useRef(0);

  useFrame((_, delta) => {
    framesRef.current += 1;
    accTimeRef.current += delta;
    if (accTimeRef.current >= 1.0) {
      const fps = Math.round(framesRef.current / accTimeRef.current);
      const drawCalls = gl.info.render.calls;
      const triangles = gl.info.render.triangles;
      const st = useSceneStore.getState();
      const perf = { fps, drawCalls, triangles };
      st.setPerfStats(perf);
      window.__FRIDGE_PERF__ = { ...perf, quality: st.quality };
      framesRef.current = 0;
      accTimeRef.current = 0;
    }
  });

  return null;
};

export const FridgeScene: React.FC = () => {
  const quality = useSceneStore((s) => s.quality);
  const downgradeQuality = useSceneStore((s) => s.downgradeQuality);

  return (
    <>
      <color attach="background" args={['#0b0f18']} />
      <fog attach="fog" args={['#0b0f18', 4.5, 11]} />

      <PerformanceMonitor onDecline={() => downgradeQuality()} />
      <PerfSampler />

      <Lighting />
      <StoreRoom />
      <Cooler />
      <SensorKit />
      <CameraRig />

      {quality === 'high' && (
        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.42}
          scale={5}
          blur={1.8}
          far={2.5}
          resolution={256}
        />
      )}

      {quality === 'high' && (
        <EffectComposer multisampling={4}>
          <N8AO halfRes aoRadius={0.25} intensity={1.2} />
          <Bloom mipmapBlur luminanceThreshold={1.0} intensity={0.55} />
        </EffectComposer>
      )}
    </>
  );
};

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { useSceneStore } from '../sceneStore';
import { COOLER, FRONT_Z } from '../dimensions';
import { coolerMaterials } from './materials';
import { createCanopySignTexture, drawDigitalDisplay } from '../textures/displayPanel';

export const Canopy: React.FC = () => {
  const statusMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const alarmLightRef = useRef<THREE.PointLight>(null);
  const lastSigRef = useRef<string>('');
  const setHovered = useSceneStore((s) => s.setHovered);
  const setCameraPreset = useFridgeStore((s) => s.setCameraPreset);

  const canopyTex = useMemo(() => createCanopySignTexture(), []);

  const { canvas: dispCanvas, ctx: dispCtx, tex: dispTex } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { canvas, ctx, tex };
  }, []);

  useEffect(() => {
    return () => {
      canopyTex.dispose();
      dispTex.dispose();
    };
  }, [canopyTex, dispTex]);

  useFrame((state) => {
    const st = useFridgeStore.getState();
    const anyDoorOpen = st.doorLeftOpen || st.doorRightOpen;
    const now = state.clock.elapsedTime;

    // Redraw canopy OLED display texture only when telemetry signature changes
    const sig = `${st.temperature.toFixed(1)}|${st.humidity}|${st.cooling}|${st.buzzer}|${anyDoorOpen}|${st.doorOpenSeconds}|${st.doorTimeoutAlarm}|${st.mqttStatus}|${st.tempDoor.toFixed(1)}|${st.sealLeak}|${st.sealSuspectSec}|${st.thresholds.tempHigh}|${st.thresholds.doorOpenSec}|${st.thresholds.sealLeakSec}`;
    if (sig !== lastSigRef.current) {
      lastSigRef.current = sig;
      drawDigitalDisplay(dispCtx, {
        temperature: st.temperature,
        humidity: st.humidity,
        cooling: st.cooling,
        buzzer: st.buzzer,
        isDoorOpen: anyDoorOpen,
        doorOpenSeconds: st.doorOpenSeconds,
        isDoorTimeout: st.doorTimeoutAlarm,
        mqttStatus: st.mqttStatus,
        tempDoor: st.tempDoor,
        isSealLeak: st.sealLeak,
        sealSuspectSec: st.sealSuspectSec,
        thresholds: st.thresholds
      });
      dispTex.needsUpdate = true;
    }

    // Status LED bar & alarm beacon
    if (statusMatRef.current) {
      if (st.buzzer) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 16);
        statusMatRef.current.color.setHex(0xef4444);
        statusMatRef.current.emissive.setHex(0xef4444);
        statusMatRef.current.emissiveIntensity = 1.2 + pulse * 2.4;
        if (alarmLightRef.current) alarmLightRef.current.intensity = pulse * 1.6;
      } else if (st.cooling) {
        statusMatRef.current.color.setHex(0x38bdf8);
        statusMatRef.current.emissive.setHex(0x0ea5e9);
        statusMatRef.current.emissiveIntensity = 1.35;
        if (alarmLightRef.current) alarmLightRef.current.intensity = 0;
      } else {
        statusMatRef.current.color.setHex(0x10b981);
        statusMatRef.current.emissive.setHex(0x059669);
        statusMatRef.current.emissiveIntensity = 0.55;
        if (alarmLightRef.current) alarmLightRef.current.intensity = 0;
      }
    }
  });

  const canopyY = COOLER.bodyTop + COOLER.canopyHeight / 2; // 1.91
  const disp = COOLER.canopyDisplay;

  return (
    <group>
      {/* Canopy Housing Box (sits flush on bodyTop, forms flat roof at y = 2.02) */}
      <RoundedBox
        args={[COOLER.width, COOLER.canopyHeight, COOLER.depth]}
        position={[0, canopyY, 0]}
        radius={0.008}
        smoothness={2}
        material={coolerMaterials.darkAnodized}
        castShadow
        receiveShadow
      />

      {/* Illuminated Sign Face on Left 2/3 of Canopy */}
      <mesh position={[-0.175, canopyY + 0.008, FRONT_Z + 0.002]}>
        <planeGeometry args={[0.68, 0.17]} />
        <meshStandardMaterial
          map={canopyTex}
          emissive="#ffffff"
          emissiveMap={canopyTex}
          emissiveIntensity={1.15}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* Digital OLED Telemetry Display Bezel + Screen on Right 1/3 of Canopy */}
      <mesh
        position={[disp.x, disp.y + 0.008, FRONT_Z + 0.003]}
        material={coolerMaterials.darkPlinth}
      >
        <boxGeometry args={[disp.w + 0.018, disp.h + 0.018, 0.01]} />
      </mesh>
      <mesh
        position={[disp.x, disp.y + 0.008, disp.z]}
        onClick={(e) => {
          e.stopPropagation();
          setCameraPreset('display');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('display');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = 'grab';
        }}
      >
        <planeGeometry args={[disp.w, disp.h]} />
        <meshBasicMaterial map={dispTex} toneMapped={false} />
      </mesh>

      {/* Bottom Status LED Strip across Canopy Lip */}
      <mesh position={[0, COOLER.bodyTop + 0.014, FRONT_Z + 0.003]}>
        <boxGeometry args={[0.42, 0.012, 0.008]} />
        <meshStandardMaterial
          ref={statusMatRef}
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={1.3}
          toneMapped={false}
        />
      </mesh>
      <pointLight
        ref={alarmLightRef}
        color="#ef4444"
        intensity={0}
        distance={2.2}
        position={[0, COOLER.bodyTop + 0.02, FRONT_Z + 0.14]}
      />
    </group>
  );
};

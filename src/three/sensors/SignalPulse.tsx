import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSceneStore } from '../sceneStore';
import { PARTS, SENSOR_POSITIONS } from '../dimensions';
import { SENSOR_CABLES } from './sensorCurves';

const CURVES = [
  SENSOR_CABLES.coreCable,
  SENSOR_CABLES.doorCable,
  SENSOR_CABLES.reedLeftCable,
  SENSOR_CABLES.reedRightCable
] as const;

const TRAVEL_DURATION = 0.65;
const WIFI_RING_DURATION = 0.5;

export const SignalPulse: React.FC = () => {
  const pulseSeq = useSceneStore((s) => s.pulseSeq);
  const headRefs = useRef<(THREE.Mesh | null)[]>([]);
  const tailRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wifiRingRef = useRef<THREE.Mesh>(null);

  const travelProgressRef = useRef<number | null>(null);
  const wifiProgressRef = useRef<number | null>(null);
  const tmpVec = useRef(new THREE.Vector3());

  useEffect(() => {
    if (pulseSeq === 0) return;
    // Skip re-trigger if a pulse is already traveling to avoid overlapping clutter
    if (travelProgressRef.current !== null) return;
    travelProgressRef.current = 0;
  }, [pulseSeq]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);

    if (travelProgressRef.current !== null) {
      travelProgressRef.current += dt / TRAVEL_DURATION;
      const rawT = travelProgressRef.current;

      if (rawT >= 1) {
        travelProgressRef.current = null;
        wifiProgressRef.current = 0;
        headRefs.current.forEach((m) => {
          if (m) m.visible = false;
        });
        tailRefs.current.forEach((m) => {
          if (m) m.visible = false;
        });
      } else {
        // Ease-in-out cubic
        const eased = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const tailT = Math.max(0, eased - 0.055);

        CURVES.forEach((curve, i) => {
          const head = headRefs.current[i];
          const tail = tailRefs.current[i];
          if (head) {
            curve.getPointAt(eased, tmpVec.current);
            head.position.copy(tmpVec.current);
            head.visible = true;
          }
          if (tail) {
            curve.getPointAt(tailT, tmpVec.current);
            tail.position.copy(tmpVec.current);
            tail.visible = true;
          }
        });
      }
    }

    if (wifiRingRef.current) {
      if (wifiProgressRef.current !== null) {
        wifiProgressRef.current += dt / WIFI_RING_DURATION;
        const p = wifiProgressRef.current;
        if (p >= 1) {
          wifiProgressRef.current = null;
          wifiRingRef.current.visible = false;
        } else {
          wifiRingRef.current.visible = true;
          const s = 1 + p * 4.2;
          wifiRingRef.current.scale.set(s, s, 1);
          wifiRingRef.current.position.y = SENSOR_POSITIONS.controlBox[1] + PARTS.controlBox.h + 0.015 + p * 0.05;
          const mat = wifiRingRef.current.material as THREE.MeshBasicMaterial;
          mat.opacity = (1 - p) * 0.85;
        }
      }
    }
  });

  return (
    <group>
      {CURVES.map((_, i) => (
        <React.Fragment key={i}>
          <mesh
            ref={(el) => {
              headRefs.current[i] = el;
            }}
            visible={false}
            renderOrder={10}
          >
            <sphereGeometry args={[0.0085, 10, 10]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
          <mesh
            ref={(el) => {
              tailRefs.current[i] = el;
            }}
            visible={false}
            renderOrder={10}
          >
            <sphereGeometry args={[0.0055, 8, 8]} />
            <meshBasicMaterial color="#7dd3fc" transparent opacity={0.55} toneMapped={false} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Wi-Fi Packet Broadcast Ring above ESP32 Antenna */}
      <mesh
        ref={wifiRingRef}
        position={[SENSOR_POSITIONS.controlBox[0] + 0.003, SENSOR_POSITIONS.controlBox[1] + PARTS.controlBox.h + 0.015, SENSOR_POSITIONS.controlBox[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={10}
      >
        <ringGeometry args={[0.014, 0.02, 24]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

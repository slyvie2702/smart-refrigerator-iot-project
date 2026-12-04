import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Outlines, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { useSceneStore } from '../sceneStore';
import { PARTS, SENSOR_POSITIONS } from '../dimensions';
import { coolerMaterials } from '../cooler/materials';
import { createEsp32AntennaTexture } from '../textures/proceduralTextures';

export const ControlBox: React.FC = () => {
  const coolingLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const alarmLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const mqttLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const waveRing1Ref = useRef<THREE.Mesh>(null);
  const waveRing2Ref = useRef<THREE.Mesh>(null);
  const pinsMeshRef = useRef<THREE.InstancedMesh>(null);

  const hovered = useSceneStore((s) => s.hovered === 'controlBox');
  const selected = useSceneStore((s) => s.selected === 'controlBox');
  const xray = useSceneStore((s) => s.xray);
  const setHovered = useSceneStore((s) => s.setHovered);
  const selectSensor = useSceneStore((s) => s.selectSensor);

  const antennaTex = useMemo(() => createEsp32AntennaTexture(), []);
  useEffect(() => () => antennaTex.dispose(), [antennaTex]);

  const pinGeo = useMemo(() => new THREE.BoxGeometry(0.0012, 0.008, 0.0012), []);
  const pinMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.9, roughness: 0.2 }),
    []
  );

  // 2x15 header pins for ESP32 DevKit V1
  useLayoutEffect(() => {
    if (!pinsMeshRef.current) return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let row = 0; row < 2; row++) {
      const z = row === 0 ? -0.011 : 0.011;
      for (let col = 0; col < 15; col++) {
        const x = -0.0175 + col * 0.00254;
        dummy.position.set(x, 0.012, z);
        dummy.updateMatrix();
        pinsMeshRef.current.setMatrixAt(idx++, dummy.matrix);
      }
    }
    pinsMeshRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((state) => {
    const st = useFridgeStore.getState();
    const t = state.clock.elapsedTime;

    if (coolingLedMatRef.current) {
      coolingLedMatRef.current.emissiveIntensity = st.cooling ? 2.1 : 0.08;
      coolingLedMatRef.current.color.setHex(st.cooling ? 0x22c55e : 0x14532d);
    }

    if (alarmLedMatRef.current) {
      const alarmPulse = st.buzzer ? 1.5 + 1.5 * Math.sin(t * 14) : 0.08;
      alarmLedMatRef.current.emissiveIntensity = alarmPulse;
      alarmLedMatRef.current.color.setHex(st.buzzer ? 0xef4444 : 0x7f1d1d);
    }

    if (mqttLedMatRef.current) {
      const connected = st.mqttStatus === 'CONNECTED' || st.mqttStatus === 'SIMULATED';
      const blink = connected ? Math.sin(t * 2.5) > 0.4 : Math.sin(t * 10) > 0;
      mqttLedMatRef.current.emissiveIntensity = blink ? 1.9 : 0.1;
      mqttLedMatRef.current.color.setHex(connected ? 0x38bdf8 : 0xf59e0b);
    }

    // Expanding red acoustic wave rings above buzzer when buzzer is active
    [waveRing1Ref.current, waveRing2Ref.current].forEach((ring, i) => {
      if (!ring) return;
      ring.visible = st.buzzer;
      if (!st.buzzer) return;
      const phase = ((t * 1.4 + i * 0.5) % 1);
      const scale = 1 + phase * 3.2;
      ring.scale.set(scale, scale, 1);
      ring.position.y = PARTS.controlBox.h + 0.01 + phase * 0.04;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - phase) * 0.75;
    });
  });

  const [bx, by, bz] = SENSOR_POSITIONS.controlBox;
  const { w, h, d } = PARTS.controlBox;
  const { w: ew, d: ed, h: eh } = PARTS.esp32;
  const highlighted = hovered || selected;

  return (
    <group position={[bx, by, bz]}>
      {/* Main Gray ABS Enclosure Base */}
      <RoundedBox
        args={[w, h - 0.012, d]}
        position={[0, (h - 0.012) / 2, 0]}
        radius={0.004}
        smoothness={2}
        material={coolerMaterials.absGrey}
        renderOrder={xray ? 5 : 0}
        castShadow
        receiveShadow
      >
        {highlighted && <Outlines thickness={0.003} color="#38bdf8" />}
      </RoundedBox>

      {/* Translucent Smoked Polycarbonate Lid */}
      <RoundedBox
        args={[w + 0.002, 0.014, d + 0.002]}
        position={[0, h - 0.007, 0]}
        radius={0.003}
        smoothness={2}
        material={coolerMaterials.smokeLid}
        renderOrder={xray ? 4 : 1}
      />

      {/* 4 Lid Corner Screws */}
      {[
        [-w / 2 + 0.01, -d / 2 + 0.01],
        [w / 2 - 0.01, -d / 2 + 0.01],
        [-w / 2 + 0.01, d / 2 - 0.01],
        [w / 2 - 0.01, d / 2 - 0.01]
      ].map(([sx, sz], idx) => (
        <mesh key={idx} position={[sx, h + 0.001, sz]}>
          <cylinderGeometry args={[0.0022, 0.0022, 0.002, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}

      {/* 3 Rear PG7 Cable Glands (Core, Door, Reeds) */}
      {[-0.035, 0, 0.035].map((gx, idx) => (
        <mesh key={idx} position={[gx, 0.022, -d / 2 - 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0065, 0.0075, 0.014, 12]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
      ))}

      {/* ESP32 DevKit V1 PCB inside Box */}
      <group position={[-0.018, 0.014, 0]}>
        {/* Matte Black PCB (52x28mm) */}
        <mesh position={[0, 0.008, 0]} renderOrder={xray ? 6 : 0}>
          <boxGeometry args={[ew, eh, ed]} />
          <meshStandardMaterial color="#111827" roughness={0.5} metalness={0.2} />
        </mesh>

        {/* ESP-WROOM-32 Brushed Silver RF Shield */}
        <mesh position={[0.008, 0.0105, 0]} renderOrder={xray ? 6 : 0}>
          <boxGeometry args={[0.018, 0.0035, 0.016]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
        </mesh>

        {/* PCB Meander WiFi Antenna */}
        <mesh position={[0.021, 0.0091, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.009, 0.018]} />
          <meshStandardMaterial map={antennaTex} roughness={0.4} />
        </mesh>

        {/* Micro-USB Port */}
        <mesh position={[-ew / 2 + 0.002, 0.0105, 0]}>
          <boxGeometry args={[0.006, 0.003, 0.008]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* 2x15 Gold Header Pins */}
        <instancedMesh ref={pinsMeshRef} args={[pinGeo, pinMat, 30]} />

        {/* Onboard Power Red LED & Blinking MQTT Blue LED */}
        <mesh position={[-0.018, 0.010, -0.005]}>
          <boxGeometry args={[0.0025, 0.0015, 0.0018]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
        <mesh position={[-0.012, 0.010, 0.005]}>
          <boxGeometry args={[0.0025, 0.0015, 0.0018]} />
          <meshStandardMaterial
            ref={mqttLedMatRef}
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>

        {/* 4.7kΩ Pull-up Resistor for DS18B20 OneWire Bus */}
        <mesh position={[0.018, 0.010, -0.007]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0012, 0.0012, 0.0055, 8]} />
          <meshStandardMaterial color="#d6c69c" roughness={0.5} />
        </mesh>
      </group>

      {/* Front Panel 5mm Green LED (COOLING - GPIO26) & 5mm Red LED (ALARM - GPIO14) */}
      {[
        { x: -0.025, ref: coolingLedMatRef, color: '#22c55e' },
        { x: 0.025, ref: alarmLedMatRef, color: '#ef4444' }
      ].map((led, idx) => (
        <group key={idx} position={[led.x, h * 0.48, d / 2]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0048, 0.0048, 0.004, 12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.003]} renderOrder={xray ? 7 : 0}>
            <sphereGeometry args={[PARTS.led5mm, 12, 12]} />
            <meshStandardMaterial
              ref={led.ref}
              color={led.color}
              emissive={led.color}
              emissiveIntensity={1.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Top 12mm Active Piezo Buzzer (GPIO27) */}
      <group position={[0.042, h, 0.012]}>
        <mesh position={[0, PARTS.buzzer12mm.h / 2, 0]} castShadow renderOrder={xray ? 6 : 0}>
          <cylinderGeometry args={[PARTS.buzzer12mm.r, PARTS.buzzer12mm.r, PARTS.buzzer12mm.h, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.45} />
        </mesh>
        <mesh position={[0, PARTS.buzzer12mm.h + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.002, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.3} />
        </mesh>
      </group>

      {/* Expanding Buzzer Acoustic Wave Rings */}
      {[waveRing1Ref, waveRing2Ref].map((rRef, idx) => (
        <mesh
          key={idx}
          ref={rRef}
          position={[0.042, h + 0.01, 0.012]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.01, 0.014, 24]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.7} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}

      {/* Invisible Hit Collider */}
      <mesh
        position={[0, h / 2, 0]}
        onClick={(e) => {
          e.stopPropagation();
          selectSensor('controlBox');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered('controlBox');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = 'grab';
        }}
      >
        <boxGeometry args={[w + 0.04, h + 0.04, d + 0.04]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

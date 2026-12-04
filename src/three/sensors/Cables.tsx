import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSceneStore } from '../sceneStore';
import { PARTS, ROOF_GROMMET } from '../dimensions';
import { SENSOR_CABLES } from './sensorCurves';

export const Cables: React.FC = () => {
  const xray = useSceneStore((s) => s.xray);

  const geos = useMemo(() => {
    const r = PARTS.ds18b20Probe.cableRadius;
    return {
      core: new THREE.TubeGeometry(SENSOR_CABLES.coreCable, 40, r, 8, false),
      door: new THREE.TubeGeometry(SENSOR_CABLES.doorCable, 40, r, 8, false),
      reedL: new THREE.TubeGeometry(SENSOR_CABLES.reedLeftCable, 32, r * 0.85, 8, false),
      reedR: new THREE.TubeGeometry(SENSOR_CABLES.reedRightCable, 32, r * 0.85, 8, false)
    };
  }, []);

  // Small nylon cable clips sampled along the curves
  const clipPoints = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    [0.25, 0.55, 0.8].forEach((t) => pts.push(SENSOR_CABLES.coreCable.getPointAt(t)));
    [0.2, 0.5, 0.78].forEach((t) => pts.push(SENSOR_CABLES.doorCable.getPointAt(t)));
    [0.35, 0.7].forEach((t) => pts.push(SENSOR_CABLES.reedLeftCable.getPointAt(t)));
    [0.35, 0.7].forEach((t) => pts.push(SENSOR_CABLES.reedRightCable.getPointAt(t)));
    return pts;
  }, []);

  return (
    <group>
      {/* Roof Wire Grommet Ring */}
      <mesh position={[ROOF_GROMMET[0], ROOF_GROMMET[1] + 0.002, ROOF_GROMMET[2]]}>
        <cylinderGeometry args={[0.014, 0.016, 0.008, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.7} />
      </mesh>

      {/* Core DS18B20 Cable (Cyan tracer) */}
      <mesh geometry={geos.core} renderOrder={xray ? 5 : 0}>
        <meshStandardMaterial
          color={xray ? '#38bdf8' : '#1e293b'}
          emissive={xray ? '#0284c7' : '#000000'}
          emissiveIntensity={xray ? 0.9 : 0}
          roughness={0.55}
        />
      </mesh>

      {/* Door DS18B20 Cable (Amber tracer) */}
      <mesh geometry={geos.door} renderOrder={xray ? 5 : 0}>
        <meshStandardMaterial
          color={xray ? '#fb923c' : '#1e293b'}
          emissive={xray ? '#ea580c' : '#000000'}
          emissiveIntensity={xray ? 0.9 : 0}
          roughness={0.55}
        />
      </mesh>

      {/* MC-38 Left & Right Cables */}
      <mesh geometry={geos.reedL} renderOrder={xray ? 5 : 0}>
        <meshStandardMaterial
          color={xray ? '#34d399' : '#334155'}
          emissive={xray ? '#059669' : '#000000'}
          emissiveIntensity={xray ? 0.85 : 0}
          roughness={0.55}
        />
      </mesh>
      <mesh geometry={geos.reedR} renderOrder={xray ? 5 : 0}>
        <meshStandardMaterial
          color={xray ? '#34d399' : '#334155'}
          emissive={xray ? '#059669' : '#000000'}
          emissiveIntensity={xray ? 0.85 : 0}
          roughness={0.55}
        />
      </mesh>

      {/* Cable Mounting Clips */}
      {clipPoints.map((pt, idx) => (
        <mesh key={idx} position={[pt.x, pt.y, pt.z]}>
          <boxGeometry args={[0.009, 0.009, 0.009]} />
          <meshStandardMaterial color="#64748b" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
};

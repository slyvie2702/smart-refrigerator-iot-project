import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useFridgeStore } from '../../store/fridgeStore';
import { INNER_BACK_Z, INNER_TOP } from '../dimensions';
import { coolerMaterials } from './materials';

function createCurvedBladeGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.018, -0.008);
  shape.quadraticCurveTo(0.062, -0.018, 0.105, -0.004);
  shape.lineTo(0.105, 0.018);
  shape.quadraticCurveTo(0.062, 0.008, 0.018, 0.012);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.001,
    bevelSize: 0.001,
    bevelSegments: 2
  });
  geo.center();
  return geo;
}

export const EvaporatorFan: React.FC = () => {
  const bladesGroupRef = useRef<THREE.Group>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const bladeGeo = useMemo(() => createCurvedBladeGeo(), []);
  const bladeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        metalness: 0.5,
        roughness: 0.22,
        emissive: '#0284c7',
        emissiveIntensity: 0.5
      }),
    []
  );

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
      bladeMat.dispose();
    };
  }, [bladeGeo, bladeMat]);

  useFrame((_, delta) => {
    const { cooling } = useFridgeStore.getState();
    const dt = Math.min(delta, 0.1);
    if (bladesGroupRef.current && cooling) {
      bladesGroupRef.current.rotation.z -= dt * 15;
    }
    bladeMat.color.setHex(cooling ? 0x38bdf8 : 0x64748b);
    bladeMat.emissive.setHex(cooling ? 0x0284c7 : 0x000000);
    bladeMat.emissiveIntensity = cooling ? 0.55 : 0;

    if (ledMatRef.current) {
      ledMatRef.current.color.setHex(cooling ? 0x38bdf8 : 0x475569);
      ledMatRef.current.emissive.setHex(cooling ? 0x0ea5e9 : 0x000000);
      ledMatRef.current.emissiveIntensity = cooling ? 1.6 : 0;
    }
  });

  return (
    <group position={[0, INNER_TOP - 0.17, INNER_BACK_Z + 0.025]}>
      {/* ABS Evaporator Shroud Housing */}
      <RoundedBox
        args={[0.48, 0.28, 0.03]}
        radius={0.006}
        smoothness={2}
        material={coolerMaterials.interiorLiner}
        castShadow
      />

      {/* Recessed Circular Vent Ring */}
      <mesh position={[0, 0, 0.017]} material={coolerMaterials.darkAnodized}>
        <torusGeometry args={[0.115, 0.011, 14, 32]} />
      </mesh>
      <mesh position={[0, 0, 0.016]}>
        <circleGeometry args={[0.112, 24]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>

      {/* Rotating 6-Blade Impeller */}
      <group ref={bladesGroupRef} position={[0, 0, 0.022]}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = (i * Math.PI) / 3;
          return (
            <group key={i} rotation={[0, 0, angle]}>
              <mesh
                geometry={bladeGeo}
                material={bladeMat}
                position={[0.056, 0, 0]}
                rotation={[0.35, 0, 0]}
              />
            </group>
          );
        })}
        <mesh rotation={[Math.PI / 2, 0, 0]} material={coolerMaterials.chrome}>
          <cylinderGeometry args={[0.024, 0.024, 0.016, 16]} />
        </mesh>
      </group>

      {/* Cooling Indicator Dot */}
      <mesh position={[0.19, 0.10, 0.018]}>
        <sphereGeometry args={[0.009, 12, 12]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={1.5}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

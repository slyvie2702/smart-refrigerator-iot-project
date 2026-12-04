import React, { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  COOLER,
  FRONT_Z,
  INNER_BACK_Z,
  INNER_BOTTOM,
  INNER_TOP,
  INNER_WIDTH,
  WALL_OUTLET
} from '../dimensions';
import { coolerMaterials } from './materials';

export const CoolerCabinet: React.FC = () => {
  // Louvered plinth vent slats (16 horizontal bars across bottom front)
  const slatTransforms = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < 6; i++) {
      arr.push(COOLER.feetHeight + 0.02 + i * 0.015);
    }
    return arr;
  }, []);

  // Curved black power cord from back of cooler into convenience-store wall outlet
  const powerCordGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, 0.24, -COOLER.depth / 2 - 0.01),
      new THREE.Vector3(0.45, 0.12, -COOLER.depth / 2 - 0.06),
      new THREE.Vector3(0.62, 0.14, WALL_OUTLET[2] + 0.05),
      new THREE.Vector3(WALL_OUTLET[0], WALL_OUTLET[1], WALL_OUTLET[2] + 0.02)
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.0055, 8, false);
  }, []);

  const bodyHeight = COOLER.bodyTop - COOLER.bodyBottom; // 1.66
  const bodyCenterY = (COOLER.bodyBottom + COOLER.bodyTop) / 2; // 0.97
  const innerHeight = INNER_TOP - INNER_BOTTOM; // 1.56
  const innerCenterY = (INNER_TOP + INNER_BOTTOM) / 2; // 0.97
  const innerDepth = FRONT_Z - INNER_BACK_Z; // 0.57

  return (
    <group>
      {/* 4 Leveling Casters / Feet */}
      {[
        [-COOLER.width / 2 + 0.07, -COOLER.depth / 2 + 0.07],
        [COOLER.width / 2 - 0.07, -COOLER.depth / 2 + 0.07],
        [-COOLER.width / 2 + 0.07, COOLER.depth / 2 - 0.07],
        [COOLER.width / 2 - 0.07, COOLER.depth / 2 - 0.07]
      ].map(([fx, fz], idx) => (
        <mesh
          key={idx}
          position={[fx, COOLER.feetHeight / 2, fz]}
          material={coolerMaterials.darkAnodized}
          castShadow
        >
          <cylinderGeometry args={[0.026, 0.03, COOLER.feetHeight, 16]} />
        </mesh>
      ))}

      {/* Lower Compressor Plinth */}
      <RoundedBox
        args={[COOLER.width - 0.02, COOLER.plinthHeight - COOLER.feetHeight, COOLER.depth - 0.02]}
        position={[0, (COOLER.plinthHeight + COOLER.feetHeight) / 2, 0]}
        radius={0.006}
        smoothness={2}
        material={coolerMaterials.darkPlinth}
        castShadow
        receiveShadow
      />

      {/* Front Louvered Condenser Grille Slats */}
      {slatTransforms.map((sy, idx) => (
        <mesh
          key={idx}
          position={[0, sy, FRONT_Z - 0.005]}
          rotation={[0.35, 0, 0]}
          material={coolerMaterials.darkAnodized}
        >
          <boxGeometry args={[COOLER.width - 0.12, 0.008, 0.012]} />
        </mesh>
      ))}

      {/* Hollow Insulated Cabinet Outer Shell (Left, Right, Bottom, Top, Rear) */}
      {/* Bottom Slab */}
      <RoundedBox
        args={[COOLER.width, COOLER.wall, COOLER.depth]}
        position={[0, COOLER.bodyBottom + COOLER.wall / 2, 0]}
        radius={0.006}
        smoothness={2}
        material={coolerMaterials.cabinetWhite}
        castShadow
        receiveShadow
      />

      {/* Top Slab of Refrigerated Body */}
      <RoundedBox
        args={[COOLER.width, COOLER.wall, COOLER.depth]}
        position={[0, COOLER.bodyTop - COOLER.wall / 2, 0]}
        radius={0.006}
        smoothness={2}
        material={coolerMaterials.cabinetWhite}
        castShadow
        receiveShadow
      />

      {/* Left Wall */}
      <RoundedBox
        args={[COOLER.wall, bodyHeight, COOLER.depth]}
        position={[-COOLER.width / 2 + COOLER.wall / 2, bodyCenterY, 0]}
        radius={0.006}
        smoothness={2}
        material={coolerMaterials.cabinetWhite}
        castShadow
        receiveShadow
      />

      {/* Right Wall */}
      <RoundedBox
        args={[COOLER.wall, bodyHeight, COOLER.depth]}
        position={[COOLER.width / 2 - COOLER.wall / 2, bodyCenterY, 0]}
        radius={0.006}
        smoothness={2}
        material={coolerMaterials.cabinetWhite}
        castShadow
        receiveShadow
      />

      {/* Rear Insulated Wall */}
      <mesh
        position={[0, bodyCenterY, -COOLER.depth / 2 + COOLER.wall / 2]}
        material={coolerMaterials.cabinetWhite}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[INNER_WIDTH, bodyHeight - COOLER.wall * 2, COOLER.wall]} />
      </mesh>

      {/* Rear Dark Condenser Protective Grille Panel */}
      <mesh
        position={[0, 0.36, -COOLER.depth / 2 - 0.006]}
        material={coolerMaterials.darkAnodized}
      >
        <boxGeometry args={[COOLER.width - 0.14, 0.44, 0.01]} />
      </mesh>

      {/* Power Cord + Plug */}
      <mesh geometry={powerCordGeo} material={coolerMaterials.darkAnodized} castShadow />

      {/* Satin White ABS Interior Liner */}
      <mesh position={[0, innerCenterY, INNER_BACK_Z + 0.006]} material={coolerMaterials.interiorLiner} receiveShadow>
        <boxGeometry args={[INNER_WIDTH, innerHeight, 0.012]} />
      </mesh>
      <mesh
        position={[-INNER_WIDTH / 2 + 0.006, innerCenterY, (INNER_BACK_Z + FRONT_Z) / 2]}
        material={coolerMaterials.interiorLiner}
        receiveShadow
      >
        <boxGeometry args={[0.012, innerHeight, innerDepth]} />
      </mesh>
      <mesh
        position={[INNER_WIDTH / 2 - 0.006, innerCenterY, (INNER_BACK_Z + FRONT_Z) / 2]}
        material={coolerMaterials.interiorLiner}
        receiveShadow
      >
        <boxGeometry args={[0.012, innerHeight, innerDepth]} />
      </mesh>
      <mesh
        position={[0, INNER_BOTTOM + 0.006, (INNER_BACK_Z + FRONT_Z) / 2]}
        material={coolerMaterials.interiorLiner}
        receiveShadow
      >
        <boxGeometry args={[INNER_WIDTH, 0.012, innerDepth]} />
      </mesh>
      <mesh
        position={[0, INNER_TOP - 0.006, (INNER_BACK_Z + FRONT_Z) / 2]}
        material={coolerMaterials.interiorLiner}
      >
        <boxGeometry args={[INNER_WIDTH, 0.012, innerDepth]} />
      </mesh>

      {/* Fixed Center Vertical Mullion Pillar */}
      <mesh
        position={[0, innerCenterY, FRONT_Z - 0.022]}
        material={coolerMaterials.darkAnodized}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[COOLER.mullionWidth, innerHeight, 0.044]} />
      </mesh>

      {/* Dark Anodized Front Frame Trim around Opening */}
      <mesh position={[0, COOLER.bodyTop - 0.024, FRONT_Z - 0.008]} material={coolerMaterials.darkAnodized}>
        <boxGeometry args={[COOLER.width - 0.01, 0.048, 0.022]} />
      </mesh>
      <mesh position={[0, COOLER.bodyBottom + 0.024, FRONT_Z - 0.008]} material={coolerMaterials.darkAnodized}>
        <boxGeometry args={[COOLER.width - 0.01, 0.048, 0.022]} />
      </mesh>
    </group>
  );
};

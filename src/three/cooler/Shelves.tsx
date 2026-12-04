import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { COOLER, INNER_WIDTH } from '../dimensions';
import { coolerMaterials } from './materials';
import { createPriceRailTexture } from '../textures/proceduralTextures';

const SHELF_PRICES = [
  ['12.000đ', '12.000đ', '15.000đ', '10.000đ'],
  ['15.000đ', '18.000đ', '12.000đ', '15.000đ'],
  ['10.000đ', '10.000đ', '14.000đ', '14.000đ'],
  ['16.000đ', '16.000đ', '20.000đ', '18.000đ']
];

const WIRE_COUNT = 17;
const CROSS_ZS = [-0.18, -0.06, 0.06, 0.18] as const;

export const Shelves: React.FC = () => {
  const longWiresRef = useRef<THREE.InstancedMesh>(null);
  const crossWiresRef = useRef<THREE.InstancedMesh>(null);

  const shelfW = INNER_WIDTH - 0.04; // 0.96
  const shelfD = 0.44;

  const priceTextures = useMemo(
    () => SHELF_PRICES.map((row) => createPriceRailTexture(row)),
    []
  );

  const wireGeoLong = useMemo(
    () => new THREE.CylinderGeometry(0.0022, 0.0022, shelfD, 6),
    [shelfD]
  );
  const wireGeoCross = useMemo(
    () => new THREE.CylinderGeometry(0.0032, 0.0032, shelfW, 6),
    [shelfW]
  );

  useEffect(() => {
    return () => {
      priceTextures.forEach((t) => t.dispose());
      wireGeoLong.dispose();
      wireGeoCross.dispose();
    };
  }, [priceTextures, wireGeoLong, wireGeoCross]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (longWiresRef.current) {
      let idx = 0;
      COOLER.shelves.forEach((sy) => {
        for (let i = 0; i < WIRE_COUNT; i++) {
          const wx = -shelfW / 2 + 0.02 + (i / (WIRE_COUNT - 1)) * (shelfW - 0.04);
          dummy.position.set(wx, sy, -0.02);
          dummy.rotation.set(Math.PI / 2, 0, 0);
          dummy.updateMatrix();
          longWiresRef.current!.setMatrixAt(idx++, dummy.matrix);
        }
      });
      longWiresRef.current.instanceMatrix.needsUpdate = true;
    }

    if (crossWiresRef.current) {
      let idx = 0;
      COOLER.shelves.forEach((sy) => {
        CROSS_ZS.forEach((cz) => {
          dummy.position.set(0, sy - 0.003, -0.02 + cz);
          dummy.rotation.set(0, 0, Math.PI / 2);
          dummy.updateMatrix();
          crossWiresRef.current!.setMatrixAt(idx++, dummy.matrix);
        });
      });
      crossWiresRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [shelfW]);

  return (
    <group>
      {/* Instanced Chrome Wire Rods across all 4 shelves (2 draw calls total) */}
      <instancedMesh
        ref={longWiresRef}
        args={[wireGeoLong, coolerMaterials.chrome, COOLER.shelves.length * WIRE_COUNT]}
      />
      <instancedMesh
        ref={crossWiresRef}
        args={[wireGeoCross, coolerMaterials.chrome, COOLER.shelves.length * CROSS_ZS.length]}
      />

      {/* Front Price Rails & Side Support Clips */}
      {COOLER.shelves.map((sy, sIdx) => (
        <group key={sy} position={[0, sy, -0.02]}>
          <mesh position={[0, -0.003, shelfD / 2 + 0.008]} material={coolerMaterials.cabinetWhite}>
            <boxGeometry args={[shelfW, 0.024, 0.014]} />
          </mesh>
          <mesh position={[0, -0.003, shelfD / 2 + 0.016]}>
            <planeGeometry args={[shelfW - 0.02, 0.02]} />
            <meshStandardMaterial map={priceTextures[sIdx % priceTextures.length]} roughness={0.35} />
          </mesh>
          {[-shelfW / 2 - 0.005, shelfW / 2 + 0.005].map((bx, i) => (
            <mesh key={i} position={[bx, -0.008, 0]} material={coolerMaterials.darkAnodized}>
              <boxGeometry args={[0.014, 0.018, shelfD - 0.04]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

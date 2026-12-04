import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { COOLER } from '../dimensions';
import { registerProductMaterial } from './materials';
import { createDrinkLabelTexture } from '../textures/proceduralTextures';

type Pos3 = [number, number, number];

function createCanGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.033, 0.008),
    new THREE.Vector2(0.033, 0.102),
    new THREE.Vector2(0.028, 0.112),
    new THREE.Vector2(0.028, 0.116),
    new THREE.Vector2(0.0, 0.116)
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createBottleGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.030, 0.0),
    new THREE.Vector2(0.032, 0.012),
    new THREE.Vector2(0.032, 0.125),
    new THREE.Vector2(0.028, 0.155),
    new THREE.Vector2(0.014, 0.185),
    new THREE.Vector2(0.014, 0.205),
    new THREE.Vector2(0.0, 0.205)
  ];
  return new THREE.LatheGeometry(pts, 18);
}

function createCapGeometry(): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(0.0155, 0.0155, 0.018, 14);
}

function createBottleLiquidGeometry(): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(0.029, 0.029, 0.125, 16);
}

export const Products: React.FC = () => {
  const colaRef = useRef<THREE.InstancedMesh>(null);
  const limeRef = useRef<THREE.InstancedMesh>(null);
  const aquaBodyRef = useRef<THREE.InstancedMesh>(null);
  const aquaLiquidRef = useRef<THREE.InstancedMesh>(null);
  const aquaCapRef = useRef<THREE.InstancedMesh>(null);
  const teaBodyRef = useRef<THREE.InstancedMesh>(null);
  const teaLiquidRef = useRef<THREE.InstancedMesh>(null);
  const teaCapRef = useRef<THREE.InstancedMesh>(null);

  const geos = useMemo(
    () => ({
      can: createCanGeometry(),
      bottle: createBottleGeometry(),
      cap: createCapGeometry(),
      liquid: createBottleLiquidGeometry()
    }),
    []
  );

  const mats = useMemo(() => {
    const colaTex = createDrinkLabelTexture('N02 COLA', '330ml', '#b91c1c', '#ef4444');
    const limeTex = createDrinkLabelTexture('FRESH LIME', 'SPARKLING', '#059669', '#a3e635');
    const aquaTex = createDrinkLabelTexture('AQUA N02', 'PURE 500ml', '#0284c7', '#38bdf8');
    const teaTex = createDrinkLabelTexture('TEA TIME', 'OOLONG', '#b45309', '#fbbf24');

    return {
      cola: registerProductMaterial(
        new THREE.MeshStandardMaterial({ map: colaTex, metalness: 0.45, roughness: 0.25 })
      ),
      lime: registerProductMaterial(
        new THREE.MeshStandardMaterial({ map: limeTex, metalness: 0.45, roughness: 0.25 })
      ),
      petShell: registerProductMaterial(
        new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          transparent: true,
          opacity: 0.34,
          roughness: 0.08,
          metalness: 0.05,
          depthWrite: false
        })
      ),
      aquaLiquid: registerProductMaterial(
        new THREE.MeshStandardMaterial({ map: aquaTex, roughness: 0.3, metalness: 0.05 })
      ),
      aquaCap: registerProductMaterial(
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 })
      ),
      teaLiquid: registerProductMaterial(
        new THREE.MeshStandardMaterial({ map: teaTex, roughness: 0.3, metalness: 0.05 })
      ),
      teaCap: registerProductMaterial(
        new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.35 })
      )
    };
  }, []);

  // Build deterministic placements per brand, leaving center viewing corridor open on shelves 2 & 3 around DS18B20 coreProbe
  const placements = useMemo(() => {
    const cola: Pos3[] = [];
    const lime: Pos3[] = [];
    const aqua: Pos3[] = [];
    const tea: Pos3[] = [];

    const s0 = COOLER.shelves[0]; // 0.42 - bottom shelf: Aqua & Tea bottles
    const s1 = COOLER.shelves[1]; // 0.76 - middle-low: Tea bottles & Cola cans
    const s2 = COOLER.shelves[2]; // 1.10 - middle-high: Lime & Cola cans (keep center clear for coreProbe at x=-0.02!)
    const s3 = COOLER.shelves[3]; // 1.44 - top shelf: Aqua & Lime

    const rowsZ = [-0.14, -0.04, 0.06, 0.14];

    // Shelf 0: Aqua (left) + Tea (right)
    [-0.40, -0.31, -0.22, -0.13].forEach((x) => {
      rowsZ.forEach((z) => aqua.push([x, s0 + 0.003, z]));
    });
    [0.12, 0.21, 0.30, 0.39].forEach((x) => {
      rowsZ.forEach((z) => tea.push([x, s0 + 0.003, z]));
    });

    // Shelf 1: Cola (left) + Tea (right) - leave x in [-0.09..0.06] clear below coreProbe!
    [-0.41, -0.32, -0.23, -0.14].forEach((x) => {
      rowsZ.forEach((z) => cola.push([x, s1 + 0.003, z]));
    });
    [0.13, 0.22, 0.31, 0.40].forEach((x) => {
      rowsZ.forEach((z) => tea.push([x, s1 + 0.003, z]));
    });

    // Shelf 2: Lime (left) + Cola (right) - leave center clear!
    [-0.41, -0.32, -0.23, -0.14].forEach((x) => {
      rowsZ.forEach((z) => lime.push([x, s2 + 0.003, z]));
    });
    [0.14, 0.23, 0.32, 0.41].forEach((x) => {
      rowsZ.forEach((z) => cola.push([x, s2 + 0.003, z]));
    });

    // Shelf 3: Aqua (left) + Lime (right)
    [-0.40, -0.31, -0.22, -0.13].forEach((x) => {
      [-0.08, 0.02, 0.12].forEach((z) => aqua.push([x, s3 + 0.003, z]));
    });
    [0.13, 0.22, 0.31, 0.40].forEach((x) => {
      [-0.08, 0.02, 0.12].forEach((z) => lime.push([x, s3 + 0.003, z]));
    });

    return { cola, lime, aqua, tea };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    const setMatrices = (
      mesh: THREE.InstancedMesh | null,
      list: Pos3[],
      yOffset = 0,
      rotY = 0
    ) => {
      if (!mesh) return;
      list.forEach(([x, y, z], i) => {
        dummy.position.set(x, y + yOffset, z);
        dummy.rotation.set(0, rotY + (i % 3) * 0.12, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    setMatrices(colaRef.current, placements.cola, 0, -Math.PI / 2);
    setMatrices(limeRef.current, placements.lime, 0, -Math.PI / 2);

    setMatrices(aquaBodyRef.current, placements.aqua, 0, -Math.PI / 2);
    setMatrices(aquaLiquidRef.current, placements.aqua, 0.068, -Math.PI / 2);
    setMatrices(aquaCapRef.current, placements.aqua, 0.205, 0);

    setMatrices(teaBodyRef.current, placements.tea, 0, -Math.PI / 2);
    setMatrices(teaLiquidRef.current, placements.tea, 0.068, -Math.PI / 2);
    setMatrices(teaCapRef.current, placements.tea, 0.205, 0);
  }, [placements]);

  return (
    <group>
      <instancedMesh
        ref={colaRef}
        args={[geos.can, mats.cola, placements.cola.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={limeRef}
        args={[geos.can, mats.lime, placements.lime.length]}
        castShadow
        receiveShadow
      />

      <instancedMesh
        ref={aquaLiquidRef}
        args={[geos.liquid, mats.aquaLiquid, placements.aqua.length]}
      />
      <instancedMesh
        ref={aquaBodyRef}
        args={[geos.bottle, mats.petShell, placements.aqua.length]}
      />
      <instancedMesh
        ref={aquaCapRef}
        args={[geos.cap, mats.aquaCap, placements.aqua.length]}
      />

      <instancedMesh
        ref={teaLiquidRef}
        args={[geos.liquid, mats.teaLiquid, placements.tea.length]}
      />
      <instancedMesh
        ref={teaBodyRef}
        args={[geos.bottle, mats.petShell, placements.tea.length]}
      />
      <instancedMesh
        ref={teaCapRef}
        args={[geos.cap, mats.teaCap, placements.tea.length]}
      />
    </group>
  );
};

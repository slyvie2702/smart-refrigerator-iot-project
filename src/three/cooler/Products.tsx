import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { COOLER } from '../dimensions';
import { registerProductMaterial } from './materials';
import {
  createAquafinaLabel,
  createCocaColaBottleLabel,
  createCocaColaCanTexture,
  createCondensationBumpMap,
  createFantaBottleLabel,
  createFantaCanTexture,
  createMonsterCanTexture,
  createPepsiBottleLabel,
  createPepsiCanTexture,
  createRedBullCanTexture,
  createSpriteBottleLabel,
  createSpriteCanTexture,
  createStingBottleLabel,
  createTeaPlusLabel
} from '../textures/beverageTextures';

type Pos3 = [number, number, number];

// ---------------------------------------------------------------------------
// Sculpted Multi-Part Geometries
// ---------------------------------------------------------------------------

function createCanBodyGeo(r: number, h: number): THREE.LatheGeometry {
  const neckR = r * 0.84;
  const pts = [
    new THREE.Vector2(0.0, 0.004),
    new THREE.Vector2(r * 0.72, 0.001),
    new THREE.Vector2(r * 0.85, 0.0),
    new THREE.Vector2(r, 0.011),
    new THREE.Vector2(r, h * 0.25),
    new THREE.Vector2(r, h * 0.55),
    new THREE.Vector2(r, h * 0.84),
    new THREE.Vector2(r * 0.94, h * 0.91),
    new THREE.Vector2(neckR, h * 0.965),
    new THREE.Vector2(neckR, h * 0.985)
  ];
  return new THREE.LatheGeometry(pts, 24);
}

function createCanLidGeo(r: number, h: number): THREE.LatheGeometry {
  const rimR = r * 0.87;
  const innerR = r * 0.76;
  const pts = [
    new THREE.Vector2(0.0, h * 0.965),
    new THREE.Vector2(innerR, h * 0.965),
    new THREE.Vector2(rimR * 0.95, h * 0.992),
    new THREE.Vector2(rimR, h),
    new THREE.Vector2(rimR * 1.02, h * 0.988),
    new THREE.Vector2(r * 0.83, h * 0.965)
  ];
  return new THREE.LatheGeometry(pts, 24);
}

function createPullTabGeo(scale = 1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const w = 0.0055 * scale;
  const l = 0.011 * scale;
  shape.moveTo(-w, -l * 0.45);
  shape.quadraticCurveTo(0, -l * 0.75, w, -l * 0.45);
  shape.lineTo(w * 0.92, l * 0.55);
  shape.quadraticCurveTo(0, l * 0.82, -w * 0.92, l * 0.55);
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, l * 0.25, w * 0.48, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0012 * scale,
    bevelEnabled: true,
    bevelThickness: 0.0003,
    bevelSize: 0.0003,
    bevelSegments: 1
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createContourBottleGeo(r: number, h: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r * 0.86, 0.0),
    new THREE.Vector2(r, h * 0.05),
    new THREE.Vector2(r * 0.98, h * 0.20),
    new THREE.Vector2(r * 0.84, h * 0.30), // lower wasp waist
    new THREE.Vector2(r * 0.97, h * 0.42), // label panel bottom
    new THREE.Vector2(r * 0.97, h * 0.70), // label panel top
    new THREE.Vector2(r * 0.88, h * 0.77),
    new THREE.Vector2(r * 0.56, h * 0.87),
    new THREE.Vector2(r * 0.39, h * 0.92),
    new THREE.Vector2(r * 0.39, h * 0.96),
    new THREE.Vector2(0.0, h * 0.96)
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createBulgeBottleGeo(r: number, h: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r * 0.88, 0.0),
    new THREE.Vector2(r * 0.98, h * 0.06),
    new THREE.Vector2(r * 0.88, h * 0.22), // lower ribbed grip
    new THREE.Vector2(r * 0.94, h * 0.30),
    new THREE.Vector2(r * 0.99, h * 0.38), // label panel bottom
    new THREE.Vector2(r * 0.99, h * 0.67), // label panel top
    new THREE.Vector2(r * 0.92, h * 0.76),
    new THREE.Vector2(r * 0.52, h * 0.87),
    new THREE.Vector2(r * 0.38, h * 0.92),
    new THREE.Vector2(r * 0.38, h * 0.96),
    new THREE.Vector2(0.0, h * 0.96)
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createRibbedBottleGeo(r: number, h: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r * 0.88, 0.0),
    new THREE.Vector2(r, h * 0.06),
    new THREE.Vector2(r, h * 0.18),
    new THREE.Vector2(r * 0.92, h * 0.23),
    new THREE.Vector2(r, h * 0.28),
    new THREE.Vector2(r * 0.92, h * 0.33),
    new THREE.Vector2(r * 0.99, h * 0.41), // label panel bottom
    new THREE.Vector2(r * 0.99, h * 0.71), // label panel top
    new THREE.Vector2(r * 0.68, h * 0.84),
    new THREE.Vector2(r * 0.40, h * 0.92),
    new THREE.Vector2(r * 0.40, h * 0.96),
    new THREE.Vector2(0.0, h * 0.96)
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createBottleLiquidGeo(r: number, h: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.004),
    new THREE.Vector2(r * 0.82, 0.004),
    new THREE.Vector2(r * 0.91, h * 0.06),
    new THREE.Vector2(r * 0.80, h * 0.26),
    new THREE.Vector2(r * 0.90, h * 0.42),
    new THREE.Vector2(r * 0.90, h * 0.70),
    new THREE.Vector2(r * 0.74, h * 0.78),
    new THREE.Vector2(0.0, h * 0.78)
  ];
  return new THREE.LatheGeometry(pts, 16);
}

function createScrewCapGeo(r: number): THREE.LatheGeometry {
  const capR = r * 0.44;
  const pts = [
    new THREE.Vector2(capR * 1.06, 0.0), // tamper-evident neck ring
    new THREE.Vector2(capR * 1.06, 0.003),
    new THREE.Vector2(capR, 0.004),
    new THREE.Vector2(capR, 0.017),
    new THREE.Vector2(capR * 0.9, 0.019),
    new THREE.Vector2(0.0, 0.019)
  ];
  return new THREE.LatheGeometry(pts, 16);
}

// ---------------------------------------------------------------------------
// Instanced Brand Group Helpers
// ---------------------------------------------------------------------------

interface CanInstProps {
  positions: Pos3[];
  bodyGeo: THREE.BufferGeometry;
  bodyMat: THREE.Material;
  rotOffset?: number;
}

const CanGroup: React.FC<CanInstProps> = ({ positions, bodyGeo, bodyMat, rotOffset = Math.PI }) => {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!bodyRef.current) return;
    const dummy = new THREE.Object3D();
    positions.forEach(([x, y, z], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotOffset + ((i % 5) - 2) * 0.055, 0);
      dummy.updateMatrix();
      bodyRef.current!.setMatrixAt(i, dummy.matrix);
    });
    bodyRef.current.instanceMatrix.needsUpdate = true;
  }, [positions, rotOffset]);

  return (
    <instancedMesh
      ref={bodyRef}
      args={[bodyGeo, bodyMat, positions.length]}
      castShadow
      receiveShadow
    />
  );
};

interface BottleInstProps {
  positions: Pos3[];
  shellGeo: THREE.BufferGeometry;
  shellMat: THREE.Material;
  liquidGeo: THREE.BufferGeometry;
  liquidMat: THREE.Material;
  labelGeo: THREE.BufferGeometry;
  labelMat: THREE.Material;
  capGeo: THREE.BufferGeometry;
  capMat: THREE.Material;
  liquidOffsetY: number;
  labelOffsetY: number;
  capOffsetY: number;
}

const BottleGroup: React.FC<BottleInstProps> = ({
  positions,
  shellGeo,
  shellMat,
  liquidGeo,
  liquidMat,
  labelGeo,
  labelMat,
  capGeo,
  capMat,
  liquidOffsetY,
  labelOffsetY,
  capOffsetY
}) => {
  const shellRef = useRef<THREE.InstancedMesh>(null);
  const liquidRef = useRef<THREE.InstancedMesh>(null);
  const labelRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const apply = (mesh: THREE.InstancedMesh | null, yOff: number, useRot: boolean) => {
      if (!mesh) return;
      positions.forEach(([x, y, z], i) => {
        dummy.position.set(x, y + yOff, z);
        dummy.rotation.set(0, useRot ? Math.PI + ((i % 5) - 2) * 0.06 : 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    apply(liquidRef.current, liquidOffsetY, false);
    apply(shellRef.current, 0, false);
    apply(labelRef.current, labelOffsetY, true);
    apply(capRef.current, capOffsetY, false);
  }, [positions, liquidOffsetY, labelOffsetY, capOffsetY]);

  return (
    <group>
      <instancedMesh ref={liquidRef} args={[liquidGeo, liquidMat, positions.length]} />
      <instancedMesh ref={shellRef} args={[shellGeo, shellMat, positions.length]} castShadow />
      <instancedMesh ref={labelRef} args={[labelGeo, labelMat, positions.length]} />
      <instancedMesh ref={capRef} args={[capGeo, capMat, positions.length]} castShadow />
    </group>
  );
};

// ---------------------------------------------------------------------------
// Main Merchandising Component
// ---------------------------------------------------------------------------

export const Products: React.FC = () => {
  const stdLidRef = useRef<THREE.InstancedMesh>(null);
  const stdTabRef = useRef<THREE.InstancedMesh>(null);
  const rbLidRef = useRef<THREE.InstancedMesh>(null);
  const rbTabRef = useRef<THREE.InstancedMesh>(null);
  const monLidRef = useRef<THREE.InstancedMesh>(null);
  const monTabRef = useRef<THREE.InstancedMesh>(null);

  const geos = useMemo(() => {
    const stdR = 0.0325;
    const stdH = 0.116;
    const slimR = 0.0265;
    const slimH = 0.138;

    const r500 = 0.0315;
    const h500 = 0.212;
    const r500B = 0.0325;
    const h500B = 0.208;
    const r1500 = 0.041;
    const h1500 = 0.192;

    return {
      stdBody: createCanBodyGeo(stdR, stdH),
      stdLid: createCanLidGeo(stdR, stdH),
      stdTab: createPullTabGeo(1.0),
      slimBody: createCanBodyGeo(slimR, slimH),
      slimLid: createCanLidGeo(slimR, slimH),
      slimTab: createPullTabGeo(0.85),

      contourShell: createContourBottleGeo(r500, h500),
      contourLiquid: createBottleLiquidGeo(r500, h500),
      contourLabel: new THREE.CylinderGeometry(r500 * 0.95, r500 * 0.95, 0.056, 20, 1, true),
      cap500: createScrewCapGeo(r500),

      bulgeShell: createBulgeBottleGeo(r500B, h500B),
      bulgeLiquid: createBottleLiquidGeo(r500B, h500B),
      bulgeLabel: new THREE.CylinderGeometry(r500B * 0.97, r500B * 0.97, 0.056, 20, 1, true),
      cap500B: createScrewCapGeo(r500B),

      ribbedShell: createRibbedBottleGeo(r500, h500),
      ribbedLiquid: createBottleLiquidGeo(r500, h500),
      ribbedLabel: new THREE.CylinderGeometry(r500 * 0.97, r500 * 0.97, 0.058, 20, 1, true),

      familyShell: createContourBottleGeo(r1500, h1500),
      familyLiquid: createBottleLiquidGeo(r1500, h1500),
      familyLabel: new THREE.CylinderGeometry(r1500 * 0.95, r1500 * 0.95, 0.052, 20, 1, true),
      cap1500: createScrewCapGeo(r1500)
    };
  }, []);

  const assets = useMemo(() => {
    const bump = createCondensationBumpMap();
    const textures = {
      bump,
      cocaCan: createCocaColaCanTexture(),
      pepsiCan: createPepsiCanTexture(),
      spriteCan: createSpriteCanTexture(),
      fantaCan: createFantaCanTexture(),
      redBullCan: createRedBullCanTexture(),
      monsterCan: createMonsterCanTexture(),
      cocaBottle: createCocaColaBottleLabel(),
      pepsiBottle: createPepsiBottleLabel(),
      spriteBottle: createSpriteBottleLabel(),
      fantaBottle: createFantaBottleLabel(),
      stingBottle: createStingBottleLabel(),
      teaBottle: createTeaPlusLabel(),
      aquaBottle: createAquafinaLabel()
    };

    const canMat = (map: THREE.Texture, roughness = 0.24, metalness = 0.62) =>
      registerProductMaterial(
        new THREE.MeshStandardMaterial({
          map,
          bumpMap: bump,
          bumpScale: 0.0005,
          metalness,
          roughness
        })
      );

    const petMat = (tint: string, opacity = 0.28) =>
      registerProductMaterial(
        new THREE.MeshPhysicalMaterial({
          color: tint,
          transparent: true,
          opacity,
          roughness: 0.06,
          metalness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          bumpMap: bump,
          bumpScale: 0.0006,
          depthWrite: false
        })
      );

    const liqMat = (color: string, opacity = 0.94) =>
      registerProductMaterial(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.16,
          metalness: 0.02,
          transparent: opacity < 1,
          opacity
        })
      );

    const lblMat = (map: THREE.Texture) =>
      registerProductMaterial(
        new THREE.MeshStandardMaterial({
          map,
          roughness: 0.26,
          metalness: 0.05
        })
      );

    const capMat = (color: string) =>
      registerProductMaterial(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.34,
          metalness: 0.05
        })
      );

    const mats = {
      aluSilver: registerProductMaterial(
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.94, roughness: 0.16 })
      ),
      monsterTab: registerProductMaterial(
        new THREE.MeshStandardMaterial({ color: '#84cc16', metalness: 0.82, roughness: 0.22 })
      ),
      cocaCan: canMat(textures.cocaCan),
      pepsiCan: canMat(textures.pepsiCan),
      spriteCan: canMat(textures.spriteCan),
      fantaCan: canMat(textures.fantaCan),
      redBullCan: canMat(textures.redBullCan, 0.22, 0.68),
      monsterCan: canMat(textures.monsterCan, 0.42, 0.38),

      petClear: petMat('#eef8ff', 0.26),
      petGreen: petMat('#bbf7d0', 0.32),

      liqCola: liqMat('#250e06'),
      liqSprite: liqMat('#d9f99d', 0.36),
      liqFanta: liqMat('#f97316'),
      liqSting: liqMat('#be123c'),
      liqTea: liqMat('#b45309', 0.92),
      liqWater: liqMat('#e0f2fe', 0.34),

      lblCoca: lblMat(textures.cocaBottle),
      lblPepsi: lblMat(textures.pepsiBottle),
      lblSprite: lblMat(textures.spriteBottle),
      lblFanta: lblMat(textures.fantaBottle),
      lblSting: lblMat(textures.stingBottle),
      lblTea: lblMat(textures.teaBottle),
      lblAqua: lblMat(textures.aquaBottle),

      capRed: capMat('#dc2626'),
      capBlue: capMat('#1d4ed8'),
      capGreen: capMat('#16a34a'),
      capOrange: capMat('#ea580c'),
      capYellow: capMat('#eab308'),
      capBrown: capMat('#78350f'),
      capAqua: capMat('#0284c7')
    };

    return { textures, mats };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(assets.textures).forEach((t) => t.dispose());
      Object.values(assets.mats).forEach((m) => m.dispose());
    };
  }, [geos, assets]);

  // 5-level merchandising layout leaving center x in [-0.10..0.08] open on shelves 1 & 2 for DS18B20 coreProbe
  const placements = useMemo(() => {
    const floorY = 0.202;
    const [s0, s1, s2, s3] = COOLER.shelves;

    const coca15L: Pos3[] = [];
    const sprite15L: Pos3[] = [];
    [-0.36, -0.25, -0.14].forEach((x) => {
      [-0.08, 0.08].forEach((z) => coca15L.push([x, floorY, z]));
    });
    [0.14, 0.25, 0.36].forEach((x) => {
      [-0.08, 0.08].forEach((z) => sprite15L.push([x, floorY, z]));
    });

    // Shelf 0 (y=0.42): Aquafina & Sprite 500ml (left), Fanta & TEA+ Oolong 500ml (right)
    const rowsZ = [-0.14, -0.04, 0.06, 0.15];
    const aqua500: Pos3[] = [];
    const sprite500: Pos3[] = [];
    const fanta500: Pos3[] = [];
    const tea500: Pos3[] = [];
    [-0.41, -0.32].forEach((x) => rowsZ.forEach((z) => aqua500.push([x, s0 + 0.003, z])));
    [-0.23, -0.14].forEach((x) => rowsZ.forEach((z) => sprite500.push([x, s0 + 0.003, z])));
    [0.14, 0.23].forEach((x) => rowsZ.forEach((z) => fanta500.push([x, s0 + 0.003, z])));
    [0.32, 0.41].forEach((x) => rowsZ.forEach((z) => tea500.push([x, s0 + 0.003, z])));

    // Shelf 1 (y=0.76): Sting & Coca-Cola 500ml (left), Pepsi 500ml & Fanta (right)
    const sting500: Pos3[] = [];
    const coca500: Pos3[] = [];
    const pepsi500: Pos3[] = [];
    [-0.41, -0.32].forEach((x) => rowsZ.forEach((z) => sting500.push([x, s1 + 0.003, z])));
    [-0.23, -0.14].forEach((x) => rowsZ.forEach((z) => coca500.push([x, s1 + 0.003, z])));
    [0.14, 0.23].forEach((x) => rowsZ.forEach((z) => pepsi500.push([x, s1 + 0.003, z])));
    [0.32, 0.41].forEach((x) => rowsZ.forEach((z) => fanta500.push([x, s1 + 0.003, z])));

    // Shelf 2 (y=1.10): 330ml cans (Coca-Cola & Sprite left, Pepsi & Fanta right)
    const cocaCan: Pos3[] = [];
    const spriteCan: Pos3[] = [];
    const pepsiCan: Pos3[] = [];
    const fantaCan: Pos3[] = [];
    [-0.41, -0.32].forEach((x) => rowsZ.forEach((z) => cocaCan.push([x, s2 + 0.003, z])));
    [-0.23, -0.14].forEach((x) => rowsZ.forEach((z) => spriteCan.push([x, s2 + 0.003, z])));
    [0.14, 0.23].forEach((x) => rowsZ.forEach((z) => pepsiCan.push([x, s2 + 0.003, z])));
    [0.32, 0.41].forEach((x) => rowsZ.forEach((z) => fantaCan.push([x, s2 + 0.003, z])));

    // Shelf 3 (y=1.44): Top energy shelf (stay forward of evaporator shroud z >= -0.05)
    const topRowsZ = [-0.04, 0.05, 0.14];
    const redBullCan: Pos3[] = [];
    const monsterCan: Pos3[] = [];
    [-0.41, -0.32, -0.23, -0.14].forEach((x) =>
      topRowsZ.forEach((z) => redBullCan.push([x, s3 + 0.003, z]))
    );
    [0.14, 0.23, 0.32, 0.41].forEach((x) =>
      topRowsZ.forEach((z) => monsterCan.push([x, s3 + 0.003, z]))
    );

    return {
      coca15L,
      sprite15L,
      aqua500,
      sprite500,
      fanta500,
      tea500,
      sting500,
      coca500,
      pepsi500,
      cocaCan,
      spriteCan,
      pepsiCan,
      fantaCan,
      allStdCans: [...cocaCan, ...spriteCan, ...pepsiCan, ...fantaCan],
      redBullCan,
      monsterCan
    };
  }, []);

  // Populate shared aluminum lids & pull-tabs across all cans
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const populateLidsAndTabs = (
      lidMesh: THREE.InstancedMesh | null,
      tabMesh: THREE.InstancedMesh | null,
      list: Pos3[],
      canH: number
    ) => {
      if (lidMesh) {
        list.forEach(([x, y, z], i) => {
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, ((i % 5) - 2) * 0.2, 0);
          dummy.updateMatrix();
          lidMesh.setMatrixAt(i, dummy.matrix);
        });
        lidMesh.instanceMatrix.needsUpdate = true;
      }
      if (tabMesh) {
        list.forEach(([x, y, z], i) => {
          dummy.position.set(x, y + canH * 0.97, z);
          dummy.rotation.set(0, Math.PI + ((i % 5) - 2) * 0.35, 0);
          dummy.updateMatrix();
          tabMesh.setMatrixAt(i, dummy.matrix);
        });
        tabMesh.instanceMatrix.needsUpdate = true;
      }
    };

    populateLidsAndTabs(stdLidRef.current, stdTabRef.current, placements.allStdCans, 0.116);
    populateLidsAndTabs(rbLidRef.current, rbTabRef.current, placements.redBullCan, 0.138);
    populateLidsAndTabs(monLidRef.current, monTabRef.current, placements.monsterCan, 0.138);
  }, [placements]);

  return (
    <group>
      {/* --- 330ml Standard Cans (Shelf 2) --- */}
      <CanGroup positions={placements.cocaCan} bodyGeo={geos.stdBody} bodyMat={assets.mats.cocaCan} />
      <CanGroup positions={placements.spriteCan} bodyGeo={geos.stdBody} bodyMat={assets.mats.spriteCan} />
      <CanGroup positions={placements.pepsiCan} bodyGeo={geos.stdBody} bodyMat={assets.mats.pepsiCan} />
      <CanGroup positions={placements.fantaCan} bodyGeo={geos.stdBody} bodyMat={assets.mats.fantaCan} />
      <instancedMesh
        ref={stdLidRef}
        args={[geos.stdLid, assets.mats.aluSilver, placements.allStdCans.length]}
      />
      <instancedMesh
        ref={stdTabRef}
        args={[geos.stdTab, assets.mats.aluSilver, placements.allStdCans.length]}
      />

      {/* --- Slim Energy Cans (Shelf 3) --- */}
      <CanGroup
        positions={placements.redBullCan}
        bodyGeo={geos.slimBody}
        bodyMat={assets.mats.redBullCan}
      />
      <instancedMesh
        ref={rbLidRef}
        args={[geos.slimLid, assets.mats.aluSilver, placements.redBullCan.length]}
      />
      <instancedMesh
        ref={rbTabRef}
        args={[geos.slimTab, assets.mats.aluSilver, placements.redBullCan.length]}
      />

      <CanGroup
        positions={placements.monsterCan}
        bodyGeo={geos.slimBody}
        bodyMat={assets.mats.monsterCan}
      />
      <instancedMesh
        ref={monLidRef}
        args={[geos.slimLid, assets.mats.aluSilver, placements.monsterCan.length]}
      />
      <instancedMesh
        ref={monTabRef}
        args={[geos.slimTab, assets.mats.monsterTab, placements.monsterCan.length]}
      />

      {/* --- 500ml PET Bottles (Shelves 0 & 1) --- */}
      <BottleGroup
        positions={placements.coca500}
        shellGeo={geos.contourShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.contourLiquid}
        liquidMat={assets.mats.liqCola}
        labelGeo={geos.contourLabel}
        labelMat={assets.mats.lblCoca}
        capGeo={geos.cap500}
        capMat={assets.mats.capRed}
        liquidOffsetY={0}
        labelOffsetY={0.118}
        capOffsetY={0.201}
      />
      <BottleGroup
        positions={placements.pepsi500}
        shellGeo={geos.contourShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.contourLiquid}
        liquidMat={assets.mats.liqCola}
        labelGeo={geos.contourLabel}
        labelMat={assets.mats.lblPepsi}
        capGeo={geos.cap500}
        capMat={assets.mats.capBlue}
        liquidOffsetY={0}
        labelOffsetY={0.118}
        capOffsetY={0.201}
      />
      <BottleGroup
        positions={placements.sprite500}
        shellGeo={geos.contourShell}
        shellMat={assets.mats.petGreen}
        liquidGeo={geos.contourLiquid}
        liquidMat={assets.mats.liqSprite}
        labelGeo={geos.contourLabel}
        labelMat={assets.mats.lblSprite}
        capGeo={geos.cap500}
        capMat={assets.mats.capGreen}
        liquidOffsetY={0}
        labelOffsetY={0.118}
        capOffsetY={0.201}
      />
      <BottleGroup
        positions={placements.fanta500}
        shellGeo={geos.bulgeShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.bulgeLiquid}
        liquidMat={assets.mats.liqFanta}
        labelGeo={geos.bulgeLabel}
        labelMat={assets.mats.lblFanta}
        capGeo={geos.cap500B}
        capMat={assets.mats.capOrange}
        liquidOffsetY={0}
        labelOffsetY={0.109}
        capOffsetY={0.197}
      />
      <BottleGroup
        positions={placements.sting500}
        shellGeo={geos.bulgeShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.bulgeLiquid}
        liquidMat={assets.mats.liqSting}
        labelGeo={geos.bulgeLabel}
        labelMat={assets.mats.lblSting}
        capGeo={geos.cap500B}
        capMat={assets.mats.capYellow}
        liquidOffsetY={0}
        labelOffsetY={0.109}
        capOffsetY={0.197}
      />
      <BottleGroup
        positions={placements.tea500}
        shellGeo={geos.ribbedShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.ribbedLiquid}
        liquidMat={assets.mats.liqTea}
        labelGeo={geos.ribbedLabel}
        labelMat={assets.mats.lblTea}
        capGeo={geos.cap500}
        capMat={assets.mats.capBrown}
        liquidOffsetY={0}
        labelOffsetY={0.118}
        capOffsetY={0.201}
      />
      <BottleGroup
        positions={placements.aqua500}
        shellGeo={geos.ribbedShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.ribbedLiquid}
        liquidMat={assets.mats.liqWater}
        labelGeo={geos.ribbedLabel}
        labelMat={assets.mats.lblAqua}
        capGeo={geos.cap500}
        capMat={assets.mats.capAqua}
        liquidOffsetY={0}
        labelOffsetY={0.118}
        capOffsetY={0.201}
      />

      {/* --- 1.5L Family Bottles (Floor Deck) --- */}
      <BottleGroup
        positions={placements.coca15L}
        shellGeo={geos.familyShell}
        shellMat={assets.mats.petClear}
        liquidGeo={geos.familyLiquid}
        liquidMat={assets.mats.liqCola}
        labelGeo={geos.familyLabel}
        labelMat={assets.mats.lblCoca}
        capGeo={geos.cap1500}
        capMat={assets.mats.capRed}
        liquidOffsetY={0}
        labelOffsetY={0.107}
        capOffsetY={0.182}
      />
      <BottleGroup
        positions={placements.sprite15L}
        shellGeo={geos.familyShell}
        shellMat={assets.mats.petGreen}
        liquidGeo={geos.familyLiquid}
        liquidMat={assets.mats.liqSprite}
        labelGeo={geos.familyLabel}
        labelMat={assets.mats.lblSprite}
        capGeo={geos.cap1500}
        capMat={assets.mats.capGreen}
        liquidOffsetY={0}
        labelOffsetY={0.107}
        capOffsetY={0.182}
      />
    </group>
  );
};

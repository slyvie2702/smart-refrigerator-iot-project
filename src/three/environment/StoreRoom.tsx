import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { useSceneStore } from '../sceneStore';
import { WALL_OUTLET } from '../dimensions';
import {
  createAisleSignTexture,
  createFloorTileTextures,
  createSnackBoxTexture,
  createSubwayTileTexture
} from '../textures/proceduralTextures';

export const StoreRoom: React.FC = () => {
  const quality = useSceneStore((s) => s.quality);
  const snack1Ref = useRef<THREE.InstancedMesh>(null);
  const snack2Ref = useRef<THREE.InstancedMesh>(null);

  const floorTex = useMemo(() => createFloorTileTextures(), []);
  const wallTileTex = useMemo(() => createSubwayTileTexture(), []);
  const aisleSignTex = useMemo(() => createAisleSignTexture(), []);
  const snack1Tex = useMemo(() => createSnackBoxTexture('CRISPY CHIPS', '#dc2626'), []);
  const snack2Tex = useMemo(() => createSnackBoxTexture('GREEN TEA', '#059669'), []);

  useEffect(() => {
    return () => {
      floorTex.map.dispose();
      floorTex.roughnessMap.dispose();
      wallTileTex.dispose();
      aisleSignTex.dispose();
      snack1Tex.dispose();
      snack2Tex.dispose();
    };
  }, [floorTex, wallTileTex, aisleSignTex, snack1Tex, snack2Tex]);

  const snackBoxGeo = useMemo(() => new THREE.BoxGeometry(0.14, 0.19, 0.14), []);
  const snack1Mat = useMemo(() => new THREE.MeshStandardMaterial({ map: snack1Tex, roughness: 0.45 }), [snack1Tex]);
  const snack2Mat = useMemo(() => new THREE.MeshStandardMaterial({ map: snack2Tex, roughness: 0.45 }), [snack2Tex]);

  // Populate left & right convenience store gondola shelves
  const snackPositions = useMemo(() => {
    const s1: [number, number, number][] = [];
    const s2: [number, number, number][] = [];
    const shelfYs = [0.24, 0.62, 1.0, 1.38];
    const rackXs = [-1.42, 1.42];
    const slotsZ = [-0.28, -0.09, 0.1, 0.29];

    rackXs.forEach((rx, rIdx) => {
      shelfYs.forEach((sy, sIdx) => {
        slotsZ.forEach((sz, zIdx) => {
          const item: [number, number, number] = [rx + (rIdx === 0 ? 0.08 : -0.08), sy + 0.095, sz];
          if ((sIdx + zIdx + rIdx) % 2 === 0) s1.push(item);
          else s2.push(item);
        });
      });
    });
    return { s1, s2 };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    if (snack1Ref.current) {
      snackPositions.s1.forEach(([x, y, z], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.updateMatrix();
        snack1Ref.current!.setMatrixAt(i, dummy.matrix);
      });
      snack1Ref.current.instanceMatrix.needsUpdate = true;
    }
    if (snack2Ref.current) {
      snackPositions.s2.forEach(([x, y, z], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.updateMatrix();
        snack2Ref.current!.setMatrixAt(i, dummy.matrix);
      });
      snack2Ref.current.instanceMatrix.needsUpdate = true;
    }
  }, [snackPositions]);

  return (
    <group>
      {/* Ceramic Store Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        {quality === 'high' ? (
          <MeshReflectorMaterial
            mirror={0.22}
            blur={[220, 80]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={0.48}
            roughness={0.62}
            depthScale={0.4}
            map={floorTex.map}
            roughnessMap={floorTex.roughnessMap}
            color="#d4d4d8"
            metalness={0.08}
          />
        ) : (
          <meshStandardMaterial
            map={floorTex.map}
            roughnessMap={floorTex.roughnessMap}
            roughness={0.65}
            metalness={0.05}
          />
        )}
      </mesh>

      {/* Anti-Slip Black Rubber Mat in Front of Cooler */}
      <mesh position={[0, 0.004, 0.66]} receiveShadow>
        <boxGeometry args={[1.18, 0.008, 0.46]} />
        <meshStandardMaterial color="#18181b" roughness={0.92} />
      </mesh>

      {/* Back Wall: White Subway Tile Wainscot + Dark Slate Upper Wall */}
      <mesh position={[0, 0.62, -0.44]} receiveShadow>
        <boxGeometry args={[7.5, 1.24, 0.08]} />
        <meshStandardMaterial map={wallTileTex} roughness={0.35} metalness={0.04} />
      </mesh>
      <mesh position={[0, 1.25, -0.42]}>
        <boxGeometry args={[7.5, 0.03, 0.1]} />
        <meshStandardMaterial color="#475569" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.18, -0.44]} receiveShadow>
        <boxGeometry args={[7.5, 1.85, 0.08]} />
        <meshStandardMaterial color="#1e2430" roughness={0.78} />
      </mesh>

      {/* Side Store Walls */}
      {[-3.2, 3.2].map((wx, idx) => (
        <mesh key={idx} position={[wx, 1.55, 1.4]} receiveShadow>
          <boxGeometry args={[0.1, 3.1, 4.6]} />
          <meshStandardMaterial color="#191e29" roughness={0.8} />
        </mesh>
      ))}

      {/* Wall Power Outlet Receiving Cooler Power Cord */}
      <group position={[WALL_OUTLET[0], WALL_OUTLET[1], -0.395]}>
        <mesh>
          <boxGeometry args={[0.09, 0.13, 0.014]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <boxGeometry args={[0.036, 0.036, 0.022]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
      </group>

      {/* Left & Right Steel Gondola Shelving Racks */}
      {[-1.42, 1.42].map((rx, rIdx) => (
        <group key={rIdx} position={[rx, 0, -0.02]}>
          {/* Backboard */}
          <mesh position={[rIdx === 0 ? -0.15 : 0.15, 0.9, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.03, 1.8, 0.92]} />
            <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.5} />
          </mesh>
          {/* Uprights */}
          {[-0.44, 0.44].map((uz, uIdx) => (
            <mesh key={uIdx} position={[rIdx === 0 ? -0.12 : 0.12, 0.9, uz]}>
              <boxGeometry args={[0.04, 1.8, 0.04]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
          {/* 4 Gondola Shelves + Red Price Strips */}
          {[0.24, 0.62, 1.0, 1.38].map((sy, sIdx) => (
            <group key={sIdx} position={[0, sy, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.34, 0.022, 0.9]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.3} roughness={0.4} />
              </mesh>
              <mesh position={[rIdx === 0 ? 0.172 : -0.172, 0, 0]}>
                <boxGeometry args={[0.006, 0.024, 0.9]} />
                <meshStandardMaterial color="#dc2626" roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Instanced Snack Boxes on Gondola Racks */}
      <instancedMesh
        ref={snack1Ref}
        args={[snackBoxGeo, snack1Mat, snackPositions.s1.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={snack2Ref}
        args={[snackBoxGeo, snack2Mat, snackPositions.s2.length]}
        castShadow
        receiveShadow
      />

      {/* Wall-Mounted Aisle Sign above Cooler: "ĐỒ UỐNG LẠNH" */}
      <group position={[0, 2.58, -0.385]}>
        <mesh castShadow>
          <boxGeometry args={[0.72, 0.18, 0.022]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[0.7, 0.165]} />
          <meshStandardMaterial
            map={aisleSignTex}
            emissive="#ffffff"
            emissiveMap={aisleSignTex}
            emissiveIntensity={0.4}
            roughness={0.3}
          />
        </mesh>
      </group>
    </group>
  );
};

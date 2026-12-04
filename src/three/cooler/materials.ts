import * as THREE from 'three';

type XrayOriginalState = {
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
};

const originalStates = new WeakMap<THREE.Material, XrayOriginalState>();
const xrayableMaterials = new Set<THREE.Material>();

function registerXrayable<T extends THREE.Material>(mat: T, xrayOpacity = 0.13): T {
  originalStates.set(mat, {
    transparent: mat.transparent,
    opacity: mat.opacity,
    depthWrite: mat.depthWrite
  });
  mat.userData.xrayOpacity = xrayOpacity;
  xrayableMaterials.add(mat);
  return mat;
}

export const coolerMaterials = {
  cabinetWhite: registerXrayable(
    new THREE.MeshPhysicalMaterial({
      color: '#e6ebf2',
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35
    }),
    0.12
  ),
  interiorLiner: registerXrayable(
    new THREE.MeshStandardMaterial({
      color: '#f4f7fb',
      roughness: 0.28,
      metalness: 0.05
    }),
    0.08
  ),
  aluminumFrame: registerXrayable(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.88,
      roughness: 0.28
    }),
    0.18
  ),
  darkAnodized: registerXrayable(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.38
    }),
    0.16
  ),
  darkPlinth: registerXrayable(
    new THREE.MeshStandardMaterial({
      color: '#181c24',
      metalness: 0.35,
      roughness: 0.55
    }),
    0.12
  ),
  chrome: registerXrayable(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.92,
      roughness: 0.16
    }),
    0.18
  ),
  glassPane: new THREE.MeshPhysicalMaterial({
    color: '#dff2fe',
    transparent: true,
    opacity: 0.13,
    roughness: 0.04,
    metalness: 0.08,
    ior: 1.5,
    reflectivity: 0.95,
    envMapIntensity: 1.7,
    depthWrite: false
  }),
  gasket: new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.85,
    metalness: 0.05,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0
  }),
  smokeLid: registerXrayable(
    new THREE.MeshPhysicalMaterial({
      color: '#1e293b',
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false
    }),
    0.08
  ),
  absGrey: registerXrayable(
    new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.55,
      metalness: 0.12
    }),
    0.25
  )
};

export function registerProductMaterial<T extends THREE.Material>(mat: T): T {
  return registerXrayable(mat, 0.10);
}

export function applyXrayMode(enabled: boolean): void {
  xrayableMaterials.forEach((mat) => {
    const orig = originalStates.get(mat);
    if (!orig) return;
    if (enabled) {
      mat.transparent = true;
      mat.opacity = typeof mat.userData.xrayOpacity === 'number' ? mat.userData.xrayOpacity : 0.12;
      mat.depthWrite = false;
    } else {
      mat.transparent = orig.transparent;
      mat.opacity = orig.opacity;
      mat.depthWrite = orig.depthWrite;
    }
    mat.needsUpdate = true;
  });
}

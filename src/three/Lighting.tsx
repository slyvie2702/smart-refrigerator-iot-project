import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { useSceneStore } from './sceneStore';

// Initialize RectAreaLight shader uniforms once so RectAreaLight emits light cleanly
RectAreaLightUniformsLib.init();

export const Lighting: React.FC = () => {
  const quality = useSceneStore((s) => s.quality);
  const shadowSize = quality === 'high' ? 2048 : 1024;

  return (
    <>
      <ambientLight intensity={0.36} color="#dbeafe" />
      <hemisphereLight args={['#f1f5f9', '#1e293b', 0.45]} />

      {/* Main Key Light with Soft Shadows */}
      <directionalLight
        position={[1.9, 3.2, 2.5]}
        intensity={1.15}
        color="#fffbeb"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
        shadow-camera-left={-2.2}
        shadow-camera-right={2.2}
        shadow-camera-top={2.8}
        shadow-camera-bottom={-0.5}
        shadow-bias={-0.0004}
      />

      {/* Cool Rim Accent Light */}
      <directionalLight position={[-2.2, 2.0, -1.0]} intensity={0.42} color="#38bdf8" />

      {/* Overhead Store Tube Fill */}
      {quality === 'high' ? (
        <rectAreaLight
          position={[0, 2.9, 1.0]}
          rotation={[-Math.PI / 2, 0, 0]}
          width={2.0}
          height={0.5}
          intensity={3.5}
          color="#f8fafc"
        />
      ) : (
        <spotLight
          position={[0, 2.9, 1.0]}
          angle={0.9}
          penumbra={0.6}
          intensity={3.2}
          distance={6}
          color="#f8fafc"
        />
      )}

      {/* Procedural IBL Reflections (Zero external HDRI files) */}
      <Environment resolution={quality === 'high' ? 256 : 64} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#f8fafc"
          scale={[4, 0.5, 1]}
          position={[0, 3.0, 1.0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#e0f2fe"
          scale={[6, 3, 1]}
          position={[0, 1.5, 4.0]}
          rotation={[0, Math.PI, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#bae6fd"
          scale={[3, 2, 1]}
          position={[-3.5, 1.4, 0.5]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.8}
          color="#fef3c7"
          scale={[3, 2, 1]}
          position={[3.5, 1.4, 0.5]}
          rotation={[0, -Math.PI / 2, 0]}
        />
      </Environment>
    </>
  );
};

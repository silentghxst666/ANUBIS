"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

// Interactive garment viewer: drag to turn, pinch or use the buttons to zoom. Lights are local
// (no HDR download). The model is centred on the origin and about 2 units tall.

export type ModelCommand = { kind: "front" | "back" | "in" | "out"; at: number };

const NEAR = 2.3;
const FAR = 6.5;

function Garment({ url, onReady }: { url: string; onReady: () => void }) {
  const { scene } = useGLTF(url, false, true);
  const maxAnisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());

  useEffect(() => {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const material = o.material as THREE.MeshStandardMaterial;
      // Keeps prints sharp when the garment is seen at an angle.
      if (material.map) {
        material.map.anisotropy = Math.min(8, maxAnisotropy);
        material.map.needsUpdate = true;
      }
    });
    onReady();
  }, [scene, maxAnisotropy, onReady]);

  return <primitive object={scene} />;
}

/** Key and rim lights travel with the camera, so the side being looked at is always lit. */
function CameraLights() {
  const rig = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (rig.current) rig.current.rotation.y = Math.atan2(camera.position.x, camera.position.z);
  });
  return (
    <group ref={rig}>
      <directionalLight position={[-2, 2.5, 3]} intensity={2.8} />
      <directionalLight position={[2.5, 1.5, -2.5]} intensity={2.6} color="#dfe8ff" />
      <directionalLight position={[3, 0.5, 1.5]} intensity={0.7} />
    </group>
  );
}

function Controls({ command, spin }: { command: ModelCommand | null; spin: number }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const gl = useThree((s) => s.gl);
  const goal = useRef<{ angle?: number; distance?: number } | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    const el = gl.domElement;
    // The wheel zooms only after the visitor has grabbed the model, so it never traps scrolling.
    const grab = () => {
      touched.current = true;
      goal.current = null;
      if (controls.current) controls.current.enableZoom = true;
    };
    const leave = () => {
      if (controls.current) controls.current.enableZoom = false;
    };
    el.addEventListener("pointerdown", grab);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerdown", grab);
      el.removeEventListener("pointerleave", leave);
    };
  }, [gl]);

  useEffect(() => {
    const c = controls.current;
    if (!command || !c) return;
    touched.current = true;
    const distance = c.object.position.distanceTo(c.target);
    if (command.kind === "front") goal.current = { angle: 0 };
    if (command.kind === "back") goal.current = { angle: Math.PI };
    if (command.kind === "in") goal.current = { distance: Math.max(NEAR, distance * 0.72) };
    if (command.kind === "out") goal.current = { distance: Math.min(FAR, distance * 1.38) };
  }, [command]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c) return;
    c.autoRotate = !touched.current;
    const g = goal.current;
    if (!g) return;
    const k = 1 - Math.exp(-6 * Math.min(delta, 1 / 20));
    const offset = new THREE.Spherical().setFromVector3(c.object.position.clone().sub(c.target));
    let left = 0;
    if (g.angle !== undefined) {
      const turn = Math.atan2(Math.sin(g.angle - offset.theta), Math.cos(g.angle - offset.theta));
      offset.theta += turn * k;
      offset.phi += (Math.PI / 2 - 0.05 - offset.phi) * k;
      left = Math.abs(turn);
    }
    if (g.distance !== undefined) {
      left = Math.abs(g.distance - offset.radius);
      offset.radius += (g.distance - offset.radius) * k;
    }
    c.object.position.setFromSpherical(offset).add(c.target);
    c.update();
    if (left < 0.004) goal.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.8}
      minDistance={NEAR}
      maxDistance={FAR}
      minPolarAngle={Math.PI * 0.22}
      maxPolarAngle={Math.PI * 0.68}
      autoRotateSpeed={spin}
    />
  );
}

export default function ModelScene({
  url,
  active,
  calm,
  command,
  onReady,
}: {
  url: string;
  /** False while scrolled out of view: rendering stops to save battery. */
  active: boolean;
  /** prefers-reduced-motion: the idle turn slows right down. */
  calm: boolean;
  command: ModelCommand | null;
  onReady: () => void;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={active ? "always" : "never"}
      camera={{ position: [0, 0.24, 4.6], fov: 30, near: 0.1, far: 30 }}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
      }}
    >
      <CameraLights />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.4} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[-5, 1, 0]} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[5, 1, 0]} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, 0, 6]} scale={[8, 5, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, 0, -6]} scale={[8, 5, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Garment url={url} onReady={onReady} />
      </Suspense>
      <Controls command={command} spin={calm ? 0.6 : 1.4} />
    </Canvas>
  );
}

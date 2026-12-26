"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

// Interactive garment viewer: drag to turn, pinch or use the buttons to zoom. Lights are local
// (no HDR download). Frames are drawn only while something moves. The model is centred on the origin and about 2 units tall.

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

/**
 * Watches the real frame rate while the model turns by itself: too slow means fewer pixels,
 * and still too slow means no idle turn, so the page around it stays quick.
 */
function Pace({ onSlow }: { onSlow: () => void }) {
  const count = useRef({ frames: -15, slow: 0 });
  useFrame((_, delta) => {
    if (delta > 1) return;
    const c = count.current;
    c.frames++;
    if (c.frames > 0 && delta > 0.034) c.slow++;
    if (c.frames >= 40) {
      if (c.slow > 20) onSlow();
      c.frames = -10;
      c.slow = 0;
    }
  });
  return null;
}

function Controls({
  command,
  spin,
  turning,
  onTouch,
}: {
  command: ModelCommand | null;
  spin: number;
  /** True while the model turns by itself. */
  turning: boolean;
  /** The visitor took over, or the idle turn is complete. */
  onTouch: () => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const gl = useThree((s) => s.gl);
  const goal = useRef<{ angle?: number; distance?: number } | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const turned = useRef({ last: 0, sum: 0 });

  useEffect(() => {
    const el = gl.domElement;
    // The wheel zooms only after the visitor has grabbed the model, so it never traps scrolling.
    const grab = () => {
      onTouch();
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
  }, [gl, onTouch]);

  useEffect(() => {
    const c = controls.current;
    if (!command || !c) return;
    onTouch();
    const distance = c.object.position.distanceTo(c.target);
    if (command.kind === "front") goal.current = { angle: 0 };
    if (command.kind === "back") goal.current = { angle: Math.PI };
    if (command.kind === "in") goal.current = { distance: Math.max(NEAR, distance * 0.72) };
    if (command.kind === "out") goal.current = { distance: Math.min(FAR, distance * 1.38) };
    invalidate();
  }, [command, onTouch, invalidate]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c) return;
    if (turning) {
      // One full turn shows every side; after it the model rests facing front.
      const angle = c.getAzimuthalAngle();
      const step = angle - turned.current.last;
      turned.current.sum += Math.abs(Math.atan2(Math.sin(step), Math.cos(step)));
      turned.current.last = angle;
      if (turned.current.sum >= Math.PI * 2) onTouch();
    }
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
    invalidate();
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
      autoRotate={turning}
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
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.75));
  const [turning, setTurning] = useState(true);
  const onTouch = useCallback(() => setTurning(false), []);
  const onSlow = useCallback(() => {
    if (dpr > 1) setDpr(1);
    else setTurning(false);
  }, [dpr]);

  return (
    <Canvas
      dpr={dpr}
      frameloop={!active ? "never" : turning ? "always" : "demand"}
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
      {turning && <Pace onSlow={onSlow} />}
      <Controls command={command} spin={calm ? 0.6 : 1.4} turning={turning} onTouch={onTouch} />
    </Canvas>
  );
}

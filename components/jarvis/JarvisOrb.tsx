
"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";

export type JarvisStatus =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking";

const STATUS_COLORS: Record<JarvisStatus, string> = {
  idle: "#087cae",
  listening: "#00c8ff",
  thinking: "#8b5cf6",
  speaking: "#00e5a8",
};

function Orb({ status }: { status: JarvisStatus }) {
  const coreRef = useRef<THREE.Mesh>(null);
  const coreMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringGroupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const targetColor = new THREE.Color(STATUS_COLORS[status]);

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;

    const speed =
      status === "listening" ? 0.8 :
      status === "thinking" ? 1.8 :
      status === "speaking" ? 2.5 : 0.18;

    const pulseSpeed =
      status === "listening" ? 4 :
      status === "thinking" ? 7 :
      status === "speaking" ? 9 : 1.5;

    const pulseAmount =
      status === "idle" ? 0.025 :
      status === "listening" ? 0.09 :
      status === "thinking" ? 0.06 : 0.12;

    const pulse =
      1 + Math.sin(time * pulseSpeed) * pulseAmount;

    // Central JARVIS core
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * speed;
      coreRef.current.rotation.x += delta * speed * 0.3;

      const targetScale =
        status === "speaking" ? 1.08 :
        status === "listening" ? 1.04 : 1;

      const scale = THREE.MathUtils.lerp(
        coreRef.current.scale.x,
        targetScale * pulse,
        delta * 4
      );

      coreRef.current.scale.setScalar(scale);
    }

    // Core color transition
    if (coreMaterialRef.current) {
      coreMaterialRef.current.color.lerp(
        targetColor,
        delta * 2.5
      );

      coreMaterialRef.current.emissive.lerp(
        targetColor,
        delta * 2.5
      );

      coreMaterialRef.current.emissiveIntensity =
        status === "idle" ? 1.1 :
        status === "listening" ? 2.2 :
        status === "thinking" ? 1.8 : 2.8;
    }

    // Orbital rings
    if (ringGroupRef.current) {
      ringGroupRef.current.rotation.z += delta * speed * 0.35;
      ringGroupRef.current.rotation.y =
        Math.sin(time * 0.3) * 0.12;

      ringGroupRef.current.children.forEach((ring, index) => {
        ring.rotation.z +=
          delta * speed * (index % 2 === 0 ? 0.12 : -0.1);
      });
    }

    // Ambient glow
    if (lightRef.current) {
      lightRef.current.color.lerp(targetColor, delta * 2.5);

      lightRef.current.intensity =
        2 + Math.sin(time * pulseSpeed) * pulseAmount * 5;
    }
  });

  return (
    <group>
      {/* Outer orbital rings */}
      <group ref={ringGroupRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.65, 0.012, 16, 180]} />
          <meshBasicMaterial
            color="#087cae"
            transparent
            opacity={0.75}
          />
        </mesh>

        <mesh rotation={[0.8, 0.4, 0.5]}>
          <torusGeometry args={[1.85, 0.009, 16, 180]} />
          <meshBasicMaterial
            color="#087cae"
            transparent
            opacity={0.5}
          />
        </mesh>

        <mesh rotation={[0.3, 1.1, 0.8]}>
          <torusGeometry args={[2.05, 0.006, 16, 180]} />
          <meshBasicMaterial
            color="#087cae"
            transparent
            opacity={0.35}
          />
        </mesh>
      </group>

      {/* Central glowing core */}
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.72, 64, 64]} />

        <meshStandardMaterial
          ref={coreMaterialRef}
          color="#087cae"
          emissive="#087cae"
          emissiveIntensity={1.1}
          roughness={0.2}
          metalness={0.65}
        />
      </mesh>

      {/* Inner light */}
      <mesh scale={0.25}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          color="#d9faff"
          transparent
          opacity={0.95}
        />
      </mesh>

      {/* Core glow */}
      <pointLight
        ref={lightRef}
        position={[0, 0, 1]}
        color="#087cae"
        intensity={2}
        distance={5}
      />
    </group>
  );
}

export default function JarvisOrb({
  status = "idle",
}: {
  status?: JarvisStatus;
}) {
  return (
    <div
      className="jarvis-orb-scene"
      data-status={status}
    >
      <Canvas
        camera={{ position: [0, 0, 6], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.6} />

        <pointLight
          position={[3, 3, 4]}
          intensity={1.5}
          color="#00aaff"
        />

        <Stars
          radius={25}
          depth={15}
          count={100}
          factor={1.5}
          saturation={0}
          fade
          speed={0.2}
        />

        <Orb status={status} />
      </Canvas>
    </div>
  );
}

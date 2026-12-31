import { useEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

type Camera = { id: string; room: string; position: [number, number, number]; target: [number, number, number] };

type Props = {
  url: string;
  cameras: Camera[];
  activeCameraId: string | null;
  furniture: boolean;
  lighting: "day" | "evening" | "night";
};

const LIGHTING = {
  day: { background: "#f1ece2", ambient: 1.35, direction: 2.6 },
  evening: { background: "#2a241f", ambient: 0.65, direction: 1.3 },
  night: { background: "#0d1016", ambient: 0.3, direction: 0.8 },
} as const;

export function ApartmentViewer({ url, cameras, activeCameraId, furniture, lighting }: Props) {
  const { scene } = useGLTF(url);
  const cloned = useMemo(() => scene.clone(true), [scene]);

  useEffect(() => {
    cloned.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.name.startsWith("furn_")) child.visible = furniture;
      }
    });
  }, [cloned, furniture]);

  const camera = cameras.find((item) => item.id === activeCameraId) ?? cameras[0];

  return (
    <Canvas shadows camera={{ position: [6, 5, 8], fov: 42 }} dpr={[1, 2]}>
      <color attach="background" args={[LIGHTING[lighting].background]} />
      <fog args={[LIGHTING[lighting].background, 18, 45]} />
      <Lighting preset={lighting} />
      <CameraRig position={camera?.position ?? [6, 5, 8]} target={camera?.target ?? [0, 1, 0]} />
      <primitive object={cloned} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={2} maxDistance={30} maxPolarAngle={Math.PI / 2 - 0.04} />
      <gridHelper args={[30, 30, "#c9bda9", "#ded4c5"]} position={[0, 0.01, 0]} />
    </Canvas>
  );
}

function CameraRig({ position, target }: { position: [number, number, number]; target: [number, number, number] }) {
  const { camera } = useThree();
  const controls = useThree((state) => state.controls) as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    camera.position.set(...position);
    if (controls) {
      controls.target.set(...target);
      controls.update();
    }
  }, [camera, controls, position, target]);
  return null;
}

function Lighting({ preset }: { preset: "day" | "evening" | "night" }) {
  const ambient = useRef<THREE.AmbientLight>(null);
  const direction = useRef<THREE.DirectionalLight>(null);
  const config = LIGHTING[preset];

  useEffect(() => {
    if (ambient.current) ambient.current.intensity = config.ambient;
    if (direction.current) direction.current.intensity = config.direction;
  }, [preset]);

  return (
    <>
      <ambientLight ref={ambient} intensity={0} />
      <directionalLight ref={direction} intensity={0} position={[5, 9, 4]} castShadow />
      <hemisphereLight args={["#ffffff", "#6b5b48", 0.35]} />
    </>
  );
}
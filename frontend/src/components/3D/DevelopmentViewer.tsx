import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { DevelopmentUnit } from "../../lib/api";

type ControlsLike = {
  target: THREE.Vector3;
  update: () => void;
};

type Props = {
  units: DevelopmentUnit[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

const FLOOR_HEIGHT = 3.2;
const UNIT_HEIGHT = 3.0;

const STATUS_COLOR: Record<DevelopmentUnit["status"], string> = {
  available: "#b99767",
  reserved: "#c9a45c",
  sold: "#8f8d85",
};

export function DevelopmentViewer({ units, selectedId, onSelect }: Props) {
  return (
    <Canvas shadows camera={{ position: [28, 20, 34], fov: 42 }} dpr={[1, 1.75]}>
      <color attach="background" args={["#e9e1d4"]} />
      <fog args={["#e9e1d4", 55, 120]} />
      <Lights />
      <Building />
      {units.map((unit) => (
        <UnitMesh key={unit.id} unit={unit} selected={unit.id === selectedId} onSelect={onSelect} />
      ))}
      <Grid />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={14} maxDistance={90} maxPolarAngle={Math.PI / 2 - 0.05} />
      <CameraFocus units={units} selectedId={selectedId} />
    </Canvas>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={1.15} />
      <hemisphereLight args={["#fff8ec", "#7c6a55", 0.75]} />
      <directionalLight
        position={[18, 26, 14]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
      />
      <directionalLight position={[-16, 12, -10]} intensity={0.45} color="#d7c2a5" />
    </>
  );
}

function Building() {
  return (
    <group>
      <mesh position={[0, 8, 0]} castShadow receiveShadow>
        <boxGeometry args={[26, 16, 18]} />
        <meshStandardMaterial color="#d8cdbc" roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh position={[0, 16.25, 0]} castShadow>
        <boxGeometry args={[27, 0.5, 19]} />
        <meshStandardMaterial color="#7b7164" roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.1, 9.06]}>
        <boxGeometry args={[25.2, 2.9, 0.18]} />
        <meshStandardMaterial color="#6d7b7c" roughness={0.35} metalness={0.25} transparent opacity={0.86} />
      </mesh>
      {Array.from({ length: 10 }).map((_, floor) =>
        Array.from({ length: 12 }).map((_, index) => {
          const x = -11.2 + index * 2.05;
          return (
            <mesh key={`${floor}-${index}`} position={[x, 2.2 + floor * 3.2, 9.16]}>
              <boxGeometry args={[1.25, 1.35, 0.08]} />
              <meshStandardMaterial color="#8fa2a0" roughness={0.35} metalness={0.18} />
            </mesh>
          );
        }),
      )}
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[28, 0.36, 20]} />
        <meshStandardMaterial color="#b9ac99" roughness={1} />
      </mesh>
    </group>
  );
}

function UnitMesh({ unit, selected, onSelect }: { unit: DevelopmentUnit; selected: boolean; onSelect: (id: number) => void }) {
  return (
    <group position={[unit.x, unit.y, unit.z]} rotation={[0, unit.rotation_y, 0]}>
      <mesh
        castShadow
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          onSelect(unit.id);
        }}
        onPointerOver={(event) => event.stopPropagation()}
      >
        <boxGeometry args={[unit.width_m, UNIT_HEIGHT, unit.depth_m]} />
        <meshStandardMaterial
          color={STATUS_COLOR[unit.status]}
          roughness={0.72}
          metalness={0.06}
          emissive={selected ? "#ffd7a3" : "#000000"}
          emissiveIntensity={selected ? 0.42 : 0}
        />
      </mesh>
      <mesh position={[0, UNIT_HEIGHT + 0.12, 0.12]}>
        <boxGeometry args={[unit.width_m + 0.9, 0.24, 1.15]} />
        <meshStandardMaterial color="#c8b9a3" roughness={0.9} />
      </mesh>
      <mesh position={[0, UNIT_HEIGHT + 0.62, 0]}>
        <boxGeometry args={[unit.width_m + 0.35, 0.18, unit.depth_m + 0.35]} />
        <meshStandardMaterial color="#8e8374" roughness={0.8} />
      </mesh>
      <Html center position={[0, UNIT_HEIGHT + 1.25, 0]}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelect(unit.id);
          }}
          className={`min-w-[42px] rounded-full border px-2 py-1 text-[11px] font-bold shadow-sm transition ${
            selected ? "border-charcoal bg-charcoal text-ivory" : "border-line bg-ivory/95 text-ink hover:bg-cream"
          }`}
        >
          {unit.unit_number}
        </button>
      </Html>
    </group>
  );
}

function Grid() {
  return (
    <gridHelper args={[50, 50, "#c8b8a3", "#d9cec0"]} position={[0, 0.01, 0]} />
  );
}

function CameraFocus({ units, selectedId }: { units: DevelopmentUnit[]; selectedId: number | null }) {
  const { camera, controls } = useThree((state) => ({
    camera: state.camera,
    controls: state.controls as ControlsLike | null,
  }));

  useEffect(() => {
    if (selectedId === null) return;
    const unit = units.find((item) => item.id === selectedId);
    if (!unit) return;
    const target = new THREE.Vector3(unit.x, unit.y + 1.4, unit.z);
    const position = new THREE.Vector3(unit.x * 1.35 + 8, unit.y + 8, unit.z + 11);
    camera.position.copy(position);
    camera.lookAt(target);
    if (controls) {
      controls.target.copy(target);
      controls.update();
    }
  }, [camera, controls, units, selectedId]);

  return null;
}
// Generates sample apartment GLB models and room metadata for ESTATE 3D demo data.
// Run: node scripts/generate_models.mjs
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Minimal FileReader shim: GLTFExporter uses it for binary output in Node.
class FileReaderShim {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.({ target: this });
    });
  }
}
globalThis.FileReader = FileReaderShim;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', 'backend', 'seed_assets', 'models');
fs.mkdirSync(OUT, { recursive: true });

const mat = (color, roughness = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness: metal });

const wallMat = mat(0xe8e0d2, 0.95);
const floorMat = mat(0xb98d5f, 0.7);
const woodMat = mat(0x8a5a33, 0.6);
const darkWood = mat(0x4b3423, 0.7);
const fabricMat = mat(0xcfc3b0, 1.0);
const accentMat = mat(0x9a7b4f, 0.8);
const glassMat = mat(0xbfd4d8, 0.15, 0.0);
const metalMat = mat(0x8b8b8b, 0.3, 0.9);
const whiteMat = mat(0xf4f1ea, 0.9);

const box = (w, h, d, material, x = 0, y = 0, z = 0, name = 'box') => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.name = name;
  return mesh;
};

// Walls are axis-aligned boxes; room grid is expressed in metres.
// Kitchen along +X wall, living centre, bedrooms on far side.
function buildApartment(v) {
  const root = new THREE.Group();
  root.name = v.key;

  const W = v.width;
  const D = v.depth;
  const H = 2.7;

  // Floor slab
  root.add(box(W, 0.15, D, floorMat, 0, -0.075, 0, 'floor'));

  // Perimeter walls (leave a door gap is approximated by separate segments)
  const t = 0.14;
  root.add(box(W, H, t, wallMat, 0, H / 2, -D / 2 + t / 2, 'wall_north'));
  root.add(box(W, H, t, wallMat, 0, H / 2, D / 2 - t / 2, 'wall_south'));
  root.add(box(t, H, D - 2 * t, wallMat, -W / 2 + t / 2, H / 2, 0, 'wall_west'));
  root.add(box(t, H, D - 2 * t, wallMat, W / 2 - t / 2, H / 2, 0, 'wall_east'));

  // Windows: pale recessed panels on north and south walls
  const winW = 1.6;
  for (let i = 0; i < 3; i++) {
    root.add(box(winW, 1.15, 0.06, glassMat, -W / 2 + 1.6 + i * 2.2, 1.45, -D / 2 + t / 2 + 0.03, 'window_north'));
    root.add(box(winW, 1.15, 0.06, glassMat, -W / 2 + 1.6 + i * 2.2, 1.45, D / 2 - t / 2 - 0.03, 'window_south'));
  }

  if (true) {
    // Living area furniture (left/centre)
    root.add(box(2.2, 0.85, 0.9, fabricMat, -1.9, 0.425, -0.7, 'furn_sofa'));
    root.add(box(2.2, 0.18, 0.95, darkWood, -1.9, 0.09, -0.7, 'furn_sofa_base'));
    root.add(box(0.9, 0.85, 0.9, fabricMat, -1.9, 0.425, 1.15, 'furn_armchair'));
    root.add(box(1.8, 0.45, 1.0, woodMat, 1.0, 0.225, -0.9, 'furn_table'));
    for (const [dx, dz] of [[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]]) {
      root.add(box(0.5, 0.45, 0.5, fabricMat, 1.0 + dx, 0.225, -0.9 + dz, 'furn_chair'));
    }
    // Lounge / coffee table
    root.add(box(1.1, 0.4, 0.6, darkWood, -0.2, 0.2, 1.1, 'furn_coffee'));

    // Kitchen along east wall
    root.add(box(0.65, 0.9, 3.4, whiteMat, W / 2 - 0.5, 0.45, 0.4, 'furn_counter'));
    root.add(box(0.7, 0.9, 0.7, whiteMat, W / 2 - 0.5, 0.9, -1.7, 'furn_fridge'));
    root.add(box(0.08, 0.9, 0.6, metalMat, W / 2 - 0.85, 0.9, 0.6, 'furn_sink'));
    root.add(box(0.1, 0.06, 0.7, metalMat, W / 2 - 0.9, 1.5, 0.7, 'furn_hood'));

    // Bedroom beds
    root.add(box(1.6, 0.55, 2.1, fabricMat, -3.4, 0.275, 2.6, 'furn_bed'));
    root.add(box(1.7, 0.12, 2.2, woodMat, -3.4, 0.56, 2.6, 'furn_bed_frame'));
    root.add(box(1.65, 1.0, 0.4, fabricMat, -3.4, 1.0, 3.75, 'furn_bed_head'));

    // Bathroom fixtures
    root.add(box(1.7, 0.55, 0.7, mat(0xe9e7e2, 0.4), -3.9, 0.275, -2.6, 'furn_bathtub'));
    root.add(box(0.6, 0.75, 0.6, mat(0xd9d7d2, 0.35), -1.6, 0.375, -2.9, 'furn_toilet'));
    root.add(box(0.9, 0.9, 0.6, mat(0xe6e4e0, 0.25), -2.5, 0.45, -2.9, 'furn_sink'));
    root.add(box(1.4, 0.02, 1.4, glassMat, -2.4, 2.25, -2.4, 'furn_shower_glass'));

    // Extra decor
    root.add(box(0.04, 1.4, 0.04, metalMat, -W / 2 + 0.25, 1.4, 0.2, 'furn_pillar'));
  }

  return root;
}

const variants = {
  studio: {
    file: 'e3d_studio.glb',
    width: 8.0,
    depth: 7.0,
    label: 'Studio apartment',
    rooms: [
      { id: 'living', name: 'Dnevna soba', type: 'living', floor: 0, width: 4.4, depth: 4.2, area: 18.5 },
      { id: 'kitchen', name: 'Kuhinja', type: 'kitchen', floor: 0, width: 2.6, depth: 3.4, area: 8.8 },
      { id: 'hall', name: 'Hodnik', type: 'hallway', floor: 0, width: 2.0, depth: 2.0, area: 4.0 },
      { id: 'bath', name: 'Kupatilo', type: 'bathroom', floor: 0, width: 2.4, depth: 2.2, area: 5.3 },
      { id: 'balcony', name: 'Balkon', type: 'balcony', floor: 0, width: 3.0, depth: 1.8, area: 5.4 },
    ],

    plan: [
      { id: 'living', x: 0, y: 0, width: 4.6, height: 5.0 },
      { id: 'kitchen', x: 4.6, y: 0, width: 2.6, height: 4.0 },
      { id: 'hall', x: 4.6, y: 4.0, width: 2.6, height: 1.8 },
      { id: 'bath', x: 0, y: 5.0, width: 4.0, height: 2.0 },
      { id: 'balcony', x: 4.0, y: 5.0, width: 4.0, height: 2.0 },
    ],
    cameras: [
    { id: 'living_main', room: 'living', position: [-1.2, 1.55, -1.6], target: [1.2, 1.1, 1.6] },
      { id: 'kitchen_main', room: 'kitchen', position: [-2.8, 1.5, 1.2], target: [2.4, 1.0, -0.8] },
      { id: 'bath_main', room: 'bath', position: [-1.6, 1.5, 1.0], target: [-3.4, 1.0, -2.4] },
      { id: 'balcony_main', room: 'balcony', position: [-2.0, 1.5, 2.6], target: [2.4, 1.2, 3.6] },
    ],
  },
  two_bed: {
    file: 'e3d_two_bed.glb',
    width: 11.0,
    depth: 9.0,
    label: 'Two-bedroom apartment',
    rooms: [
      { id: 'living', name: 'Dnevna soba', type: 'living', floor: 0, width: 5.4, depth: 4.6, area: 24.8 },
      { id: 'kitchen', name: 'Kuhinja i doručak', type: 'kitchen', floor: 0, width: 3.4, depth: 4.0, area: 13.6 },
      { id: 'hall', name: 'Hodnik', type: 'hallway', floor: 0, width: 2.4, depth: 3.0, area: 7.2 },
      { id: 'bed1', name: 'Spavaća soba 1', type: 'bedroom', floor: 0, width: 4.0, depth: 3.6, area: 14.4 },
      { id: 'bed2', name: 'Spavaća soba 2', type: 'bedroom', floor: 0, width: 3.6, depth: 3.4, area: 12.2 },
      { id: 'bath1', name: 'Kupatilo 1', type: 'bathroom', floor: 0, width: 3.0, depth: 2.6, area: 7.8 },
      { id: 'bath2', name: 'Kupatilo 2', type: 'bathroom', floor: 0, width: 2.6, depth: 2.4, area: 6.2 },
      { id: 'balcony', name: 'Balkon', type: 'balcony', floor: 0, width: 4.0, depth: 2.0, area: 8.0 },
    ],
    plan: [
      { id: 'living', x: 0, y: 0, width: 5.4, height: 4.6 },
      { id: 'kitchen', x: 5.4, y: 0, width: 3.4, height: 4.0 },
      { id: 'hall', x: 8.8, y: 0, width: 2.2, height: 4.0 },
      { id: 'bed1', x: 0, y: 4.6, width: 4.0, height: 4.4 },
      { id: 'bed2', x: 4.0, y: 4.6, width: 3.6, height: 4.4 },
      { id: 'bath1', x: 7.6, y: 4.0, width: 3.4, height: 3.0 },
      { id: 'bath2', x: 7.6, y: 7.0, width: 3.4, height: 2.0 },
      { id: 'balcony', x: 4.0, y: 9.0, width: 4.0, height: 2.0 },
    ],
    cameras: [
    { id: 'living_main', room: 'living', position: [-2.4, 1.55, -1.8], target: [2.6, 1.1, 2.0] },
      { id: 'kitchen_main', room: 'kitchen', position: [-4.6, 1.5, 2.2], target: [3.4, 1.0, -1.6] },
      { id: 'bed1_main', room: 'bed1', position: [-2.2, 1.5, -2.6], target: [1.8, 1.0, 1.6] },
      { id: 'bed2_main', room: 'bed2', position: [-6.0, 1.5, -1.4], target: [-1.4, 1.0, 2.2] },
      { id: 'bath1_main', room: 'bath1', position: [-5.6, 1.5, 1.8], target: [-2.0, 1.0, -2.2] },
      { id: 'balcony_main', room: 'balcony', position: [2.6, 1.5, 3.4], target: [4.0, 1.2, -2.0] },
    ],
  },
  three_bed: {
    file: 'e3d_three_bed.glb',
    width: 13.0,
    depth: 10.0,
    label: 'Three-bedroom apartment',
    rooms: [
      { id: 'living', name: 'Dnevna soba', type: 'living', floor: 0, width: 6.0, depth: 5.0, area: 30.0 },
      { id: 'kitchen', name: 'Kuhinja i doručak', type: 'kitchen', floor: 0, width: 4.0, depth: 4.6, area: 18.4 },
      { id: 'hall', name: 'Hodnik', type: 'hallway', floor: 0, width: 3.0, depth: 3.6, area: 10.8 },
      { id: 'bed1', name: 'Glavna spavaća soba', type: 'bedroom', floor: 0, width: 4.6, depth: 4.2, area: 19.3 },
      { id: 'bed2', name: 'Spavaća soba 2', type: 'bedroom', floor: 0, width: 3.8, depth: 3.6, area: 13.7 },
      { id: 'bed3', name: 'Spavaća soba 3', type: 'bedroom', floor: 0, width: 3.4, depth: 3.2, area: 10.9 },
      { id: 'bath1', name: 'Kupatilo 1', type: 'bathroom', floor: 0, width: 3.4, depth: 3.0, area: 10.2 },
      { id: 'bath2', name: 'Kupatilo 2', type: 'bathroom', floor: 0, width: 2.8, depth: 2.6, area: 7.3 },
      { id: 'balcony', name: 'Balkon', type: 'balcony', floor: 0, width: 5.0, depth: 2.2, area: 11.0 },
    ],
    plan: [
      { id: 'living', x: 0, y: 0, width: 6.0, height: 5.0 },
      { id: 'kitchen', x: 6.0, y: 0, width: 4.0, height: 4.6 },
      { id: 'hall', x: 10.0, y: 0, width: 3.0, height: 4.0 },
      { id: 'bed1', x: 0, y: 5.0, width: 4.6, height: 4.2 },
      { id: 'bed2', x: 4.6, y: 5.0, width: 3.8, height: 3.6 },
      { id: 'bed3', x: 8.4, y: 5.0, width: 3.4, height: 3.2 },
      { id: 'bath1', x: 6.0, y: 4.6, width: 3.4, height: 3.0 },
      { id: 'bath2', x: 9.4, y: 4.6, width: 2.8, height: 2.6 },
      { id: 'balcony', x: 0, y: 9.2, width: 5.0, height: 2.2 },
    ],
    cameras: [
    { id: 'living_main', room: 'living', position: [-3.0, 1.55, -2.2], target: [3.2, 1.1, 2.4] },
      { id: 'kitchen_main', room: 'kitchen', position: [-5.6, 1.5, 3.0], target: [4.2, 1.0, -2.0] },
      { id: 'bed1_main', room: 'bed1', position: [-3.0, 1.5, -3.2], target: [2.4, 1.0, 2.2] },
      { id: 'bed2_main', room: 'bed2', position: [-7.0, 1.5, -1.2], target: [-1.0, 1.0, 2.4] },
      { id: 'bed3_main', room: 'bed3', position: [-8.6, 1.5, 2.2], target: [-3.4, 1.0, -2.0] },
      { id: 'bath1_main', room: 'bath1', position: [-6.2, 1.5, 2.8], target: [-1.2, 1.0, -2.6] },
      { id: 'balcony_main', room: 'balcony', position: [4.0, 1.5, 4.2], target: [5.4, 1.2, -2.6] },
    ],
  },
};

async function exportModel(root, file) {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(root, { binary: true, onlyVisible: true, trs: false });
  const buffer = Buffer.from(result);
  fs.writeFileSync(path.join(OUT, file), buffer);
  console.log('wrote', file, (buffer.length / 1024).toFixed(1), 'KB');
}

for (const [key, v] of Object.entries(variants)) {
  const root = buildApartment({ ...v, key });
  await exportModel(root, v.file);
  fs.writeFileSync(
    path.join(OUT, `${v.file}.json`),
    JSON.stringify({ variant: key, label: v.label, width: v.width, depth: v.depth, rooms: v.rooms, cameras: v.cameras, floorPlan: v.plan }, null, 2)
  );
}
console.log('done');
import * as THREE from 'three';
import type { POIDef } from './brTypes';
import { canvasToDataTexture } from './brTexUtil';

export const ISLAND_RADIUS = 240;
export const WORLD_SIZE = 650;
export const WATER_LEVEL = -1.6;

// Iconic Bermuda-inspired POIs (7 core + 6 outer coastal compounds, compact layout)
export const POIS: POIDef[] = [
  { id: 'peak', name: 'Peak', x: 0, z: -10, radius: 24, tier: 'hot' },
  { id: 'clock', name: 'Clock Tower', x: -58, z: 28, radius: 25, tier: 'hot' },
  { id: 'factory', name: 'Factory', x: 60, z: 32, radius: 24, tier: 'hot' },
  { id: 'bimasakti', name: 'Bimasakti', x: -5, z: 68, radius: 22, tier: 'mid' },
  { id: 'mill', name: 'Mill', x: 66, z: -50, radius: 22, tier: 'mid' },
  { id: 'pochinok', name: 'Pochinok', x: -64, z: -56, radius: 22, tier: 'mid' },
  { id: 'hangar', name: 'Hangar', x: 4, z: -88, radius: 22, tier: 'loot' },
  { id: 'capetown', name: 'Cape Town', x: 150, z: -10, radius: 25, tier: 'mid' },
  { id: 'rimnam', name: 'Rim Nam', x: -148, z: -16, radius: 25, tier: 'loot' },
  { id: 'sentosa', name: 'Sentosa', x: 90, z: 148, radius: 25, tier: 'hot' },
  { id: 'marselectric', name: 'Mars Electric', x: -86, z: 142, radius: 24, tier: 'mid' },
  { id: 'observatory', name: 'Observatory', x: 96, z: -142, radius: 24, tier: 'hot' },
  { id: 'shipyard', name: 'Shipyard', x: -92, z: -144, radius: 25, tier: 'mid' },
];

// Road segments connecting core and outer POIs
export const ROAD_SEGMENTS: Array<[number, number, number, number]> = [
  // Inner ring
  [-64, -56, 4, -88],
  [4, -88, 66, -50],
  [66, -50, 60, 32],
  [60, 32, -5, 68],
  [-5, 68, -58, 28],
  [-58, 28, -64, -56],
  // Core spokes
  [0, -10, -58, 28],
  [0, -10, 60, 32],
  [0, -10, 4, -88],
  [0, -10, -5, 68],
  // Outer coastal ring
  [-92, -144, 96, -142],
  [96, -142, 150, -10],
  [150, -10, 90, 148],
  [90, 148, -86, 142],
  [-86, 142, -148, -16],
  [-148, -16, -92, -144],
  // Outer-to-inner highways
  [150, -10, 60, 32],
  [150, -10, 66, -50],
  [-148, -16, -58, 28],
  [-148, -16, -64, -56],
  [90, 148, -5, 68],
  [-86, 142, -5, 68],
  [96, -142, 4, -88],
  [-92, -144, 4, -88],
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function isOnRoad(x: number, z: number): boolean {
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = ROAD_SEGMENTS[i];
    if (distToSegment(x, z, ax, az, bx, bz) < 4.5) return true;
  }
  return false;
}

export function getNearestPOI(x: number, z: number): POIDef {
  let best = POIS[0];
  let bestD = Infinity;
  for (const p of POIS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * Deterministic tropical Battle Royale island heightmap.
 * Flattens cleanly inside each POI compound so buildings sit flush with zero floating corners.
 */
export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  // Subtle organic coastline shape scaled proportionally to ISLAND_RADIUS
  const coastWarp =
    Math.sin(angle * 3.0 + 0.6) * 17 +
    Math.cos(angle * 5.0 - 0.9) * 10.5 +
    Math.sin(angle * 7.0 + 1.4) * 4.5;
  const effRadius = ISLAND_RADIUS + coastWarp;

  // Base island elevation plateau + gentle rolling hills
  const coastFalloff = 1 - smoothstep(effRadius - 26, effRadius + 8, dist);
  const underwater = smoothstep(effRadius - 2, effRadius + 24, dist) * -5.2;

  const hills =
    Math.sin(x * 0.025 + 0.4) * Math.cos(z * 0.023 - 0.3) * 4.1 +
    Math.sin((x + z) * 0.042) * 1.7 +
    Math.cos((x - z * 1.2) * 0.062) * 0.8;

  // Central Peak ridge (elevated iconic landmark)
  const peakDist = Math.hypot(x, z + 10);
  const peakBoost = (1 - smoothstep(12, 58, peakDist)) * 7.4;

  let h = (2.1 + Math.max(-1.0, hills * 0.85) + peakBoost) * coastFalloff + underwater;

  // Flatten compound zones smoothly so every house, crate, and tower rests flush on ground
  for (let i = 0; i < POIS.length; i++) {
    const p = POIS[i];
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.radius + 12) {
      const targetH =
        p.id === 'peak'
          ? 8.8
          : p.id === 'observatory'
            ? 5.2
            : p.id === 'mill'
              ? 3.6
              : p.id === 'pochinok'
                ? 2.9
                : 2.1;
      const w = 1 - smoothstep(p.radius - 3, p.radius + 12, d);
      h = h * (1 - w) + targetH * w;
    }
  }

  return h;
}

export function islandRadiusAtAngle(angle: number): number {
  return (
    ISLAND_RADIUS +
    Math.sin(angle * 3.0 + 0.6) * 17 +
    Math.cos(angle * 5.0 - 0.9) * 10.5 +
    Math.sin(angle * 7.0 + 1.4) * 4.5
  );
}

/**
 * Generates the high-resolution vertex-colored tropical island terrain mesh
 * with lush grass, golden beaches, dirt roads, rocky slopes, and sandy seabed.
 */
export function buildIslandTerrainMesh(aniso: number): {
  mesh: THREE.Mesh;
  grassTex: THREE.Texture;
  dispose: () => void;
} {
  void aniso;
  // Subtle micro-detail canvas texture multiplied with rich vertex colors
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e5e8df';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 9500; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const v = 186 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgba(${v},${v + 4},${v - 8},0.42)`;
    ctx.fillRect(px, py, 2 + rand() * 2.5, 1.5 + rand() * 2.5);
  }
  const grassTex = canvasToDataTexture(canvas, true);
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(48, 48);

  const segs = 104;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const rockColor = new THREE.Color(0x8a8272);
  const emeraldGrass = new THREE.Color(0x3f7d2e);
  const sunlitGrass = new THREE.Color(0x7eb042);
  const warmMeadow = new THREE.Color(0x9cb34c);
  const sandDry = new THREE.Color(0xebd299);
  const sandCoast = new THREE.Color(0xc5bf6a);

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = groundHeightAt(vx, vz);
    pos.setY(i, vy);

    // Estimate local slope so steeper hillsides blend into sunlit limestone/earth
    const hx = groundHeightAt(vx + 2.5, vz) - vy;
    const hz = groundHeightAt(vx, vz + 2.5) - vy;
    const slope = Math.hypot(hx, hz) / 2.5;

    const road = isOnRoad(vx, vz);
    const dist = Math.hypot(vx, vz);
    const nearPoi = POIS.some((p) => Math.hypot(vx - p.x, vz - p.z) < p.radius - 3);

    if (vy < WATER_LEVEL + 0.12) {
      // Wet turquoise-tinted seabed sand
      c.setHex(0xb49d6e);
    } else if (vy < WATER_LEVEL + 0.6) {
      // Damp shoreline sand right above foam line
      const t = Math.max(0, (vy - (WATER_LEVEL + 0.12)) / 0.48);
      c.setHex(0xcab27d).lerp(sandDry, t);
    } else if (vy < WATER_LEVEL + 2.0) {
      // Warm sunlit golden beach sand fading into dry coastal grass
      const t = (vy - (WATER_LEVEL + 0.6)) / 1.4;
      c.copy(sandDry).lerp(sandCoast, Math.max(0, t - 0.45));
    } else if (road && dist < ISLAND_RADIUS - 12) {
      // Sun-baked tarmac/dirt road with subtle worn center
      const grit = Math.sin(vx * 0.45) * Math.cos(vz * 0.45) * 0.04;
      c.setHex(0x696860).offsetHSL(0, 0, grit);
    } else if (nearPoi) {
      // Compound gravel/packed earth with vibrant grass fringe
      const noise = Math.sin(vx * 0.25) * Math.cos(vz * 0.25) * 0.5 + 0.5;
      c.setHex(0x8e886f).lerp(emeraldGrass, noise * 0.42);
    } else if (vy > 7.4) {
      // High sunlit Peak grass & warm stone
      const noise = Math.sin(vx * 0.14) * Math.cos(vz * 0.14) * 0.5 + 0.5;
      c.copy(sunlitGrass).lerp(rockColor, noise * 0.42);
    } else {
      // Lush multi-tone tropical Bermuda grass with sunlit meadows
      const patch = Math.sin(vx * 0.055 + 1.1) * Math.cos(vz * 0.048 - 0.7) * 0.5 + 0.5;
      const meadow = Math.sin(vx * 0.022 - 0.8) * Math.cos(vz * 0.025 + 0.4) * 0.5 + 0.5;
      c.copy(emeraldGrass).lerp(sunlitGrass, patch * 0.82);
      if (meadow > 0.62) {
        c.lerp(warmMeadow, (meadow - 0.62) * 0.75);
      }
      if (slope > 0.24) {
        c.lerp(rockColor, Math.min(0.68, (slope - 0.24) * 1.45));
      }
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: grassTex,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  return {
    mesh,
    grassTex,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      grassTex.dispose();
    },
  };
}

/**
 * Generates an offscreen top-down canvas texture of the island for the minimap
 * so players see exact coastlines, elevation, roads, and POIs.
 */
export function buildMinimapBackdropCanvas(size = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let py = 0; py < size; py++) {
    const wz = ((py / size) - 0.5) * WORLD_SIZE;
    for (let px = 0; px < size; px++) {
      const wx = ((px / size) - 0.5) * WORLD_SIZE;
      const h = groundHeightAt(wx, wz);
      const road = isOnRoad(wx, wz);
      const idx = (py * size + px) * 4;

      let r = 28;
      let g = 104;
      let b = 152;
      if (h < WATER_LEVEL - 0.2) {
        const shallow = Math.max(0, 1 + (h - WATER_LEVEL) / 4.2);
        r = 22 + shallow * 26;
        g = 86 + shallow * 64;
        b = 132 + shallow * 58;
      } else if (h < WATER_LEVEL + 1.65) {
        r = 218;
        g = 194;
        b = 132;
      } else if (road) {
        r = 112;
        g = 109;
        b = 98;
      } else {
        const elev = Math.min(1, Math.max(0, (h - 1) / 10));
        r = 72 + elev * 52;
        g = 122 + elev * 34;
        b = 54 + elev * 20;
      }

      d[idx] = r;
      d[idx + 1] = g;
      d[idx + 2] = b;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle compound outlines
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.2;
  for (const p of POIS) {
    const mx = (p.x / WORLD_SIZE + 0.5) * size;
    const mz = (p.z / WORLD_SIZE + 0.5) * size;
    ctx.fillStyle = 'rgba(225, 214, 186, 0.22)';
    ctx.beginPath();
    ctx.arc(mx, mz, (p.radius / WORLD_SIZE) * size * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

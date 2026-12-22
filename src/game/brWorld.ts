import * as THREE from 'three';
import {
  ISLAND_RADIUS,
  POIS,
  WATER_LEVEL,
  groundHeightAt,
  isOnRoad,
  islandRadiusAtAngle,
} from './brTerrain';
import type { SolidBox } from './brTypes';
import { canvasToDataTexture } from './brTexUtil';

export interface BarrelActor {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  hp: number;
  exploded: boolean;
  boxIndex: number;
}

export interface GlooWallActor {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  boxIndex: number;
  age: number;
}

export interface CargoPlaneRig {
  group: THREE.Group;
  propL: THREE.Object3D;
  propR: THREE.Object3D;
  beacon: THREE.Mesh;
}

export interface WorldBuildResult {
  colliders: SolidBox[];
  barrels: BarrelActor[];
  lootSpawnPoints: Array<{ x: number; y: number; z: number; tier: 'hot' | 'mid' | 'loot' }>;
  waterMesh: THREE.Mesh;
  waterUniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uUltra: { value: number };
    uIslandRadius: { value: number };
  };
  grassMesh: THREE.InstancedMesh;
  flowersMesh: THREE.InstancedMesh;
  cloudGroup: THREE.Group;
  lobbyGlowRingMat: THREE.MeshBasicMaterial;
  safeZoneRing: THREE.Mesh;
  safeZoneEdge: THREE.Mesh;
  plane: CargoPlaneRig;
  lobbyPlatform: THREE.Group;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(640, 24, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const stops: Array<{ t: number; color: THREE.Color }> = [
    { t: 0.0, color: new THREE.Color('#1e6bb8') },
    { t: 0.32, color: new THREE.Color('#4ba0e0') },
    { t: 0.5, color: new THREE.Color('#a8d6f0') },
    { t: 0.56, color: new THREE.Color('#f4e8ce') },
    { t: 0.68, color: new THREE.Color('#8ec2de') },
    { t: 1.0, color: new THREE.Color('#2c6f9b') },
  ];
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = Math.max(-1, Math.min(1, pos.getY(i) / 640));
    const t = Math.acos(ny) / Math.PI;
    let lo = stops[0];
    let hi = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (t >= stops[s].t && t <= stops[s + 1].t) {
        lo = stops[s];
        hi = stops[s + 1];
        break;
      }
    }
    const span = Math.max(0.0001, hi.t - lo.t);
    const f = Math.max(0, Math.min(1, (t - lo.t) / span));
    tmp.copy(lo.color).lerp(hi.color, f);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;

  // Radiant tropical sun disc + soft layered corona halo aligned with directional sunLight
  const sunDir = new THREE.Vector3(140, 185, 95).normalize();
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    fog: false,
    depthWrite: false,
  });
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(22, 16, 12), sunDiscMat);
  sunDisc.position.copy(sunDir).multiplyScalar(590);
  sunDisc.renderOrder = -9;
  mesh.add(sunDisc);

  const halo1Mat = new THREE.MeshBasicMaterial({
    color: 0xffe4a0,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false,
  });
  const halo1 = new THREE.Mesh(new THREE.SphereGeometry(48, 16, 12), halo1Mat);
  halo1.position.copy(sunDisc.position);
  halo1.renderOrder = -9;
  mesh.add(halo1);

  const halo2Mat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    fog: false,
    depthWrite: false,
  });
  const halo2 = new THREE.Mesh(new THREE.SphereGeometry(96, 16, 12), halo2Mat);
  halo2.position.copy(sunDisc.position);
  halo2.renderOrder = -9;
  mesh.add(halo2);

  return mesh;
}

function buildCorrugatedTex(base: string, stripe: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, 8, 5, 112);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 8, 8, 4, 112);
  }
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 92, 256, 8);
  ctx.fillStyle = 'rgba(20,20,20,0.3)';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 118, 256, 10);
  return canvasToDataTexture(c, true);
}

function buildWallTex(base: string, trim: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  const rand = seededRand(base.charCodeAt(1) * 97);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 14, 4 + rand() * 10);
  }
  // Bottom weathering & trim band
  ctx.fillStyle = trim;
  ctx.fillRect(0, 212, 256, 44);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 208, 256, 4);
  const tex = canvasToDataTexture(c, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildRoofTileTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a8442a';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = 'rgba(55,18,8,0.3)';
    ctx.fillRect(0, y, 256, 4);
    for (let x = 0; x < 256; x += 28) {
      ctx.fillStyle = (x + y) % 56 === 0 ? 'rgba(220,115,65,0.22)' : 'rgba(75,24,12,0.18)';
      ctx.fillRect(x, y + 4, 24, 18);
    }
  }
  const tex = canvasToDataTexture(c, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function buildWoodCrateTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c7244';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#5e3f22';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(118, 118);
  ctx.moveTo(118, 10);
  ctx.lineTo(10, 118);
  ctx.stroke();
  for (let y = 16; y < 118; y += 16) {
    ctx.fillStyle = 'rgba(40,22,8,0.16)';
    ctx.fillRect(10, y, 108, 2);
  }
  return canvasToDataTexture(c, true);
}

function buildClockFaceTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2ebd9';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d2926';
  ctx.lineWidth = 12;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(a);
    ctx.fillStyle = '#1f1d1a';
    ctx.fillRect(-4, -104, 8, i % 3 === 0 ? 22 : 13);
    ctx.restore();
  }
  ctx.strokeStyle = '#1f1d1a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 60);
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 128);
  ctx.stroke();
  ctx.fillStyle = '#c83e2b';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  return canvasToDataTexture(c, true);
}

let cachedGlooTex: { map: THREE.Texture; bump: THREE.Texture } | null = null;

function getGlooIceTextures(): { map: THREE.Texture; bump: THREE.Texture } {
  if (cachedGlooTex) return cachedGlooTex;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Classic Free Fire frosted white-blue ice gradient (brighter frost top/bottom, icy blue core)
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#eaf5fc');
  grad.addColorStop(0.22, '#cde6f5');
  grad.addColorStop(0.55, '#a8d1ea');
  grad.addColorStop(0.84, '#d3e9f6');
  grad.addColorStop(1.0, '#edf6fc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle internal vertical ice panels & sheen bands
  for (let i = 0; i < 6; i++) {
    const x = (i / 6) * size;
    const panelGrad = ctx.createLinearGradient(x, 0, x + size / 6, 0);
    panelGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
    panelGrad.addColorStop(0.5, 'rgba(130,185,220,0.08)');
    panelGrad.addColorStop(1, 'rgba(255,255,255,0.16)');
    ctx.fillStyle = panelGrad;
    ctx.fillRect(x, 0, size / 6, size);
  }

  // Natural frosted crystalline speckles
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 4;
    ctx.fillStyle =
      Math.random() > 0.45 ? 'rgba(255,255,255,0.16)' : 'rgba(92,148,186,0.10)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp realistic ice fracture lines
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 28; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(x, y);
    bctx.moveTo(x, y);
    const segs = 2 + Math.floor(Math.random() * 4);
    for (let s = 0; s < segs; s++) {
      x += (Math.random() - 0.5) * 44;
      y += (Math.random() - 0.5) * 44;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 0.8 + Math.random() * 1.1;
    ctx.stroke();

    bctx.strokeStyle = 'rgba(235,235,235,0.6)';
    bctx.lineWidth = 1.4;
    bctx.stroke();
  }

  // Subtle horizontal frost rim at bottom edge
  const bot = ctx.createLinearGradient(0, size * 0.86, 0, size);
  bot.addColorStop(0, 'rgba(255,255,255,0)');
  bot.addColorStop(1, 'rgba(244,250,255,0.72)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, size * 0.86, size, size * 0.14);

  const map = canvasToDataTexture(c, true);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(1.5, 1);

  const bump = canvasToDataTexture(bc, false);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.repeat.set(1.5, 1);

  cachedGlooTex = { map, bump };
  return cachedGlooTex;
}

export const GLOO_INNER_R = 2.48;
export const GLOO_OUTER_R = 2.74;
export const GLOO_HALF_ARC = Math.PI * 0.34;
export const GLOO_BEVEL_SIZE = 0.06;
export const GLOO_HEIGHT = 2.46;
export const GLOO_CENTER_Z = -(GLOO_INNER_R + GLOO_OUTER_R) * 0.5;

export function buildGlooWallMesh(): THREE.Group {
  const g = new THREE.Group();
  const { map, bump } = getGlooIceTextures();

  // Solid thick curved ice shield (ExtrudeGeometry arc for genuine normal wall thickness)
  const innerR = GLOO_INNER_R;
  const outerR = GLOO_OUTER_R;
  const halfArc = GLOO_HALF_ARC;
  const shape = new THREE.Shape();
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const a = -halfArc + (i / segs) * (halfArc * 2);
    const x = Math.sin(a) * outerR;
    const y = Math.cos(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = -halfArc + (i / segs) * (halfArc * 2);
    shape.lineTo(Math.sin(a) * innerR, Math.cos(a) * innerR);
  }
  shape.closePath();

  const wallGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.38,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: GLOO_BEVEL_SIZE,
    bevelSegments: 2,
    curveSegments: 16,
  });
  // Rotate so extrusion depth points straight up (+Y) and apex sits right at local (0, 0, 0)
  wallGeo.rotateX(-Math.PI / 2);
  wallGeo.rotateY(Math.PI);
  wallGeo.translate(0, 0.04, GLOO_CENTER_Z);

  const iceMat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.035,
    color: 0xdff1fc,
    emissive: 0x1e4e6e,
    emissiveIntensity: 0.04,
    roughness: 0.28,
    metalness: 0.04,
    transparent: true,
    opacity: 0.94,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });
  const wall = new THREE.Mesh(wallGeo, iceMat);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Subtle grounded frosted snow/ice base rim (sits firmly on terrain)
  const baseShape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = -halfArc - 0.03 + (i / segs) * ((halfArc + 0.03) * 2);
    const x = Math.sin(a) * (outerR + 0.14);
    const y = Math.cos(a) * (outerR + 0.14);
    if (i === 0) baseShape.moveTo(x, y);
    else baseShape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = -halfArc - 0.03 + (i / segs) * ((halfArc + 0.03) * 2);
    baseShape.lineTo(Math.sin(a) * (innerR - 0.1), Math.cos(a) * (innerR - 0.1));
  }
  baseShape.closePath();

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.rotateY(Math.PI);
  baseGeo.translate(0, -0.02, GLOO_CENTER_Z);

  const frostMat = new THREE.MeshStandardMaterial({
    color: 0xeef7fc,
    roughness: 0.62,
    metalness: 0.02,
  });
  const baseRim = new THREE.Mesh(baseGeo, frostMat);
  baseRim.receiveShadow = true;
  g.add(baseRim);

  return g;
}

export function buildAirdropCrateMesh(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x264653, roughness: 0.45, metalness: 0.45 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.42, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5a623,
    emissive: 0xf5a623,
    emissiveIntensity: 0.3,
    roughness: 0.3,
    metalness: 0.65,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.45, 1.7), baseMat);
  body.position.y = 0.725;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.22, 1.82), redMat);
  lid.position.y = 1.48;
  lid.castShadow = true;
  g.add(lid);

  const strap1 = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.48, 0.16), goldMat);
  strap1.position.y = 0.74;
  g.add(strap1);

  const strap2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.48, 1.76), goldMat);
  strap2.position.y = 0.74;
  g.add(strap2);

  // Iconic tall red smoke beacon column
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xff4040,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.85, 58, 8, 1, true), smokeMat);
  beacon.position.y = 30;
  beacon.name = 'airdropBeacon';
  g.add(beacon);

  return g;
}

function buildCargoPlane(): CargoPlaneRig {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.4 });

  // Fuselage
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 18, 10), hullMat);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  // Nose cone
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), hullMat);
  nose.scale.set(1, 0.9, 1.45);
  nose.position.z = 9.0;
  g.add(nose);

  // Cockpit visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 1.6), glassMat);
  visor.position.set(0, 0.95, 9.6);
  g.add(visor);

  // Tail taper
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.15, 7, 10), hullMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = -12.2;
  g.add(tail);

  // High main wings
  const wing = new THREE.Mesh(new THREE.BoxGeometry(28, 0.48, 3.8), hullMat);
  wing.position.set(0, 1.9, 1.2);
  g.add(wing);

  const wingStripeL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.52, 3.85), stripeMat);
  wingStripeL.position.set(-10.5, 1.9, 1.2);
  g.add(wingStripeL);
  const wingStripeR = wingStripeL.clone();
  wingStripeR.position.x = 10.5;
  g.add(wingStripeR);

  // Vertical tail fin
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 3.6), stripeMat);
  vFin.position.set(0, 3.1, -13.2);
  vFin.rotation.x = -0.25;
  g.add(vFin);

  // Horizontal stabilizers
  const hFin = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 2.2), hullMat);
  hFin.position.set(0, 0.8, -13.8);
  g.add(hFin);

  // Twin engine nacelles + spinning props
  const makeProp = (xPos: number) => {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 3.6, 8), darkMat);
    nac.rotation.x = Math.PI / 2;
    nac.position.set(xPos, 1.25, 2.8);
    g.add(nac);

    const prop = new THREE.Group();
    prop.position.set(xPos, 1.25, 4.7);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.32, 0.1), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.8, 0.1), darkMat);
    prop.add(blade1, blade2);
    g.add(prop);
    return prop;
  };
  const propL = makeProp(-6.2);
  const propR = makeProp(6.2);

  // Tail beacon light
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  beacon.position.set(0, 5.7, -14.1);
  g.add(beacon);

  return { group: g, propL, propR, beacon };
}

export function buildIslandWorld(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): WorldBuildResult {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders: SolidBox[] = [];
  const barrels: BarrelActor[] = [];
  const lootSpawnPoints: Array<{ x: number; y: number; z: number; tier: 'hot' | 'mid' | 'loot' }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Sky dome
  const sky = buildSkyDome();
  worldGroup.add(sky);
  disposables.push(sky.geometry, sky.material as THREE.Material);

  // Shared materials
  const plasterCream = buildWallTex('#e8dcc4', '#b89f7c');
  const plasterSage = buildWallTex('#cfd6c2', '#7e8a70');
  const plasterCoral = buildWallTex('#e6bfb0', '#9f6c58');
  const roofTex = buildRoofTileTex();
  const crateTex = buildWoodCrateTex();
  const contRed = buildCorrugatedTex('#b53d2e', '#f5a623');
  const contBlue = buildCorrugatedTex('#2e5c82', '#e2e8f0');
  const contGreen = buildCorrugatedTex('#476b49', '#eab308');
  const clockTex = buildClockFaceTex();

  disposables.push(
    plasterCream,
    plasterSage,
    plasterCoral,
    roofTex,
    crateTex,
    contRed,
    contBlue,
    contGreen,
    clockTex
  );

  const matWallCream = new THREE.MeshStandardMaterial({ map: plasterCream, roughness: 0.88, metalness: 0.02 });
  const matWallSage = new THREE.MeshStandardMaterial({ map: plasterSage, roughness: 0.88, metalness: 0.02 });
  const matWallCoral = new THREE.MeshStandardMaterial({ map: plasterCoral, roughness: 0.88, metalness: 0.02 });
  const matConcrete = new THREE.MeshStandardMaterial({ color: 0x8e8d87, roughness: 0.9, metalness: 0.04 });
  const matRoofTile = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.78, metalness: 0.05 });
  const matMetalRoof = new THREE.MeshStandardMaterial({ color: 0x52606d, roughness: 0.48, metalness: 0.55 });
  const matWindow = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.8 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.85, metalness: 0.04 });
  const matCrate = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.86, metalness: 0.04 });
  const matContRed = new THREE.MeshStandardMaterial({ map: contRed, roughness: 0.58, metalness: 0.35 });
  const matContBlue = new THREE.MeshStandardMaterial({ map: contBlue, roughness: 0.58, metalness: 0.35 });
  const matContGreen = new THREE.MeshStandardMaterial({ map: contGreen, roughness: 0.58, metalness: 0.35 });
  const matClock = new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.4, metalness: 0.08 });
  const matBarrel = new THREE.MeshStandardMaterial({ color: 0xd92d20, roughness: 0.38, metalness: 0.45 });
  const matBarrelBand = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45, metalness: 0.25 });
  const matSandbag = new THREE.MeshStandardMaterial({ color: 0xb8a378, roughness: 0.96, metalness: 0.0 });
  const matRock = new THREE.MeshStandardMaterial({ color: 0x7a7870, roughness: 0.92, metalness: 0.04 });

  const sharedMats = [
    matWallCream, matWallSage, matWallCoral, matConcrete, matRoofTile,
    matMetalRoof, matWindow, matWoodDark, matCrate, matContRed,
    matContBlue, matContGreen, matClock, matBarrel, matBarrelBand,
    matSandbag, matRock,
  ];
  disposables.push(...sharedMats);

  // Animated Tropical Ocean Shader (shallow turquoise coast, deep sapphire sea, shoreline foam, sparkling sun path)
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(140, 185, 95).normalize() },
    uUltra: { value: 0.5 },
    uIslandRadius: { value: ISLAND_RADIUS },
  };
  const waterGeo = new THREE.PlaneGeometry(1500, 1500, 16, 16);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision mediump float;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uUltra;
      uniform float uIslandRadius;
      varying vec3 vWorldPos;

      float coastDist(vec2 p) {
        float ang = atan(p.y, p.x);
        float r = uIslandRadius + sin(ang * 3.0 + 0.6) * 17.0 + cos(ang * 5.0 - 0.9) * 10.5 + sin(ang * 7.0 + 1.4) * 4.5;
        return length(p) - r;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float cd = coastDist(p);

        // Multi-layer analytical tropical wave normal (smooth & GPU-light)
        float w1 = sin(p.x * 0.14 + uTime * 1.25) * cos(p.y * 0.11 - uTime * 0.95);
        float w2 = sin(p.x * 0.31 - p.y * 0.24 + uTime * 1.85) * 0.52;
        float w3 = cos(p.x * 0.52 + p.y * 0.43 - uTime * 2.35) * 0.22;
        float nScale = 0.72 + uUltra * 0.65;
        vec3 n = normalize(vec3(
          (cos(p.x * 0.14 + uTime * 1.25) * 0.085 + cos(p.x * 0.31 - uTime * 1.85) * 0.055 - sin(p.x * 0.52 - uTime * 2.35) * 0.03) * nScale,
          1.0,
          (sin(p.y * 0.11 - uTime * 0.95) * -0.085 - sin(p.y * 0.24 - uTime * 1.85) * 0.055 - sin(p.y * 0.43 - uTime * 2.35) * 0.03) * nScale
        ));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(0.0, dot(viewDir, n)), 3.0);

        // Vibrant Free Fire Bermuda tropical turquoise-to-sapphire palette
        vec3 deepSea = vec3(0.015, 0.24, 0.50);
        vec3 midSea = vec3(0.04, 0.55, 0.79);
        vec3 shallowTurq = vec3(0.14, 0.86, 0.85);
        vec3 skyTint = vec3(0.64, 0.89, 1.0);

        float shallowFactor = 1.0 - smoothstep(-10.0, 56.0, cd);
        vec3 baseCol = mix(deepSea, midSea, 1.0 - smoothstep(42.0, 215.0, cd));
        baseCol = mix(baseCol, shallowTurq, shallowFactor * 0.88);
        baseCol += vec3(0.04, 0.08, 0.09) * (w1 + w2 + w3) * 0.38;

        // Crisp animated subsurface caustic shimmer in shallow turquoise coast
        float cA = sin(p.x * 0.62 + uTime * 1.3 + sin(p.y * 0.48 - uTime * 0.9));
        float cB = cos(p.y * 0.58 - uTime * 1.1 + cos(p.x * 0.52 + uTime * 1.2));
        float caustics = pow(max(0.0, cA * cB * 0.5 + 0.5), 3.0);
        baseCol += vec3(0.28, 0.52, 0.52) * caustics * shallowFactor * (0.32 + uUltra * 0.48);

        // Sky reflection fresnel
        baseCol = mix(baseCol, skyTint, fresnel * (0.36 + uUltra * 0.24));

        // Sparkling golden sunlight path & crisp ocean glints
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(0.0, dot(n, halfVec)), mix(42.0, 96.0, uUltra));
        float glint = pow(max(0.0, dot(n, halfVec)), 190.0) * smoothstep(0.15, 0.7, w2 + w3);
        baseCol += vec3(1.0, 0.96, 0.80) * spec * (0.52 + uUltra * 0.58);
        baseCol += vec3(1.0, 1.0, 0.94) * glint * (0.75 + uUltra * 0.85);

        // Double rolling white shoreline foam waves hugging the tropical beach
        float foamBand = (1.0 - smoothstep(-5.5, 14.0, cd)) * smoothstep(-13.0, -3.5, cd);
        float waveA = smoothstep(0.45, 0.78, sin(cd * 0.85 - uTime * 2.15 + w1 * 1.35) * 0.5 + 0.5);
        float waveB = smoothstep(0.62, 0.88, sin(cd * 1.55 - uTime * 1.55 - w2 * 1.1) * 0.5 + 0.5) * 0.65;
        float foam = clamp(foamBand * (0.28 + max(waveA, waveB) * 0.68), 0.0, 0.88);
        baseCol = mix(baseCol, vec3(0.95, 0.99, 1.0), foam);

        // Distance atmospheric blend toward tropical horizon sky
        float distCam = length(cameraPosition - vWorldPos);
        float fogF = smoothstep(210.0, 745.0, distCam);
        baseCol = mix(baseCol, vec3(0.60, 0.84, 0.98), fogF * 0.86);

        // Slightly more translucent right at the sandy edge for natural depth
        float alpha = mix(0.84, 0.94, smoothstep(-6.0, 18.0, cd));
        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.renderOrder = -2;
  worldGroup.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Lush Instanced 3D Grass Tufts & Tropical Wildflowers (single draw call each!)
  const grassBladeGeo = new THREE.ConeGeometry(0.13, 0.58, 3, 1);
  grassBladeGeo.translate(0, 0.25, 0);
  const gPos = grassBladeGeo.attributes.position as THREE.BufferAttribute;
  const gCol = new Float32Array(gPos.count * 3);
  const gcBot = new THREE.Color(0x2d5e21);
  const gcTop = new THREE.Color(0x9be04a);
  const gTmp = new THREE.Color();
  for (let i = 0; i < gPos.count; i++) {
    const t = Math.max(0, Math.min(1, gPos.getY(i) / 0.58));
    gTmp.copy(gcBot).lerp(gcTop, t);
    gCol[i * 3] = gTmp.r;
    gCol[i * 3 + 1] = gTmp.g;
    gCol[i * 3 + 2] = gTmp.b;
  }
  grassBladeGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const GRASS_COUNT = 680;
  const grassMesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, GRASS_COUNT);
  grassMesh.castShadow = false;
  grassMesh.receiveShadow = false;

  const flowerGeo = new THREE.OctahedronGeometry(0.13, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    roughness: 0.55,
    metalness: 0.0,
  });
  const FLOWER_COUNT = 140;
  const flowersMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, FLOWER_COUNT);

  const fRand = seededRand(90210);
  const dummyObj = new THREE.Object3D();
  const fColorPalette = [0xfef08a, 0xffffff, 0xfb923c, 0xf472b6, 0x38bdf8];
  const fColor = new THREE.Color();
  let placedGrass = 0;
  let attempts = 0;
  while (placedGrass < GRASS_COUNT && attempts < 3600) {
    attempts += 1;
    const ang = fRand() * Math.PI * 2;
    const rad = Math.sqrt(fRand()) * (ISLAND_RADIUS - 24);
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad;
    const gy = groundHeightAt(gx, gz);
    if (gy < WATER_LEVEL + 2.2 || isOnRoad(gx, gz)) continue;
    if (POIS.some((p) => Math.hypot(gx - p.x, gz - p.z) < p.radius - 2)) continue;
    dummyObj.position.set(gx, gy - 0.03, gz);
    dummyObj.rotation.set(
      (fRand() - 0.5) * 0.25,
      fRand() * Math.PI * 2,
      (fRand() - 0.5) * 0.25
    );
    const s = 0.78 + fRand() * 0.95;
    dummyObj.scale.set(s * 1.18, s, s * 1.18);
    dummyObj.updateMatrix();
    grassMesh.setMatrixAt(placedGrass, dummyObj.matrix);
    placedGrass += 1;
  }
  grassMesh.count = placedGrass;
  grassMesh.instanceMatrix.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  worldGroup.add(grassMesh);

  let placedFlowers = 0;
  attempts = 0;
  while (placedFlowers < FLOWER_COUNT && attempts < 1800) {
    attempts += 1;
    const ang = fRand() * Math.PI * 2;
    const rad = Math.sqrt(fRand()) * (ISLAND_RADIUS - 28);
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    const fy = groundHeightAt(fx, fz);
    if (fy < WATER_LEVEL + 2.4 || isOnRoad(fx, fz)) continue;
    if (POIS.some((p) => Math.hypot(fx - p.x, fz - p.z) < p.radius - 2)) continue;
    dummyObj.position.set(fx, fy + 0.16, fz);
    dummyObj.rotation.set(fRand(), fRand() * Math.PI, fRand());
    const fs = 0.68 + fRand() * 0.78;
    dummyObj.scale.set(fs, fs * 0.7, fs);
    dummyObj.updateMatrix();
    flowersMesh.setMatrixAt(placedFlowers, dummyObj.matrix);
    fColor.setHex(fColorPalette[Math.floor(fRand() * fColorPalette.length)]);
    flowersMesh.setColorAt(placedFlowers, fColor);
    placedFlowers += 1;
  }
  flowersMesh.count = placedFlowers;
  flowersMesh.instanceMatrix.needsUpdate = true;
  if (flowersMesh.instanceColor) flowersMesh.instanceColor.needsUpdate = true;
  flowersMesh.computeBoundingSphere();
  worldGroup.add(flowersMesh);
  disposables.push(grassBladeGeo, grassMat, flowerGeo, flowerMat);

  // Volumetric two-tone sunlit cumulus clouds — instanced into just 2 draw calls (down from ~360!)
  const cloudGroup = new THREE.Group();
  const cloudGeo = new THREE.SphereGeometry(1, 8, 6);
  const cloudTopMat = new THREE.MeshBasicMaterial({
    color: 0xfffaf0,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const cloudBotMat = new THREE.MeshBasicMaterial({
    color: 0xc2d8ec,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const cloudTopMatrices: THREE.Matrix4[] = [];
  const cloudBotMatrices: THREE.Matrix4[] = [];
  const cloudRand = seededRand(7741);
  for (let i = 0; i < 28; i++) {
    const ca = cloudRand() * Math.PI * 2;
    const cd = 45 + cloudRand() * 285;
    const cx = Math.cos(ca) * cd;
    const cz = Math.sin(ca) * cd;
    const cy = 98 + cloudRand() * 34;
    const lobes = 4 + Math.floor(cloudRand() * 2);
    for (let j = 0; j < lobes; j++) {
      const lx = (j - lobes * 0.5) * 10.5;
      const ly = (cloudRand() - 0.5) * 2.0;
      const lz = (cloudRand() - 0.5) * 7.5;
      const sx = 11 + cloudRand() * 13;
      const sy = 3.0 + cloudRand() * 2.8;
      const sz = 8.5 + cloudRand() * 9.5;

      dummyObj.position.set(cx + lx, cy + ly + 1.0, cz + lz);
      dummyObj.rotation.set(0, 0, 0);
      dummyObj.scale.set(sx, sy, sz);
      dummyObj.updateMatrix();
      cloudTopMatrices.push(dummyObj.matrix.clone());

      dummyObj.position.set(cx + lx, cy + ly - 1.1, cz + lz);
      dummyObj.scale.set(sx * 0.96, sy * 0.62, sz * 0.96);
      dummyObj.updateMatrix();
      cloudBotMatrices.push(dummyObj.matrix.clone());
    }
  }
  const cloudTopInst = new THREE.InstancedMesh(cloudGeo, cloudTopMat, cloudTopMatrices.length);
  const cloudBotInst = new THREE.InstancedMesh(cloudGeo, cloudBotMat, cloudBotMatrices.length);
  for (let i = 0; i < cloudTopMatrices.length; i++) {
    cloudTopInst.setMatrixAt(i, cloudTopMatrices[i]);
    cloudBotInst.setMatrixAt(i, cloudBotMatrices[i]);
  }
  cloudTopInst.instanceMatrix.needsUpdate = true;
  cloudBotInst.instanceMatrix.needsUpdate = true;
  cloudTopInst.computeBoundingSphere();
  cloudBotInst.computeBoundingSphere();
  cloudGroup.add(cloudTopInst, cloudBotInst);
  worldGroup.add(cloudGroup);
  disposables.push(cloudGeo, cloudTopMat, cloudBotMat);

  // Safe Zone towering energy barrier cylinder (Gás!)
  const zoneGeo = new THREE.CylinderGeometry(1, 1, 190, 64, 1, true);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x2563eb,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const safeZoneRing = new THREE.Mesh(zoneGeo, zoneMat);
  safeZoneRing.position.y = 85;
  safeZoneRing.renderOrder = 5;
  worldGroup.add(safeZoneRing);

  const edgeGeo = new THREE.RingGeometry(0.992, 1.0, 64);
  edgeGeo.rotateX(-Math.PI / 2);
  const edgeMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const safeZoneEdge = new THREE.Mesh(edgeGeo, edgeMat);
  safeZoneEdge.position.y = 0.6;
  worldGroup.add(safeZoneEdge);
  disposables.push(zoneGeo, zoneMat, edgeGeo, edgeMat);

  // Helper to push an axis-aligned collider box (handles rotated 90 deg multiples cleanly)
  const addBox = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    kind: SolidBox['kind'],
    blocksBullets = true,
    blocksMovement = true,
    refId?: string
  ): number => {
    const idx = colliders.length;
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy,
      maxY: cy + h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      kind,
      blocksBullets,
      blocksMovement,
      refId,
    });
    return idx;
  };

  // Shared unit geometries + InstancedMesh static world batchers (drops ~1,100 draw calls to ~15!)
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sharedRoofGeo = new THREE.ConeGeometry(0.78, 2.4, 4);
  const barrelCylGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.25, 10);
  const barrelBandGeo = new THREE.CylinderGeometry(0.475, 0.475, 0.2, 10);
  const barrelRimGeo = new THREE.TorusGeometry(0.43, 0.04, 5, 10);
  const clockFaceGeo = new THREE.CircleGeometry(1.85, 16);
  const clockSpireGeo = new THREE.ConeGeometry(4.6, 6.2, 4);
  disposables.push(unitBoxGeo, sharedRoofGeo, barrelCylGeo, barrelBandGeo, barrelRimGeo, clockFaceGeo, clockSpireGeo);

  interface BoxBatch {
    mat: THREE.Material;
    cast: boolean;
    receive: boolean;
    matrices: THREE.Matrix4[];
  }
  const boxBatches = new Map<string, BoxBatch>();
  const roofMatrices: THREE.Matrix4[] = [];
  const _batchObj = new THREE.Object3D();
  const _parentMat = new THREE.Matrix4();
  const _localMat = new THREE.Matrix4();
  const _localObj = new THREE.Object3D();

  const pushBoxWorld = (
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    sx: number,
    sy: number,
    sz: number,
    rotY = 0,
    cast = false,
    receive = false
  ) => {
    const key = `${mat.uuid}_${cast ? 1 : 0}_${receive ? 1 : 0}`;
    let b = boxBatches.get(key);
    if (!b) {
      b = { mat, cast, receive, matrices: [] };
      boxBatches.set(key, b);
    }
    _batchObj.position.set(px, py, pz);
    _batchObj.rotation.set(0, rotY, 0);
    _batchObj.scale.set(sx, sy, sz);
    _batchObj.updateMatrix();
    b.matrices.push(_batchObj.matrix.clone());
  };

  const pushBoxInFrame = (
    mat: THREE.Material,
    cx: number,
    cy: number,
    cz: number,
    rotY: number,
    lx: number,
    ly: number,
    lz: number,
    sx: number,
    sy: number,
    sz: number,
    lrotX = 0,
    cast = false,
    receive = false
  ) => {
    const key = `${mat.uuid}_${cast ? 1 : 0}_${receive ? 1 : 0}`;
    let b = boxBatches.get(key);
    if (!b) {
      b = { mat, cast, receive, matrices: [] };
      boxBatches.set(key, b);
    }
    _batchObj.position.set(cx, cy, cz);
    _batchObj.rotation.set(0, rotY, 0);
    _batchObj.scale.set(1, 1, 1);
    _batchObj.updateMatrix();
    _parentMat.copy(_batchObj.matrix);

    _localObj.position.set(lx, ly, lz);
    _localObj.rotation.set(lrotX, 0, 0);
    _localObj.scale.set(sx, sy, sz);
    _localObj.updateMatrix();
    _localMat.multiplyMatrices(_parentMat, _localObj.matrix);
    b.matrices.push(_localMat.clone());
  };

  // Registry of building footprints so houses never overlap and trees/rocks never spawn inside walls
  const placedBuildings: Array<{ x: number; z: number; r: number }> = [];
  const isInsideBuilding = (x: number, z: number, pad = 2.0) =>
    placedBuildings.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + pad);

  // Stylized Bermuda House (batched into InstancedMesh with real doorway openings & roof!)
  const addHouse = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    wallMat: THREE.Material,
    rotY = 0,
    twoStory = false,
    tier: 'hot' | 'mid' | 'loot' = 'mid',
    skipIfOnRoad = false
  ) => {
    const y0 = groundHeightAt(cx, cz);
    if (y0 < WATER_LEVEL + 1.0) return;
    if (skipIfOnRoad && isOnRoad(cx, cz)) return;
    const radius = Math.hypot(w, d) * 0.5 + 0.8;
    if (placedBuildings.some((b) => Math.hypot(cx - b.x, cz - b.z) < radius + b.r)) return;
    placedBuildings.push({ x: cx, z: cz, r: radius });

    const totalH = twoStory ? h * 1.65 : h;
    const wallT = 0.42;

    // Foundation slab (no castShadow — sits flush on ground)
    pushBoxInFrame(matConcrete, cx, y0, cz, rotY, 0, 0.02, 0, w + 0.6, 0.35, d + 0.6, 0, false, true);

    // Build 4 walls with wide open front & back doorway (so players enter & fight inside!)
    const doorW = Math.min(2.6, w * 0.34);
    const sideW = (w - doorW) / 2;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const absCos = Math.abs(cosR);
    const absSin = Math.abs(sinR);

    const addWallMesh = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, mat: THREE.Material) => {
      pushBoxInFrame(mat, cx, y0, cz, rotY, lx, ly + sy / 2, lz, sx, sy, sz, 0, !isSoftwareGl, true);

      // Compute world AABB (supports 0, 90, 180, 270 rotations)
      const wx = cx + lx * cosR + lz * sinR;
      const wz = cz - lx * sinR + lz * cosR;
      const wsx = sx * absCos + sz * absSin;
      const wsz = sx * absSin + sz * absCos;
      addBox(wx, y0 + ly, wz, wsx, sy, wsz, 'wall');
    };

    // Front wall with doorway
    addWallMesh(-(doorW / 2 + sideW / 2), 0, d / 2 - wallT / 2, sideW, totalH, wallT, wallMat);
    addWallMesh(doorW / 2 + sideW / 2, 0, d / 2 - wallT / 2, sideW, totalH, wallT, wallMat);
    // Lintel above front door
    addWallMesh(0, 2.55, d / 2 - wallT / 2, doorW, Math.max(0.4, totalH - 2.55), wallT, wallMat);

    // Back wall with back exit
    addWallMesh(-(doorW / 2 + sideW / 2), 0, -d / 2 + wallT / 2, sideW, totalH, wallT, wallMat);
    addWallMesh(doorW / 2 + sideW / 2, 0, -d / 2 + wallT / 2, sideW, totalH, wallT, wallMat);
    addWallMesh(0, 2.55, -d / 2 + wallT / 2, doorW, Math.max(0.4, totalH - 2.55), wallT, wallMat);

    // Side walls (solid with dark window accent panels)
    addWallMesh(-w / 2 + wallT / 2, 0, 0, wallT, totalH, d - wallT * 2, wallMat);
    addWallMesh(w / 2 - wallT / 2, 0, 0, wallT, totalH, d - wallT * 2, wallMat);

    // Window trim visuals (pure visual accent on sides)
    for (const side of [-1, 1]) {
      pushBoxInFrame(matWindow, cx, y0, cz, rotY, side * (w / 2 + 0.01), 2.1, 0, 0.1, 1.1, 1.6);
      if (twoStory) {
        pushBoxInFrame(matWindow, cx, y0, cz, rotY, side * (w / 2 + 0.01), totalH - 1.7, 0, 0.1, 1.1, 1.6);
      }
    }

    // Porch awning above door
    pushBoxInFrame(matWoodDark, cx, y0, cz, rotY, 0, 2.75, d / 2 + 0.55, doorW + 1.2, 0.16, 1.3, 0.22);

    // Sloped terracotta tile roof (batched cone geometry)
    _batchObj.position.set(cx, y0 + totalH + 1.15, cz);
    _batchObj.rotation.set(0, rotY + Math.PI / 4, 0);
    _batchObj.scale.set(w, 1, d);
    _batchObj.updateMatrix();
    roofMatrices.push(_batchObj.matrix.clone());

    // Interior loot spawn point
    lootSpawnPoints.push({ x: cx, y: y0 + 0.25, z: cz, tier });
    // Front porch loot spawn
    lootSpawnPoints.push({
      x: cx + sinR * (d / 2 + 1.6),
      y: y0 + 0.2,
      z: cz + cosR * (d / 2 + 1.6),
      tier,
    });
  };

  // Iconic Clock Tower landmark
  const addClockTower = (cx: number, cz: number) => {
    const y0 = groundHeightAt(cx, cz);
    pushBoxWorld(matWallCream, cx, y0 + 8, cz, 7.2, 16, 7.2, 0, !isSoftwareGl, true);
    pushBoxWorld(matConcrete, cx, y0 + 16, cz, 8.1, 0.8, 8.1, 0, false, false);
    pushBoxWorld(matWallSage, cx, y0 + 19, cz, 5.6, 5.2, 5.6, 0, false, false);

    const g = new THREE.Group();
    g.position.set(cx, y0, cz);

    const spire = new THREE.Mesh(clockSpireGeo, matRoofTile);
    spire.position.y = 24.7;
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = !isSoftwareGl;
    g.add(spire);

    // 4 Clock faces
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(clockFaceGeo, matClock);
      const a = (i * Math.PI) / 2;
      f.position.set(Math.sin(a) * 3.65, 13.0, Math.cos(a) * 3.65);
      f.rotation.y = a;
      g.add(f);
    }

    addBox(cx, y0, cz, 7.2, 22, 7.2, 'wall');
    placedBuildings.push({ x: cx, z: cz, r: 5.8 });
    worldGroup.add(g);
  };

  // Shipping container cover (batched!)
  const addContainer = (
    cx: number,
    cz: number,
    mat: THREE.Material,
    rotY = 0,
    stacked = false
  ) => {
    const y0 = groundHeightAt(cx, cz);
    const w = 2.7;
    const h = 2.6;
    const d = 6.2;
    pushBoxWorld(mat, cx, y0 + h / 2, cz, w, h, d, rotY, !isSoftwareGl, true);

    if (stacked) {
      pushBoxWorld(matContBlue, cx, y0 + h * 1.5, cz, w, h, d, rotY, !isSoftwareGl, false);
    }

    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    addBox(cx, y0, cz, w * cos + d * sin, stacked ? h * 2 : h, w * sin + d * cos, 'crate');
  };

  // Wooden tactical crates (batched!)
  const addCrateCluster = (cx: number, cz: number, tier: 'hot' | 'mid' | 'loot' = 'mid') => {
    const y0 = groundHeightAt(cx, cz);
    pushBoxWorld(matCrate, cx, y0 + 0.65, cz, 1.5, 1.3, 1.5, 0, !isSoftwareGl, true);
    addBox(cx, y0, cz, 1.5, 1.3, 1.5, 'crate');

    pushBoxWorld(matCrate, cx + 1.35, y0 + 0.525, cz + 0.45, 1.15, 1.05, 1.15, 0, !isSoftwareGl, false);
    addBox(cx + 1.35, y0, cz + 0.45, 1.15, 1.05, 1.15, 'crate');

    lootSpawnPoints.push({ x: cx - 1.5, y: y0 + 0.15, z: cz + 0.8, tier });
  };

  // Explosive red barrel (shoot it to blow up nearby enemies — shared geometries!)
  let barrelSeq = 0;
  const addBarrel = (cx: number, cz: number) => {
    const y0 = groundHeightAt(cx, cz);
    const id = `barrel_${++barrelSeq}`;
    const g = new THREE.Group();
    g.position.set(cx, y0, cz);
    const cyl = new THREE.Mesh(barrelCylGeo, matBarrel);
    cyl.position.y = 0.625;
    cyl.castShadow = !isSoftwareGl;
    g.add(cyl);
    const band = new THREE.Mesh(barrelBandGeo, matBarrelBand);
    band.position.y = 0.65;
    g.add(band);
    const topRim = new THREE.Mesh(barrelRimGeo, matBarrelBand);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 1.25;
    g.add(topRim);
    worldGroup.add(g);

    const boxIndex = addBox(cx, y0, cz, 0.96, 1.28, 0.96, 'barrel', true, true, id);
    barrels.push({ id, mesh: g, x: cx, y: y0, z: cz, hp: 45, exploded: false, boxIndex });
  };

  // Sandbag low cover barrier (batched!)
  const addSandbagWall = (cx: number, cz: number, rotY = 0) => {
    const y0 = groundHeightAt(cx, cz);
    for (let r = 0; r < 2; r++) {
      for (let i = -1; i <= 1; i++) {
        pushBoxInFrame(
          matSandbag,
          cx,
          y0,
          cz,
          rotY,
          i * 1.12 + (r === 1 ? 0.22 : 0),
          0.21 + r * 0.4,
          0,
          1.15,
          0.42,
          0.55,
          0,
          !isSoftwareGl,
          true
        );
      }
    }
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    addBox(cx, y0, cz, 3.6 * cos + 0.6 * sin, 0.95, 3.6 * sin + 0.6 * cos, 'crate');
  };

  // Shift POI clusters intact from legacy anchor coordinates to compact map centers
  const shiftPoi = (
    ox: number,
    oz: number,
    nx: number,
    nz: number,
    fn: (px: (x: number) => number, pz: (z: number) => number) => void
  ) => {
    const dx = nx - ox;
    const dz = nz - oz;
    fn((x) => x + dx, (z) => z + dz);
  };

  // ---- POPULATE ICONIC POIs ----
  // 1. PEAK (center elevated stronghold)
  shiftPoi(0, -12, 0, -10, (px, pz) => {
    addHouse(px(-10), pz(-14), 9.5, 8, 3.6, matWallCream, 0, true, 'hot');
    addHouse(px(11), pz(-10), 8.5, 7.5, 3.5, matWallCoral, Math.PI / 2, false, 'hot');
    addHouse(px(0), pz(-28), 8, 6.5, 3.4, matWallSage, 0, false, 'hot');
    addContainer(px(2), pz(-4), matContRed, Math.PI / 2, false);
    addCrateCluster(px(-4), pz(-2), 'hot');
    addSandbagWall(px(9), pz(-22), 0.2);
    addSandbagWall(px(-14), pz(-4), -0.15);
    addBarrel(px(6), pz(-15));
    addBarrel(px(-6), pz(-21));
  });

  // 2. CLOCK TOWER
  shiftPoi(-72, 36, -58, 28, (px, pz) => {
    addClockTower(px(-72), pz(36));
    addHouse(px(-58), pz(28), 9, 7.5, 3.6, matWallCream, Math.PI, true, 'hot');
    addHouse(px(-86), pz(42), 9.5, 8, 3.5, matWallSage, Math.PI / 2, false, 'hot');
    addHouse(px(-68), pz(52), 8.5, 7, 3.4, matWallCoral, 0, false, 'hot');
    addContainer(px(-80), pz(26), matContBlue, 0, false);
    addCrateCluster(px(-64), pz(42), 'hot');
    addBarrel(px(-62), pz(34));
    addBarrel(px(-82), pz(32));
  });

  // 3. FACTORY
  shiftPoi(74, 42, 60, 32, (px, pz) => {
    addHouse(px(74), pz(42), 13, 10, 5.2, matMetalRoof, 0, false, 'hot');
    addContainer(px(62), pz(36), matContRed, 0, true);
    addContainer(px(62), pz(48), matContGreen, 0, false);
    addContainer(px(87), pz(38), matContBlue, Math.PI / 2, true);
    addContainer(px(86), pz(52), matContRed, Math.PI / 2, false);
    addCrateCluster(px(74), pz(28), 'hot');
    addCrateCluster(px(74), pz(56), 'hot');
    addBarrel(px(66), pz(42));
    addBarrel(px(81), pz(44));
    addBarrel(px(69), pz(31));
  });

  // 4. BIMASAKTI
  shiftPoi(-6, 86, -5, 68, (px, pz) => {
    addHouse(px(-12), pz(86), 10, 8, 3.6, matWallCoral, Math.PI, true, 'mid');
    addHouse(px(8), pz(86), 9, 7.5, 3.5, matWallCream, Math.PI, false, 'mid');
    addHouse(px(-2), pz(100), 8.5, 7, 3.4, matWallSage, 0, false, 'mid');
    addContainer(px(12), pz(74), matContBlue, Math.PI / 2, false);
    addCrateCluster(px(-10), pz(74), 'mid');
    addSandbagWall(px(0), pz(77), 0);
    addBarrel(px(2), pz(92));
  });

  // 5. MILL
  shiftPoi(84, -64, 66, -50, (px, pz) => {
    addHouse(px(84), pz(-64), 11, 8.5, 4.2, matWallCream, 0, true, 'mid');
    addHouse(px(96), pz(-56), 8, 7, 3.4, matWallCoral, Math.PI / 2, false, 'mid');
    addContainer(px(72), pz(-56), matContGreen, 0, false);
    addContainer(px(76), pz(-76), matContRed, Math.PI / 2, false);
    addCrateCluster(px(84), pz(-48), 'mid');
    addBarrel(px(78), pz(-61));
    addBarrel(px(92), pz(-68));
  });

  // 6. POCHINOK
  shiftPoi(-82, -72, -64, -56, (px, pz) => {
    addHouse(px(-82), pz(-72), 9, 7.5, 3.6, matWallCoral, 0, false, 'mid');
    addHouse(px(-95), pz(-66), 8.5, 7, 3.5, matWallCream, Math.PI / 2, true, 'mid');
    addHouse(px(-74), pz(-84), 8.5, 7, 3.4, matWallSage, Math.PI, false, 'mid');
    addContainer(px(-68), pz(-64), matContBlue, 0, false);
    addCrateCluster(px(-84), pz(-58), 'mid');
    addSandbagWall(px(-76), pz(-58), 0);
    addBarrel(px(-89), pz(-76));
  });

  // 7. HANGAR
  shiftPoi(4, -112, 4, -88, (px, pz) => {
    addHouse(px(4), pz(-112), 12.5, 9.5, 4.8, matMetalRoof, 0, false, 'loot');
    addContainer(px(-10), pz(-104), matContGreen, 0, true);
    addContainer(px(18), pz(-106), matContRed, 0, false);
    addContainer(px(16), pz(-122), matContBlue, Math.PI / 2, false);
    addCrateCluster(px(-8), pz(-120), 'loot');
    addCrateCluster(px(4), pz(-98), 'loot');
    addBarrel(px(11), pz(-110));
  });

  // 8. CAPE TOWN (East coast houses)
  shiftPoi(196, -12, 150, -10, (px, pz) => {
    addHouse(px(192), pz(-16), 10, 8, 3.6, matWallCream, Math.PI, true, 'mid');
    addHouse(px(206), pz(-4), 8.5, 7.5, 3.5, matWallCoral, Math.PI / 2, false, 'mid');
    addHouse(px(186), pz(4), 8.5, 7, 3.4, matWallSage, 0, false, 'mid');
    addContainer(px(208), pz(-22), matContBlue, 0, false);
    addCrateCluster(px(198), pz(-26), 'mid');
    addSandbagWall(px(182), pz(-8), Math.PI / 2);
    addBarrel(px(200), pz(-10));
  });

  // 9. RIM NAM (West beach village)
  shiftPoi(-192, -22, -148, -16, (px, pz) => {
    addHouse(px(-194), pz(-26), 9.5, 7.5, 3.5, matWallCoral, 0, false, 'loot');
    addHouse(px(-182), pz(-10), 8.5, 7, 3.4, matWallCream, Math.PI / 2, true, 'loot');
    addHouse(px(-206), pz(-14), 8, 7, 3.4, matWallSage, Math.PI, false, 'loot');
    addContainer(px(-184), pz(-36), matContGreen, Math.PI / 2, false);
    addCrateCluster(px(-194), pz(-4), 'loot');
    addBarrel(px(-198), pz(-22));
  });

  // 10. SENTOSA (Southeast coastal hot drop)
  shiftPoi(116, 192, 90, 148, (px, pz) => {
    addHouse(px(114), pz(190), 10.5, 8.5, 3.8, matWallCream, 0, true, 'hot');
    addHouse(px(128), pz(198), 9, 7.5, 3.5, matWallCoral, Math.PI / 2, false, 'hot');
    addHouse(px(104), pz(206), 8.5, 7, 3.4, matWallSage, Math.PI, false, 'hot');
    addContainer(px(126), pz(180), matContRed, 0, false);
    addCrateCluster(px(108), pz(178), 'hot');
    addSandbagWall(px(118), pz(204), 0);
    addBarrel(px(122), pz(188));
    addBarrel(px(102), pz(196));
  });

  // 11. MARS ELECTRIC (Southwest industrial)
  shiftPoi(-108, 186, -86, 142, (px, pz) => {
    addHouse(px(-110), pz(188), 12.5, 9.5, 4.8, matMetalRoof, 0, false, 'mid');
    addContainer(px(-96), pz(180), matContBlue, Math.PI / 2, true);
    addContainer(px(-122), pz(182), matContGreen, 0, false);
    addContainer(px(-108), pz(202), matContRed, Math.PI / 2, false);
    addCrateCluster(px(-98), pz(198), 'mid');
    addBarrel(px(-118), pz(194));
    addBarrel(px(-102), pz(176));
  });

  // 12. OBSERVATORY (Northeast elevated stronghold)
  shiftPoi(124, -184, 96, -142, (px, pz) => {
    addClockTower(px(124), pz(-184));
    addHouse(px(110), pz(-186), 10, 8, 3.8, matWallCream, Math.PI, true, 'hot');
    addHouse(px(136), pz(-176), 9, 7.5, 3.5, matWallSage, Math.PI / 2, false, 'hot');
    addContainer(px(118), pz(-198), matContBlue, 0, true);
    addCrateCluster(px(132), pz(-194), 'hot');
    addSandbagWall(px(112), pz(-172), 0.25);
    addBarrel(px(128), pz(-178));
  });

  // 13. SHIPYARD (Northwest cargo yard)
  shiftPoi(-118, -188, -92, -144, (px, pz) => {
    addHouse(px(-122), pz(-190), 12, 9, 4.6, matMetalRoof, 0, false, 'mid');
    addContainer(px(-106), pz(-182), matContRed, 0, true);
    addContainer(px(-106), pz(-196), matContBlue, 0, false);
    addContainer(px(-136), pz(-182), matContGreen, Math.PI / 2, true);
    addContainer(px(-130), pz(-202), matContRed, Math.PI / 2, false);
    addCrateCluster(px(-118), pz(-172), 'mid');
    addCrateCluster(px(-122), pz(-204), 'mid');
    addBarrel(px(-112), pz(-188));
    addBarrel(px(-128), pz(-178));
  });

  // A few scattered roadside farmhouses between POIs (scaled cleanly for compact island)
  const villageSpots: Array<[number, number, number, boolean]> = [
    [-34, -30, Math.PI, false],
    [35, -26, -Math.PI / 2, false],
    [-34, 54, 0, true],
    [106, -8, 0, false],
    [-106, -10, Math.PI, false],
    [44, 118, Math.PI / 2, false],
    [-42, 120, 0, false],
    [48, -120, Math.PI, false],
  ];
  const wallPalette = [matWallCream, matWallCoral, matWallSage];
  villageSpots.forEach(([vx, vz, rot, tall], idx) => {
    addHouse(vx, vz, 8.6, 7.0, 3.45, wallPalette[idx % wallPalette.length], rot, tall, 'loot', true);
  });

  // Extra scattered roadside cover crates & barrels across the island
  const rand = seededRand(9001);
  const scatterSpots = [
    [-30, 10], [30, 10], [28, -68], [-34, -68],
    [104, 76], [-104, 72], [112, -88], [-112, -90],
    [186, -14], [-182, -12], [4, 178], [5, -184],
  ];
  for (const [sx, sz] of scatterSpots) {
    const cx = sx + 6.5;
    const cz = sz + 5.0;
    if (isInsideBuilding(cx, cz, 2.2) || groundHeightAt(cx, cz) < WATER_LEVEL + 0.8) continue;
    if (rand() > 0.45) {
      addCrateCluster(cx, cz, 'loot');
      if (rand() > 0.4) addBarrel(cx + 2.8, cz - 1.2);
    } else {
      addContainer(cx, cz, rand() > 0.5 ? matContGreen : matContRed, rand() > 0.5 ? 0 : Math.PI / 2, false);
    }
    lootSpawnPoints.push({ x: cx, y: groundHeightAt(cx, cz) + 0.2, z: cz + 2.4, tier: 'loot' });
  }

  // Flush batched static boxes and roofs into InstancedMesh draw calls!
  for (const batch of boxBatches.values()) {
    const count = batch.matrices.length;
    if (count === 0) continue;
    const inst = new THREE.InstancedMesh(unitBoxGeo, batch.mat, count);
    inst.castShadow = batch.cast;
    inst.receiveShadow = batch.receive;
    for (let i = 0; i < count; i++) {
      inst.setMatrixAt(i, batch.matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    worldGroup.add(inst);
  }
  if (roofMatrices.length > 0) {
    const roofInst = new THREE.InstancedMesh(sharedRoofGeo, matRoofTile, roofMatrices.length);
    roofInst.castShadow = !isSoftwareGl;
    roofInst.receiveShadow = false;
    for (let i = 0; i < roofMatrices.length; i++) {
      roofInst.setMatrixAt(i, roofMatrices[i]);
    }
    roofInst.instanceMatrix.needsUpdate = true;
    roofInst.computeBoundingSphere();
    worldGroup.add(roofInst);
  }

  // ---- INSTANCED TREES (PALM + TROPICAL PINE) ----
  const palmPositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const pinePositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const rockPositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];

  const isInsidePoi = (x: number, z: number, pad = 2) =>
    POIS.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + pad);

  for (let i = 0; i < 480; i++) {
    const a = rand() * Math.PI * 2;
    const maxR = islandRadiusAtAngle(a) - 7;
    const dist = 24 + Math.sqrt(rand()) * (maxR - 24);
    const tx = Math.cos(a) * dist;
    const tz = Math.sin(a) * dist;
    const ty = groundHeightAt(tx, tz);
    if (ty < WATER_LEVEL + 0.45) continue;
    if (isInsidePoi(tx, tz, 3)) continue;
    if (isInsideBuilding(tx, tz, 3.0)) continue;
    if (isOnRoad(tx, tz)) continue;

    if (ty < WATER_LEVEL + 3.2 || rand() < 0.36) {
      palmPositions.push({ x: tx, y: ty, z: tz, s: 0.85 + rand() * 0.45, r: rand() * Math.PI * 2 });
    } else {
      pinePositions.push({ x: tx, y: ty, z: tz, s: 0.85 + rand() * 0.55, r: rand() * Math.PI * 2 });
    }
    if (palmPositions.length + pinePositions.length >= 130) break;
  }

  // Coastal & hill rocks
  for (let i = 0; i < 45; i++) {
    const a = rand() * Math.PI * 2;
    const maxR = islandRadiusAtAngle(a) - 10;
    const dist = 24 + Math.sqrt(rand()) * (maxR - 24);
    const rx = Math.cos(a) * dist;
    const rz = Math.sin(a) * dist;
    const ry = groundHeightAt(rx, rz);
    if (
      ry < WATER_LEVEL + 0.3 ||
      isInsidePoi(rx, rz, 3) ||
      isInsideBuilding(rx, rz, 2.8) ||
      isOnRoad(rx, rz)
    ) {
      continue;
    }
    const rs = 0.85 + rand() * 1.45;
    rockPositions.push({ x: rx, y: ry, z: rz, s: rs, r: rand() * Math.PI * 2 });
    addBox(rx, ry, rz, rs * 1.9, rs * 1.35, rs * 1.9, 'rock');
  }

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // Build Instanced Palm Trees
  if (palmPositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 6.2, 6);
    trunkGeo.translate(0, 3.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5a38, roughness: 0.92 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
    trunks.castShadow = false;
    trunks.receiveShadow = true;

    const crownGeo = new THREE.ConeGeometry(2.6, 1.35, 7);
    crownGeo.translate(0, 6.3, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x3b8c32, roughness: 0.78 });
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, palmPositions.length);
    crowns.castShadow = !isSoftwareGl;

    palmPositions.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.1, p.z);
      dummy.rotation.set(0.06 * Math.sin(p.r), p.r, 0.06 * Math.cos(p.r));
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      colorTmp.setHex(0x3a8d32).offsetHSL((rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.08);
      crowns.setColorAt(i, colorTmp);
      // Small trunk collider
      addBox(p.x, p.y, p.z, 0.55, 5.5, 0.55, 'tree');
    });
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    worldGroup.add(trunks, crowns);
    disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);
  }

  // Build Instanced Tropical Pines
  if (pinePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.8, 6);
    trunkGeo.translate(0, 1.4, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.94 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePositions.length);

    const f1Geo = new THREE.ConeGeometry(2.35, 3.6, 7);
    f1Geo.translate(0, 4.1, 0);
    const f2Geo = new THREE.ConeGeometry(1.75, 3.0, 7);
    f2Geo.translate(0, 6.2, 0);
    const fMat = new THREE.MeshStandardMaterial({ color: 0x2f6d2c, roughness: 0.85 });
    const f1 = new THREE.InstancedMesh(f1Geo, fMat, pinePositions.length);
    const f2 = new THREE.InstancedMesh(f2Geo, fMat, pinePositions.length);
    f1.castShadow = !isSoftwareGl;
    f2.castShadow = !isSoftwareGl;

    pinePositions.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.1, p.z);
      dummy.rotation.set(0, p.r, 0);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      f1.setMatrixAt(i, dummy.matrix);
      f2.setMatrixAt(i, dummy.matrix);
      colorTmp.setHex(0x2f6d2c).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.1);
      f1.setColorAt(i, colorTmp);
      f2.setColorAt(i, colorTmp);
      addBox(p.x, p.y, p.z, 0.65, 5.5, 0.65, 'tree');
    });
    trunks.computeBoundingSphere();
    f1.computeBoundingSphere();
    f2.computeBoundingSphere();
    if (f1.instanceColor) f1.instanceColor.needsUpdate = true;
    if (f2.instanceColor) f2.instanceColor.needsUpdate = true;
    worldGroup.add(trunks, f1, f2);
    disposables.push(trunkGeo, trunkMat, f1Geo, f2Geo, fMat);
  }

  // Build Instanced Rocks
  if (rockPositions.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    rockGeo.translate(0, 0.55, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, matRock, rockPositions.length);
    rocks.castShadow = !isSoftwareGl;
    rocks.receiveShadow = true;
    rockPositions.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.2, p.z);
      dummy.rotation.set(0.15 * Math.sin(p.r), p.r, 0.1 * Math.cos(p.r));
      dummy.scale.set(p.s * 1.15, p.s * 0.72, p.s);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    });
    rocks.computeBoundingSphere();
    worldGroup.add(rocks);
    disposables.push(rockGeo);
  }

  // Build subtle Lobby Platform near Peak overlook (used only during lobby camera!)
  const lobbyPlatform = new THREE.Group();
  const lY = groundHeightAt(0, -10) + 0.05;
  lobbyPlatform.position.set(0, lY, -10);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.5, 0.22, 24),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.55, metalness: 0.35 })
  );
  disc.position.y = 0.1;
  lobbyPlatform.add(disc);
  const lobbyGlowRingMat = new THREE.MeshBasicMaterial({
    color: 0xf5a623,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.8, 3.16, 36),
    lobbyGlowRingMat
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.22;
  lobbyPlatform.add(ring);
  worldGroup.add(lobbyPlatform);

  // Cargo plane for the iconic Battle Royale drop
  const plane = buildCargoPlane();
  plane.group.visible = false;
  worldGroup.add(plane.group);

  // Suppress unused import warnings
  void ISLAND_RADIUS;

  return {
    colliders,
    barrels,
    lootSpawnPoints,
    waterMesh,
    waterUniforms,
    grassMesh,
    flowersMesh,
    cloudGroup,
    lobbyGlowRingMat,
    safeZoneRing,
    safeZoneEdge,
    plane,
    lobbyPlatform,
    dispose: () => {
      scene.remove(worldGroup);
      for (const d of disposables) d.dispose();
    },
  };
}

import * as THREE from 'three';
import {
  SKINS,
  type AbilityKind,
  type SkinId,
  type Stance,
  type WeaponId,
  type WeaponSkinId,
} from './brTypes';
import { canvasToDataTexture } from './brTexUtil';
import { buildWeaponModel } from './brWeaponModels';
export { buildWeaponModel };

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  vestGroup: THREE.Group;
  helmetGroup: THREE.Group;
  backpackGroup: THREE.Group;
  parachuteGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  shirtMat: THREE.MeshStandardMaterial;
  undershirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  currentWeaponId: WeaponId;
  currentWeaponSkinId: WeaponSkinId;
  setSkin: (skinId: SkinId) => void;
  setWeapon: (weaponId: WeaponId) => void;
  setHolsteredWeapons: (slots: Array<WeaponId | null>, activeSlot: number) => void;
  setWeaponSkin: (weaponSkinId: WeaponSkinId) => void;
  setArmorVisual: (vestLevel: number, helmetLevel: number) => void;
  setParachuteVisible: (visible: boolean) => void;
  setGlooInHand: (active: boolean) => void;
  setSkillEffect: (type: 'none' | AbilityKind, intensity?: number) => void;
  updateAnim: (params: {
    dt: number;
    time: number;
    speed: number;
    stance: Stance;
    grounded: boolean;
    skydiving: boolean;
    parachuting: boolean;
    aiming: boolean;
    recoil: number;
    reloading: boolean;
    alive: boolean;
  }) => void;
  dispose: () => void;
}

// ---- SHARED PROCEDURAL PBR TEXTURES (cached once for Android performance) ----
interface SharedCharTextures {
  fabricBump: THREE.Texture;
  jacketMap: THREE.Texture;
  denimMap: THREE.Texture;
  clothRoughness: THREE.Texture;
  leatherBump: THREE.Texture;
  leatherMap: THREE.Texture;
  skinMap: THREE.Texture;
  skinBump: THREE.Texture;
  hairBump: THREE.Texture;
  faceOverlay: THREE.Texture;
}

let sharedTex: SharedCharTextures | null = null;

interface SharedParachuteAssets {
  cellGeo: THREE.ExtrudeGeometry;
  ventGeo: THREE.BoxGeometry;
  finGeo: THREE.ExtrudeGeometry;
  riserGeo: THREE.CylinderGeometry;
  toggleGeo: THREE.BoxGeometry;
  packGeo: THREE.BoxGeometry;
  matRed: THREE.MeshStandardMaterial;
  matOrange: THREE.MeshStandardMaterial;
  matIvory: THREE.MeshStandardMaterial;
  matDark: THREE.MeshStandardMaterial;
  matVent: THREE.MeshStandardMaterial;
  matToggle: THREE.MeshStandardMaterial;
  matPack: THREE.MeshStandardMaterial;
  lineMat: THREE.LineBasicMaterial;
}

let sharedParachuteAssets: SharedParachuteAssets | null = null;

function getSharedParachuteAssets(): SharedParachuteAssets {
  if (sharedParachuteAssets) return sharedParachuteAssets;

  // Procedural ripstop nylon fabric texture with crisp grid weave & subtle seam shading
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 128; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  // Subtle stitched seam band
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 62, 128, 3);
  const ripTex = canvasToDataTexture(c, true);
  ripTex.wrapS = THREE.RepeatWrapping;
  ripTex.wrapT = THREE.RepeatWrapping;
  ripTex.repeat.set(2, 2);

  // Authentic cambered ram-air airfoil profile (u = chord: trailing -1.12 -> leading +1.08)
  const foil = new THREE.Shape();
  foil.moveTo(-1.12, -0.02);
  foil.bezierCurveTo(-0.55, 0.24, 0.35, 0.42, 0.96, 0.26);
  foil.quadraticCurveTo(1.16, 0.14, 1.08, -0.05);
  foil.quadraticCurveTo(0.84, -0.14, 0.2, -0.12);
  foil.bezierCurveTo(-0.38, -0.1, -0.82, -0.08, -1.12, -0.02);

  const cellGeo = new THREE.ExtrudeGeometry(foil, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 10,
  });
  cellGeo.translate(0, 0, -0.31);
  // Rotate so leading edge (+u) points to +Z (forward) and cell width lies along X
  cellGeo.rotateY(-Math.PI / 2);

  const ventGeo = new THREE.BoxGeometry(0.46, 0.19, 0.12);

  // Wingtip stabilizer fin shape
  const finShape = new THREE.Shape();
  finShape.moveTo(-1.05, 0.06);
  finShape.lineTo(0.95, 0.16);
  finShape.lineTo(0.75, -0.46);
  finShape.lineTo(-0.82, -0.32);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.06,
    bevelEnabled: false,
  });
  finGeo.translate(0, 0, -0.03);
  finGeo.rotateY(-Math.PI / 2);

  const riserGeo = new THREE.CylinderGeometry(0.026, 0.03, 1, 6);
  const toggleGeo = new THREE.BoxGeometry(0.07, 0.13, 0.04);
  const packGeo = new THREE.BoxGeometry(0.38, 0.54, 0.19);

  const matProps = { map: ripTex, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide };
  sharedParachuteAssets = {
    cellGeo,
    ventGeo,
    finGeo,
    riserGeo,
    toggleGeo,
    packGeo,
    matRed: new THREE.MeshStandardMaterial({ ...matProps, color: 0xc82828 }),
    matOrange: new THREE.MeshStandardMaterial({ ...matProps, color: 0xe68419 }),
    matIvory: new THREE.MeshStandardMaterial({ ...matProps, color: 0xeee9df }),
    matDark: new THREE.MeshStandardMaterial({ ...matProps, color: 0x1e242e }),
    matVent: new THREE.MeshStandardMaterial({ color: 0x11161e, roughness: 0.9 }),
    matToggle: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
    matPack: new THREE.MeshStandardMaterial({ color: 0x262c35, roughness: 0.78, metalness: 0.12 }),
    lineMat: new THREE.LineBasicMaterial({ color: 0x111827 }),
  };
  return sharedParachuteAssets;
}

function getSharedCharTextures(): SharedCharTextures {
  if (sharedTex) return sharedTex;

  // 1) High-detail ripstop tactical fabric bump map (256x256 with cross-hatch weave & reinforced grid)
  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 256;
  const fctx = fc.getContext('2d')!;
  fctx.fillStyle = '#808080';
  fctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      const jitter = Math.floor((Math.sin(x * 12.9898 + y * 78.233) * 0.5) * 20);
      const v = Math.max(70, Math.min(196, (alt ? 158 : 104) + jitter));
      fctx.fillStyle = `rgb(${v},${v},${v})`;
      fctx.fillRect(x, y, 3, 3);
    }
  }
  // Reinforced ripstop threads every 32px
  fctx.strokeStyle = 'rgba(225,225,225,0.45)';
  fctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 32) {
    fctx.beginPath();
    fctx.moveTo(i, 0);
    fctx.lineTo(i, 256);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, i);
    fctx.lineTo(256, i);
    fctx.stroke();
  }
  const fabricBump = canvasToDataTexture(fc, false);
  fabricBump.wrapS = fabricBump.wrapT = THREE.RepeatWrapping;
  fabricBump.repeat.set(3, 3);

  // 2) Detailed tactical jacket tonal map (stitched seams, fold gradients, woven grain, worn edges)
  const jc = document.createElement('canvas');
  jc.width = 256;
  jc.height = 256;
  const jctx = jc.getContext('2d')!;
  jctx.fillStyle = '#eaeaea';
  jctx.fillRect(0, 0, 256, 256);
  // Subtle diagonal fabric twill
  jctx.strokeStyle = 'rgba(0,0,0,0.055)';
  jctx.lineWidth = 1.5;
  for (let i = -256; i < 512; i += 6) {
    jctx.beginPath();
    jctx.moveTo(i, 0);
    jctx.lineTo(i + 256, 256);
    jctx.stroke();
  }
  // Soft cloth crease bands & wear highlights
  for (let i = 0; i < 26; i++) {
    const cx = (i * 53) % 256;
    const cy = (i * 71) % 256;
    const grad = jctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    jctx.fillStyle = grad;
    jctx.beginPath();
    jctx.arc(cx, cy, 44, 0, Math.PI * 2);
    jctx.fill();
  }
  // Stitched tactical panel seams
  jctx.strokeStyle = 'rgba(0,0,0,0.22)';
  jctx.lineWidth = 2;
  jctx.strokeRect(10, 10, 236, 236);
  jctx.beginPath();
  jctx.moveTo(128, 0);
  jctx.lineTo(128, 256);
  jctx.moveTo(0, 128);
  jctx.lineTo(256, 128);
  jctx.stroke();
  // Dashed stitch lines
  jctx.save();
  jctx.setLineDash([4, 4]);
  jctx.strokeStyle = 'rgba(255,255,255,0.34)';
  jctx.lineWidth = 1.2;
  jctx.strokeRect(15, 15, 226, 226);
  jctx.beginPath();
  jctx.moveTo(124, 0);
  jctx.lineTo(124, 256);
  jctx.moveTo(132, 0);
  jctx.lineTo(132, 256);
  jctx.stroke();
  jctx.restore();
  const jacketMap = canvasToDataTexture(jc, true);
  jacketMap.wrapS = jacketMap.wrapT = THREE.RepeatWrapping;
  jacketMap.repeat.set(2, 2);

  // 3) Rich cargo/denim tonal map (256x256 with slub fibers, pocket flaps, knee wear)
  const dc = document.createElement('canvas');
  dc.width = 256;
  dc.height = 256;
  const dctx = dc.getContext('2d')!;
  dctx.fillStyle = '#e6e6e6';
  dctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    dctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.08)';
    dctx.fillRect(x, y, 1 + Math.random() * 2.2, 16 + Math.random() * 44);
  }
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    dctx.fillStyle = 'rgba(0,0,0,0.05)';
    dctx.fillRect(x, y, 18 + Math.random() * 34, 1.5);
  }
  // Cargo pocket flap seams & fading
  dctx.strokeStyle = 'rgba(0,0,0,0.2)';
  dctx.lineWidth = 2;
  dctx.strokeRect(8, 8, 240, 240);
  dctx.fillStyle = 'rgba(0,0,0,0.07)';
  dctx.fillRect(22, 86, 84, 72);
  dctx.fillRect(150, 86, 84, 72);
  dctx.strokeRect(22, 86, 84, 72);
  dctx.strokeRect(150, 86, 84, 72);
  dctx.strokeRect(22, 86, 84, 18);
  dctx.strokeRect(150, 86, 84, 18);
  const denimMap = canvasToDataTexture(dc, true);
  denimMap.wrapS = denimMap.wrapT = THREE.RepeatWrapping;
  denimMap.repeat.set(2, 2);

  // 4) Cloth roughness variation map (seams slightly glossier, weave matte)
  const rc = document.createElement('canvas');
  rc.width = 128;
  rc.height = 128;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const v = 175 + Math.floor(Math.random() * 58);
      rctx.fillStyle = `rgb(${v},${v},${v})`;
      rctx.fillRect(x, y, 4, 4);
    }
  }
  rctx.strokeStyle = '#909090';
  rctx.lineWidth = 3;
  rctx.strokeRect(4, 4, 120, 120);
  const clothRoughness = canvasToDataTexture(rc, false);
  clothRoughness.wrapS = clothRoughness.wrapT = THREE.RepeatWrapping;
  clothRoughness.repeat.set(2, 2);

  // 5) Grained pebbled leather bump & tonal map (boots, gloves, belt, holsters)
  const lc = document.createElement('canvas');
  lc.width = 128;
  lc.height = 128;
  const lctx = lc.getContext('2d')!;
  lctx.fillStyle = '#787878';
  lctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 820; i++) {
    const v = 86 + Math.floor(Math.random() * 94);
    lctx.fillStyle = `rgb(${v},${v},${v})`;
    lctx.beginPath();
    lctx.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 1.4, 0, Math.PI * 2);
    lctx.fill();
  }
  // Scuff / leather seam lines
  lctx.strokeStyle = 'rgba(40,40,40,0.45)';
  lctx.lineWidth = 1.5;
  lctx.strokeRect(6, 6, 116, 116);
  const leatherBump = canvasToDataTexture(lc, false);
  leatherBump.wrapS = leatherBump.wrapT = THREE.RepeatWrapping;
  leatherBump.repeat.set(2, 2);

  const lmc = document.createElement('canvas');
  lmc.width = 128;
  lmc.height = 128;
  const lmctx = lmc.getContext('2d')!;
  lmctx.fillStyle = '#e5e5e5';
  lmctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    lmctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
    lmctx.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 8, 2 + Math.random() * 3);
  }
  const leatherMap = canvasToDataTexture(lmc, true);
  leatherMap.wrapS = leatherMap.wrapT = THREE.RepeatWrapping;
  leatherMap.repeat.set(2, 2);

  // 6) Subtle organic skin pore & tonal micro-texture
  const sc = document.createElement('canvas');
  sc.width = 128;
  sc.height = 128;
  const sctx = sc.getContext('2d')!;
  sctx.fillStyle = '#f5f2ef';
  sctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 480; i++) {
    const shade = Math.random() > 0.45 ? 'rgba(180,105,78,0.06)' : 'rgba(255,240,225,0.08)';
    sctx.fillStyle = shade;
    sctx.beginPath();
    sctx.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2.5, 0, Math.PI * 2);
    sctx.fill();
  }
  const skinMap = canvasToDataTexture(sc, true);
  skinMap.wrapS = skinMap.wrapT = THREE.RepeatWrapping;
  skinMap.repeat.set(2, 2);

  const sbc = document.createElement('canvas');
  sbc.width = 128;
  sbc.height = 128;
  const sbctx = sbc.getContext('2d')!;
  sbctx.fillStyle = '#808080';
  sbctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = 112 + Math.floor(Math.random() * 34);
    sbctx.fillStyle = `rgb(${v},${v},${v})`;
    sbctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
  }
  const skinBump = canvasToDataTexture(sbc, false);
  skinBump.wrapS = skinBump.wrapT = THREE.RepeatWrapping;
  skinBump.repeat.set(3, 3);

  // 7) Directional hair strand bump map
  const hc = document.createElement('canvas');
  hc.width = 128;
  hc.height = 128;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#7e7e7e';
  hctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 2) {
    const v = 78 + Math.floor(Math.random() * 114);
    hctx.fillStyle = `rgb(${v},${v},${v})`;
    hctx.fillRect(x, 0, 1.5, 128);
  }
  const hairBump = canvasToDataTexture(hc, false);
  hairBump.wrapS = hairBump.wrapT = THREE.RepeatWrapping;
  hairBump.repeat.set(3, 1);

  // 5) Realistic transparent painted face decal (eyes, eyebrows, cheek shading, nose shadow, lips)
  const face = document.createElement('canvas');
  face.width = 256;
  face.height = 256;
  const ctx = face.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft warm cheek & eye socket contour shading
  for (const cx of [84, 172]) {
    const eyeShade = ctx.createRadialGradient(cx, 114, 4, cx, 114, 28);
    eyeShade.addColorStop(0, 'rgba(65,30,18,0.22)');
    eyeShade.addColorStop(1, 'rgba(65,30,18,0)');
    ctx.fillStyle = eyeShade;
    ctx.beginPath();
    ctx.arc(cx, 114, 28, 0, Math.PI * 2);
    ctx.fill();

    // Soft blush/warmth on cheekbones
    const cheek = ctx.createRadialGradient(cx, 152, 2, cx, 152, 32);
    cheek.addColorStop(0, 'rgba(180,82,66,0.16)');
    cheek.addColorStop(1, 'rgba(180,82,66,0)');
    ctx.fillStyle = cheek;
    ctx.beginPath();
    ctx.arc(cx, 152, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp sculpted eyebrows
  ctx.fillStyle = '#1b1410';
  // Left eyebrow
  ctx.beginPath();
  ctx.moveTo(58, 97);
  ctx.quadraticCurveTo(84, 86, 112, 95);
  ctx.lineTo(110, 102);
  ctx.quadraticCurveTo(84, 94, 60, 102);
  ctx.closePath();
  ctx.fill();
  // Right eyebrow
  ctx.beginPath();
  ctx.moveTo(198, 97);
  ctx.quadraticCurveTo(172, 86, 144, 95);
  ctx.lineTo(146, 102);
  ctx.quadraticCurveTo(172, 94, 196, 102);
  ctx.closePath();
  ctx.fill();

  // Realistic almond eyes (sclera + iris + pupil + specular catchlight + lash line)
  for (const [cx, dir] of [
    [86, 1],
    [170, -1],
  ] as const) {
    // Sclera
    ctx.fillStyle = '#eef2f5';
    ctx.beginPath();
    ctx.moveTo(cx - 21, 117);
    ctx.quadraticCurveTo(cx, 104, cx + 21, 117);
    ctx.quadraticCurveTo(cx, 128, cx - 21, 117);
    ctx.fill();

    // Dark brown iris
    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(cx + dir * 1, 116.5, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#603b22';
    ctx.beginPath();
    ctx.arc(cx + dir * 1, 118, 6.2, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0d0c0d';
    ctx.beginPath();
    ctx.arc(cx + dir * 1, 116.5, 4.6, 0, Math.PI * 2);
    ctx.fill();

    // Crisp catchlight
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(cx + dir * 1 - 3, 113.5, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line
    ctx.strokeStyle = '#150f0d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 118);
    ctx.quadraticCurveTo(cx, 104, cx + 22, 117);
    ctx.stroke();
  }

  // Subtle nose bridge & nostril shadows
  ctx.fillStyle = 'rgba(62,32,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(119, 160, 4.5, 2.6, 0.25, 0, Math.PI * 2);
  ctx.ellipse(137, 160, 4.5, 2.6, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Natural contoured mouth & lips
  ctx.fillStyle = 'rgba(138,72,62,0.55)';
  ctx.beginPath();
  ctx.moveTo(104, 190);
  ctx.quadraticCurveTo(128, 184, 152, 190);
  ctx.quadraticCurveTo(128, 200, 104, 190);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72,34,28,0.68)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(102, 190);
  ctx.quadraticCurveTo(128, 192, 154, 190);
  ctx.stroke();

  // Subtle chin shadow / stubble tone
  const chinShade = ctx.createRadialGradient(128, 214, 4, 128, 214, 24);
  chinShade.addColorStop(0, 'rgba(60,34,22,0.18)');
  chinShade.addColorStop(1, 'rgba(60,34,22,0)');
  ctx.fillStyle = chinShade;
  ctx.beginPath();
  ctx.arc(128, 214, 24, 0, Math.PI * 2);
  ctx.fill();

  const faceOverlay = canvasToDataTexture(face, true);

  sharedTex = {
    fabricBump,
    jacketMap,
    denimMap,
    clothRoughness,
    leatherBump,
    leatherMap,
    skinMap,
    skinBump,
    hairBump,
    faceOverlay,
  };
  return sharedTex;
}

const weaponGeoCache = new Map<string, THREE.Group>();

function getWeaponClone(weaponId: WeaponId, weaponSkinId: WeaponSkinId = 'padrao'): THREE.Group {
  const key = `${weaponId}:${weaponSkinId}`;
  if (!weaponGeoCache.has(key)) {
    weaponGeoCache.set(key, buildWeaponModel(weaponId, weaponSkinId));
  }
  return weaponGeoCache.get(key)!.clone(true);
}

/**
 * Realistic Free Fire-style athletic 3D hero rig (~1:7.2 head-to-body ratio)
 * with LatheGeometry contoured torso & limbs, procedural cloth/denim/leather PBR maps,
 * painted eyes/eyebrows/lips face overlay, sleek curved tactical visor, ballistic helmet,
 * contoured vest, detailed boots, gloved fingers, and live 3D ability visuals.
 */
export function createCharacterRig(
  skinId: SkinId,
  isSoftwareGl: boolean
): CharacterRig {
  const spec = SKINS[skinId];
  const tex = getSharedCharTextures();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shirtMat = new THREE.MeshStandardMaterial({
    color: spec.shirt,
    map: tex.jacketMap,
    bumpMap: tex.fabricBump,
    bumpScale: 0.028,
    roughnessMap: tex.clothRoughness,
    roughness: 0.72,
    metalness: 0.08,
  });
  const undershirtMat = new THREE.MeshStandardMaterial({
    color: spec.undershirt,
    map: tex.jacketMap,
    bumpMap: tex.fabricBump,
    bumpScale: 0.022,
    roughnessMap: tex.clothRoughness,
    roughness: 0.84,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: spec.pants,
    map: tex.denimMap,
    bumpMap: tex.fabricBump,
    bumpScale: 0.032,
    roughnessMap: tex.clothRoughness,
    roughness: 0.8,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accent,
    bumpMap: tex.leatherBump,
    bumpScale: 0.014,
    roughness: 0.3,
    metalness: 0.56,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: spec.skinTone,
    map: tex.skinMap,
    bumpMap: tex.skinBump,
    bumpScale: 0.008,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: spec.hair,
    bumpMap: tex.hairBump,
    bumpScale: 0.03,
    roughness: 0.68,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: spec.visor,
    emissive: spec.visor,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.92,
    transparent: true,
    opacity: 0.88,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    map: tex.leatherMap,
    bumpMap: tex.leatherBump,
    bumpScale: 0.03,
    roughness: 0.52,
    metalness: 0.18,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8ec,
    bumpMap: tex.leatherBump,
    bumpScale: 0.014,
    roughness: 0.72,
    metalness: 0.02,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    map: tex.leatherMap,
    bumpMap: tex.leatherBump,
    bumpScale: 0.026,
    roughness: 0.58,
    metalness: 0.18,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x262e39,
    map: tex.jacketMap,
    bumpMap: tex.fabricBump,
    bumpScale: 0.036,
    roughnessMap: tex.clothRoughness,
    roughness: 0.48,
    metalness: 0.36,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x353c45,
    bumpMap: tex.leatherBump,
    bumpScale: 0.014,
    roughness: 0.34,
    metalness: 0.46,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x333e32,
    map: tex.denimMap,
    bumpMap: tex.fabricBump,
    bumpScale: 0.03,
    roughnessMap: tex.clothRoughness,
    roughness: 0.78,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    bumpMap: tex.leatherBump,
    bumpScale: 0.008,
    roughness: 0.22,
    metalness: 0.88,
  });
  const faceDecalMat = new THREE.MeshStandardMaterial({
    map: tex.faceOverlay,
    transparent: true,
    roughness: 0.5,
    metalness: 0.0,
    depthWrite: false,
  });

  // Reusable sculpted Lathe profiles for athletic human anatomy
  const thighProfile = [
    new THREE.Vector2(0.068, -0.42),
    new THREE.Vector2(0.072, -0.34),
    new THREE.Vector2(0.088, -0.18),
    new THREE.Vector2(0.098, -0.05),
    new THREE.Vector2(0.094, 0.04),
  ];
  const thighGeo = new THREE.LatheGeometry(thighProfile, 14);

  const calfProfile = [
    new THREE.Vector2(0.054, -0.38),
    new THREE.Vector2(0.062, -0.28),
    new THREE.Vector2(0.078, -0.14),
    new THREE.Vector2(0.072, -0.02),
    new THREE.Vector2(0.066, 0.04),
  ];
  const calfGeo = new THREE.LatheGeometry(calfProfile, 14);

  const torsoProfile = [
    new THREE.Vector2(0.15, 0.0),   // hip base
    new THREE.Vector2(0.178, 0.08), // pelvis width
    new THREE.Vector2(0.158, 0.21), // athletic tapered waist
    new THREE.Vector2(0.188, 0.36), // ribcage flare
    new THREE.Vector2(0.222, 0.49), // broad chest/pecs
    new THREE.Vector2(0.188, 0.58), // collarbone slope
    new THREE.Vector2(0.082, 0.62), // neck base
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 18);

  const upperArmProfile = [
    new THREE.Vector2(0.054, -0.28),
    new THREE.Vector2(0.064, -0.18),
    new THREE.Vector2(0.074, -0.06),
    new THREE.Vector2(0.078, 0.02),
  ];
  const upperArmGeo = new THREE.LatheGeometry(upperArmProfile, 12);

  const forearmProfile = [
    new THREE.Vector2(0.036, -0.26),
    new THREE.Vector2(0.044, -0.18),
    new THREE.Vector2(0.056, -0.06),
    new THREE.Vector2(0.054, 0.01),
  ];
  const forearmGeo = new THREE.LatheGeometry(forearmProfile, 12);

  // ---- SCULPTED ATHLETIC LEGS WITH ARTICULATED KNEE & ANKLE PIVOTS ----
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.118, 0.92, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.scale.set(0.98, 1.0, 1.08);
    thigh.castShadow = !isSoftwareGl;
    thigh.receiveShadow = true;
    leg.add(thigh);

    // Cargo pocket on outer thigh
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.11), pantsMat);
    pocket.position.set(side * 0.088, -0.18, 0.01);
    leg.add(pocket);

    // Articulated knee pivot so lower leg bends realistically during stride & landing
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42, 0);
    leg.add(kneePivot);

    // Knee pad + elastic strap
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), gloveMat);
    knee.scale.set(0.92, 0.95, 0.65);
    knee.position.set(0, 0, 0.056);
    const kneeStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.071, 0.028, 12), bootMat);
    kneeStrap.position.set(0, 0, 0);
    kneePivot.add(knee, kneeStrap);

    // Tapered calf
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.position.y = 0;
    calf.scale.set(0.98, 1.0, 1.06);
    calf.castShadow = !isSoftwareGl;
    kneePivot.add(calf);

    // Articulated shin guard
    const shinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.18, 0.032), gloveMat);
    shinGuard.position.set(0, -0.17, 0.062);
    shinGuard.rotation.x = 0.06;
    const shinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.018, 0.036), accentMat);
    shinTrim.position.set(0, -0.115, 0.066);
    kneePivot.add(shinGuard, shinTrim);

    // Articulated ankle pivot for realistic heel-strike and toe-off roll
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.36, 0);
    kneePivot.add(anklePivot);

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.062, 0.15, 12), bootMat);
    bootShaft.position.set(0, 0, 0);
    const ankleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.069, 0.026, 12), accentMat);
    ankleStrap.position.set(0, 0.035, 0);
    const bootUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.13, 6, 10), bootMat);
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.scale.set(1.06, 1.0, 0.85);
    bootUpper.position.set(0, -0.065, 0.058);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.036, 0.275), soleMat);
    bootSole.position.set(0, -0.115, 0.055);
    const bootHeel = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.028, 0.085), soleMat);
    bootHeel.position.set(0, -0.125, -0.042);
    const bootTread = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.018, 0.28), bootMat);
    bootTread.position.set(0, -0.132, 0.055);
    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.022), accentMat);
    laces.position.set(0, -0.025, 0.068);
    laces.rotation.x = -0.35;
    anklePivot.add(bootShaft, ankleStrap, bootUpper, bootSole, bootHeel, bootTread, laces);

    return { leg, kneePivot, anklePivot };
  };
  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);
  const leftLeg = leftLegRig.leg;
  const rightLeg = rightLegRig.leg;
  const leftKnee = leftLegRig.kneePivot;
  const rightKnee = rightLegRig.kneePivot;
  const leftAnkle = leftLegRig.anklePivot;
  const rightAnkle = rightLegRig.anklePivot;
  bodyPivot.add(leftLeg, rightLeg);

  // ---- SCULPTED PELVIS, BELT & HOLSTER ----
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), pantsMat);
  pelvis.scale.set(1.06, 0.7, 0.82);
  pelvis.position.y = 0.94;
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.178, 0.052, 18), bootMat);
  belt.scale.set(1.12, 1.0, 0.82);
  belt.position.y = 1.015;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.03), accentMat);
  buckle.position.set(0, 1.015, 0.148);
  const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.065), packMat);
  pouchR.position.set(0.195, 0.985, 0.02);
  const holsterL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.14, 0.085), bootMat);
  holsterL.position.set(-0.2, 0.86, 0.0);
  holsterL.rotation.z = 0.08;
  bodyPivot.add(belt, buckle, pouchR, holsterL);

  // ---- ATHLETIC SCULPTED TORSO (LatheGeometry V-taper + open jacket + tee + collar) ----
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.scale.set(1.06, 0.94, 0.76);
  torso.position.y = 1.01;
  torso.castShadow = !isSoftwareGl;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Inner fitted undershirt through open front jacket
  const teePanel = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.44, 14, 1, false, -0.58, 1.16), undershirtMat);
  teePanel.scale.set(1.22, 1.0, 1.38);
  teePanel.position.set(0, 1.28, 0.004);
  bodyPivot.add(teePanel);

  // Curved jacket zippers, tactical chest rig X-harness & shoulder radio
  for (const s of [-1, 1]) {
    const piping = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.42, 4, 6), accentMat);
    piping.position.set(s * 0.085, 1.28, 0.155);
    piping.rotation.z = -s * 0.06;
    const harness = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.022), gloveMat);
    harness.position.set(s * 0.085, 1.33, 0.156);
    harness.rotation.z = s * 0.22;
    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 10), metalMat);
    dRing.position.set(s * 0.125, 1.44, 0.155);
    bodyPivot.add(piping, harness, dRing);
  }
  const radioPack = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.095, 0.034), gloveMat);
  radioPack.position.set(-0.145, 1.43, 0.142);
  radioPack.rotation.z = 0.08;
  const radioLedMat = new THREE.MeshBasicMaterial({ color: spec.abilityHex });
  const radioLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), radioLedMat);
  radioLed.position.set(-0.135, 1.462, 0.16);
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.025), metalMat);
  chestPlate.position.set(0, 1.36, 0.168);
  bodyPivot.add(radioPack, radioLed, chestPlate);

  // Sculpted popped collar with glowing hero trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 8, 18, Math.PI * 1.45), shirtMat);
  collar.rotation.x = Math.PI / 2 - 0.1;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 1.565, -0.015);
  const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.008, 6, 18, Math.PI * 1.4), accentMat);
  collarTrim.rotation.x = Math.PI / 2 - 0.1;
  collarTrim.rotation.z = Math.PI * 0.78;
  collarTrim.position.set(0, 1.58, -0.014);
  bodyPivot.add(collar, collarTrim);

  // Tactical layered shoulder pauldrons (Braga / Samurai)
  const pauldronGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    const pd = new THREE.Mesh(new THREE.SphereGeometry(0.116, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), vestMat);
    pd.position.set(s * 0.258, 1.495, 0);
    pd.rotation.z = -s * 0.55;
    const pdTrim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.01, 6, 16), accentMat);
    pdTrim.rotation.y = Math.PI / 2;
    pdTrim.rotation.x = -s * 0.45;
    pdTrim.position.set(s * 0.268, 1.465, 0);
    pauldronGroup.add(pd, pdTrim);
  }
  pauldronGroup.visible = Boolean(spec.hasPauldrons);
  bodyPivot.add(pauldronGroup);

  // ---- CONTOURED BULLETPROOF VEST (Lv.1 / Lv.2 / Lv.3) ----
  const vestGroup = new THREE.Group();
  const vShell = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.195, 0.36, 18), vestMat);
  vShell.scale.set(1.06, 1.0, 0.86);
  vShell.position.y = 1.32;
  const vPlateF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.055), vestMat);
  vPlateF.position.set(0, 1.33, 0.175);
  const vPouches = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.095, 0.06), packMat);
  vPouches.position.set(0, 1.24, 0.19);
  const vTrim = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.028, 0.06), accentMat);
  vTrim.position.set(0, 1.41, 0.18);
  vestGroup.add(vShell, vPlateF, vPouches, vTrim);
  vestGroup.visible = false;
  bodyPivot.add(vestGroup);

  // ---- REALISTIC TACTICAL BACKPACK ----
  const backpackGroup = new THREE.Group();
  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.2, 8, 12), packMat);
  packBody.scale.set(1.25, 1.0, 0.65);
  packBody.position.set(0, 1.32, -0.2);
  packBody.castShadow = !isSoftwareGl;
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.06), gloveMat);
  packPocket.position.set(0, 1.24, -0.275);
  const packRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.28, 10), packMat);
  packRoll.rotation.z = Math.PI / 2;
  packRoll.position.set(0, 1.50, -0.20);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.28, 6), metalMat);
  antenna.position.set(0.11, 1.62, -0.20);
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.36, 0.26), gloveMat);
    strap.position.set(s * 0.125, 1.37, -0.04);
    backpackGroup.add(strap);
  }
  backpackGroup.add(packBody, packPocket, packRoll, antenna);
  bodyPivot.add(backpackGroup);

  // ---- REALISTIC HEAD (~1:7.2 proportion), JAWLINE, PAINTED FACE, GLASSES & HAIR ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56, 0);
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.13, 12), skinMat);
  neck.position.y = 0.05;
  headPivot.add(neck);

  // Neck scarf / bandana (Nyx / Kai / Valkíria / Viper Neon)
  const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.025, 8, 16), accentMat);
  bandana.rotation.x = Math.PI / 2;
  bandana.position.set(0, 0.072, 0.01);
  bandana.visible = Boolean(spec.hasBandana);
  headPivot.add(bandana);

  // Sculpted human cranium (smaller athletic proportion)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128, 18, 16), skinMat);
  cranium.scale.set(0.88, 1.06, 0.98);
  cranium.position.set(0, 0.195, -0.005);
  cranium.castShadow = !isSoftwareGl;
  headPivot.add(cranium);

  // Tapered sculpted jaw & chin
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 10), skinMat);
  jaw.scale.set(0.92, 1.05, 0.92);
  jaw.position.set(0, 0.135, 0.022);
  headPivot.add(jaw);

  // Realistic painted eyes, eyebrows, nose shadow & lips decal curving right over the front face
  const faceShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.131, 18, 14, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.25, Math.PI * 0.56),
    faceDecalMat
  );
  faceShell.scale.set(0.88, 1.06, 0.99);
  faceShell.rotation.y = Math.PI * 0.5;
  faceShell.position.set(0, 0.195, -0.004);
  headPivot.add(faceShell);

  // Sculpted nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 8), skinMat);
  nose.rotation.x = Math.PI / 2 + 0.15;
  nose.position.set(0, 0.168, 0.125);
  headPivot.add(nose);

  // Sculpted ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
    ear.scale.set(0.42, 0.95, 0.68);
    ear.position.set(s * 0.114, 0.185, -0.01);
    headPivot.add(ear);
  }

  // Sleek curved sunglasses / tactical glasses (positioned cleanly below eyebrows, slightly translucent)
  const glasses = new THREE.Group();
  const lensGeo = new THREE.SphereGeometry(0.135, 14, 8, -0.52, 1.04, Math.PI * 0.41, 0.18);
  const lenses = new THREE.Mesh(lensGeo, visorMat);
  lenses.scale.set(0.88, 1.05, 1.01);
  lenses.rotation.y = Math.PI * 0.5;
  lenses.position.set(0, 0.198, 0.004);
  glasses.add(lenses);
  // Subtle metallic frame rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.006, 6, 16, 1.1), metalMat);
  rim.rotation.x = Math.PI / 2;
  rim.rotation.z = Math.PI / 2 - 0.55;
  rim.position.set(0, 0.214, 0.002);
  glasses.add(rim);
  headPivot.add(glasses);

  // Sculpted hair cap + distinct realistic styles
  const hairBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hairBase.scale.set(0.92, 1.04, 1.04);
  hairBase.position.set(0, 0.215, -0.018);
  headPivot.add(hairBase);

  const hairPompadour = new THREE.Group();
  const pomp = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 10), hairMat);
  pomp.rotation.z = Math.PI / 2;
  pomp.rotation.x = 0.25;
  pomp.position.set(0, 0.315, 0.045);
  hairPompadour.add(pomp);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 4, 8), hairMat);
    side.position.set(s * 0.105, 0.23, -0.02);
    hairPompadour.add(side);
  }
  headPivot.add(hairPompadour);

  const hairPonytail = new THREE.Group();
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.19, 6, 10), hairMat);
  tail.position.set(0, 0.16, -0.175);
  tail.rotation.x = 0.45;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 6, 12), accentMat);
  band.position.set(0, 0.24, -0.13);
  band.rotation.x = 0.45;
  hairPonytail.add(tail, band);
  headPivot.add(hairPonytail);

  const hairSpiked = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.115, 8), hairMat);
    spike.position.set(i * 0.042, 0.325 - Math.abs(i) * 0.016, 0.02 + (i % 2) * 0.022);
    spike.rotation.z = -i * 0.26;
    spike.rotation.x = 0.32;
    hairSpiked.add(spike);
  }
  headPivot.add(hairSpiked);

  // Sleek headphones (Léo / Rei Dourado)
  const headphones = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.013, 8, 20, Math.PI), accentMat);
  hb.position.set(0, 0.205, -0.012);
  headphones.add(hb);
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.032, 14), accentMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(s * 0.136, 0.195, -0.012);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.018, 14), gloveMat);
    pad.rotation.z = Math.PI / 2;
    pad.position.set(s * 0.122, 0.195, -0.012);
    headphones.add(cup, pad);
  }
  headPivot.add(headphones);

  // Hero signature crown / crest / frost wings / cyber visor ornaments
  const crownGroup = new THREE.Group();
  const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 6, 18), accentMat);
  crownBand.rotation.x = Math.PI / 2;
  crownBand.position.set(0, 0.295, -0.005);
  crownGroup.add(crownBand);
  for (let i = -2; i <= 2; i++) {
    const pt = new THREE.Mesh(new THREE.ConeGeometry(0.018, i === 0 ? 0.085 : 0.058, 6), accentMat);
    const ang = i * 0.42;
    pt.position.set(Math.sin(ang) * 0.115, 0.328, Math.cos(ang) * 0.115 - 0.005);
    crownGroup.add(pt);
  }
  headPivot.add(crownGroup);

  const samuraiCrest = new THREE.Group();
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.15, 0.012), accentMat);
    horn.position.set(s * 0.058, 0.34, 0.122);
    horn.rotation.z = -s * 0.52;
    horn.rotation.x = 0.22;
    samuraiCrest.add(horn);
  }
  const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), radioLedMat);
  crestGem.position.set(0, 0.295, 0.132);
  samuraiCrest.add(crestGem);
  headPivot.add(samuraiCrest);

  const frostWings = new THREE.Group();
  for (const s of [-1, 1]) {
    const wing1 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 4), radioLedMat);
    wing1.position.set(s * 0.145, 0.235, -0.055);
    wing1.rotation.z = -s * 0.72;
    wing1.rotation.x = -0.35;
    const wing2 = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.11, 4), accentMat);
    wing2.position.set(s * 0.14, 0.195, -0.068);
    wing2.rotation.z = -s * 0.92;
    wing2.rotation.x = -0.45;
    frostWings.add(wing1, wing2);
  }
  headPivot.add(frostWings);

  const cyberVisorGroup = new THREE.Group();
  const cBar = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.026, 0.045), radioLedMat);
  cBar.position.set(0, 0.205, 0.126);
  const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.036, 0.028), gloveMat);
  cFrame.position.set(0, 0.205, 0.114);
  cyberVisorGroup.add(cBar, cFrame);
  headPivot.add(cyberVisorGroup);

  const applyHairStyle = (s: typeof spec) => {
    hairPompadour.visible = s.hairStyle === 'pompadour';
    hairPonytail.visible = s.hairStyle === 'ponytail';
    hairSpiked.visible = s.hairStyle === 'spiked';
    headphones.visible = Boolean(s.hasHeadphones);
    bandana.visible = Boolean(s.hasBandana);
    pauldronGroup.visible = Boolean(s.hasPauldrons);
    crownGroup.visible = Boolean(s.hasCrownTrim);
    samuraiCrest.visible = Boolean(s.hasSamuraiCrest);
    frostWings.visible = Boolean(s.hasFrostWings);
    cyberVisorGroup.visible = Boolean(s.hasCyberVisor);
    radioLedMat.color.setHex(s.abilityHex);
  };
  applyHairStyle(spec);

  // ---- REALISTIC BALLISTIC FAST HELMET (Lv.1 / Lv.2 / Lv.3 — sits cleanly above brow!) ----
  const helmetGroup = new THREE.Group();
  const hDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  hDome.scale.set(0.95, 1.0, 1.08);
  hDome.position.set(0, 0.228, -0.012);
  const hRail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 0.16), gloveMat);
  hRail.position.set(0.142, 0.25, -0.01);
  const hRailL = hRail.clone();
  hRailL.position.x = -0.142;
  const hMount = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.025), gloveMat);
  hMount.position.set(0, 0.29, 0.155);
  helmetGroup.add(hDome, hRail, hRailL, hMount);
  helmetGroup.visible = false;
  headPivot.add(helmetGroup);

  // ---- SCULPTED ARTICULATED ARMS (shoulder + elbow pivot + rolled sleeves + gloves) ----
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.255, 1.46, 0);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), shirtMat);
    arm.add(deltoid);

    const upper = new THREE.Mesh(upperArmGeo, shirtMat);
    upper.castShadow = !isSoftwareGl;
    arm.add(upper);

    // Real articulated elbow pivot so forearms bend naturally around rifle grip & handguard!
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.265, 0);
    arm.add(elbow);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.056, 0.038, 12), accentMat);
    cuff.position.y = 0.01;
    elbow.add(cuff);

    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = 0;
    elbow.add(forearm);

    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), gloveMat);
    elbowPad.scale.set(0.86, 0.9, 0.72);
    elbowPad.position.set(0, -0.005, -0.038);
    elbow.add(elbowPad);

    const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.026, 12), gloveMat);
    watch.position.y = -0.21;
    elbow.add(watch);

    // Tactical gloved hand + metallic knuckle plate + thumb
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), gloveMat);
    hand.scale.set(0.88, 1.18, 0.82);
    hand.position.y = -0.28;
    const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.018), metalMat);
    knucklePlate.position.set(0, -0.27, 0.038);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.03, 4, 6), gloveMat);
    thumb.position.set(-side * 0.032, -0.265, 0.025);
    thumb.rotation.z = side * 0.45;
    elbow.add(hand, knucklePlate, thumb);

    return { arm, elbow };
  };
  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);
  const leftArm = leftArmRig.arm;
  const rightArm = rightArmRig.arm;
  const leftElbow = leftArmRig.elbow;
  const rightElbow = rightArmRig.elbow;
  bodyPivot.add(leftArm, rightArm);

  // ---- HELD GLOO WALL CANISTER (sits right inside the gloved right hand when equipped!) ----
  const glooHandGroup = new THREE.Group();
  const glooCoreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.22,
    transparent: true,
    opacity: 0.9,
  });
  const glooRingMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const glooCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), glooCoreMat);
  glooCore.scale.set(0.95, 1.28, 0.95);
  const glooCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.036, 8), bootMat);
  glooCapTop.position.y = 0.112;
  const glooCapBot = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.036, 8), bootMat);
  glooCapBot.position.y = -0.112;
  const glooBand = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 6, 12), glooRingMat);
  glooBand.rotation.x = Math.PI / 2;
  glooHandGroup.add(glooCore, glooCapTop, glooCapBot, glooBand);
  glooHandGroup.position.set(0, -0.31, 0.065);
  glooHandGroup.rotation.set(0.35, 0, 0.15);
  glooHandGroup.visible = false;
  rightElbow.add(glooHandGroup);

  // Weapon mount attached directly to torso so weapon stays level, locked, and squarely gripped in both hands!
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.14, 1.22, 0.28);
  bodyPivot.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, 0.66);
  weaponMount.add(muzzlePoint);

  // ---- BACK-MOUNTED HOLSTERED WEAPONS (Free Fire crossed rifles, hip pistol, lower-back pan) ----
  const backHolsterGroup = new THREE.Group();
  bodyPivot.add(backHolsterGroup);
  const holsterMounts: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Group();
    backHolsterGroup.add(m);
    holsterMounts.push(m);
  }
  let holsteredSlotIds: Array<WeaponId | null> = [null, null, null, null];
  let holsteredActiveSlot = 0;

  let currentWeaponId: WeaponId = 'pan';
  let currentWeaponSkinId: WeaponSkinId = 'padrao';
  let equipAnimTimer = 0;
  const EQUIP_ANIM_DUR = 0.44;

  const rebuildHolsteredWeapons = () => {
    for (let i = 0; i < 4; i++) {
      const mount = holsterMounts[i];
      while (mount.children.length > 0) {
        mount.remove(mount.children[0]);
      }
      const wid = holsteredSlotIds[i];
      if (!wid) {
        mount.visible = false;
        continue;
      }
      const model = getWeaponClone(wid, currentWeaponSkinId);
      if (wid === 'pan') {
        mount.rotation.order = 'XYZ';
        mount.position.set(0.0, 0.89, -0.25);
        mount.rotation.set(0, Math.PI, 0.24);
        model.scale.setScalar(0.95);
      } else if (wid === 'g18' || wid === 'desert' || i === 2) {
        mount.rotation.order = 'XYZ';
        mount.position.set(0.205, 0.96, -0.14);
        mount.rotation.set(Math.PI * 0.45, 0.08, -0.12);
        model.scale.setScalar(0.92);
      } else if (i === 0) {
        // Primary slung diagonally across back (barrel over right shoulder)
        mount.rotation.order = 'ZYX';
        mount.position.set(-0.08, 1.24, -0.305);
        mount.rotation.set(0, Math.PI / 2, 1.06);
        model.scale.setScalar(0.94);
      } else {
        // Secondary slung diagonally opposite (barrel over left shoulder — clean X-cross)
        mount.rotation.order = 'ZYX';
        mount.position.set(0.08, 1.24, -0.355);
        mount.rotation.set(0, Math.PI / 2, 2.08);
        model.scale.setScalar(0.94);
      }
      mount.add(model);
      mount.visible = i !== holsteredActiveSlot;
    }
  };

  const setHolsteredWeapons = (slots: Array<WeaponId | null>, activeSlot: number) => {
    let changed = activeSlot !== holsteredActiveSlot;
    holsteredActiveSlot = activeSlot;
    for (let i = 0; i < 4; i++) {
      const nextId = slots[i] ?? null;
      if (holsteredSlotIds[i] !== nextId) {
        holsteredSlotIds[i] = nextId;
        changed = true;
      }
    }
    if (changed) rebuildHolsteredWeapons();
  };

  const rebuildEquippedWeapon = () => {
    if (weaponMount.children.length > 1) {
      for (let i = weaponMount.children.length - 1; i >= 0; i--) {
        if (weaponMount.children[i] !== muzzlePoint) {
          weaponMount.remove(weaponMount.children[i]);
        }
      }
    }
    const model = getWeaponClone(currentWeaponId, currentWeaponSkinId);
    weaponMount.add(model);
    muzzlePoint.position.set(
      0,
      currentWeaponId === 'awm' ? 0.04 : currentWeaponId === 'desert' ? 0.034 : 0.02,
      currentWeaponId === 'awm'
        ? 0.94
        : currentWeaponId === 'g18'
        ? 0.21
        : currentWeaponId === 'desert'
        ? 0.32
        : currentWeaponId === 'ump'
        ? 0.47
        : currentWeaponId === 'mp40'
        ? 0.51
        : currentWeaponId === 'm1887'
        ? 0.55
        : 0.66
    );
  };
  const setWeapon = (weaponId: WeaponId) => {
    const changed = weaponId !== currentWeaponId;
    currentWeaponId = weaponId;
    rebuildEquippedWeapon();
    if (changed) {
      equipAnimTimer = EQUIP_ANIM_DUR;
    }
  };
  const setWeaponSkin = (weaponSkinId: WeaponSkinId) => {
    if (currentWeaponSkinId === weaponSkinId) return;
    currentWeaponSkinId = weaponSkinId;
    rebuildEquippedWeapon();
    rebuildHolsteredWeapons();
  };
  setWeapon('g18');
  equipAnimTimer = 0;

  // ---- LIVE 3D ABILITY EFFECTS (8 unique hero visuals) ----
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.26, 1.62, 36), auraRingMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  auraRing.visible = false;
  root.add(auraRing);

  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.94, 6), innerRingMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.09;
  innerRing.visible = false;
  root.add(innerRing);

  const auraColumnMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraColumn = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 2.25, 24, 1, true), auraColumnMat);
  auraColumn.position.y = 1.12;
  auraColumn.visible = false;
  root.add(auraColumn);

  const shieldDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.26,
    roughness: 0.12,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldDome = new THREE.Mesh(new THREE.SphereGeometry(1.42, 20, 14), shieldDomeMat);
  shieldDome.position.y = 1.05;
  shieldDome.visible = false;
  root.add(shieldDome);

  let activeSkillVisual: 'none' | AbilityKind = 'none';

  const setSkillEffect = (type: 'none' | AbilityKind, intensity = 1) => {
    activeSkillVisual = type;
    if (type === 'none') {
      auraRing.visible = false;
      innerRing.visible = false;
      auraColumn.visible = false;
      shieldDome.visible = false;
      return;
    }
    auraRing.visible = true;
    innerRing.visible = true;
    if (type === 'heal') {
      auraRingMat.color.setHex(0x10b981);
      innerRingMat.color.setHex(0x6ee7b7);
      auraColumnMat.color.setHex(0x34d399);
      auraColumn.visible = true;
      shieldDome.visible = false;
      auraRingMat.opacity = 0.72 * intensity;
      innerRingMat.opacity = 0.58 * intensity;
    } else if (type === 'shield') {
      shieldDome.visible = true;
      auraColumn.visible = false;
      auraRingMat.color.setHex(0x38bdf8);
      innerRingMat.color.setHex(0xbae6fd);
      shieldDomeMat.color.setHex(0x38bdf8);
      shieldDomeMat.emissive.setHex(0x0ea5e9);
      shieldDomeMat.opacity = 0.25 * intensity;
      auraRingMat.opacity = 0.72 * intensity;
      innerRingMat.opacity = 0.5 * intensity;
    } else if (type === 'speed') {
      auraRingMat.color.setHex(0x06b6d4);
      innerRingMat.color.setHex(0x67e8f9);
      auraColumnMat.color.setHex(0x22d3ee);
      auraColumn.visible = false;
      shieldDome.visible = false;
      auraRingMat.opacity = 0.68 * intensity;
      innerRingMat.opacity = 0.54 * intensity;
    } else if (type === 'sonic') {
      auraRingMat.color.setHex(0xf59e0b);
      innerRingMat.color.setHex(0xfde68a);
      auraColumnMat.color.setHex(0xfbbf24);
      auraColumn.visible = true;
      shieldDome.visible = false;
      auraRingMat.opacity = 0.75 * intensity;
      innerRingMat.opacity = 0.58 * intensity;
    } else if (type === 'fury') {
      auraRingMat.color.setHex(0xfbbf24);
      innerRingMat.color.setHex(0xfef08a);
      auraColumnMat.color.setHex(0xf59e0b);
      auraColumn.visible = true;
      shieldDome.visible = false;
      auraRingMat.opacity = 0.8 * intensity;
      innerRingMat.opacity = 0.64 * intensity;
    } else if (type === 'samurai') {
      auraRingMat.color.setHex(0xef4444);
      innerRingMat.color.setHex(0xfca5a5);
      auraColumnMat.color.setHex(0xdc2626);
      auraColumn.visible = true;
      shieldDome.visible = false;
      auraRingMat.opacity = 0.82 * intensity;
      innerRingMat.opacity = 0.65 * intensity;
    } else if (type === 'phantom') {
      auraRingMat.color.setHex(0x7dd3fc);
      innerRingMat.color.setHex(0xe0f2fe);
      auraColumnMat.color.setHex(0x38bdf8);
      shieldDome.visible = true;
      shieldDomeMat.color.setHex(0x7dd3fc);
      shieldDomeMat.emissive.setHex(0x38bdf8);
      shieldDomeMat.opacity = 0.14 * intensity;
      auraColumn.visible = false;
      auraRingMat.opacity = 0.78 * intensity;
      innerRingMat.opacity = 0.62 * intensity;
    } else {
      // surge (Viper Neon)
      auraRingMat.color.setHex(0x84cc16);
      innerRingMat.color.setHex(0xd9f99d);
      auraColumnMat.color.setHex(0xa3e635);
      auraColumn.visible = true;
      shieldDome.visible = false;
      auraRingMat.opacity = 0.82 * intensity;
      innerRingMat.opacity = 0.65 * intensity;
    }
  };

  // ---- REALISTIC 9-CELL RAM-AIR TACTICAL PARACHUTE ----
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 1.55, 0);
  parachuteGroup.visible = false;

  const chuteAssets = getSharedParachuteAssets();
  const canopyPivot = new THREE.Group();
  canopyPivot.position.set(0, 0, 0);
  parachuteGroup.add(canopyPivot);

  const cellCount = 9;
  const cellSpan = 0.68;
  const halfSpan = ((cellCount - 1) * cellSpan) * 0.5;
  const cellMaterials = [
    chuteAssets.matDark,    // left wingtip
    chuteAssets.matRed,
    chuteAssets.matOrange,
    chuteAssets.matIvory,
    chuteAssets.matRed,     // center emblem cell
    chuteAssets.matIvory,
    chuteAssets.matOrange,
    chuteAssets.matRed,
    chuteAssets.matDark,    // right wingtip
  ];

  const ribCenters: Array<{ x: number; y: number; z: number; tilt: number }> = [];
  for (let i = 0; i < cellCount; i++) {
    const t = i / (cellCount - 1) - 0.5; // -0.5 .. +0.5
    const x = (i - (cellCount - 1) * 0.5) * cellSpan;
    // Authentic arched dihedral curve dropping cleanly toward wingtips
    const archY = 3.58 - t * t * 3.1;
    const tiltZ = -t * 0.92;
    const chordScale = 1 - Math.abs(t) * 0.24;
    const thickScale = 1 - Math.abs(t) * 0.28;

    const cell = new THREE.Mesh(chuteAssets.cellGeo, cellMaterials[i]);
    cell.position.set(x, archY, 0);
    cell.rotation.z = tiltZ;
    cell.scale.set(1, thickScale, chordScale);
    canopyPivot.add(cell);

    // Leading-edge dark ram-air intake vent
    const vent = new THREE.Mesh(chuteAssets.ventGeo, chuteAssets.matVent);
    vent.position.set(0, 0.03, 1.06);
    cell.add(vent);

    ribCenters.push({ x, y: archY - 0.16 * thickScale, z: 0, tilt: tiltZ });
  }

  // Wingtip stabilizer fins for realistic silhouette
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(chuteAssets.finGeo, chuteAssets.matDark);
    const edgeX = s * (halfSpan + cellSpan * 0.54);
    fin.position.set(edgeX, 2.72, -0.08);
    fin.rotation.z = -s * 0.48;
    canopyPivot.add(fin);
  }

  // Braided left/right shoulder risers leading up to confluence rings + brake toggles
  const harnessLeft = new THREE.Vector3(-0.22, -0.18, -0.02);
  const harnessRight = new THREE.Vector3(0.22, -0.18, -0.02);
  const confLeft = new THREE.Vector3(-0.46, 0.85, 0.02);
  const confRight = new THREE.Vector3(0.46, 0.85, 0.02);

  for (const [start, end] of [
    [harnessLeft, confLeft],
    [harnessRight, confRight],
  ] as const) {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const riser = new THREE.Mesh(chuteAssets.riserGeo, chuteAssets.matVent);
    riser.scale.set(1, len, 1);
    riser.position.copy(start).addScaledVector(dir, 0.5);
    riser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    canopyPivot.add(riser);
  }

  // Steering brake toggle handles near raised hands
  for (const s of [-1, 1]) {
    const toggle = new THREE.Mesh(chuteAssets.toggleGeo, chuteAssets.matToggle);
    toggle.position.set(s * 0.38, 0.52, 0.14);
    canopyPivot.add(toggle);
  }

  // 20 crisp suspension lines (front A-lines & rear brake lines to every cell seam across the arch)
  const linePts: THREE.Vector3[] = [];
  for (let i = 0; i < cellCount; i++) {
    const rc = ribCenters[i];
    const conf = i < cellCount / 2 ? confLeft : confRight;
    const t = i / (cellCount - 1) - 0.5;
    const chord = 1 - Math.abs(t) * 0.24;
    // Front A-line & rear C/brake line
    linePts.push(conf.clone(), new THREE.Vector3(rc.x, rc.y, 0.72 * chord));
    linePts.push(conf.clone(), new THREE.Vector3(rc.x, rc.y - 0.02, -0.78 * chord));
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  canopyPivot.add(new THREE.LineSegments(lineGeo, chuteAssets.lineMat));

  // Tactical dorsal parachute pack & chest straps (visible only while airborne)
  const chutePack = new THREE.Mesh(chuteAssets.packGeo, chuteAssets.matPack);
  chutePack.position.set(0, 1.18, -0.22);
  chutePack.visible = false;
  bodyPivot.add(chutePack);

  root.add(parachuteGroup);

  let chuteOpenProgress = 0;

  const setSkin = (id: SkinId) => {
    const s = SKINS[id];
    shirtMat.color.setHex(s.shirt);
    undershirtMat.color.setHex(s.undershirt);
    pantsMat.color.setHex(s.pants);
    accentMat.color.setHex(s.accent);
    skinMat.color.setHex(s.skinTone);
    hairMat.color.setHex(s.hair);
    visorMat.color.setHex(s.visor);
    applyHairStyle(s);
  };

  const setArmorVisual = (vestLevel: number, helmetLevel: number) => {
    vestGroup.visible = vestLevel > 0;
    if (vestLevel === 1) vestMat.color.setHex(0x64748b);
    else if (vestLevel === 2) vestMat.color.setHex(0x1f364d);
    else if (vestLevel >= 3) vestMat.color.setHex(0x18181b);

    helmetGroup.visible = helmetLevel > 0;
    if (helmetLevel === 1) helmetMat.color.setHex(0x64748b);
    else if (helmetLevel === 2) helmetMat.color.setHex(0x3a4c32);
    else if (helmetLevel >= 3) helmetMat.color.setHex(0x18181b);
  };

  const setParachuteVisible = (visible: boolean) => {
    if (visible && !parachuteGroup.visible) {
      chuteOpenProgress = 0.08;
      canopyPivot.scale.set(0.25, 0.45, 0.25);
    }
    parachuteGroup.visible = visible;
    if (!visible) {
      chuteOpenProgress = 0;
    }
  };

  let glooInHand = false;
  const setGlooInHand = (active: boolean) => {
    if (glooInHand === active) return;
    glooInHand = active;
    glooHandGroup.visible = active;
    if (!active) {
      // Crisp draw-from-back swing when returning from gloo wall to weapon
      equipAnimTimer = EQUIP_ANIM_DUR;
    }
  };

  let walkPhase = 0;
  let wasGrounded = true;
  let landDip = 0;

  const updateAnim: CharacterRig['updateAnim'] = ({
    dt,
    time,
    speed,
    stance,
    grounded,
    skydiving,
    parachuting,
    aiming,
    recoil,
    reloading,
    alive,
  }) => {
    if (activeSkillVisual !== 'none') {
      const pulse = 0.95 + Math.sin(time * 6.0) * 0.06;
      auraRing.scale.set(pulse, pulse, 1);
      innerRing.rotation.z -= dt * 1.9;
      auraColumn.rotation.y += dt * 1.4;
      shieldDome.rotation.y += dt * 0.65;
    }

    if (!alive) {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, -Math.PI / 2, 10, dt);
      bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, 0.16, 10, dt);
      parachuteGroup.visible = false;
      auraRing.visible = false;
      innerRing.visible = false;
      auraColumn.visible = false;
      shieldDome.visible = false;
      return;
    }

    chutePack.visible = skydiving || parachuting;

    if (skydiving) {
      bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, 1.32, 6, dt);
      bodyPivot.position.y = 0.9;
      leftArm.rotation.set(-0.6, 0, -0.85 + Math.sin(time * 9) * 0.09);
      rightArm.rotation.set(-0.6, 0, 0.85 - Math.sin(time * 9) * 0.09);
      leftElbow.rotation.set(-0.45, 0, 0);
      rightElbow.rotation.set(-0.45, 0, 0);
      leftLeg.rotation.set(0.2 + Math.sin(time * 13) * 0.14, 0, -0.15);
      rightLeg.rotation.set(0.2 - Math.sin(time * 13) * 0.14, 0, 0.15);
      leftKnee.rotation.x = 0.28;
      rightKnee.rotation.x = 0.28;
      leftAnkle.rotation.x = 0.25;
      rightAnkle.rotation.x = 0.25;
      weaponMount.visible = false;
      glooHandGroup.visible = false;
      for (let i = 0; i < 4; i++) {
        holsterMounts[i].visible = Boolean(holsteredSlotIds[i]);
      }
      return;
    }

    if (parachuting) {
      // Smooth canopy inflation bloom with subtle overshoot puff
      chuteOpenProgress = Math.min(1, chuteOpenProgress + dt * 2.4);
      const ease = 1 - Math.pow(1 - chuteOpenProgress, 3);
      const puff = 1 + Math.sin(chuteOpenProgress * Math.PI) * 0.14 * (1 - chuteOpenProgress * 0.5);
      const sXZ = (0.22 + 0.78 * ease) * puff;
      const sY = 0.55 + 0.45 * ease;
      canopyPivot.scale.set(sXZ, sY, sXZ);

      // Realistic wind sway & glide flutter
      const flutter = Math.sin(time * 4.2) * 0.028;
      const swayZ = Math.sin(time * 1.9) * 0.065;
      const pitchX = -0.07 + Math.sin(time * 2.4) * 0.032 + Math.min(0.08, speed * 0.004);
      canopyPivot.rotation.set(pitchX, 0, swayZ);
      canopyPivot.position.y = flutter * 1.4;

      bodyPivot.rotation.set(THREE.MathUtils.damp(bodyPivot.rotation.x, 0.16, 6, dt), 0, swayZ * 0.35);
      bodyPivot.position.set(0, 0, 0);
      leftArm.rotation.set(-2.32 + flutter, 0, -0.24);
      rightArm.rotation.set(-2.32 - flutter, 0, 0.24);
      leftElbow.rotation.set(-0.35, 0, 0);
      rightElbow.rotation.set(-0.35, 0, 0);
      leftLeg.rotation.set(0.24 + Math.sin(time * 2.8) * 0.08, 0, -0.04);
      rightLeg.rotation.set(0.10 - Math.sin(time * 2.8) * 0.08, 0, 0.04);
      leftKnee.rotation.x = 0.35;
      rightKnee.rotation.x = 0.22;
      leftAnkle.rotation.x = 0.15;
      rightAnkle.rotation.x = 0.15;
      weaponMount.visible = false;
      glooHandGroup.visible = false;
      for (let i = 0; i < 4; i++) {
        holsterMounts[i].visible = Boolean(holsteredSlotIds[i]);
      }
      return;
    }

    // Track crisp landing cushion dip
    if (!wasGrounded && grounded) {
      landDip = 1.0;
    }
    wasGrounded = grounded;
    if (landDip > 0.001) {
      landDip = THREE.MathUtils.damp(landDip, 0, 9.5, dt);
    }

    const grabbingFromBack = equipAnimTimer > EQUIP_ANIM_DUR * 0.72;
    weaponMount.visible = !glooInHand && !grabbingFromBack;
    glooHandGroup.visible = glooInHand;
    for (let i = 0; i < 4; i++) {
      holsterMounts[i].visible =
        Boolean(holsteredSlotIds[i]) && (glooInHand || grabbingFromBack || i !== holsteredActiveSlot);
    }

    // Realistic bipedal gait mechanics: hip sway, vertical bounce, counter-twist, knee flexion & ankle roll
    const isMoving = grounded && speed > 0.35 && stance !== 'prone';
    const isSprinting = speed > 6.0;
    const speedRatio = Math.min(1, speed / 7.8);
    if (isMoving) {
      // Slightly faster cadence matching real footstep ground speed so feet don't skate
      const cadence = (stance === 'crouch' ? 1.55 : isSprinting ? 1.62 : 1.52) * speed;
      walkPhase += dt * cadence;
    }
    const sinP = Math.sin(walkPhase);
    const cosP = Math.cos(walkPhase);
    const strideBob = isMoving ? (-Math.abs(sinP) * 0.036 + 0.018) * (stance === 'crouch' ? 0.5 : 0.75 + speedRatio * 0.55) : 0;
    const hipShiftX = isMoving ? cosP * 0.022 * (stance === 'crouch' ? 0.6 : 1) : 0;
    const hipRollZ = isMoving ? -cosP * 0.032 * speedRatio : 0;
    const torsoTwistY = isMoving && !aiming && !glooInHand ? -sinP * 0.11 * speedRatio : isMoving ? -sinP * 0.035 * speedRatio : 0;
    const idleBreath = speed < 0.35 && stance === 'stand' ? Math.sin(time * 2.2) * 0.01 : 0;
    const landOffset = -landDip * 0.095;

    const targetBodyY = (stance === 'prone' ? 0.18 : stance === 'crouch' ? -0.32 : 0) + idleBreath + strideBob + landOffset;
    const targetBodyTilt =
      stance === 'prone'
        ? 1.48
        : stance === 'crouch'
        ? 0.22 + (isMoving ? 0.06 : 0)
        : isMoving
        ? (isSprinting ? 0.165 : 0.075) + (aiming ? -0.04 : 0)
        : glooInHand
        ? 0.04
        : 0;

    bodyPivot.position.y = THREE.MathUtils.damp(bodyPivot.position.y, targetBodyY, 16, dt);
    bodyPivot.position.x = THREE.MathUtils.damp(bodyPivot.position.x, hipShiftX, 12, dt);
    bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, targetBodyTilt + landDip * 0.08, 12, dt);
    bodyPivot.rotation.y = THREE.MathUtils.damp(bodyPivot.rotation.y, torsoTwistY, 12, dt);
    bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, hipRollZ, 12, dt);

    if (isMoving) {
      const crouchFactor = stance === 'crouch' ? 0.68 : 1.0;
      const swing = Math.min(0.76, (0.28 + speed * 0.075)) * crouchFactor;
      const crouchHip = stance === 'crouch' ? -0.48 : 0;

      // Left & right hip pitch (swing opposite)
      const lHip = -sinP * swing + crouchHip;
      const rHip = sinP * swing + crouchHip;
      leftLeg.rotation.x = lHip;
      rightLeg.rotation.x = rHip;
      // Subtle natural abduction / turnout
      leftLeg.rotation.z = -0.025 + hipRollZ * 0.4;
      rightLeg.rotation.z = 0.025 + hipRollZ * 0.4;

      // Asymmetric knee bend: bends deeply backward while swinging forward (recovery), extends on heel-strike
      const lSwingBent = Math.max(0, cosP);
      const rSwingBent = Math.max(0, -cosP);
      const lStanceFlex = Math.max(0, -sinP) * 0.18;
      const rStanceFlex = Math.max(0, sinP) * 0.18;
      const baseKnee = stance === 'crouch' ? 0.62 : 0.05;
      leftKnee.rotation.x = baseKnee + (lSwingBent * (0.48 + speedRatio * 0.56) + lStanceFlex) * crouchFactor;
      rightKnee.rotation.x = baseKnee + (rSwingBent * (0.48 + speedRatio * 0.56) + rStanceFlex) * crouchFactor;

      // Natural ankle pitch: toe points down on push-off, lifts up slightly before heel-strike
      leftAnkle.rotation.x = (sinP < 0 ? sinP * 0.28 : -cosP * 0.16) * crouchFactor - (stance === 'crouch' ? 0.14 : 0);
      rightAnkle.rotation.x = (sinP > 0 ? -sinP * 0.28 : cosP * 0.16) * crouchFactor - (stance === 'crouch' ? 0.14 : 0);
    } else if (!grounded) {
      // Athletic airborne tuck
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, -0.34, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0.22, 10, dt);
      leftKnee.rotation.x = THREE.MathUtils.damp(leftKnee.rotation.x, 0.72, 10, dt);
      rightKnee.rotation.x = THREE.MathUtils.damp(rightKnee.rotation.x, 0.42, 10, dt);
      leftAnkle.rotation.x = THREE.MathUtils.damp(leftAnkle.rotation.x, 0.26, 10, dt);
      rightAnkle.rotation.x = THREE.MathUtils.damp(rightAnkle.rotation.x, 0.34, 10, dt);
      leftLeg.rotation.z = THREE.MathUtils.damp(leftLeg.rotation.z, -0.04, 10, dt);
      rightLeg.rotation.z = THREE.MathUtils.damp(rightLeg.rotation.z, 0.04, 10, dt);
    } else {
      const crouchHip = stance === 'crouch' ? -0.52 : stance === 'prone' ? 0 : -0.03;
      const crouchKnee = stance === 'crouch' ? 0.92 : stance === 'prone' ? 0.04 : 0.05 + landDip * 0.28;
      const crouchAnkle = stance === 'crouch' ? -0.38 : stance === 'prone' ? 0.45 : -0.02 - landDip * 0.14;
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, crouchHip, 12, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, crouchHip + (stance === 'stand' ? 0.05 : 0), 12, dt);
      leftLeg.rotation.z = THREE.MathUtils.damp(leftLeg.rotation.z, stance === 'stand' ? -0.055 : -0.04, 12, dt);
      rightLeg.rotation.z = THREE.MathUtils.damp(rightLeg.rotation.z, stance === 'stand' ? 0.055 : 0.04, 12, dt);
      leftKnee.rotation.x = THREE.MathUtils.damp(leftKnee.rotation.x, crouchKnee, 12, dt);
      rightKnee.rotation.x = THREE.MathUtils.damp(rightKnee.rotation.x, crouchKnee, 12, dt);
      leftAnkle.rotation.x = THREE.MathUtils.damp(leftAnkle.rotation.x, crouchAnkle, 12, dt);
      rightAnkle.rotation.x = THREE.MathUtils.damp(rightAnkle.rotation.x, crouchAnkle, 12, dt);
    }

    const recoilKick = Math.min(0.32, recoil * 0.85);
    const isPistol = currentWeaponId === 'g18' || currentWeaponId === 'desert';
    const isPan = currentWeaponId === 'pan';
    const bob = isMoving ? Math.sin(walkPhase * 2) * 0.014 : 0;

    // Head stabilizes forward against torso counter-twist & stride bob
    headPivot.rotation.x = stance === 'prone' ? -1.2 : Math.sin(time * 1.8) * 0.015 - (isMoving ? 0.05 : 0);
    headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, -torsoTwistY * 0.72, 12, dt);
    headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, -hipRollZ * 0.45, 12, dt);

    // Special iconic Free Fire pose when holding Gloo Wall grenade in right hand!
    if (glooInHand) {
      const swayG = isMoving ? sinP * 0.12 : Math.sin(time * 3.0) * 0.03;
      glooHandGroup.rotation.y = time * 1.4;
      rightArm.rotation.set(-0.98 + swayG, -0.22, 0.14);
      rightElbow.rotation.set(-0.95, 0.14, 0);
      leftArm.rotation.set(isMoving ? sinP * 0.42 - 0.15 : -0.35, 0.25, -0.14);
      leftElbow.rotation.set(isMoving ? -0.42 : -0.68, 0, 0);
      return;
    }

    // Target torso-space weapon pose + bent-elbow arm angles (authentic Free Fire holds!)
    let wx = 0.14;
    let wy = 1.2;
    let wz = 0.26;
    let wrx = -0.18;
    let wry = -0.58;
    let wrz = 0.14;

    if (reloading) {
      wx = 0.08;
      wy = 1.25;
      wz = 0.24;
      wrx = -0.16;
      wry = -0.45;
      wrz = -0.36;
      rightArm.rotation.set(0.06, -0.24, 0.08);
      rightElbow.rotation.set(-1.38, 0.16, 0);
      leftArm.rotation.set(-0.34 + Math.sin(time * 12) * 0.14, 0.52, -0.08);
      leftElbow.rotation.set(-1.12, 0.08, 0);
    } else if (aiming) {
      if (isPan) {
        wx = 0.22;
        wy = 1.24;
        wz = 0.28;
        wrx = 0.18 - recoilKick * 1.4;
        wry = -0.22;
        wrz = 0.22;
        rightArm.rotation.set(-0.28 - recoilKick * 0.8, -0.14, 0.1);
        rightElbow.rotation.set(-1.25, 0, 0);
        leftArm.rotation.set(-0.18, 0.18, -0.12);
        leftElbow.rotation.set(-0.55, 0, 0);
      } else if (isPistol) {
        wx = 0.08;
        wy = 1.38 - recoilKick * 0.02;
        wz = 0.42 - recoilKick * 0.045;
        wrx = -recoilKick * 0.45;
        wry = 0;
        wrz = 0;
        rightArm.rotation.set(-1.02 - recoilKick * 0.28, -0.24, 0.06);
        rightElbow.rotation.set(-0.52, 0.1, 0);
        leftArm.rotation.set(-0.96 - recoilKick * 0.2, 0.56, -0.1);
        leftElbow.rotation.set(-0.54, -0.1, 0);
      } else {
        // Two-handed level Free Fire ADS/firing rifle stance tucked into right shoulder!
        wx = 0.11;
        wy = 1.3 - recoilKick * 0.018;
        wz = 0.22 - recoilKick * 0.05;
        wrx = -recoilKick * 0.26;
        wry = 0;
        wrz = 0;
        rightArm.rotation.set(0.16 - recoilKick * 0.18, -0.26, 0.08);
        rightElbow.rotation.set(-1.62, 0.12, 0);
        leftArm.rotation.set(-0.88 - recoilKick * 0.12, 0.68, -0.12);
        leftElbow.rotation.set(-0.56, -0.12, 0);
      }
    } else if (speed < 0.4) {
      if (isPan) {
        wx = 0.26;
        wy = 1.1 + idleBreath;
        wz = 0.18;
        wrx = -0.18;
        wry = -0.24;
        wrz = -0.2;
        rightArm.rotation.set(0.08, -0.08, 0.12);
        rightElbow.rotation.set(-1.12, 0.08, 0);
        leftArm.rotation.set(-0.08, 0.06, -0.12);
        leftElbow.rotation.set(-0.28, 0, 0);
      } else if (isPistol) {
        wx = 0.22;
        wy = 1.2 + idleBreath;
        wz = 0.24;
        wrx = -0.22;
        wry = -0.2;
        wrz = 0.08;
        rightArm.rotation.set(0.08, -0.18, 0.08);
        rightElbow.rotation.set(-1.35, 0.1, 0);
        leftArm.rotation.set(-0.14, 0.12, -0.14);
        leftElbow.rotation.set(-0.42, 0, 0);
      } else {
        // Iconic Free Fire lobby/idle heroic rifle carry squarely gripped in both hands!
        wx = 0.06;
        wy = 1.22 + idleBreath;
        wz = 0.22;
        wrx = -0.16;
        wry = -0.68;
        wrz = 0.1;
        rightArm.rotation.set(0.12, -0.22, 0.06);
        rightElbow.rotation.set(-1.35, 0.16, 0);
        leftArm.rotation.set(-0.36, 0.52, -0.1);
        leftElbow.rotation.set(-1.05, 0.12, 0);
      }
    } else if (speed < 6.0) {
      if (isPan) {
        wx = 0.26;
        wy = 1.14 + bob;
        wz = 0.2;
        wrx = -0.12;
        wry = -0.2;
        wrz = -0.18;
        rightArm.rotation.set(0.04 + sinP * 0.1, -0.08, 0.12);
        rightElbow.rotation.set(-1.18, 0.08, 0);
        leftArm.rotation.set(-sinP * 0.42, 0.06, -0.12);
        leftElbow.rotation.set(-0.38 - Math.max(0, sinP) * 0.2, 0, 0);
      } else if (isPistol) {
        wx = 0.11;
        wy = 1.3 + bob;
        wz = 0.38;
        wrx = -0.06 + cosP * 0.025;
        wry = -0.08;
        wrz = 0.02;
        rightArm.rotation.set(-0.84 + cosP * 0.04, -0.2, 0.08);
        rightElbow.rotation.set(-0.68, 0.1, 0);
        leftArm.rotation.set(-0.76 + cosP * 0.04, 0.52, -0.1);
        leftElbow.rotation.set(-0.7, -0.1, 0);
      } else {
        // Tactical forward ready walk pose with both hands gripping rifle
        wx = 0.1 + cosP * 0.008;
        wy = 1.26 + bob;
        wz = 0.23;
        wrx = -0.08 + sinP * 0.018;
        wry = -0.24;
        wrz = 0.06;
        rightArm.rotation.set(0.14 + sinP * 0.035, -0.24, 0.08);
        rightElbow.rotation.set(-1.52, 0.14, 0);
        leftArm.rotation.set(-0.64 + sinP * 0.035, 0.62, -0.1);
        leftElbow.rotation.set(-0.82, -0.08, 0);
      }
    } else {
      // Dynamic Free Fire sprint carry tucked across chest with natural stride sway
      const sw = sinP * 0.03;
      if (isPan) {
        wx = 0.25;
        wy = 1.15 + bob;
        wz = 0.22;
        wrx = -0.2;
        wry = -0.24;
        wrz = -0.2;
        rightArm.rotation.set(0.02 + sw * 4.5, -0.1, 0.12);
        rightElbow.rotation.set(-1.24, 0.08, 0);
        leftArm.rotation.set(-0.25 - sinP * 0.55, 0.08, -0.12);
        leftElbow.rotation.set(-0.85 - Math.max(0, sinP) * 0.2, 0, 0);
      } else {
        wx = 0.06 + cosP * 0.016;
        wy = 1.22 + bob;
        wz = 0.22;
        wrx = -0.2 + sinP * 0.035;
        wry = -0.68 + cosP * 0.04;
        wrz = 0.16;
        rightArm.rotation.set(0.1 + sw * 3.0, -0.22, 0.08);
        rightElbow.rotation.set(-1.35, 0.16, 0);
        leftArm.rotation.set(-0.38 - sw * 3.5, 0.52, -0.1);
        leftElbow.rotation.set(-1.05, 0.12, 0);
      }
    }

    // Two-phase Free Fire draw-from-back animation:
    // 1) Reach behind shoulder/hip and grab the weapon off the holster
    // 2) Sweep cleanly around the right shoulder/side and lock firmly into both hands!
    if (equipAnimTimer > 0) {
      equipAnimTimer = Math.max(0, equipAnimTimer - dt);
      const t = 1 - equipAnimTimer / EQUIP_ANIM_DUR;
      const reachPhase = Math.sin(Math.min(1, t / 0.65) * Math.PI);
      const pullT = THREE.MathUtils.clamp((t - 0.24) / 0.76, 0, 1);
      // Smooth ease-out with subtle tactile lock-in overshoot at the end
      const easeOut = 1 - Math.pow(1 - pullT, 3);
      const settle = Math.sin(pullT * Math.PI) * 0.14;

      // Subtle torso twist right so the pull-from-back silhouette reads clearly from 3rd-person camera!
      bodyPivot.rotation.y -= reachPhase * (isPistol ? 0.14 : 0.24);

      if (isPistol) {
        // Right hip draw
        rightArm.rotation.x += reachPhase * 0.55;
        rightArm.rotation.z += reachPhase * 0.32;
        rightElbow.rotation.x -= reachPhase * 0.45;
        leftArm.rotation.x += (1 - easeOut) * 0.32;
        weaponMount.position.set(
          THREE.MathUtils.lerp(0.24, wx, easeOut) + settle * 0.45,
          THREE.MathUtils.lerp(0.96, wy, easeOut),
          THREE.MathUtils.lerp(-0.16, wz, easeOut)
        );
        weaponMount.rotation.set(
          THREE.MathUtils.lerp(1.35, wrx, easeOut),
          THREE.MathUtils.lerp(0.25, wry, easeOut),
          THREE.MathUtils.lerp(-0.25, wrz, easeOut)
        );
      } else if (isPan) {
        // Lower-back draw
        rightArm.rotation.x += reachPhase * 0.75;
        rightArm.rotation.z += reachPhase * 0.42;
        rightElbow.rotation.x -= reachPhase * 0.65;
        weaponMount.position.set(
          THREE.MathUtils.lerp(0.02, wx, easeOut) + settle * 0.9,
          THREE.MathUtils.lerp(0.9, wy, easeOut),
          THREE.MathUtils.lerp(-0.26, wz, easeOut)
        );
        weaponMount.rotation.set(
          THREE.MathUtils.lerp(0.2, wrx, easeOut),
          THREE.MathUtils.lerp(Math.PI, wry, easeOut),
          THREE.MathUtils.lerp(0.35, wrz, easeOut)
        );
      } else {
        // Iconic over-the-right-shoulder rifle/SMG/shotgun/sniper pull from dorsal holster!
        rightArm.rotation.x -= reachPhase * 1.45;
        rightArm.rotation.z += reachPhase * 0.46;
        rightElbow.rotation.x -= reachPhase * 0.85;
        leftArm.rotation.x += (1 - easeOut) * 0.42;
        leftElbow.rotation.x += (1 - easeOut) * 0.3;
        weaponMount.position.set(
          THREE.MathUtils.lerp(-0.08, wx, easeOut) + settle * 1.25,
          THREE.MathUtils.lerp(1.32, wy, easeOut) + settle * 0.85,
          THREE.MathUtils.lerp(-0.34, wz, easeOut)
        );
        weaponMount.rotation.set(
          THREE.MathUtils.lerp(1.15, wrx, easeOut),
          THREE.MathUtils.lerp(Math.PI * 0.55, wry, easeOut),
          THREE.MathUtils.lerp(1.05, wrz, easeOut)
        );
      }
      weaponMount.scale.setScalar(THREE.MathUtils.lerp(0.9, 1.0, easeOut));
    } else {
      weaponMount.position.set(wx, wy, wz);
      weaponMount.rotation.set(wrx, wry, wrz);
      weaponMount.scale.setScalar(1);
    }
  };

  const dispose = () => {
    shirtMat.dispose();
    undershirtMat.dispose();
    pantsMat.dispose();
    accentMat.dispose();
    skinMat.dispose();
    hairMat.dispose();
    visorMat.dispose();
    radioLedMat.dispose();
    bootMat.dispose();
    soleMat.dispose();
    gloveMat.dispose();
    vestMat.dispose();
    helmetMat.dispose();
    packMat.dispose();
    metalMat.dispose();
    faceDecalMat.dispose();
    auraRingMat.dispose();
    innerRingMat.dispose();
    auraColumnMat.dispose();
    shieldDomeMat.dispose();
    glooCoreMat.dispose();
    glooRingMat.dispose();
    lineGeo.dispose();
    thighGeo.dispose();
    calfGeo.dispose();
    torsoGeo.dispose();
    upperArmGeo.dispose();
    forearmGeo.dispose();
  };

  return {
    root,
    bodyPivot,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    vestGroup,
    helmetGroup,
    backpackGroup,
    parachuteGroup,
    muzzlePoint,
    shirtMat,
    undershirtMat,
    pantsMat,
    accentMat,
    skinMat,
    hairMat,
    visorMat,
    get currentWeaponId() {
      return currentWeaponId;
    },
    get currentWeaponSkinId() {
      return currentWeaponSkinId;
    },
    setSkin,
    setWeapon,
    setHolsteredWeapons,
    setWeaponSkin,
    setArmorVisual,
    setParachuteVisible,
    setGlooInHand,
    setSkillEffect,
    updateAnim,
    dispose,
  };
}

// ---- ULTRA-LIGHTWEIGHT SHARED BOT RIG (drops 29 bots from ~3,000 draw calls to ~450!) ----
interface BotSharedGeos {
  torso: THREE.BufferGeometry;
  pelvis: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  calf: THREE.BufferGeometry;
  boot: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  hair: THREE.BufferGeometry;
  visor: THREE.BufferGeometry;
  vest: THREE.BufferGeometry;
  helmet: THREE.BufferGeometry;
  pack: THREE.BufferGeometry;
  chuteCanopy: THREE.BufferGeometry;
  chuteLine: THREE.BufferGeometry;
  gunBody: THREE.BufferGeometry;
  gunBarrel: THREE.BufferGeometry;
  gunMag: THREE.BufferGeometry;
  gunPan: THREE.BufferGeometry;
}

let botGeosCache: BotSharedGeos | null = null;
function getBotGeos(): BotSharedGeos {
  if (botGeosCache) return botGeosCache;
  const torso = new THREE.CylinderGeometry(0.21, 0.165, 0.52, 8);
  torso.translate(0, 1.24, 0);
  const pelvis = new THREE.SphereGeometry(0.165, 8, 6);
  const thigh = new THREE.CylinderGeometry(0.088, 0.072, 0.42, 7);
  thigh.translate(0, -0.21, 0);
  const calf = new THREE.CylinderGeometry(0.068, 0.056, 0.42, 7);
  calf.translate(0, -0.21, 0);
  const boot = new THREE.BoxGeometry(0.13, 0.12, 0.25);
  boot.translate(0, -0.45, 0.045);
  const upperArm = new THREE.CylinderGeometry(0.064, 0.052, 0.26, 6);
  upperArm.translate(0, -0.13, 0);
  const forearm = new THREE.CylinderGeometry(0.05, 0.04, 0.26, 6);
  forearm.translate(0, -0.13, 0);
  const head = new THREE.SphereGeometry(0.132, 10, 8);
  const hair = new THREE.SphereGeometry(0.142, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const visor = new THREE.BoxGeometry(0.18, 0.045, 0.05);
  const vest = new THREE.CylinderGeometry(0.228, 0.195, 0.36, 8);
  const helmet = new THREE.SphereGeometry(0.158, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pack = new THREE.BoxGeometry(0.24, 0.32, 0.14);
  const chuteCanopy = new THREE.SphereGeometry(1.75, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.48);
  chuteCanopy.scale(1.4, 0.52, 0.92);
  const chuteLine = new THREE.CylinderGeometry(0.012, 0.012, 2.5, 4);
  const gunBody = new THREE.BoxGeometry(0.065, 0.09, 0.42);
  const gunBarrel = new THREE.CylinderGeometry(0.018, 0.02, 0.38, 6);
  gunBarrel.rotateX(Math.PI / 2);
  const gunMag = new THREE.BoxGeometry(0.048, 0.17, 0.065);
  const gunPan = new THREE.CylinderGeometry(0.16, 0.15, 0.04, 10);
  gunPan.rotateX(Math.PI / 2);
  botGeosCache = {
    torso, pelvis, thigh, calf, boot, upperArm, forearm, head, hair, visor,
    vest, helmet, pack, chuteCanopy, chuteLine, gunBody, gunBarrel, gunMag, gunPan,
  };
  return botGeosCache;
}

interface BotSkinMats {
  shirt: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  visor: THREE.MeshStandardMaterial;
}

interface BotCommonMats {
  boot: THREE.MeshStandardMaterial;
  vest: THREE.MeshStandardMaterial;
  helmet: THREE.MeshStandardMaterial;
  pack: THREE.MeshStandardMaterial;
  gunDark: THREE.MeshStandardMaterial;
  gunSteel: THREE.MeshStandardMaterial;
  chute: THREE.MeshStandardMaterial;
  chuteLine: THREE.MeshBasicMaterial;
}

let botCommonMatsCache: BotCommonMats | null = null;
function getBotCommonMats(): BotCommonMats {
  if (botCommonMatsCache) return botCommonMatsCache;
  botCommonMatsCache = {
    boot: new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.65, metalness: 0.1 }),
    vest: new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.62, metalness: 0.2 }),
    helmet: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.3 }),
    pack: new THREE.MeshStandardMaterial({ color: 0x262c35, roughness: 0.78, metalness: 0.1 }),
    gunDark: new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.48, metalness: 0.6 }),
    gunSteel: new THREE.MeshStandardMaterial({ color: 0x7c8594, roughness: 0.32, metalness: 0.8 }),
    chute: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72, side: THREE.DoubleSide }),
    chuteLine: new THREE.MeshBasicMaterial({ color: 0x1f2937 }),
  };
  return botCommonMatsCache;
}

const botSkinMatsCache = new Map<SkinId, BotSkinMats>();
function getBotSkinMats(skinId: SkinId): BotSkinMats {
  const existing = botSkinMatsCache.get(skinId);
  if (existing) return existing;
  const spec = SKINS[skinId];
  const m: BotSkinMats = {
    shirt: new THREE.MeshStandardMaterial({ color: spec.shirt, roughness: 0.74, metalness: 0.08 }),
    pants: new THREE.MeshStandardMaterial({ color: spec.pants, roughness: 0.82, metalness: 0.04 }),
    accent: new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.38, metalness: 0.45 }),
    skin: new THREE.MeshStandardMaterial({ color: spec.skinTone, roughness: 0.62, metalness: 0.02 }),
    hair: new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.72, metalness: 0.05 }),
    visor: new THREE.MeshStandardMaterial({ color: spec.visor, roughness: 0.15, metalness: 0.85 }),
  };
  botSkinMatsCache.set(skinId, m);
  return m;
}

export function createBotRig(skinId: SkinId, castShadows: boolean): CharacterRig {
  const geos = getBotGeos();
  const common = getBotCommonMats();
  const mats = getBotSkinMats(skinId);

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const pelvis = new THREE.Mesh(geos.pelvis, mats.pants);
  pelvis.scale.set(1.05, 0.72, 0.82);
  pelvis.position.y = 0.94;
  bodyPivot.add(pelvis);

  const torso = new THREE.Mesh(geos.torso, mats.shirt);
  torso.castShadow = castShadows;
  torso.receiveShadow = false;
  bodyPivot.add(torso);

  const vestGroup = new THREE.Group();
  const vShell = new THREE.Mesh(geos.vest, common.vest);
  vShell.position.y = 1.24;
  vestGroup.add(vShell);
  vestGroup.visible = false;
  bodyPivot.add(vestGroup);

  const backpackGroup = new THREE.Group();
  const packMesh = new THREE.Mesh(geos.pack, common.pack);
  packMesh.position.set(0, 1.26, -0.2);
  backpackGroup.add(packMesh);
  bodyPivot.add(backpackGroup);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.105, 0.92, 0);
    const thigh = new THREE.Mesh(geos.thigh, mats.pants);
    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    const calf = new THREE.Mesh(geos.calf, mats.pants);
    const boot = new THREE.Mesh(geos.boot, common.boot);
    knee.add(calf, boot);
    leg.add(thigh, knee);
    return { leg, knee };
  };
  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);
  bodyPivot.add(leftLegRig.leg, rightLegRig.leg);

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.54, 0);
  const head = new THREE.Mesh(geos.head, mats.skin);
  head.scale.set(0.92, 1.06, 0.98);
  head.position.y = 0.16;
  const hair = new THREE.Mesh(geos.hair, mats.hair);
  hair.position.set(0, 0.18, -0.015);
  const visor = new THREE.Mesh(geos.visor, mats.visor);
  visor.position.set(0, 0.175, 0.112);
  headPivot.add(head, hair, visor);

  const helmetGroup = new THREE.Group();
  const hDome = new THREE.Mesh(geos.helmet, common.helmet);
  hDome.position.set(0, 0.19, -0.01);
  helmetGroup.add(hDome);
  helmetGroup.visible = false;
  headPivot.add(helmetGroup);
  bodyPivot.add(headPivot);

  // Arms with bent elbows
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.245, 1.44, 0);
    const upper = new THREE.Mesh(geos.upperArm, mats.shirt);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    const fore = new THREE.Mesh(geos.forearm, mats.skin);
    elbow.add(fore);
    arm.add(upper, elbow);
    return { arm, elbow };
  };
  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);
  bodyPivot.add(leftArmRig.arm, rightArmRig.arm);

  // Compact weapon silhouette (3 meshes instead of 25!)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.14, 1.22, 0.28);
  bodyPivot.add(weaponMount);

  const gunGroup = new THREE.Group();
  const gunBody = new THREE.Mesh(geos.gunBody, common.gunDark);
  const gunBarrel = new THREE.Mesh(geos.gunBarrel, common.gunSteel);
  gunBarrel.position.set(0, 0.018, 0.34);
  const gunMag = new THREE.Mesh(geos.gunMag, mats.accent);
  gunMag.position.set(0, -0.1, 0.06);
  gunMag.rotation.x = 0.18;
  gunGroup.add(gunBody, gunBarrel, gunMag);
  weaponMount.add(gunGroup);

  const panMesh = new THREE.Mesh(geos.gunPan, common.gunDark);
  panMesh.position.set(0, 0.02, 0.2);
  panMesh.visible = false;
  weaponMount.add(panMesh);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, 0.56);
  weaponMount.add(muzzlePoint);

  // Parachute (shown only during landing)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 1.45, 0);
  const canopy = new THREE.Mesh(geos.chuteCanopy, common.chute);
  canopy.position.set(0, 2.35, 0);
  parachuteGroup.add(canopy);
  for (const s of [-1, 1]) {
    const line = new THREE.Mesh(geos.chuteLine, common.chuteLine);
    line.position.set(s * 0.85, 1.35, 0);
    line.rotation.z = -s * 0.38;
    parachuteGroup.add(line);
  }
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  let currentWeaponId: WeaponId = 'ak47';
  const currentWeaponSkinId: WeaponSkinId = 'padrao';
  let deathProgress = 0;

  const setWeapon = (weaponId: WeaponId) => {
    currentWeaponId = weaponId;
    const isPan = weaponId === 'pan';
    gunGroup.visible = !isPan;
    panMesh.visible = isPan;
    if (!isPan) {
      const isPistol = weaponId === 'g18' || weaponId === 'desert';
      gunGroup.scale.set(1, 1, isPistol ? 0.55 : weaponId === 'awm' ? 1.25 : 1.0);
    }
  };

  const setArmorVisual = (vestLevel: number, helmetLevel: number) => {
    vestGroup.visible = vestLevel > 0;
    helmetGroup.visible = helmetLevel > 0;
  };

  const updateAnim: CharacterRig['updateAnim'] = (p) => {
    if (!p.alive) {
      deathProgress = Math.min(1, deathProgress + p.dt * 3.8);
      bodyPivot.rotation.x = -deathProgress * (Math.PI / 2 - 0.08);
      bodyPivot.position.y = deathProgress * 0.14;
      return;
    }
    deathProgress = 0;
    bodyPivot.rotation.x = 0;
    const moving = p.speed > 0.35;
    const isPistol = currentWeaponId === 'g18' || currentWeaponId === 'desert';
    const isPan = currentWeaponId === 'pan';
    const sway = moving ? Math.sin(p.time * 11) : 0;

    if (p.parachuting) {
      bodyPivot.position.y = 0;
      leftLegRig.leg.rotation.x = 0.25;
      rightLegRig.leg.rotation.x = 0.12;
      leftArmRig.arm.rotation.set(-2.5, 0, -0.35);
      rightArmRig.arm.rotation.set(-2.5, 0, 0.35);
      leftArmRig.elbow.rotation.set(-0.2, 0, 0);
      rightArmRig.elbow.rotation.set(-0.2, 0, 0);
      weaponMount.visible = false;
      return;
    }
    if (p.skydiving) {
      bodyPivot.rotation.x = 1.25;
      bodyPivot.position.y = 0.5;
      leftLegRig.leg.rotation.x = 0.3;
      rightLegRig.leg.rotation.x = -0.1;
      leftArmRig.arm.rotation.set(-0.3, 0, -1.1);
      rightArmRig.arm.rotation.set(-0.3, 0, 1.1);
      weaponMount.visible = false;
      return;
    }

    weaponMount.visible = true;
    const isSprinting = p.speed > 5.8;
    const sinB = moving ? Math.sin(p.time * (isSprinting ? 12.2 : 9.4)) : 0;
    const cosB = moving ? Math.cos(p.time * (isSprinting ? 12.2 : 9.4)) : 0;
    bodyPivot.position.y = moving ? -Math.abs(sinB) * 0.032 + 0.022 : Math.sin(p.time * 2.2) * 0.01;
    bodyPivot.rotation.x = moving ? (isSprinting ? 0.14 : 0.065) : 0;
    bodyPivot.rotation.y = moving ? -sinB * 0.08 : 0;
    bodyPivot.rotation.z = moving ? -cosB * 0.025 : 0;
    leftLegRig.leg.rotation.x = moving ? -sinB * 0.62 : 0;
    rightLegRig.leg.rotation.x = moving ? sinB * 0.62 : 0;
    leftLegRig.knee.rotation.x = moving ? Math.max(0, cosB) * 0.72 + Math.max(0, -sinB) * 0.16 : 0.05;
    rightLegRig.knee.rotation.x = moving ? Math.max(0, -cosB) * 0.72 + Math.max(0, sinB) * 0.16 : 0.05;

    if (isPan) {
      weaponMount.position.set(0.28, 1.14, 0.24);
      weaponMount.rotation.set(-0.25, 0.2, -0.2);
      rightArmRig.arm.rotation.set(-0.85, 0, 0.18);
      rightArmRig.elbow.rotation.set(-0.45, 0, 0);
      leftArmRig.arm.rotation.set(moving ? -sinB * 0.45 : -0.1, 0, -0.18);
      leftArmRig.elbow.rotation.set(-0.28, 0, 0);
    } else if (isPistol) {
      const pitch = p.aiming ? -p.recoil * 0.12 : 0.08;
      weaponMount.position.set(0.16, p.aiming ? 1.38 : 1.24, 0.34);
      weaponMount.rotation.set(pitch, 0, 0);
      rightArmRig.arm.rotation.set(-1.3, 0.08, 0.12);
      rightArmRig.elbow.rotation.set(-0.3, 0, 0);
      leftArmRig.arm.rotation.set(-1.2, -0.25, -0.16);
      leftArmRig.elbow.rotation.set(-0.35, 0, 0);
    } else {
      const rKick = p.recoil * 0.08;
      weaponMount.position.set(0.13, p.aiming ? 1.36 : 1.23, (p.aiming ? 0.31 : 0.29) - rKick);
      weaponMount.rotation.set(p.aiming ? -p.recoil * 0.07 : 0.1, 0, 0);
      rightArmRig.arm.rotation.set(-0.85, -0.1, 0.24);
      rightArmRig.elbow.rotation.set(-0.98, 0, 0);
      leftArmRig.arm.rotation.set(-0.98, -0.45, -0.3);
      leftArmRig.elbow.rotation.set(-0.68, 0, 0);
    }
  };

  return {
    root,
    bodyPivot,
    headPivot,
    leftArm: leftArmRig.arm,
    rightArm: rightArmRig.arm,
    leftLeg: leftLegRig.leg,
    rightLeg: rightLegRig.leg,
    weaponMount,
    vestGroup,
    helmetGroup,
    backpackGroup,
    parachuteGroup,
    muzzlePoint,
    shirtMat: mats.shirt,
    undershirtMat: mats.shirt,
    pantsMat: mats.pants,
    accentMat: mats.accent,
    skinMat: mats.skin,
    hairMat: mats.hair,
    visorMat: mats.visor,
    get currentWeaponId() {
      return currentWeaponId;
    },
    get currentWeaponSkinId() {
      return currentWeaponSkinId;
    },
    setSkin: () => {},
    setWeapon,
    setHolsteredWeapons: () => {},
    setWeaponSkin: () => {},
    setArmorVisual,
    setParachuteVisible: (v) => {
      parachuteGroup.visible = v;
    },
    setGlooInHand: () => {},
    setSkillEffect: () => {},
    updateAnim,
    dispose: () => {},
  };
}


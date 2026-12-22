import * as THREE from 'three';
import { WEAPON_SKINS, type WeaponId, type WeaponSkinId } from './brTypes';
import { canvasToDataTexture } from './brTexUtil';

// ---- PROCEDURAL WEAPON MICRO-TEXTURES (Android WebGL2-safe DataTextures) ----
interface SharedWeaponTex {
  metalBump: THREE.Texture;
  polymerBump: THREE.Texture;
  woodMap: THREE.Texture;
  woodBump: THREE.Texture;
}

let sharedWepTex: SharedWeaponTex | null = null;

function getSharedWeaponTextures(): SharedWeaponTex {
  if (sharedWepTex) return sharedWepTex;

  // Brushed machined gunmetal directional bump map
  const mc = document.createElement('canvas');
  mc.width = 128;
  mc.height = 128;
  const mctx = mc.getContext('2d')!;
  mctx.fillStyle = '#808080';
  mctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const v = 114 + Math.floor(Math.sin(y * 1.7) * 10 + (Math.random() - 0.5) * 24);
    mctx.fillStyle = `rgb(${v},${v},${v})`;
    mctx.fillRect(0, y, 128, 1);
  }
  // Subtle micro-scratches
  mctx.strokeStyle = 'rgba(200,200,200,0.22)';
  mctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    mctx.beginPath();
    mctx.moveTo(x, y);
    mctx.lineTo(x + 12 + Math.random() * 24, y + (Math.random() - 0.5) * 4);
    mctx.stroke();
  }
  const metalBump = canvasToDataTexture(mc, false);
  metalBump.wrapS = metalBump.wrapT = THREE.RepeatWrapping;
  metalBump.repeat.set(2, 2);

  // Stippled matte tactical polymer bump map
  const pc = document.createElement('canvas');
  pc.width = 64;
  pc.height = 64;
  const pctx = pc.getContext('2d')!;
  pctx.fillStyle = '#808080';
  pctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 900; i++) {
    const v = 96 + Math.floor(Math.random() * 64);
    pctx.fillStyle = `rgb(${v},${v},${v})`;
    pctx.fillRect(Math.random() * 64, Math.random() * 64, 1.5, 1.5);
  }
  const polymerBump = canvasToDataTexture(pc, false);
  polymerBump.wrapS = polymerBump.wrapT = THREE.RepeatWrapping;
  polymerBump.repeat.set(4, 4);

  // Rich walnut / laminate wood grain map & bump
  const wc = document.createElement('canvas');
  wc.width = 128;
  wc.height = 128;
  const wctx = wc.getContext('2d')!;
  const wbc = document.createElement('canvas');
  wbc.width = 128;
  wbc.height = 128;
  const wbctx = wbc.getContext('2d')!;
  wctx.fillStyle = '#6f3b1e';
  wctx.fillRect(0, 0, 128, 128);
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    const wave = Math.sin(y * 0.28) * 14 + Math.cos(y * 0.11) * 8;
    const tone = Math.max(40, Math.min(180, Math.floor(110 + wave + (Math.random() - 0.5) * 18)));
    wctx.strokeStyle = `rgb(${Math.min(220, tone + 20)}, ${Math.floor(tone * 0.55)}, ${Math.floor(tone * 0.28)})`;
    wctx.lineWidth = 2;
    wctx.beginPath();
    wctx.moveTo(0, y);
    wctx.bezierCurveTo(42, y + Math.sin(y * 0.1) * 6, 86, y - Math.cos(y * 0.12) * 5, 128, y + Math.sin(y * 0.08) * 4);
    wctx.stroke();

    const bv = Math.max(60, Math.min(196, Math.floor(128 + wave * 2)));
    wbctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    wbctx.lineWidth = 2;
    wbctx.beginPath();
    wbctx.moveTo(0, y);
    wbctx.lineTo(128, y);
    wbctx.stroke();
  }
  const woodMap = canvasToDataTexture(wc, true);
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  const woodBump = canvasToDataTexture(wbc, false);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;

  sharedWepTex = { metalBump, polymerBump, woodMap, woodBump };
  return sharedWepTex;
}

// ---- PROCEDURAL WEAPON SKIN TEXTURES (cached once per skin) ----
const weaponSkinTexCache = new Map<WeaponSkinId, { map: THREE.Texture; bump: THREE.Texture }>();

function getWeaponSkinTextures(skinId: WeaponSkinId): { map: THREE.Texture; bump: THREE.Texture } | null {
  if (skinId === 'padrao') return null;
  const cached = weaponSkinTexCache.get(skinId);
  if (cached) return cached;

  const spec = WEAPON_SKINS[skinId];
  const mc = document.createElement('canvas');
  mc.width = 128;
  mc.height = 128;
  const mctx = mc.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = 128;
  bc.height = 128;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  const c1 = `#${spec.primaryHex.toString(16).padStart(6, '0')}`;
  const c2 = `#${spec.secondaryHex.toString(16).padStart(6, '0')}`;
  const c3 = `#${spec.accentHex.toString(16).padStart(6, '0')}`;

  if (spec.pattern === 'carbon') {
    mctx.fillStyle = c1;
    mctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        const alt = ((x + y) / 8) % 2 === 0;
        mctx.fillStyle = alt ? '#3a424f' : '#1b1f27';
        mctx.fillRect(x, y, 7, 7);
        bctx.fillStyle = alt ? '#9c9c9c' : '#646464';
        bctx.fillRect(x, y, 7, 7);
      }
    }
    mctx.strokeStyle = c3;
    mctx.lineWidth = 3;
    mctx.beginPath();
    mctx.moveTo(0, 108);
    mctx.lineTo(128, 20);
    mctx.stroke();
  } else if (spec.pattern === 'gold') {
    const grad = mctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#b45309');
    grad.addColorStop(0.5, c1);
    grad.addColorStop(1, c3);
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 128);
    mctx.strokeStyle = 'rgba(255,255,255,0.45)';
    mctx.lineWidth = 2;
    for (let i = -128; i < 256; i += 24) {
      mctx.beginPath();
      mctx.moveTo(i, 0);
      mctx.lineTo(i + 80, 128);
      mctx.stroke();
      bctx.strokeStyle = '#a8a8a8';
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(i, 0);
      bctx.lineTo(i + 80, 128);
      bctx.stroke();
    }
  } else if (spec.pattern === 'scales') {
    mctx.fillStyle = '#141115';
    mctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 144; y += 14) {
      const off = ((y / 14) % 2) * 9;
      for (let x = -16; x < 144; x += 18) {
        const cx = x + off;
        const grad = mctx.createRadialGradient(cx - 2, y - 3, 1, cx, y, 9.5);
        grad.addColorStop(0, '#dc2626');
        grad.addColorStop(0.65, c1);
        grad.addColorStop(1, '#260707');
        mctx.fillStyle = grad;
        mctx.beginPath();
        mctx.arc(cx, y, 9, 0, Math.PI * 2);
        mctx.fill();
        mctx.strokeStyle = c3;
        mctx.lineWidth = 1.2;
        mctx.stroke();
        bctx.fillStyle = '#b4b4b4';
        bctx.beginPath();
        bctx.arc(cx, y, 8, 0, Math.PI * 2);
        bctx.fill();
      }
    }
  } else if (spec.pattern === 'ice') {
    const grad = mctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, c2);
    grad.addColorStop(0.55, c3);
    grad.addColorStop(1, c1);
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 128);
    mctx.strokeStyle = 'rgba(255,255,255,0.75)';
    mctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const x = (i * 37) % 128;
      const y = (i * 59) % 128;
      mctx.beginPath();
      mctx.moveTo(x, y);
      mctx.lineTo(x + 26, y + 18);
      mctx.lineTo(x + 8, y + 34);
      mctx.closePath();
      mctx.stroke();
      bctx.fillStyle = i % 2 === 0 ? '#b2b2b2' : '#6e6e6e';
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + 26, y + 18);
      bctx.lineTo(x + 8, y + 34);
      bctx.closePath();
      bctx.fill();
    }
  } else if (spec.pattern === 'neon') {
    mctx.fillStyle = c1;
    mctx.fillRect(0, 0, 128, 128);
    mctx.strokeStyle = c2;
    mctx.lineWidth = 4;
    for (let i = 0; i < 128; i += 28) {
      mctx.beginPath();
      mctx.moveTo(0, i);
      mctx.lineTo(48, i);
      mctx.lineTo(68, i + 14);
      mctx.lineTo(128, i + 14);
      mctx.stroke();
      bctx.strokeStyle = '#c4c4c4';
      bctx.lineWidth = 4;
      bctx.beginPath();
      bctx.moveTo(0, i);
      bctx.lineTo(48, i);
      bctx.lineTo(68, i + 14);
      bctx.lineTo(128, i + 14);
      bctx.stroke();
    }
    mctx.strokeStyle = c3;
    mctx.lineWidth = 1.6;
    mctx.strokeRect(10, 10, 108, 108);
  } else {
    const grad = mctx.createLinearGradient(0, 128, 128, 0);
    grad.addColorStop(0, c2);
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1, c3);
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 18; i++) {
      const x = (i * 29) % 128;
      const y = (i * 43) % 128;
      mctx.fillStyle = i % 2 === 0 ? 'rgba(232,121,249,0.55)' : 'rgba(15,23,42,0.45)';
      mctx.beginPath();
      mctx.ellipse(x, y, 22, 8, -0.6, 0, Math.PI * 2);
      mctx.fill();
      bctx.fillStyle = '#9a9a9a';
      bctx.beginPath();
      bctx.ellipse(x, y, 22, 8, -0.6, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const map = canvasToDataTexture(mc, true);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.5);
  const bump = canvasToDataTexture(bc, false);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(1.5, 1.5);
  const bundle = { map, bump };
  weaponSkinTexCache.set(skinId, bundle);
  return bundle;
}

// ---- SCULPTING GEOMETRY HELPERS (zero blocky cubes!) ----

/**
 * Extrudes a 2D side silhouette (x = +Z forward along barrel, y = +Y upward)
 * along X centered at 0 with rounded bevels for sculpted real-world firearms.
 */
function sideExtrude(
  shape: THREE.Shape,
  width: number,
  bevelSize = 0.008,
  bevelThickness = 0.009,
  bevelSegments = 2,
  curveSegments = 10
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevelSize > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments,
  });
  // Center extrusion depth on X=0, then rotate so shape X -> +Z (forward)
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  // Normalize UVs so procedural wood grain & skin patterns tile crisply instead of stretching flat
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 3.8, uv.getY(i) * 3.8);
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth turned rotational solid (barrels, flash hiders, scopes, tubes)
 * oriented along +Z (y coordinate of Vector2 becomes Z position).
 */
function latheAlongZ(pts: Array<[number, number]>, segments = 16): THREE.BufferGeometry {
  const v2 = pts.map(([r, z]) => new THREE.Vector2(Math.max(0.0005, r), z));
  const geo = new THREE.LatheGeometry(v2, segments);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** Creates a smooth curved tubular component (trigger guards, wire stocks, levers). */
function tubeFromPts(
  pts: Array<[number, number, number]>,
  radius: number,
  tubularSegments = 14,
  radialSegments = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

/** Builds a clean tapered beveled polygon helper from [z, y] pairs. */
function polyShape(pts: Array<[number, number]>): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    s.lineTo(pts[i][0], pts[i][1]);
  }
  s.closePath();
  return s;
}

/** Adds machined picatinny rail teeth along top of a receiver. */
function addPicatinnyRail(
  g: THREE.Group,
  mat: THREE.Material,
  y: number,
  zStart: number,
  zEnd: number,
  width: number,
  teethCount: number
) {
  const len = zEnd - zStart;
  const base = new THREE.Mesh(
    sideExtrude(
      polyShape([
        [zStart, y - 0.005],
        [zEnd, y - 0.005],
        [zEnd - 0.006, y + 0.006],
        [zStart + 0.006, y + 0.006],
      ]),
      width,
      0.003,
      0.003,
      1,
      2
    ),
    mat
  );
  g.add(base);
  const step = len / teethCount;
  const lugGeo = new THREE.CylinderGeometry(width * 0.56, width * 0.56, step * 0.52, 6);
  lugGeo.rotateX(Math.PI / 2);
  lugGeo.scale(1, 0.34, 1);
  for (let i = 0; i < teethCount; i++) {
    const lug = new THREE.Mesh(lugGeo, mat);
    lug.position.set(0, y + 0.008, zStart + step * (i + 0.5));
    g.add(lug);
  }
}

/** Adds a realistic curved pistol grip angled comfortably backward. */
function makePistolGrip(mat: THREE.Material, width = 0.032): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-0.075, -0.025);
  s.quadraticCurveTo(-0.105, -0.075, -0.132, -0.142);
  s.quadraticCurveTo(-0.136, -0.156, -0.118, -0.156);
  s.lineTo(-0.082, -0.152);
  s.quadraticCurveTo(-0.068, -0.12, -0.056, -0.09);
  s.quadraticCurveTo(-0.044, -0.065, -0.035, -0.026);
  s.closePath();
  return new THREE.Mesh(sideExtrude(s, width, 0.006, 0.007, 2, 10), mat);
}

/** Adds a curved trigger guard loop + curved trigger blade. */
function addTriggerGroup(g: THREE.Group, metalMat: THREE.Material, zCenter = 0.015, yTop = -0.022) {
  const guard = new THREE.Mesh(
    tubeFromPts(
      [
        [0, yTop, zCenter - 0.058],
        [0, yTop - 0.042, zCenter - 0.048],
        [0, yTop - 0.048, zCenter],
        [0, yTop - 0.04, zCenter + 0.042],
        [0, yTop, zCenter + 0.052],
      ],
      0.0045,
      12,
      6
    ),
    metalMat
  );
  const trigger = new THREE.Mesh(
    tubeFromPts(
      [
        [0, yTop - 0.004, zCenter - 0.006],
        [0, yTop - 0.022, zCenter - 0.016],
        [0, yTop - 0.036, zCenter - 0.008],
      ],
      0.0038,
      6,
      6
    ),
    metalMat
  );
  g.add(guard, trigger);
}

/** Adds a detailed curved optical scope (2X tactical or 4X sniper) with lenses & rings. */
function addTacticalScope(
  g: THREE.Group,
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  lensMat: THREE.Material,
  y: number,
  zCenter: number,
  length: number,
  bellRadius: number
) {
  const half = length * 0.5;
  const scopeGeo = latheAlongZ(
    [
      [0.018, -half],
      [0.024, -half + 0.01],
      [0.024, -half + length * 0.24],
      [0.017, -half + length * 0.34],
      [0.017, half - length * 0.36],
      [bellRadius * 0.85, half - length * 0.2],
      [bellRadius, half - length * 0.04],
      [bellRadius * 1.04, half],
      [bellRadius * 0.86, half + 0.004],
    ],
    18
  );
  const scopeMesh = new THREE.Mesh(scopeGeo, bodyMat);
  scopeMesh.position.set(0, y, zCenter);
  g.add(scopeMesh);

  // Sapphire/emerald front & rear coated glass lenses
  const fLens = new THREE.Mesh(new THREE.SphereGeometry(bellRadius * 0.86, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), lensMat);
  fLens.rotation.x = Math.PI / 2;
  fLens.scale.set(1, 0.35, 1);
  fLens.position.set(0, y, zCenter + half - 0.003);
  const rLens = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), lensMat);
  rLens.rotation.y = Math.PI;
  rLens.position.set(0, y, zCenter - half + 0.001);
  g.add(fLens, rLens);

  // Elevation & windage adjustment turrets
  const topTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.022, 10), accentMat);
  topTurret.position.set(0, y + 0.022, zCenter - 0.006);
  const sideTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.011, 0.02, 10), accentMat);
  sideTurret.rotation.z = Math.PI / 2;
  sideTurret.position.set(0.021, y, zCenter - 0.006);
  g.add(topTurret, sideTurret);

  // Twin CNC scope rings clamped to rail
  for (const rz of [zCenter - length * 0.22, zCenter + length * 0.16]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0065, 8, 16), accentMat);
    ring.position.set(0, y, rz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.032, 8), bodyMat);
    stem.position.set(0, y - 0.026, rz);
    g.add(ring, stem);
  }
}

export function buildWeaponModel(weaponId: WeaponId, weaponSkinId: WeaponSkinId = 'padrao'): THREE.Group {
  const g = new THREE.Group();
  const ws = WEAPON_SKINS[weaponSkinId] ?? WEAPON_SKINS.padrao;
  const skinTex = getWeaponSkinTextures(weaponSkinId);
  const tex = getSharedWeaponTextures();
  const isCustom = weaponSkinId !== 'padrao';

  // Rich PBR material palette (Free Fire-style contrast: dark machined steel, bright chrome bolts, matte rubber grips, painted skin chassis)
  const darkMetal = isCustom
    ? new THREE.MeshStandardMaterial({
        color: 0xe6e6e6,
        map: skinTex?.map,
        bumpMap: skinTex?.bump,
        bumpScale: 0.022,
        roughness: Math.max(0.22, ws.roughness),
        metalness: Math.max(0.65, ws.metalness),
        emissive: ws.emissiveHex,
        emissiveIntensity: Math.min(0.08, ws.emissiveIntensity * 0.25),
      })
    : new THREE.MeshStandardMaterial({
        color: 0x1e2228,
        bumpMap: tex.metalBump,
        bumpScale: 0.012,
        roughness: 0.28,
        metalness: 0.86,
      });

  const gunMetal = isCustom
    ? new THREE.MeshStandardMaterial({
        color: 0x262c36,
        bumpMap: tex.metalBump,
        bumpScale: 0.012,
        roughness: 0.26,
        metalness: 0.9,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x4b5563,
        bumpMap: tex.metalBump,
        bumpScale: 0.01,
        roughness: 0.24,
        metalness: 0.9,
      });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    bumpMap: tex.metalBump,
    bumpScale: 0.006,
    roughness: 0.14,
    metalness: 0.96,
  });

  const polymer = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    bumpMap: tex.polymerBump,
    bumpScale: 0.018,
    roughness: 0.68,
    metalness: 0.08,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x111317,
    bumpMap: tex.polymerBump,
    bumpScale: 0.024,
    roughness: 0.9,
    metalness: 0.02,
  });

  const wood = isCustom
    ? new THREE.MeshStandardMaterial({
        color: ws.secondaryHex,
        bumpMap: tex.metalBump,
        bumpScale: 0.014,
        roughness: Math.max(0.26, ws.roughness + 0.04),
        metalness: 0.62,
        emissive: ws.emissiveHex,
        emissiveIntensity: Math.min(0.05, ws.emissiveIntensity * 0.16),
      })
    : new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.woodMap,
        bumpMap: tex.woodBump,
        bumpScale: 0.018,
        roughness: 0.56,
        metalness: 0.05,
      });

  const tan = isCustom
    ? darkMetal
    : new THREE.MeshStandardMaterial({
        color: 0xc29e67,
        bumpMap: tex.polymerBump,
        bumpScale: 0.012,
        roughness: 0.52,
        metalness: 0.18,
      });

  const gold = isCustom
    ? new THREE.MeshStandardMaterial({
        color: ws.accentHex,
        bumpMap: tex.metalBump,
        bumpScale: 0.008,
        roughness: 0.22,
        metalness: 0.9,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xdca029,
        bumpMap: tex.metalBump,
        bumpScale: 0.006,
        roughness: 0.2,
        metalness: 0.92,
      });

  const odGreen = isCustom
    ? darkMetal
    : new THREE.MeshStandardMaterial({
        color: 0x3b633d,
        bumpMap: tex.polymerBump,
        bumpScale: 0.014,
        roughness: 0.5,
        metalness: 0.22,
      });

  const opticLens = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.05,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  if (weaponId === 'ak47') {
    // Sculpted stamped receiver with rounded dust cover
    const recvShape = new THREE.Shape();
    recvShape.moveTo(-0.21, -0.032);
    recvShape.lineTo(0.145, -0.032);
    recvShape.lineTo(0.16, 0.032);
    recvShape.lineTo(0.06, 0.048);
    recvShape.quadraticCurveTo(-0.08, 0.06, -0.205, 0.04);
    recvShape.quadraticCurveTo(-0.22, 0.01, -0.21, -0.032);
    const receiver = new THREE.Mesh(sideExtrude(recvShape, 0.046, 0.009, 0.01, 2, 10), darkMetal);
    // True rounded cylindrical AK stamped-steel dust cover arching over the top receiver
    const dustCoverGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.29, 14, 1, false, -Math.PI / 2, Math.PI);
    dustCoverGeo.rotateX(-Math.PI / 2);
    const dustCover = new THREE.Mesh(dustCoverGeo, gunMetal);
    dustCover.position.set(0, 0.038, -0.05);
    g.add(receiver, dustCover);

    // Classic sloped wooden AK buttstock with curved comb & rubber buttpad
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.205, 0.025);
    stockShape.lineTo(-0.47, 0.005);
    stockShape.quadraticCurveTo(-0.5, -0.005, -0.495, -0.095);
    stockShape.lineTo(-0.465, -0.105);
    stockShape.quadraticCurveTo(-0.32, -0.06, -0.205, -0.028);
    stockShape.closePath();
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.036, 0.009, 0.01, 3, 10), wood);
    const buttpad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.496, 0.004],
          [-0.514, 0.002],
          [-0.51, -0.104],
          [-0.49, -0.098],
        ]),
        0.038,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(stock, buttpad);

    // Contoured laminated wood handguard (lower + rounded upper gas cover)
    const lowerHg = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.14, -0.034],
          [0.335, -0.026],
          [0.352, 0.012],
          [0.14, 0.015],
        ]),
        0.042,
        0.008,
        0.009,
        2,
        6
      ),
      wood
    );
    const upperHg = new THREE.Mesh(
      latheAlongZ(
        [
          [0.021, 0.145],
          [0.026, 0.175],
          [0.026, 0.305],
          [0.02, 0.325],
        ],
        12
      ),
      wood
    );
    upperHg.position.set(0, 0.038, 0);
    g.add(lowerHg, upperHg);

    // Machined barrel, upper gas tube, gas block & slanted AK muzzle brake
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.016, 0.14],
          [0.015, 0.35],
          [0.012, 0.36],
          [0.012, 0.6],
          [0.016, 0.605],
          [0.015, 0.66],
          [0.008, 0.662],
        ],
        16
      ),
      gunMetal
    );
    barrel.position.set(0, 0.012, 0);
    const gasBlock = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.33, 0.004],
          [0.39, 0.004],
          [0.368, 0.056],
          [0.33, 0.056],
        ]),
        0.022,
        0.004,
        0.004,
        2,
        4
      ),
      darkMetal
    );
    // Iconic A-frame front sight post
    const frontSight = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.54, 0.006],
          [0.585, 0.006],
          [0.575, 0.072],
          [0.558, 0.072],
        ]),
        0.016,
        0.003,
        0.003,
        2,
        4
      ),
      darkMetal
    );
    // Cleaning rod under barrel
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.25, 8), chrome);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, -0.012, 0.44);
    // Right-side bolt carrier & curved charging handle
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 10), chrome);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0.026, 0.028, 0.01);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.024, 4, 6), chrome);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.044, 0.028, 0.04);
    g.add(barrel, gasBlock, frontSight, rod, bolt, handle);

    // Iconic curved AK-47 banana magazine
    const magShape = new THREE.Shape();
    magShape.moveTo(0.055, -0.028);
    magShape.quadraticCurveTo(0.095, -0.115, 0.168, -0.225);
    magShape.lineTo(0.225, -0.205);
    magShape.quadraticCurveTo(0.155, -0.105, 0.125, -0.028);
    magShape.closePath();
    const mag = new THREE.Mesh(sideExtrude(magShape, 0.032, 0.006, 0.007, 2, 12), wood);
    const magBase = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.163, -0.224],
          [0.228, -0.203],
          [0.232, -0.214],
          [0.167, -0.235],
        ]),
        0.034,
        0.004,
        0.004,
        2,
        4
      ),
      gunMetal
    );
    g.add(mag, magBase);

    g.add(makePistolGrip(polymer, 0.032));
    addTriggerGroup(g, gunMetal, -0.005, -0.024);
    addPicatinnyRail(g, gunMetal, 0.056, -0.14, 0.08, 0.028, 5);
  } else if (weaponId === 'm4a1') {
    // Sleek sculpted AR-15 upper & lower receiver
    const recv = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.19, -0.028],
          [0.14, -0.028],
          [0.165, -0.006],
          [0.165, 0.046],
          [-0.195, 0.046],
        ]),
        0.044,
        0.009,
        0.009,
        2,
        6
      ),
      darkMetal
    );
    g.add(recv);

    // Cylindrical ventilated rail handguard with machined cooling rings
    const hgGeo = latheAlongZ(
      [
        [0.033, 0.155],
        [0.036, 0.168],
        [0.032, 0.18],
        [0.036, 0.195],
        [0.032, 0.21],
        [0.036, 0.225],
        [0.032, 0.24],
        [0.036, 0.255],
        [0.032, 0.27],
        [0.036, 0.285],
        [0.032, 0.3],
        [0.036, 0.315],
        [0.031, 0.35],
        [0.024, 0.356],
      ],
      16
    );
    const handguard = new THREE.Mesh(hgGeo, darkMetal);
    handguard.position.set(0, 0.014, 0);
    g.add(handguard);

    // Buffer tube + sleek crane collapsible buttstock
    const bufferTube = new THREE.Mesh(
      latheAlongZ(
        [
          [0.02, -0.18],
          [0.02, -0.44],
        ],
        14
      ),
      gunMetal
    );
    bufferTube.position.set(0, 0.016, 0);
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.27, 0.036);
    stockShape.lineTo(-0.465, 0.038);
    stockShape.quadraticCurveTo(-0.485, 0.02, -0.48, -0.095);
    stockShape.lineTo(-0.445, -0.105);
    stockShape.quadraticCurveTo(-0.34, -0.04, -0.27, 0.0);
    stockShape.closePath();
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.04, 0.008, 0.009, 2, 8), polymer);
    const stockPad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.48, 0.036],
          [-0.498, 0.032],
          [-0.495, -0.102],
          [-0.475, -0.098],
        ]),
        0.042,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(bufferTube, stock, stockPad);

    // Stepped precision barrel + birdcage flash hider + triangle gas block
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.013, 0.34],
          [0.013, 0.56],
          [0.017, 0.57],
          [0.016, 0.645],
          [0.011, 0.65],
        ],
        16
      ),
      gunMetal
    );
    barrel.position.set(0, 0.014, 0);
    const frontSight = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.37, 0.006],
          [0.42, 0.006],
          [0.4, 0.08],
          [0.382, 0.08],
        ]),
        0.015,
        0.003,
        0.003,
        2,
        4
      ),
      darkMetal
    );
    g.add(barrel, frontSight);

    // Curved gold-trimmed STANAG magazine
    const magShape = new THREE.Shape();
    magShape.moveTo(0.055, -0.025);
    magShape.quadraticCurveTo(0.072, -0.115, 0.112, -0.195);
    magShape.lineTo(0.165, -0.185);
    magShape.quadraticCurveTo(0.132, -0.105, 0.12, -0.025);
    magShape.closePath();
    const mag = new THREE.Mesh(sideExtrude(magShape, 0.028, 0.005, 0.006, 2, 10), gold);
    g.add(mag);

    addPicatinnyRail(g, darkMetal, 0.052, -0.18, 0.33, 0.028, 12);
    addTacticalScope(g, gunMetal, darkMetal, opticLens, 0.098, 0.0, 0.175, 0.025);
    g.add(makePistolGrip(polymer, 0.03));
    addTriggerGroup(g, darkMetal, -0.002, -0.022);
  } else if (weaponId === 'scar') {
    // Chunky sculpted FN SCAR upper receiver in FDE coyote tan
    const upper = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.18, -0.01],
          [0.29, -0.01],
          [0.32, 0.012],
          [0.31, 0.052],
          [-0.185, 0.056],
        ]),
        0.052,
        0.01,
        0.01,
        2,
        6
      ),
      tan
    );
    const lower = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.175, -0.036],
          [0.14, -0.036],
          [0.165, -0.008],
          [-0.175, -0.008],
        ]),
        0.044,
        0.007,
        0.007,
        2,
        6
      ),
      darkMetal
    );
    g.add(upper, lower);

    // Iconic contoured SCAR adjustable buttstock with raised cheek rest
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.18, 0.05);
    stockShape.lineTo(-0.46, 0.046);
    stockShape.quadraticCurveTo(-0.49, 0.03, -0.485, -0.095);
    stockShape.lineTo(-0.43, -0.105);
    stockShape.quadraticCurveTo(-0.34, -0.068, -0.18, -0.018);
    stockShape.closePath();
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.046, 0.01, 0.01, 3, 10), tan);
    const cheek = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.24, 0.045],
          [-0.41, 0.046],
          [-0.39, 0.07],
          [-0.25, 0.068],
        ]),
        0.038,
        0.008,
        0.008,
        2,
        6
      ),
      rubber
    );
    const pad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.482, 0.044],
          [-0.502, 0.038],
          [-0.498, -0.1],
          [-0.476, -0.096],
        ]),
        0.048,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(stock, cheek, pad);

    // Side charging handle, heavy barrel, gas regulator & muzzle brake
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.017, 0.3],
          [0.016, 0.56],
          [0.02, 0.57],
          [0.02, 0.635],
          [0.012, 0.64],
        ],
        16
      ),
      gunMetal
    );
    barrel.position.set(0, 0.015, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.036, 8), darkMetal);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.044, 0.028, 0.14);
    const frontPost = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.34, 0.02],
          [0.378, 0.02],
          [0.365, 0.076],
          [0.348, 0.076],
        ]),
        0.016,
        0.003,
        0.003,
        2,
        4
      ),
      darkMetal
    );
    g.add(barrel, handle, frontPost);

    // Curved gold magazine
    const magShape = new THREE.Shape();
    magShape.moveTo(0.06, -0.032);
    magShape.quadraticCurveTo(0.078, -0.118, 0.118, -0.195);
    magShape.lineTo(0.172, -0.186);
    magShape.quadraticCurveTo(0.138, -0.108, 0.125, -0.032);
    magShape.closePath();
    g.add(new THREE.Mesh(sideExtrude(magShape, 0.03, 0.005, 0.006, 2, 10), gold));

    addPicatinnyRail(g, darkMetal, 0.058, -0.17, 0.29, 0.03, 12);
    addTacticalScope(g, darkMetal, gold, opticLens, 0.098, 0.02, 0.165, 0.024);
    g.add(makePistolGrip(polymer, 0.032));
    addTriggerGroup(g, darkMetal, -0.004, -0.03);
  } else if (weaponId === 'xm8') {
    // Organic sculpted futuristic XM8 body sweeping smoothly into the iconic arched carry handle!
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.22, -0.03);
    bodyShape.lineTo(0.13, -0.032);
    bodyShape.quadraticCurveTo(0.28, -0.022, 0.36, -0.002);
    bodyShape.quadraticCurveTo(0.39, 0.018, 0.36, 0.044);
    bodyShape.lineTo(0.19, 0.052);
    // Iconic arched carry-handle spine
    bodyShape.quadraticCurveTo(0.13, 0.118, 0.02, 0.118);
    bodyShape.quadraticCurveTo(-0.11, 0.116, -0.175, 0.052);
    bodyShape.lineTo(-0.22, 0.042);
    bodyShape.closePath();

    // Real hollow cutout under the arched carry handle!
    const archHole = new THREE.Path();
    archHole.moveTo(-0.12, 0.046);
    archHole.lineTo(0.14, 0.046);
    archHole.quadraticCurveTo(0.095, 0.088, 0.01, 0.088);
    archHole.quadraticCurveTo(-0.08, 0.086, -0.12, 0.046);
    bodyShape.holes.push(archHole);

    const xm8Body = new THREE.Mesh(sideExtrude(bodyShape, 0.048, 0.011, 0.012, 3, 14), odGreen);
    g.add(xm8Body);

    // Sculpted dark polymer lower trim & handguard vents
    const foreSculpt = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.14, -0.036],
          [0.32, -0.022],
          [0.355, 0.016],
          [0.14, 0.022],
        ]),
        0.052,
        0.008,
        0.008,
        2,
        8
      ),
      darkMetal
    );
    g.add(foreSculpt);

    // Curved adjustable XM8 stock
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.21, 0.04);
    stockShape.quadraticCurveTo(-0.34, 0.048, -0.45, 0.036);
    stockShape.quadraticCurveTo(-0.478, 0.018, -0.472, -0.09);
    stockShape.lineTo(-0.43, -0.096);
    stockShape.quadraticCurveTo(-0.35, -0.04, -0.21, -0.024);
    stockShape.closePath();
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.038, 0.009, 0.01, 3, 10), darkMetal);
    const pad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.47, 0.034],
          [-0.49, 0.028],
          [-0.486, -0.096],
          [-0.464, -0.092],
        ]),
        0.04,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(stock, pad);

    // Integrated streamlined 2X optic pod on top of carry-handle arch
    const opticPod = new THREE.Mesh(
      latheAlongZ(
        [
          [0.02, -0.075],
          [0.028, -0.06],
          [0.029, 0.08],
          [0.026, 0.11],
          [0.02, 0.114],
        ],
        16
      ),
      gunMetal
    );
    opticPod.position.set(0, 0.114, 0.02);
    const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.022, 14), opticLens);
    lensF.position.set(0, 0.114, 0.132);
    const lensR = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), opticLens);
    lensR.rotation.y = Math.PI;
    lensR.position.set(0, 0.114, -0.056);
    g.add(opticPod, lensF, lensR);

    // Tapered machined barrel + 3-prong flash hider
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.017, 0.35],
          [0.014, 0.56],
          [0.018, 0.57],
          [0.017, 0.635],
          [0.011, 0.642],
        ],
        16
      ),
      gunMetal
    );
    barrel.position.set(0, 0.016, 0);
    g.add(barrel);

    // Curved smoked-polymer magazine
    const magShape = new THREE.Shape();
    magShape.moveTo(0.058, -0.026);
    magShape.quadraticCurveTo(0.088, -0.115, 0.135, -0.2);
    magShape.lineTo(0.188, -0.186);
    magShape.quadraticCurveTo(0.145, -0.105, 0.12, -0.026);
    magShape.closePath();
    g.add(new THREE.Mesh(sideExtrude(magShape, 0.028, 0.005, 0.006, 2, 10), gunMetal));

    g.add(makePistolGrip(polymer, 0.03));
    addTriggerGroup(g, darkMetal, -0.008, -0.025);
  } else if (weaponId === 'mp40') {
    // Classic cylindrical WWII stamped-steel tubular receiver (zero boxy feel!)
    const tubeGeo = latheAlongZ(
      [
        [0.022, -0.2],
        [0.03, -0.185],
        [0.03, 0.16],
        [0.027, 0.18],
        [0.028, 0.24],
        [0.019, 0.25],
      ],
      18
    );
    const tube = new THREE.Mesh(tubeGeo, darkMetal);
    tube.position.set(0, 0.02, 0);
    // Bakelite lower housing curving down to grip
    const bakelite = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.19, -0.024],
          [0.08, -0.024],
          [0.105, 0.014],
          [-0.19, 0.014],
        ]),
        0.04,
        0.008,
        0.008,
        2,
        8
      ),
      polymer
    );
    // Thin machined barrel + barrel nut + resting bar + hooded front sight
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.015, 0.23],
          [0.014, 0.45],
          [0.016, 0.455],
          [0.013, 0.495],
          [0.009, 0.5],
        ],
        14
      ),
      gunMetal
    );
    barrel.position.set(0, 0.02, 0);
    const restBar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), darkMetal);
    restBar.rotation.x = Math.PI / 2;
    restBar.position.set(0, 0.001, 0.34);
    const frontHood = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 12), darkMetal);
    frontHood.position.set(0, 0.042, 0.455);
    g.add(tube, bakelite, barrel, restBar, frontHood);

    // Classic under-folding tubular wire stock (curved TubeGeometry arms + shoulder loop!)
    for (const sx of [-0.018, 0.018]) {
      const arm = new THREE.Mesh(
        tubeFromPts(
          [
            [sx, 0.01, -0.19],
            [sx, -0.012, -0.32],
            [sx, -0.022, -0.45],
          ],
          0.007,
          10,
          8
        ),
        gunMetal
      );
      g.add(arm);
    }
    const shoulder = new THREE.Mesh(
      tubeFromPts(
        [
          [-0.018, 0.018, -0.45],
          [-0.022, -0.032, -0.47],
          [0.0, -0.072, -0.455],
          [0.022, -0.032, -0.47],
          [0.018, 0.018, -0.45],
        ],
        0.007,
        14,
        8
      ),
      gunMetal
    );
    g.add(shoulder);

    // Tapered vertical magazine well + iconic long gold SMG stick magazine
    const magWell = new THREE.Mesh(
      latheAlongZ(
        [
          [0.026, -0.018],
          [0.026, 0.015],
        ],
        12
      ),
      darkMetal
    );
    magWell.rotation.x = Math.PI / 2;
    magWell.position.set(0, -0.02, 0.145);
    const stickMag = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.125, -0.02],
          [0.17, -0.02],
          [0.165, -0.245],
          [0.122, -0.242],
        ]),
        0.024,
        0.006,
        0.006,
        2,
        6
      ),
      gold
    );
    g.add(magWell, stickMag);

    // Bolt knob
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), chrome);
    boltKnob.position.set(-0.038, 0.02, 0.04);
    g.add(boltKnob);

    g.add(makePistolGrip(wood, 0.028));
    addTriggerGroup(g, darkMetal, -0.006, -0.02);
  } else if (weaponId === 'ump') {
    // Sleek compact sculpted HK UMP45 polymer SMG receiver
    const recvShape = new THREE.Shape();
    recvShape.moveTo(-0.18, -0.028);
    recvShape.lineTo(0.165, -0.028);
    recvShape.lineTo(0.24, -0.006);
    recvShape.quadraticCurveTo(0.265, 0.015, 0.255, 0.052);
    recvShape.lineTo(-0.185, 0.056);
    recvShape.closePath();
    const recv = new THREE.Mesh(sideExtrude(recvShape, 0.044, 0.009, 0.009, 2, 8), darkMetal);
    g.add(recv);

    // Open skeletal side-folding buttstock (real cutout hole!)
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.18, 0.046);
    stockShape.lineTo(-0.42, 0.042);
    stockShape.quadraticCurveTo(-0.445, 0.02, -0.44, -0.085);
    stockShape.lineTo(-0.405, -0.09);
    stockShape.quadraticCurveTo(-0.31, -0.052, -0.18, -0.018);
    stockShape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-0.22, 0.028);
    hole.lineTo(-0.39, 0.026);
    hole.lineTo(-0.39, -0.055);
    hole.quadraticCurveTo(-0.3, -0.02, -0.22, 0.0);
    hole.closePath();
    stockShape.holes.push(hole);
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.028, 0.007, 0.008, 2, 8), polymer);
    const pad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.438, 0.04],
          [-0.456, 0.036],
          [-0.452, -0.088],
          [-0.432, -0.084],
        ]),
        0.036,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(stock, pad);

    // Machined barrel + tactical lugged muzzle
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.017, 0.24],
          [0.016, 0.4],
          [0.021, 0.41],
          [0.021, 0.455],
          [0.012, 0.46],
        ],
        16
      ),
      gunMetal
    );
    barrel.position.set(0, 0.015, 0);
    // Ergonomic angled vertical foregrip
    const vGrip = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.195, -0.02],
          [0.23, -0.02],
          [0.215, -0.105],
          [0.185, -0.1],
        ]),
        0.026,
        0.007,
        0.007,
        2,
        6
      ),
      polymer
    );
    g.add(barrel, vGrip);

    // Iconic slightly curved long UMP45 magazine
    const magShape = new THREE.Shape();
    magShape.moveTo(0.068, -0.026);
    magShape.quadraticCurveTo(0.08, -0.135, 0.095, -0.24);
    magShape.lineTo(0.145, -0.235);
    magShape.quadraticCurveTo(0.128, -0.13, 0.122, -0.026);
    magShape.closePath();
    g.add(new THREE.Mesh(sideExtrude(magShape, 0.028, 0.006, 0.006, 2, 10), gunMetal));

    addPicatinnyRail(g, darkMetal, 0.058, -0.16, 0.23, 0.028, 10);
    addTacticalScope(g, gunMetal, darkMetal, opticLens, 0.092, 0.01, 0.115, 0.021);
    g.add(makePistolGrip(polymer, 0.03));
    addTriggerGroup(g, darkMetal, -0.005, -0.024);
  } else if (weaponId === 'm1014') {
    // Sleek rounded Benelli M4 tactical shotgun receiver
    const recvShape = new THREE.Shape();
    recvShape.moveTo(-0.18, -0.028);
    recvShape.lineTo(0.18, -0.028);
    recvShape.lineTo(0.2, 0.028);
    recvShape.quadraticCurveTo(0.16, 0.054, 0.06, 0.054);
    recvShape.lineTo(-0.165, 0.05);
    recvShape.quadraticCurveTo(-0.19, 0.02, -0.18, -0.028);
    const recv = new THREE.Mesh(sideExtrude(recvShape, 0.048, 0.01, 0.011, 3, 10), darkMetal);
    g.add(recv);

    // Sculpted shotgun stock with curved pistol grip & rubber recoil pad
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.175, 0.026);
    stockShape.quadraticCurveTo(-0.24, 0.005, -0.27, -0.012);
    stockShape.lineTo(-0.46, -0.025);
    stockShape.quadraticCurveTo(-0.49, -0.042, -0.485, -0.125);
    stockShape.lineTo(-0.44, -0.125);
    stockShape.quadraticCurveTo(-0.34, -0.088, -0.25, -0.065);
    stockShape.quadraticCurveTo(-0.22, -0.12, -0.17, -0.118);
    stockShape.quadraticCurveTo(-0.15, -0.068, -0.175, -0.025);
    stockShape.closePath();
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.042, 0.009, 0.011, 3, 12), wood);
    const pad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.484, -0.028],
          [-0.504, -0.032],
          [-0.5, -0.126],
          [-0.478, -0.122],
        ]),
        0.044,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(stock, pad);

    // Heavy upper combat barrel + full-length lower shell magazine tube + clamp band
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.021, 0.18],
          [0.021, 0.6],
          [0.024, 0.61],
          [0.024, 0.65],
          [0.015, 0.655],
        ],
        16
      ),
      gunMetal
    );
    barrel.position.set(0, 0.028, 0);
    const magTube = new THREE.Mesh(
      latheAlongZ(
        [
          [0.017, 0.18],
          [0.017, 0.565],
          [0.02, 0.585],
          [0.012, 0.595],
        ],
        14
      ),
      darkMetal
    );
    magTube.position.set(0, -0.008, 0);
    // Ribbed tactical forend sleeve
    const forend = new THREE.Mesh(
      latheAlongZ(
        [
          [0.03, 0.2],
          [0.035, 0.22],
          [0.032, 0.24],
          [0.035, 0.26],
          [0.032, 0.28],
          [0.035, 0.3],
          [0.032, 0.32],
          [0.035, 0.34],
          [0.03, 0.39],
        ],
        16
      ),
      polymer
    );
    forend.position.set(0, -0.004, 0);
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 12), chrome);
    clamp.rotation.x = Math.PI / 2;
    clamp.scale.set(1.05, 1, 1.55);
    clamp.position.set(0, 0.01, 0.52);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), gold);
    bead.position.set(0, 0.056, 0.61);
    g.add(barrel, magTube, forend, clamp, bead);

    addPicatinnyRail(g, darkMetal, 0.058, -0.1, 0.12, 0.026, 6);
    addTriggerGroup(g, darkMetal, -0.09, -0.026);
  } else if (weaponId === 'm1887') {
    // Classic M1887 twin-barrel lever-action silhouette (sculpted wood + twin blued tubes + brass lever)
    const barrelGeo = latheAlongZ(
      [
        [0.02, 0.0],
        [0.02, 0.44],
        [0.022, 0.54],
        [0.014, 0.545],
      ],
      16
    );
    const bL = new THREE.Mesh(barrelGeo, darkMetal);
    bL.position.set(-0.021, 0.022, 0);
    const bR = new THREE.Mesh(barrelGeo, darkMetal);
    bR.position.set(0.021, 0.022, 0);
    const topRib = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.01, 0.036],
          [0.52, 0.036],
          [0.52, 0.047],
          [0.01, 0.047],
        ]),
        0.016,
        0.003,
        0.003,
        2,
        4
      ),
      gunMetal
    );
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), gold);
    bead.position.set(0, 0.052, 0.51);
    g.add(bL, bR, topRib, bead);

    // Sculpted receiver break-action block + curved brass hammers
    const recv = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.08, -0.032],
          [0.06, -0.032],
          [0.08, 0.038],
          [-0.04, 0.044],
          [-0.09, 0.016],
        ]),
        0.052,
        0.01,
        0.01,
        3,
        8
      ),
      gunMetal
    );
    g.add(recv);

    // Curved sculpted walnut stock & rounded forend grip
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.065, 0.012);
    stockShape.quadraticCurveTo(-0.18, -0.018, -0.34, -0.048);
    stockShape.quadraticCurveTo(-0.37, -0.062, -0.365, -0.145);
    stockShape.lineTo(-0.315, -0.142);
    stockShape.quadraticCurveTo(-0.21, -0.095, -0.075, -0.036);
    stockShape.closePath();
    const stock = new THREE.Mesh(sideExtrude(stockShape, 0.044, 0.01, 0.011, 3, 12), wood);
    const forend = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.06, -0.028],
          [0.29, -0.014],
          [0.31, 0.014],
          [0.06, 0.016],
        ]),
        0.052,
        0.01,
        0.01,
        3,
        8
      ),
      wood
    );
    // Iconic sweeping brass lever-action finger loop underneath!
    const lever = new THREE.Mesh(
      tubeFromPts(
        [
          [0, -0.028, 0.02],
          [0, -0.068, -0.015],
          [0, -0.088, -0.08],
          [0, -0.066, -0.135],
          [0, -0.032, -0.105],
          [0, -0.026, -0.03],
        ],
        0.006,
        14,
        8
      ),
      gold
    );
    g.add(stock, forend, lever);
  } else if (weaponId === 'awm') {
    // Iconic Arctic Warfare Magnum thumbhole chassis stock with REAL cutout hole!
    const chassis = new THREE.Shape();
    chassis.moveTo(-0.52, -0.098);
    chassis.lineTo(-0.48, 0.038);
    chassis.lineTo(-0.34, 0.042);
    chassis.quadraticCurveTo(-0.24, 0.015, -0.18, 0.042);
    chassis.lineTo(0.32, 0.042);
    chassis.quadraticCurveTo(0.36, 0.02, 0.345, -0.028);
    chassis.lineTo(0.02, -0.036);
    chassis.lineTo(-0.04, -0.138);
    chassis.lineTo(-0.11, -0.135);
    chassis.lineTo(-0.14, -0.045);
    chassis.lineTo(-0.22, -0.062);
    chassis.quadraticCurveTo(-0.38, -0.088, -0.52, -0.098);
    chassis.closePath();

    // Signature AWM thumbhole cutout
    const thumbHole = new THREE.Path();
    thumbHole.moveTo(-0.13, 0.008);
    thumbHole.quadraticCurveTo(-0.21, 0.016, -0.25, -0.018);
    thumbHole.quadraticCurveTo(-0.23, -0.056, -0.14, -0.056);
    thumbHole.quadraticCurveTo(-0.095, -0.042, -0.13, 0.008);
    thumbHole.closePath();
    chassis.holes.push(thumbHole);

    const chassisMesh = new THREE.Mesh(sideExtrude(chassis, 0.046, 0.01, 0.011, 3, 12), odGreen);
    const cheek = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.45, 0.04],
          [-0.31, 0.044],
          [-0.32, 0.072],
          [-0.44, 0.068],
        ]),
        0.04,
        0.008,
        0.008,
        2,
        6
      ),
      rubber
    );
    const pad = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.538, -0.102],
          [-0.515, -0.1],
          [-0.478, 0.036],
          [-0.502, 0.034],
        ]),
        0.048,
        0.006,
        0.006,
        2,
        4
      ),
      rubber
    );
    g.add(chassisMesh, cheek, pad);

    // Cylindrical steel bolt receiver + curved right-side bolt handle + round knob
    const recvTube = new THREE.Mesh(
      latheAlongZ(
        [
          [0.025, -0.14],
          [0.025, 0.16],
        ],
        16
      ),
      darkMetal
    );
    recvTube.position.set(0, 0.04, 0);
    const boltHandle = new THREE.Mesh(
      tubeFromPts(
        [
          [0.018, 0.042, -0.085],
          [0.056, 0.036, -0.09],
          [0.068, 0.005, -0.102],
        ],
        0.0065,
        8,
        8
      ),
      chrome
    );
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), darkMetal);
    boltKnob.position.set(0.068, 0.002, -0.104);
    g.add(recvTube, boltHandle, boltKnob);

    // Heavy long fluted stainless-gunmetal sniper barrel + twin-baffle muzzle brake
    const barrel = new THREE.Mesh(
      latheAlongZ(
        [
          [0.023, 0.16],
          [0.021, 0.36],
          [0.017, 0.82],
          [0.024, 0.835],
          [0.024, 0.92],
          [0.014, 0.93],
        ],
        18
      ),
      gunMetal
    );
    barrel.position.set(0, 0.04, 0);
    // Chunky twin-baffle muzzle brake vents
    const brakeFin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 12), darkMetal);
    brakeFin1.rotation.x = Math.PI / 2;
    brakeFin1.position.set(0, 0.04, 0.86);
    const brakeFin2 = brakeFin1.clone();
    brakeFin2.position.z = 0.895;
    g.add(barrel, brakeFin1, brakeFin2);

    // Folded front tactical bipod legs tucked under the chassis
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.22, 8), darkMetal);
      leg.rotation.x = Math.PI / 2 - 0.1;
      leg.rotation.z = s * 0.18;
      leg.position.set(s * 0.028, -0.028, 0.42);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), rubber);
      foot.position.set(s * 0.048, -0.04, 0.525);
      g.add(leg, foot);
    }

    // Detachable heavy sniper box magazine
    const mag = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.04, -0.032],
          [0.138, -0.032],
          [0.134, -0.105],
          [0.044, -0.105],
        ]),
        0.032,
        0.005,
        0.005,
        2,
        4
      ),
      darkMetal
    );
    g.add(mag);

    // Massive iconic 4X/8X multi-stepped sniper scope!
    addPicatinnyRail(g, darkMetal, 0.064, -0.11, 0.14, 0.028, 8);
    addTacticalScope(g, darkMetal, gunMetal, opticLens, 0.115, 0.03, 0.35, 0.036);
    addTriggerGroup(g, darkMetal, -0.02, -0.03);
  } else if (weaponId === 'desert') {
    // Iconic massive .50 AE Desert Eagle — sculpted triangular chamfered stainless slide & barrel!
    const barrelShape = new THREE.Shape();
    barrelShape.moveTo(0.02, 0.0);
    barrelShape.lineTo(0.285, 0.0);
    barrelShape.lineTo(0.305, 0.028);
    barrelShape.lineTo(0.292, 0.062);
    barrelShape.lineTo(0.02, 0.062);
    barrelShape.closePath();
    const barrel = new THREE.Mesh(sideExtrude(barrelShape, 0.036, 0.009, 0.01, 3, 8), chrome);

    // Chunky rear serrated slide
    const slideShape = new THREE.Shape();
    slideShape.moveTo(-0.082, 0.0);
    slideShape.lineTo(0.078, 0.0);
    slideShape.lineTo(0.085, 0.062);
    slideShape.lineTo(-0.072, 0.062);
    slideShape.quadraticCurveTo(-0.088, 0.035, -0.082, 0.0);
    const slide = new THREE.Mesh(sideExtrude(slideShape, 0.04, 0.008, 0.009, 3, 8), chrome);

    // Heavy dust-cover lower frame with sculpted chin
    const frameShape = new THREE.Shape();
    frameShape.moveTo(-0.065, -0.015);
    frameShape.lineTo(0.21, -0.015);
    frameShape.lineTo(0.245, 0.002);
    frameShape.lineTo(-0.065, 0.002);
    frameShape.closePath();
    const frame = new THREE.Mesh(sideExtrude(frameShape, 0.034, 0.006, 0.006, 2, 6), chrome);

    // Contoured flared wrap-around rubberized Desert Eagle grip
    const gripShape = new THREE.Shape();
    gripShape.moveTo(-0.068, -0.012);
    gripShape.quadraticCurveTo(-0.095, -0.078, -0.118, -0.155);
    gripShape.lineTo(-0.055, -0.158);
    gripShape.quadraticCurveTo(-0.032, -0.085, -0.014, -0.012);
    gripShape.closePath();
    const grip = new THREE.Mesh(sideExtrude(gripShape, 0.034, 0.008, 0.009, 3, 10), polymer);
    const baseplate = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.122, -0.155],
          [-0.05, -0.158],
          [-0.054, -0.172],
          [-0.118, -0.168],
        ]),
        0.036,
        0.004,
        0.004,
        2,
        4
      ),
      darkMetal
    );
    // Bright iron sights + rear hammer spur
    const frontSight = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [0.258, 0.062],
          [0.282, 0.062],
          [0.276, 0.08],
          [0.264, 0.08],
        ]),
        0.012,
        0.002,
        0.002,
        1,
        4
      ),
      darkMetal
    );
    const rearSight = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.062, 0.062],
          [-0.034, 0.062],
          [-0.038, 0.078],
          [-0.058, 0.078],
        ]),
        0.028,
        0.003,
        0.003,
        1,
        4
      ),
      darkMetal
    );
    const hammer = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0045, 6, 10, Math.PI * 1.1), darkMetal);
    hammer.rotation.y = Math.PI / 2;
    hammer.position.set(0, 0.038, -0.082);
    // Visible machined barrel bore face
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.011, 12), rubber);
    bore.position.set(0, 0.034, 0.308);
    g.add(barrel, slide, frame, grip, baseplate, frontSight, rearSight, hammer, bore);
    addTriggerGroup(g, darkMetal, 0.028, -0.012);
  } else if (weaponId === 'g18') {
    // Sleek beveled Austrian tactical Glock-18 slide & ergonomic polymer frame
    const slide = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.062, 0.002],
          [0.185, 0.002],
          [0.194, 0.012],
          [0.19, 0.048],
          [-0.058, 0.048],
        ]),
        0.03,
        0.007,
        0.008,
        3,
        6
      ),
      darkMetal
    );
    const frame = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.055, -0.012],
          [0.175, -0.012],
          [0.182, 0.004],
          [-0.055, 0.004],
        ]),
        0.028,
        0.005,
        0.005,
        2,
        6
      ),
      polymer
    );
    const gripShape = new THREE.Shape();
    gripShape.moveTo(-0.054, -0.01);
    gripShape.quadraticCurveTo(-0.075, -0.068, -0.092, -0.132);
    gripShape.lineTo(-0.04, -0.136);
    gripShape.quadraticCurveTo(-0.022, -0.07, -0.006, -0.01);
    gripShape.closePath();
    const grip = new THREE.Mesh(sideExtrude(gripShape, 0.028, 0.006, 0.007, 2, 10), polymer);
    // Subtle extended G18 mag tip + contrast sights + bore
    const extMag = new THREE.Mesh(
      sideExtrude(
        polyShape([
          [-0.094, -0.132],
          [-0.038, -0.136],
          [-0.042, -0.158],
          [-0.098, -0.154],
        ]),
        0.024,
        0.004,
        0.004,
        2,
        4
      ),
      gunMetal
    );
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 10), rubber);
    bore.position.set(0, 0.028, 0.198);
    const fSight = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), gold);
    fSight.position.set(0, 0.055, 0.175);
    g.add(slide, frame, grip, extMag, bore, fSight);
    addTriggerGroup(g, darkMetal, 0.025, -0.01);
  } else {
    // Realistic curved cast-iron skillet / Free Fire tactical pan (smooth LatheGeometry bowl!)
    const panBowlGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.022),
        new THREE.Vector2(0.115, -0.022),
        new THREE.Vector2(0.138, -0.012),
        new THREE.Vector2(0.158, 0.026),
        new THREE.Vector2(0.168, 0.034),
        new THREE.Vector2(0.164, 0.042),
        new THREE.Vector2(0.146, 0.032),
        new THREE.Vector2(0.126, -0.004),
        new THREE.Vector2(0.105, -0.012),
        new THREE.Vector2(0.001, -0.012),
      ],
      28
    );
    panBowlGeo.rotateX(Math.PI / 2);
    const panBowl = new THREE.Mesh(panBowlGeo, darkMetal);
    panBowl.position.set(0, 0.175, 0.185);

    // Tapered sculpted riveted metal handle meeting the outer bottom rim cleanly (with hanging loop hole)
    const hShape = new THREE.Shape();
    hShape.moveTo(-0.075, -0.028);
    hShape.quadraticCurveTo(0.03, -0.012, 0.17, 0.016);
    hShape.lineTo(0.172, 0.042);
    hShape.quadraticCurveTo(0.03, 0.016, -0.078, 0.0);
    hShape.closePath();
    const loop = new THREE.Path();
    loop.absellipse(-0.056, -0.012, 0.012, 0.006, 0, Math.PI * 2, false, 0.25);
    hShape.holes.push(loop);
    const handle = new THREE.Mesh(sideExtrude(hShape, 0.028, 0.005, 0.006, 2, 10), gunMetal);
    // Double rivets bolting handle onto the outer curved wall of the skillet
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 8), chrome);
    rivet.position.set(0, 0.028, 0.168);
    rivet.rotation.z = Math.PI / 2;
    g.add(panBowl, handle, rivet);
  }

  return g;
}

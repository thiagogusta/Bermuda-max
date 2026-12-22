import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAudio } from './brAudio';
import { createBotRig, createCharacterRig, buildWeaponModel, type CharacterRig } from './brCharacter';
import { canvasToDataTexture, updateDataTextureFromCanvas } from './brTexUtil';
import {
  POIS,
  WATER_LEVEL,
  buildIslandTerrainMesh,
  groundHeightAt,
  islandRadiusAtAngle,
} from './brTerrain';
import {
  ALL_SKIN_IDS,
  BASE_SKIN_IDS,
  SKINS,
  WEAPON_SKINS,
  WEAPON_SKIN_IDS,
  xpForLevel,
  type AbilityKind,
  type AimAssistMode,
  type CareerStats,
  type Difficulty,
  type FloatingDamage,
  type GamePhase,
  type GraphicsQuality,
  type GrenadeType,
  type HudSnapshot,
  type KillFeedEntry,
  type LootType,
  type MatchMode,
  type MinimapEnemyPing,
  type MinimapLootMarker,
  type MobileInputState,
  type NearbyLootPrompt,
  type SkinId,
  type SolidBox,
  type SquadHudMember,
  type SquadPingMarker,
  type Stance,
  type WeaponId,
  type WeaponInstance,
  type WeaponSkinId,
} from './brTypes';
import type { SquadNetClient } from './netClient';
import {
  SQUAD_COLORS,
  type RemotePeerSnapshot,
  type SharedMatchSeed,
  type SquadMemberState,
} from './netTypes';
import {
  AIRDROP_WEAPON_POOL,
  BOT_NAMES,
  DEFAULT_AMMO_PICKUP,
  HELMET_MAX,
  HELMET_REDUCTION,
  PRIMARY_LOOT_POOL,
  RARITY_HEX,
  VEST_MAX,
  VEST_REDUCTION,
  WEAPON_SPECS,
} from './brWeapons';
import {
  GLOO_BEVEL_SIZE,
  GLOO_CENTER_Z,
  GLOO_HALF_ARC,
  GLOO_HEIGHT,
  GLOO_INNER_R,
  GLOO_OUTER_R,
  buildAirdropCrateMesh,
  buildGlooWallMesh,
  buildIslandWorld,
  type BarrelActor,
  type GlooWallActor,
  type WorldBuildResult,
} from './brWorld';

const STATS_KEY = 'bermuda_max_stats_v1';
const GRAPHICS_KEY = 'bermuda_max_graphics_v1';
const AIM_ASSIST_KEY = 'bermuda_max_aim_assist_v1';

function loadGraphicsQuality(isSoftwareGl: boolean): GraphicsQuality {
  try {
    const raw = localStorage.getItem(GRAPHICS_KEY);
    if (raw === 'classico' || raw === 'padrao' || raw === 'ultra') return raw;
  } catch {
    // ignore storage errors
  }
  return isSoftwareGl ? 'classico' : 'padrao';
}

function loadAimAssistMode(): AimAssistMode {
  try {
    // Clear legacy aimbot preference if present
    localStorage.removeItem('bermuda_max_aimbot_v1');
    const raw = localStorage.getItem(AIM_ASSIST_KEY);
    if (raw === 'off' || raw === 'suave' || raw === 'padrao') return raw;
  } catch {
    // ignore storage errors
  }
  return 'padrao';
}

const DEFAULT_STATS: CareerStats = {
  booyahs: 0,
  matches: 0,
  kills: 0,
  headshots: 0,
  bestKills: 0,
  coins: 0,
  level: 1,
  xp: 0,
  unlockedSkins: [...BASE_SKIN_IDS],
  equippedSkin: 'fogo',
  unlockedWeaponSkins: ['padrao'],
  equippedWeaponSkin: 'padrao',
};

interface LootItem {
  id: string;
  type: LootType;
  weaponId?: WeaponId;
  ammoType?: 'ar' | 'smg' | 'sg' | 'sr';
  level?: number;
  amount: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  taken: boolean;
  isBox?: boolean;
}

interface AirdropActor {
  mesh: THREE.Group;
  chute: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  targetY: number;
  landed: boolean;
  opened: boolean;
}

interface RemotePeerActor {
  id: string;
  name: string;
  skin: SkinId;
  slot: number;
  color: string;
  rig: CharacterRig;
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeCtx: CanvasRenderingContext2D;
  badgeTex: THREE.DataTexture;
  lastBadgeHp: number;
  lastBadgeAlive: boolean;
  alive: boolean;
  hp: number;
  maxHp: number;
  ep: number;
  kills: number;
  inPlane: boolean;
  skydiving: boolean;
  parachuting: boolean;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  yaw: number;
  tyaw: number;
  stance: Stance;
  weaponId: WeaponId;
  speed: number;
  aiming: boolean;
  animTime: number;
}

interface ActiveSquadPing {
  id: string;
  x: number;
  z: number;
  color: string;
  kind: 'enemy' | 'loot' | 'move';
  label: string;
  timer: number;
}

function createPeerBadge(name: string, slot: number, color: string): {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.DataTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d')!;
  const tex = canvasToDataTexture(canvas, true);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.9, 0.5, 1);
  sprite.position.set(0, 2.38, 0);
  sprite.renderOrder = 10;
  drawPeerBadge(ctx, canvas, tex, name, slot, color, 200, 200, true);
  return { sprite, canvas, ctx, tex };
}

function drawPeerBadge(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  tex: THREE.DataTexture,
  name: string,
  slot: number,
  color: string,
  hp: number,
  maxHp: number,
  alive: boolean
): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!alive) return;

  // Pill background
  ctx.fillStyle = 'rgba(10, 15, 24, 0.82)';
  ctx.fillRect(14, 6, 228, 52);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(14, 6, 228, 52);

  // Slot number badge
  ctx.fillStyle = color;
  ctx.fillRect(18, 10, 32, 30);
  ctx.fillStyle = '#090d14';
  ctx.font = '900 21px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(slot + 1), 34, 26);

  // Name
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 12), 58, 25);

  // HP bar
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(20, 44, 216, 9);
  ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(20, 44, 216 * ratio, 9);

  updateDataTextureFromCanvas(tex, canvas);
}

interface BotActor {
  id: string;
  name: string;
  skin: SkinId;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  vestLevel: number;
  vestDur: number;
  helmetLevel: number;
  helmetDur: number;
  weaponId: WeaponId;
  glooWalls: number;
  medkits: number;
  alive: boolean;
  // Jump/air state
  inPlane: boolean;
  jumpAtProgress: number;
  skydiving: boolean;
  parachuting: boolean;
  targetPoiX: number;
  targetPoiZ: number;
  // AI combat timers
  fireCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  decisionTimer: number;
  roamX: number;
  roamZ: number;
  targetId: string | null; // 'player' or bot id
  recoil: number;
  pingTimer: number;
  lastHitBy: string | null;
  deathTimer: number;
  glooCooldown: number;
  healTimer: number;
  blindTimer: number;
  isTrainingDummy?: boolean;
  dummySpawnX?: number;
  dummySpawnY?: number;
  dummySpawnZ?: number;
  dummyStrafeAmp?: number;
  dummyStrafeSpeed?: number;
  dummyStrafePhase?: number;
}

interface TracerFX {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale0: number;
}

interface ThrownGrenade {
  id: string;
  type: GrenadeType;
  mesh: THREE.Group;
  indicatorMat: THREE.MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  maxFuse: number;
  bounced: boolean;
  owner: 'player' | string;
}

interface SmokeCloud {
  id: string;
  group: THREE.Group;
  puffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    ox: number;
    oy: number;
    oz: number;
    baseScale: number;
    phase: number;
    riseRate: number;
  }>;
  x: number;
  y: number;
  z: number;
  radius: number;
  age: number;
  duration: number;
}

interface BlastFX {
  group: THREE.Group;
  kind: 'frag' | 'flash';
  age: number;
  duration: number;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  shell: THREE.Mesh;
  shellMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  scorch?: THREE.Mesh;
  scorchMat?: THREE.MeshBasicMaterial;
}

interface ZonePhaseConfig {
  wait: number;
  shrink: number;
  targetRadius: number;
  dmgPerSec: number;
}

const ZONE_PHASES: ZonePhaseConfig[] = [
  { wait: 28, shrink: 32, targetRadius: 165, dmgPerSec: 2 },
  { wait: 20, shrink: 26, targetRadius: 102, dmgPerSec: 4 },
  { wait: 16, shrink: 22, targetRadius: 54, dmgPerSec: 7 },
  { wait: 13, shrink: 18, targetRadius: 24, dmgPerSec: 12 },
  { wait: 10, shrink: 16, targetRadius: 4, dmgPerSec: 18 },
];

// Reusable scratch math objects (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const TERRAIN_HIT_BOX: SolidBox = {
  minX: 0,
  maxX: 0,
  minY: 0,
  maxY: 0,
  minZ: 0,
  maxZ: 0,
  kind: 'terrain',
  blocksBullets: true,
  blocksMovement: false,
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function loadStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, unlockedSkins: [...BASE_SKIN_IDS] };
    const parsed = JSON.parse(raw) as Partial<CareerStats>;
    const savedUnlocked = Array.isArray(parsed.unlockedSkins)
      ? parsed.unlockedSkins.filter((id): id is SkinId => ALL_SKIN_IDS.includes(id as SkinId))
      : [];
    const unlockedSet = new Set<SkinId>([...BASE_SKIN_IDS, ...savedUnlocked]);
    const equipped =
      parsed.equippedSkin && unlockedSet.has(parsed.equippedSkin as SkinId)
        ? (parsed.equippedSkin as SkinId)
        : 'fogo';
    const savedWepUnlocked = Array.isArray(parsed.unlockedWeaponSkins)
      ? parsed.unlockedWeaponSkins.filter((id): id is WeaponSkinId =>
          WEAPON_SKIN_IDS.includes(id as WeaponSkinId)
        )
      : [];
    const wepUnlockedSet = new Set<WeaponSkinId>(['padrao', ...savedWepUnlocked]);
    const equippedWep =
      parsed.equippedWeaponSkin && wepUnlockedSet.has(parsed.equippedWeaponSkin as WeaponSkinId)
        ? (parsed.equippedWeaponSkin as WeaponSkinId)
        : 'padrao';
    return {
      booyahs: Number(parsed.booyahs) || 0,
      matches: Number(parsed.matches) || 0,
      kills: Number(parsed.kills) || 0,
      headshots: Number(parsed.headshots) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      coins: Number(parsed.coins) || 0,
      level: Math.max(1, Number(parsed.level) || 1),
      xp: Math.max(0, Number(parsed.xp) || 0),
      unlockedSkins: Array.from(unlockedSet),
      equippedSkin: equipped,
      unlockedWeaponSkins: Array.from(wepUnlockedSet),
      equippedWeaponSkin: equippedWep,
    };
  } catch {
    return { ...DEFAULT_STATS, unlockedSkins: [...BASE_SKIN_IDS], unlockedWeaponSkins: ['padrao'] };
  }
}

function saveStats(s: CareerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage quota errors
  }
}

export class BermudaEngine {
  private container: HTMLElement;
  private onHud: (hud: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private terrain: ReturnType<typeof buildIslandTerrainMesh>;
  private world: WorldBuildResult;
  private audio = new BRAudio();

  private playerRig: CharacterRig;
  private bots: BotActor[] = [];
  private peers: Map<string, RemotePeerActor> = new Map();
  private squadPings: ActiveSquadPing[] = [];
  private net: SquadNetClient | null = null;
  private isSquadMatch = false;
  private localPlayerId: string | null = null;
  private localPlayerName = 'Você';
  private localSlot = 0;
  private netStateTimer = 0;
  private loot: LootItem[] = [];
  private glooWalls: GlooWallActor[] = [];
  private airdrops: AirdropActor[] = [];
  private tracers: TracerFX[] = [];
  private particles: ParticleFX[] = [];
  private thrownGrenades: ThrownGrenade[] = [];
  private smokeClouds: SmokeCloud[] = [];
  private blastFX: BlastFX[] = [];
  private aimingGrenade: GrenadeType | null = null;
  private grenadeArcGroup = new THREE.Group();
  private grenadeArcDots: THREE.Mesh[] = [];
  private grenadeArcDotMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.9 });
  private grenadeArcRing: THREE.Mesh;
  private grenadeArcRingMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private grenadeArcFill: THREE.Mesh;
  private grenadeArcFillMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private muzzleLight: THREE.PointLight;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private graphicsQuality: GraphicsQuality = 'padrao';
  private particleScale = 1.0;

  private dynamicGroup = new THREE.Group();
  private tracerGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
  private tracerMatPlayer = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  private tracerMatEnemy = new THREE.MeshBasicMaterial({ color: 0xff6b6b });
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private sparkMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private smokeGeo = new THREE.IcosahedronGeometry(1, 1);
  private blastSphereGeo = new THREE.SphereGeometry(1, 14, 10);
  private blastRingGeo = new THREE.RingGeometry(0.75, 1, 28);
  private scorchGeo = new THREE.CircleGeometry(1, 20);

  // Game state
  private phase: GamePhase = 'lobby';
  private mode: MatchMode = 'classic';
  private difficulty: Difficulty = 'medio';
  private skin: SkinId = 'fogo';
  private weaponSkin: WeaponSkinId = 'padrao';
  private autoLoot = true;
  private stats: CareerStats = loadStats();

  // Player state
  private px = 0;
  private py = 0;
  private pz = -12;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private yaw = Math.PI;
  private bodyYaw = Math.PI;
  private pitch = 0.12;
  private hp = 200;
  private readonly maxHp = 200;
  private ep = 0;
  private readonly maxEp = 200;
  private vestLevel = 0;
  private vestDur = 0;
  private helmetLevel = 0;
  private helmetDur = 0;
  private stance: Stance = 'stand';
  private grounded = true;
  private sprinting = false;
  private ads = false;
  private slots: Array<WeaponInstance | null> = [null, null, { id: 'g18', ammo: 15 }, { id: 'pan', ammo: 1 }];
  private activeSlot = 2;
  private previousSlot = 3;
  private ammoReserve = { ar: 0, smg: 45, sg: 0, sr: 0 };
  private medkits = 1;
  private glooCount = 2;
  private glooEquipped = false;
  private glooPreviewGroup = new THREE.Group();
  private glooPreviewMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private glooPreviewWireMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  private grenades: { smoke: number; frag: number; flash: number } = { smoke: 2, frag: 2, flash: 1 };
  private selectedGrenade: GrenadeType = 'smoke';
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.6;
  private healing = false;
  private healTimer = 0;
  private eatingMushroom: LootItem | null = null;
  private eatTimer = 0;
  private readonly eatDuration = 1.6;
  private recoilVisual = 0;
  private recoilRecovery = 0;
  private parachuteOpen = false;
  private playerPingTimer = 0;

  // Match state
  private totalSurvivors = 30;
  private kills = 0;
  private headshots = 0;
  private damageDealt = 0;
  private survivalTime = 0;
  private placement = 30;
  private coinsEarned = 0;
  private xpEarned = 0;
  private levelUps = 0;
  private levelBonusCoins = 0;
  private airdropSpawnedAt = false;
  private airdropTimer = 42;
  private seq = 0;

  // Training range & backpack UI state
  private weaponChestOpen = false;
  private backpackOpen = false;
  private trainingChestGroup: THREE.Group | null = null;
  private trainingChestPos: { x: number; y: number; z: number } | null = null;
  private trainingRangeGroup: THREE.Group | null = null;
  private trainingDeckRects: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; y: number }> = [];
  private trainingBullseyes: Array<{
    pivot: THREE.Group;
    baseX: number;
    x: number;
    y: number;
    z: number;
    amp: number;
    speed: number;
    phase: number;
    hitTilt: number;
    radius: number;
  }> = [];
  private trainingDummyHits = 0;

  // Plane flight
  private planeStartX = -165;
  private planeStartZ = -60;
  private planeEndX = 165;
  private planeEndZ = 60;
  private planeProgress = 0;
  private planeY = 168;

  // Safe Zone
  private zonePhase = 0;
  private zoneShrinking = false;
  private zoneTimer = ZONE_PHASES[0].wait;
  private zoneCurrentX = 0;
  private zoneCurrentZ = 0;
  private zoneCurrentRadius = 255;
  private zoneStartX = 0;
  private zoneStartZ = 0;
  private zoneStartRadius = 255;
  private zoneTargetX = 0;
  private zoneTargetZ = 0;
  private zoneTargetRadius = 165;
  private zoneDmgTick = 0;
  private zoneAlertText: string | null = null;
  private zoneAlertTimer = 0;

  // Feedback
  private hitMarker: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private damageAngle: number | null = null;
  private damageAngleTimer = 0;
  private flashBlind = 0;
  private inSmoke = 0;
  private floatingDamages: FloatingDamage[] = [];
  private killFeed: KillFeedEntry[] = [];
  private targetLocked = false;
  private nearbyLoot: NearbyLootPrompt | null = null;
  private lastNearbyLootItem: LootItem | null = null;

  // Inputs
  private keys = new Set<string>();
  private mouseDown = false;
  private rightMouseDown = false;
  private draggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private pointerLocked = false;
  private mobileInput: MobileInputState = { moveX: 0, moveY: 0, sprint: false, firing: false };
  private isTouchDevice = false;
  private lastShadowTick = 0;
  private lastShadowX = 99999;
  private lastShadowZ = 99999;
  private touchControlsEnabled = false;
  private touchSensitivity = 1.0;
  private autoFire = true;
  private aimAssistMode: AimAssistMode = 'padrao';
  private lockedBotId: string | null = null;
  private lastLookDy = 0;
  private capaPullTimer = 0;
  private wasEngagedFiring = false;
  private isFullscreen = false;

  // Loop
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private lootCullTimer = 0;
  // Spatial hash grid broadphase over static world colliders (O(1) collision & raycast checks)
  private readonly colliderCellSize = 18;
  private colliderGrid = new Map<number, number[]>();
  private colliderVisited = new Uint16Array(2048);
  private colliderStamp = 1;
  private rayVisited = new Uint16Array(2048);
  private rayStamp = 1;
  private lobbyAngle = 0;
  private lobbyCharYaw = 0.2;
  private lobbySpinVel = 0;
  private lobbyDragging = false;
  private lobbyFocusShop = false;
  private lobbyCamOffsetX = 0;
  private screenShake = 0;
  private muzzleLightTimer = 0;

  // Hero active ability state
  private skillActiveTimer = 0;
  private skillCooldownTimer = 0;
  private skillVisualKind: 'none' | AbilityKind = 'none';
  private lobbySkillPreviewTimer = 0;
  private ambientMotes: THREE.Points | null = null;
  private ambientMotesGeo: THREE.BufferGeometry | null = null;
  private ambientMotesMat: THREE.PointsMaterial | null = null;

  constructor(container: HTMLElement, onHud: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;
    this.isSoftwareGl = detectSoftwareGl();

    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860;
    this.touchControlsEnabled = this.isTouchDevice;
    this.aimAssistMode = loadAimAssistMode();
    this.graphicsQuality = loadGraphicsQuality(this.isSoftwareGl);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isTouchDevice,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6ec0f5);
    this.scene.fog = new THREE.Fog(0x9ad4f7, 215, 740);

    // Zero-dependency procedural studio environment reflections (desktop GPU only;
    // half-float PMREM targets can break lighting on Android Chrome WebGL2 drivers)
    if (!this.isSoftwareGl && !this.isTouchDevice) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      } catch {
        this.scene.environment = null;
      }
    }

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 1150);

    // Warm tropical sunlight + cool sky/ground fill + baseline ambient safety fill
    const ambientFill = new THREE.AmbientLight(
      0xdcebff,
      this.isSoftwareGl || this.isTouchDevice ? 0.38 : 0.2
    );
    this.scene.add(ambientFill);
    this.hemiLight = new THREE.HemisphereLight(0xb8e6ff, 0x56703d, 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff2d2, 2.15);
    this.sunLight.position.set(140, 185, 95);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 480;
    const d = 125;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.022;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9bd2ff, 0.45);
    this.rimLight.position.set(-90, 60, -85);
    this.scene.add(this.rimLight);

    // Muzzle flash light
    this.muzzleLight = new THREE.PointLight(0xffbe55, 0, 12);
    this.scene.add(this.muzzleLight);

    // Terrain & World
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.terrain = buildIslandTerrainMesh(aniso);
    this.scene.add(this.terrain.mesh);

    this.world = buildIslandWorld(this.scene, this.isSoftwareGl);
    this.rebuildColliderGrid();
    this.world.lobbyGlowRingMat.color.setHex(SKINS[this.skin].abilityHex);
    this.scene.add(this.dynamicGroup);

    // Soft sunlit drifting atmospheric motes (Ultra mode cinematic depth)
    const moteCount = 240;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 68;
      motePos[i * 3 + 1] = Math.random() * 14;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    this.ambientMotesGeo = new THREE.BufferGeometry();
    this.ambientMotesGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.ambientMotesMat = new THREE.PointsMaterial({
      color: 0xfff3c4,
      size: 0.16,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientMotes = new THREE.Points(this.ambientMotesGeo, this.ambientMotesMat);
    this.ambientMotes.frustumCulled = false;
    this.scene.add(this.ambientMotes);

    this.applyGraphicsQuality(this.graphicsQuality);

    // Initialize grenade trajectory arc preview
    this.blastRingGeo.rotateX(-Math.PI / 2);
    this.scorchGeo.rotateX(-Math.PI / 2);
    const dotGeo = new THREE.SphereGeometry(0.13, 8, 6);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(dotGeo, this.grenadeArcDotMat);
      m.visible = false;
      this.grenadeArcGroup.add(m);
      this.grenadeArcDots.push(m);
    }
    this.grenadeArcRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 28), this.grenadeArcRingMat);
    this.grenadeArcRing.rotation.x = -Math.PI / 2;
    this.grenadeArcFill = new THREE.Mesh(new THREE.CircleGeometry(0.84, 24), this.grenadeArcFillMat);
    this.grenadeArcFill.rotation.x = -Math.PI / 2;
    this.grenadeArcGroup.add(this.grenadeArcRing, this.grenadeArcFill);
    this.grenadeArcGroup.visible = false;
    this.scene.add(this.grenadeArcGroup);

    // Initialize holographic curved Gloo Wall placement preview (exact match to GLOO_INNER_R/OUTER_R/HALF_ARC)
    {
      const pShape = new THREE.Shape();
      const segs = 14;
      for (let i = 0; i <= segs; i++) {
        const a = -GLOO_HALF_ARC + (i / segs) * (GLOO_HALF_ARC * 2);
        const x = Math.sin(a) * GLOO_OUTER_R;
        const y = Math.cos(a) * GLOO_OUTER_R;
        if (i === 0) pShape.moveTo(x, y);
        else pShape.lineTo(x, y);
      }
      for (let i = segs; i >= 0; i--) {
        const a = -GLOO_HALF_ARC + (i / segs) * (GLOO_HALF_ARC * 2);
        pShape.lineTo(Math.sin(a) * GLOO_INNER_R, Math.cos(a) * GLOO_INNER_R);
      }
      pShape.closePath();
      const pGeo = new THREE.ExtrudeGeometry(pShape, {
        depth: GLOO_HEIGHT - 0.1,
        bevelEnabled: false,
      });
      pGeo.rotateX(-Math.PI / 2);
      pGeo.rotateY(Math.PI);
      pGeo.translate(0, 0.05, GLOO_CENTER_Z);
      const pFill = new THREE.Mesh(pGeo, this.glooPreviewMat);
      const pWire = new THREE.Mesh(pGeo, this.glooPreviewWireMat);
      this.glooPreviewGroup.add(pFill, pWire);
      this.glooPreviewGroup.visible = false;
      this.scene.add(this.glooPreviewGroup);
    }

    // Align tracer geometry axis along +Z for clean lookAt
    this.tracerGeo.rotateX(Math.PI / 2);

    // Player character rig (restore saved equipped character & weapon skin)
    if (this.stats.unlockedSkins.includes(this.stats.equippedSkin)) {
      this.skin = this.stats.equippedSkin;
    }
    if (this.stats.unlockedWeaponSkins.includes(this.stats.equippedWeaponSkin)) {
      this.weaponSkin = this.stats.equippedWeaponSkin;
    }
    this.playerRig = createCharacterRig(this.skin, this.isSoftwareGl);
    this.playerRig.setWeaponSkin(this.weaponSkin);
    this.playerRig.setWeapon('ak47');
    this.playerRig.setArmorVisual(0, 0);
    this.scene.add(this.playerRig.root);
    this.placePlayerOnLobby();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();

    this.lastTime = performance.now();
    this.loop();
  }

  private placePlayerOnLobby(): void {
    const ly = groundHeightAt(0, -12) + 0.25;
    this.px = 0;
    this.py = ly;
    this.pz = -12;
    this.yaw = 0.35;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, this.yaw, 0);
    this.playerRig.setWeaponSkin(this.weaponSkin);
    this.playerRig.setWeapon('ak47');
    this.playerRig.setHolsteredWeapons(['ak47', 'awm', 'desert', 'pan'], 0);
    this.playerRig.setArmorVisual(0, 0);
    this.playerRig.setParachuteVisible(false);
    this.world.lobbyPlatform.visible = true;
    this.world.plane.group.visible = false;
    this.world.safeZoneRing.visible = false;
    this.world.safeZoneEdge.visible = false;
  }

  private syncBackWeapons(): void {
    this.playerRig.setHolsteredWeapons(
      this.slots.map((s) => (s ? s.id : null)),
      this.glooEquipped ? -1 : this.activeSlot
    );
  }

  // ---- PUBLIC API FOR REACT HUD ----
  public setSkin(s: SkinId): void {
    if (!this.stats.unlockedSkins.includes(s)) return;
    this.skin = s;
    this.stats.equippedSkin = s;
    saveStats(this.stats);
    this.applyLobbySkinPreview(s);
    this.emitHud();
  }

  public previewSkin(s: SkinId): void {
    if (this.phase !== 'lobby') return;
    this.applyLobbySkinPreview(s);
  }

  public restoreEquippedSkin(): void {
    if (this.phase !== 'lobby') return;
    this.playerRig.setSkin(this.skin);
  }

  public setLobbyShopOpen(open: boolean): void {
    this.lobbyFocusShop = open;
  }

  public beginLobbyDrag(): void {
    if (this.phase !== 'lobby') return;
    this.lobbyDragging = true;
    this.lobbySpinVel = 0;
  }

  public rotateLobbyCharacter(deltaPx: number): void {
    if (this.phase !== 'lobby') return;
    const step = deltaPx * 0.0115;
    this.lobbyCharYaw += step;
    this.lobbySpinVel = THREE.MathUtils.clamp(step * 42, -11, 11);
  }

  public endLobbyDrag(): void {
    this.lobbyDragging = false;
  }

  public resetLobbyCharacter(): void {
    if (this.phase !== 'lobby') return;
    this.lobbyCharYaw = 0.2;
    this.lobbySpinVel = 0;
  }

  public buySkin(s: SkinId): boolean {
    const spec = SKINS[s];
    if (this.stats.unlockedSkins.includes(s)) {
      this.setSkin(s);
      return true;
    }
    if (this.stats.coins < spec.price) {
      return false;
    }
    this.stats.coins -= spec.price;
    this.stats.unlockedSkins = [...this.stats.unlockedSkins, s];
    this.stats.equippedSkin = s;
    this.skin = s;
    saveStats(this.stats);
    this.audio.unlock();
    this.audio.playHealDone();
    this.applyLobbySkinPreview(s);
    this.emitHud();
    return true;
  }

  public setWeaponSkin(ws: WeaponSkinId): void {
    if (!this.stats.unlockedWeaponSkins.includes(ws)) return;
    this.weaponSkin = ws;
    this.stats.equippedWeaponSkin = ws;
    saveStats(this.stats);
    this.playerRig.setWeaponSkin(ws);
    this.emitHud();
  }

  public previewWeaponSkin(ws: WeaponSkinId, weaponId: WeaponId): void {
    if (this.phase !== 'lobby') return;
    this.playerRig.setWeaponSkin(ws);
    this.playerRig.setWeapon(weaponId);
  }

  public restoreEquippedWeaponSkin(): void {
    if (this.phase !== 'lobby') return;
    this.playerRig.setWeaponSkin(this.weaponSkin);
    this.playerRig.setWeapon('ak47');
  }

  public buyWeaponSkin(ws: WeaponSkinId): boolean {
    const spec = WEAPON_SKINS[ws];
    if (this.stats.unlockedWeaponSkins.includes(ws)) {
      this.setWeaponSkin(ws);
      return true;
    }
    if (this.stats.coins < spec.price) return false;
    this.stats.coins -= spec.price;
    this.stats.unlockedWeaponSkins = [...this.stats.unlockedWeaponSkins, ws];
    this.stats.equippedWeaponSkin = ws;
    this.weaponSkin = ws;
    saveStats(this.stats);
    this.audio.unlock();
    this.audio.playHealDone();
    this.playerRig.setWeaponSkin(ws);
    this.emitHud();
    return true;
  }

  private applyLobbySkinPreview(s: SkinId): void {
    this.playerRig.setSkin(s);
    this.world.lobbyGlowRingMat.color.setHex(SKINS[s].abilityHex);
    if (this.phase === 'lobby') {
      const kind = SKINS[s].abilityKind;
      this.skillVisualKind = kind;
      this.lobbySkillPreviewTimer = 2.8;
      this.playerRig.setSkillEffect(kind, 1.0);
    }
  }

  public setMode(m: MatchMode): void {
    this.mode = m;
    this.emitHud();
  }

  public setDifficulty(d: Difficulty): void {
    this.difficulty = d;
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public toggleTouchControls(): void {
    this.touchControlsEnabled = !this.touchControlsEnabled;
    this.emitHud();
  }

  public toggleAutoLoot(): void {
    this.autoLoot = !this.autoLoot;
    this.emitHud();
  }

  public setAutoFire(v: boolean): void {
    this.autoFire = v;
    this.emitHud();
  }

  public setAimAssistMode(mode: AimAssistMode): void {
    this.aimAssistMode = mode;
    this.lockedBotId = null;
    try {
      localStorage.setItem(AIM_ASSIST_KEY, mode);
    } catch {
      // ignore storage errors
    }
    this.emitHud();
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.graphicsQuality = q;
    try {
      localStorage.setItem(GRAPHICS_KEY, q);
    } catch {
      // ignore storage errors
    }
    this.applyGraphicsQuality(q);
    this.emitHud();
  }

  private applyGraphicsQuality(q: GraphicsQuality): void {
    const dpr = window.devicePixelRatio || 1;
    if (q === 'classico') {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.isTouchDevice ? 0.72 : 1);
      this.renderer.shadowMap.enabled = false;
      this.renderer.shadowMap.autoUpdate = false;
      this.sunLight.castShadow = false;
      this.renderer.toneMappingExposure = 1.0;
      this.hemiLight.color.setHex(0xbbe1ff);
      this.hemiLight.groundColor.setHex(0x5c6e44);
      this.hemiLight.intensity = 1.15;
      this.sunLight.color.setHex(0xfff1d0);
      this.sunLight.intensity = 1.72;
      this.rimLight.intensity = 0.28;
      this.scene.background = new THREE.Color(0x78c4f4);
      this.scene.fog = new THREE.Fog(0x9fd5f6, 135, 420);
      this.camera.far = 620;
      this.particleScale = 0.5;
      if (this.world) {
        this.world.waterUniforms.uUltra.value = 0.0;
        this.world.grassMesh.visible = false;
        this.world.flowersMesh.visible = false;
      }
      if (this.ambientMotes) this.ambientMotes.visible = false;
    } else if (q === 'ultra') {
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(dpr, this.isTouchDevice ? 1.15 : 1.55)
      );
      const useShadows = !this.isSoftwareGl;
      this.renderer.shadowMap.enabled = useShadows;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.type = this.isTouchDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = useShadows;
      if (useShadows) {
        const res = this.isTouchDevice ? 512 : 2048;
        this.sunLight.shadow.mapSize.set(res, res);
        const sd = this.isTouchDevice ? 58 : 80;
        this.sunLight.shadow.camera.left = -sd;
        this.sunLight.shadow.camera.right = sd;
        this.sunLight.shadow.camera.top = sd;
        this.sunLight.shadow.camera.bottom = -sd;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.renderer.toneMappingExposure = 1.22;
      this.hemiLight.color.setHex(0x8fd4ff);
      this.hemiLight.groundColor.setHex(0x4d6b34);
      this.hemiLight.intensity = 1.02;
      this.sunLight.color.setHex(0xffe8ba);
      this.sunLight.intensity = 2.65;
      this.rimLight.color.setHex(0x88ccff);
      this.rimLight.intensity = 0.85;
      this.scene.background = new THREE.Color(0x5eb8f6);
      this.scene.fog = new THREE.Fog(0x9ad4f8, 210, 770);
      this.camera.far = 980;
      this.particleScale = this.isTouchDevice ? 0.8 : 1.25;
      if (this.world) {
        this.world.waterUniforms.uUltra.value = 1.0;
        this.world.grassMesh.visible = true;
        this.world.flowersMesh.visible = true;
      }
      if (this.ambientMotes) this.ambientMotes.visible = !this.isTouchDevice;
    } else {
      // padrao (ultra-smooth high FPS tuned on mobile)
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(dpr, this.isTouchDevice ? 0.85 : 1.15)
      );
      const useShadows = !this.isSoftwareGl;
      this.renderer.shadowMap.enabled = useShadows;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sunLight.castShadow = useShadows;
      if (useShadows) {
        this.sunLight.shadow.mapSize.set(this.isTouchDevice ? 512 : 1024, this.isTouchDevice ? 512 : 1024);
        const sd = this.isTouchDevice ? 54 : 88;
        this.sunLight.shadow.camera.left = -sd;
        this.sunLight.shadow.camera.right = sd;
        this.sunLight.shadow.camera.top = sd;
        this.sunLight.shadow.camera.bottom = -sd;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.renderer.toneMappingExposure = 1.12;
      this.hemiLight.color.setHex(0xb8e6ff);
      this.hemiLight.groundColor.setHex(0x56703d);
      this.hemiLight.intensity = 0.96;
      this.sunLight.color.setHex(0xfff2d2);
      this.sunLight.intensity = 2.15;
      this.rimLight.color.setHex(0x9bd2ff);
      this.rimLight.intensity = 0.48;
      this.scene.background = new THREE.Color(0x6ec0f5);
      this.scene.fog = new THREE.Fog(0x9ad4f7, 175, 560);
      this.camera.far = 760;
      this.particleScale = 0.65;
      if (this.world) {
        this.world.waterUniforms.uUltra.value = 0.58;
        this.world.grassMesh.visible = true;
        this.world.flowersMesh.visible = false;
      }
      if (this.ambientMotes) this.ambientMotes.visible = false;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
  }

  public selectGrenade(t: GrenadeType): void {
    this.selectedGrenade = t;
    this.emitHud();
  }

  public cycleGrenade(): void {
    const order: GrenadeType[] = ['smoke', 'frag', 'flash'];
    const idx = order.indexOf(this.selectedGrenade);
    for (let step = 1; step <= order.length; step++) {
      const next = order[(idx + step) % order.length];
      if (this.grenades[next] > 0) {
        this.selectedGrenade = next;
        this.emitHud();
        return;
      }
    }
    this.selectedGrenade = order[(idx + 1) % order.length];
    this.emitHud();
  }

  public openWeaponChest(): void {
    if (this.phase !== 'playing' || this.mode !== 'training') return;
    this.backpackOpen = false;
    this.weaponChestOpen = true;
    this.ads = false;
    this.mouseDown = false;
    this.mobileInput.firing = false;
    this.draggingLook = false;
    try {
      document.exitPointerLock?.();
    } catch {
      // ignore
    }
    this.emitHud();
  }

  public closeWeaponChest(): void {
    if (!this.weaponChestOpen) return;
    this.weaponChestOpen = false;
    this.emitHud();
  }

  public openBackpack(): void {
    if (this.phase !== 'playing') return;
    this.weaponChestOpen = false;
    this.backpackOpen = true;
    this.ads = false;
    this.mouseDown = false;
    this.mobileInput.firing = false;
    this.draggingLook = false;
    try {
      document.exitPointerLock?.();
    } catch {
      // ignore
    }
    this.emitHud();
  }

  public closeBackpack(): void {
    if (!this.backpackOpen) return;
    this.backpackOpen = false;
    this.emitHud();
  }

  public toggleBackpack(): void {
    if (this.backpackOpen) this.closeBackpack();
    else this.openBackpack();
  }

  public swapWeaponSlots(fromIdx: number, toIdx: number): void {
    if (this.phase !== 'playing') return;
    if (fromIdx < 0 || fromIdx > 3 || toIdx < 0 || toIdx > 3 || fromIdx === toIdx) return;
    const tmp = this.slots[fromIdx];
    this.slots[fromIdx] = this.slots[toIdx];
    this.slots[toIdx] = tmp;

    // Keep the player holding the exact same weapon if they moved it
    if (this.activeSlot === fromIdx && this.slots[toIdx]) {
      this.activeSlot = toIdx;
    } else if (this.activeSlot === toIdx && this.slots[fromIdx]) {
      this.activeSlot = fromIdx;
    } else if (!this.slots[this.activeSlot]) {
      const next = this.slots.findIndex((s) => s !== null);
      if (next >= 0) this.activeSlot = next;
    }

    const active = this.slots[this.activeSlot];
    if (active) this.playerRig.setWeapon(active.id);
    this.syncBackWeapons();
    this.reloading = false;
    this.reloadTimer = 0;
    this.audio.playWeaponSwitch();
    this.emitHud();
  }

  public dropWeaponSlot(slotIdx: number): void {
    if (this.phase !== 'playing') return;
    if (slotIdx < 0 || slotIdx > 3) return;
    const wep = this.slots[slotIdx];
    if (!wep) return;
    const occupiedCount = this.slots.filter(Boolean).length;
    if (occupiedCount <= 1) return;

    const spec = WEAPON_SPECS[wep.id];
    const dropX = this.px - Math.sin(this.yaw) * 1.65;
    const dropZ = this.pz - Math.cos(this.yaw) * 1.65;
    const dropY = groundHeightAt(dropX, dropZ);
    this.spawnLoot({
      type: 'weapon',
      weaponId: wep.id,
      amount: wep.ammo > 0 ? wep.ammo : spec.magSize,
      x: dropX,
      y: dropY,
      z: dropZ,
    });

    this.slots[slotIdx] = null;
    if (this.activeSlot === slotIdx || !this.slots[this.activeSlot]) {
      const next = this.slots.findIndex((s) => s !== null);
      if (next >= 0) {
        this.activeSlot = next;
        this.playerRig.setWeapon(this.slots[next]!.id);
      }
    }
    this.syncBackWeapons();
    this.reloading = false;
    this.reloadTimer = 0;
    this.ads = false;
    this.audio.playPickup();
    this.emitHud();
  }

  public equipFromChest(weaponId: WeaponId): void {
    if (this.mode !== 'training') return;
    const spec = WEAPON_SPECS[weaponId];
    let targetSlot = this.activeSlot <= 1 ? this.activeSlot : 0;
    if (weaponId === 'pan') {
      targetSlot = 3;
    } else if (weaponId === 'g18' || weaponId === 'desert') {
      targetSlot = 2;
    }
    this.slots[targetSlot] = { id: weaponId, ammo: spec.magSize };
    this.activeSlot = targetSlot;
    this.reloading = false;
    this.ads = false;
    if (spec.ammoType !== 'none') {
      this.ammoReserve[spec.ammoType] = 999;
    }
    this.playerRig.setWeapon(weaponId);
    this.syncBackWeapons();
    this.audio.playPickup();
    this.weaponChestOpen = false;
    this.setZoneAlert(`Equipado: ${spec.name}`, 1.6);
    this.emitHud();
  }

  public refillTrainingSupplies(): void {
    if (this.mode !== 'training') return;
    this.hp = this.maxHp;
    this.ep = 200;
    this.ammoReserve = { ar: 999, smg: 999, sg: 999, sr: 999 };
    this.medkits = 99;
    this.glooCount = 99;
    this.grenades = { smoke: 99, frag: 99, flash: 99 };
    const inst = this.slots[this.activeSlot];
    if (inst) {
      inst.ammo = WEAPON_SPECS[inst.id].magSize;
    }
    this.audio.playHealDone();
    this.setZoneAlert('Suprimentos reabastecidos!', 1.6);
    this.emitHud();
  }

  public startAimGrenade(explicitType?: GrenadeType): void {
    if (this.phase !== 'playing') return;
    const type = explicitType ?? this.selectedGrenade;
    if (this.grenades[type] <= 0) {
      const names: Record<GrenadeType, string> = {
        smoke: 'Granada de Fumaça',
        frag: 'Granada Explosiva',
        flash: 'Granada de Luz',
      };
      this.setZoneAlert(`Sem ${names[type]}!`, 1.3);
      return;
    }
    this.selectedGrenade = type;
    this.aimingGrenade = type;
    if (this.glooEquipped) this.unequipGloo(true);
    this.ads = false;
    this.mouseDown = false;
    this.mobileInput.firing = false;
    this.updateGrenadeArcPreview();
    this.emitHud();
  }

  public releaseAimGrenade(explicitType?: GrenadeType): void {
    const type = explicitType ?? this.aimingGrenade ?? this.selectedGrenade;
    this.aimingGrenade = null;
    this.grenadeArcGroup.visible = false;
    this.throwGrenade(type);
  }

  public cancelAimGrenade(): void {
    if (!this.aimingGrenade) return;
    this.aimingGrenade = null;
    this.grenadeArcGroup.visible = false;
    this.emitHud();
  }

  private computeGrenadeLaunch(type: GrenadeType): {
    sx: number;
    sy: number;
    sz: number;
    vx: number;
    vy: number;
    vz: number;
  } {
    const camDir = _camForward;
    this.camera.getWorldDirection(camDir);
    camDir.normalize();

    const maxRange = type === 'smoke' ? 28 : type === 'flash' ? 30 : 34;
    const camHit = this.raycastSolid(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      camDir.x,
      camDir.y,
      camDir.z,
      maxRange + 6
    );

    const sx = this.px + Math.sin(this.yaw) * 0.42 + Math.cos(this.yaw) * 0.22;
    const sy = this.py + (this.stance === 'prone' ? 0.65 : this.stance === 'crouch' ? 1.15 : 1.52);
    const sz = this.pz + Math.cos(this.yaw) * 0.42 - Math.sin(this.yaw) * 0.22;

    // Target point right under the crosshair (eliminates third-person shoulder parallax!)
    const aimDist = camHit.box ? Math.max(1.2, camHit.dist) : maxRange;
    const tx = this.camera.position.x + camDir.x * aimDist;
    const ty = this.camera.position.y + camDir.y * aimDist;
    const tz = this.camera.position.z + camDir.z * aimDist;

    const dx = tx - sx;
    const dz = tz - sz;
    const horizDist = Math.hypot(dx, dz);
    const grav = 21;

    // Looking down near feet: gentle close toss (perfect for dropping smoke on yourself!)
    if (horizDist < 4.5 && camDir.y < -0.2) {
      const tShort = 0.45;
      return {
        sx,
        sy,
        sz,
        vx: dx / tShort,
        vy: Math.max(1.2, (ty - sy + 0.5 * grav * tShort * tShort) / tShort),
        vz: dz / tShort,
      };
    }

    const clampedDist = Math.max(2.5, Math.min(maxRange, horizDist));
    const speedXZ = Math.max(5.5, Math.min(20.5, 5.2 + clampedDist * 0.52));
    const flightTime = Math.max(0.32, Math.min(1.65, clampedDist / speedXZ));
    const dirX = horizDist > 0.01 ? dx / horizDist : Math.sin(this.yaw);
    const dirZ = horizDist > 0.01 ? dz / horizDist : Math.cos(this.yaw);

    // Solve exact parabolic vy to hit aimed height (ty) at flightTime
    const rawVy = (ty - sy + 0.5 * grav * flightTime * flightTime) / flightTime;
    const vy = Math.max(1.0, Math.min(15.5, rawVy));

    return {
      sx,
      sy,
      sz,
      vx: dirX * (clampedDist / flightTime),
      vy,
      vz: dirZ * (clampedDist / flightTime),
    };
  }

  private updateGrenadeArcPreview(): void {
    if (this.phase !== 'playing' || !this.aimingGrenade) {
      this.grenadeArcGroup.visible = false;
      return;
    }
    const type = this.aimingGrenade;
    const launch = this.computeGrenadeLaunch(type);
    const colorHex = type === 'frag' ? 0xef4444 : type === 'flash' ? 0xfacc15 : 0xe2e8f0;
    const blastRadius = type === 'frag' ? 9.0 : type === 'flash' ? 12.0 : 8.0;

    this.grenadeArcDotMat.color.setHex(colorHex);
    this.grenadeArcRingMat.color.setHex(colorHex);
    this.grenadeArcFillMat.color.setHex(colorHex);

    let px = launch.sx;
    let py = launch.sy;
    let pz = launch.sz;
    let vx = launch.vx;
    let vy = launch.vy;
    let vz = launch.vz;
    const stepDt = 0.095;
    let landX = px;
    let landY = py;
    let landZ = pz;
    let landed = false;

    for (let i = 0; i < this.grenadeArcDots.length; i++) {
      const dot = this.grenadeArcDots[i];
      if (landed) {
        dot.visible = false;
        continue;
      }
      vy -= 21 * stepDt;
      const nx = px + vx * stepDt;
      const ny = py + vy * stepDt;
      const nz = pz + vz * stepDt;

      const sLen = Math.hypot(nx - px, ny - py, nz - pz);
      if (sLen > 0.001) {
        const hit = this.raycastSolid(px, py, pz, (nx - px) / sLen, (ny - py) / sLen, (nz - pz) / sLen, sLen);
        if (hit.box) {
          landX = px + ((nx - px) / sLen) * hit.dist;
          landY = py + ((ny - py) / sLen) * hit.dist;
          landZ = pz + ((nz - pz) / sLen) * hit.dist;
          dot.position.set(landX, landY, landZ);
          dot.visible = true;
          landed = true;
          continue;
        }
      }

      px = nx;
      py = ny;
      pz = nz;
      const gy = Math.max(WATER_LEVEL + 0.08, groundHeightAt(px, pz)) + 0.08;
      if (py <= gy) {
        landX = px;
        landY = gy;
        landZ = pz;
        dot.position.set(landX, landY, landZ);
        dot.visible = true;
        landed = true;
      } else {
        dot.position.set(px, py, pz);
        dot.scale.setScalar(1 - i * 0.025);
        dot.visible = true;
        landX = px;
        landY = gy;
        landZ = pz;
      }
    }

    const ringScale = Math.min(blastRadius * 0.35, 3.0);
    this.grenadeArcRing.position.set(landX, landY + 0.06, landZ);
    this.grenadeArcRing.scale.setScalar(ringScale);
    this.grenadeArcFill.position.set(landX, landY + 0.05, landZ);
    this.grenadeArcFill.scale.setScalar(ringScale);
    this.grenadeArcGroup.visible = true;
  }

  public throwGrenade(explicitType?: GrenadeType): void {
    if (this.phase !== 'playing') return;
    const type = explicitType ?? this.selectedGrenade;
    if (this.grenades[type] <= 0) {
      const names: Record<GrenadeType, string> = {
        smoke: 'Granada de Fumaça',
        frag: 'Granada Explosiva',
        flash: 'Granada de Luz',
      };
      this.setZoneAlert(`Sem ${names[type]}!`, 1.3);
      return;
    }
    this.grenades[type] -= 1;
    this.selectedGrenade = type;
    this.aimingGrenade = null;
    this.grenadeArcGroup.visible = false;
    this.healing = false;
    this.eatingMushroom = null;
    this.reloading = false;

    const launch = this.computeGrenadeLaunch(type);
    const gMesh = this.createGrenadeMesh(type);
    gMesh.position.set(launch.sx, launch.sy, launch.sz);
    this.dynamicGroup.add(gMesh);

    const indicatorMat = (gMesh.userData.indicatorMat as THREE.MeshBasicMaterial) ??
      new THREE.MeshBasicMaterial({ color: 0xffffff });
    const maxFuse = type === 'smoke' ? 1.15 : type === 'flash' ? 1.35 : 2.15;

    this.thrownGrenades.push({
      id: `gren_${++this.seq}`,
      type,
      mesh: gMesh,
      indicatorMat,
      x: launch.sx,
      y: launch.sy,
      z: launch.sz,
      vx: launch.vx,
      vy: launch.vy,
      vz: launch.vz,
      fuse: maxFuse,
      maxFuse,
      bounced: false,
      owner: 'player',
    });

    this.audio.playGrenadeThrow();
    const labelMap: Record<GrenadeType, string> = {
      smoke: 'Fumaça lançada!',
      frag: 'Granada lançada!',
      flash: 'Flash lançada!',
    };
    this.setZoneAlert(labelMap[type], 1.1);
    this.emitHud();
  }

  public setTouchSensitivity(v: number): void {
    this.touchSensitivity = Math.max(0.4, Math.min(2.2, v));
    this.emitHud();
  }

  public toggleFullscreen(): void {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial in sandbox
    }
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing' && this.phase !== 'skydiving' && this.phase !== 'plane') return;
    if (this.weaponChestOpen || this.backpackOpen) return;
    const activeWep = this.slots[this.activeSlot];
    const activeSpec = activeWep ? WEAPON_SPECS[activeWep.id] : WEAPON_SPECS.pan;
    const baseSens = this.ads
      ? activeSpec.scopeType === '4x'
        ? 0.0014
        : activeSpec.scopeType === '2x'
        ? 0.0022
        : 0.0028
      : 0.0042;
    let sensX = baseSens * this.touchSensitivity;
    let sensY = sensX;
    // Free Fire-style sticky aim friction ONLY while actively firing: tight horizontal lock, crisp upward "capa" drag release
    const isFiring = this.mouseDown || this.mobileInput.firing;
    if (
      this.phase === 'playing' &&
      isFiring &&
      (this.targetLocked || this.lockedBotId) &&
      this.aimAssistMode !== 'off'
    ) {
      const isPadrao = this.aimAssistMode === 'padrao';
      const horizSlow = isPadrao ? 0.46 : 0.72;
      sensX *= horizSlow;
      if (dy < -0.6) {
        // Free upward glide from chest straight to head ("puxar capa")
        sensY *= isPadrao ? 1.12 : 0.98;
        this.capaPullTimer = 0.24;
      } else {
        sensY *= isPadrao ? 0.52 : 0.78;
      }
    } else if (dy < -1.0) {
      this.capaPullTimer = 0.16;
    }
    this.lastLookDy = dy;
    this.yaw -= dx * sensX;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sensY, -0.58, 0.85);
  }

  public setMobileInput(partial: Partial<MobileInputState>): void {
    if (partial.moveX !== undefined) this.mobileInput.moveX = partial.moveX;
    if (partial.moveY !== undefined) this.mobileInput.moveY = partial.moveY;
    if (partial.sprint !== undefined) this.mobileInput.sprint = partial.sprint;
    if (partial.firing !== undefined) {
      if (partial.firing && this.glooEquipped && this.phase === 'playing') {
        this.audio.unlock();
        this.placeGlooWallNow();
        this.mobileInput.firing = false;
        return;
      }
      this.mobileInput.firing = partial.firing;
      if (partial.firing) this.audio.unlock();
    }
  }

  public startMatch(): void {
    this.isSquadMatch = false;
    this.net = null;
    this.localPlayerId = null;
    this.localSlot = 0;
    this.localPlayerName = 'Você';
    this.beginMatchInternal(null, [], null);
  }

  public startSquadMatch(
    match: SharedMatchSeed,
    members: SquadMemberState[],
    localId: string,
    net: SquadNetClient
  ): void {
    this.mode = match.mode;
    this.difficulty = match.difficulty;
    this.isSquadMatch = true;
    this.net = net;
    this.localPlayerId = localId;
    const me = members.find((m) => m.id === localId);
    this.localSlot = me?.slot ?? 0;
    this.localPlayerName = me?.name ?? 'Você';
    this.beginMatchInternal(match, members, localId);
  }

  private beginMatchInternal(
    shared: SharedMatchSeed | null,
    members: SquadMemberState[],
    localId: string | null
  ): void {
    this.audio.unlock();
    this.clearMatchEntities();

    // Reset world barrels
    for (const b of this.world.barrels) {
      b.hp = 45;
      b.exploded = false;
      b.mesh.visible = true;
      const box = this.world.colliders[b.boxIndex];
      if (box) {
        box.blocksBullets = true;
        box.blocksMovement = true;
      }
    }

    const botCount = shared ? shared.botCount : this.mode === 'blitz' ? 15 : 29;
    this.totalSurvivors = shared ? shared.totalSurvivors : botCount + 1;
    this.kills = 0;
    this.headshots = 0;
    this.damageDealt = 0;
    this.survivalTime = 0;
    this.placement = this.totalSurvivors;
    this.coinsEarned = 0;
    this.xpEarned = 0;
    this.levelUps = 0;
    this.levelBonusCoins = 0;
    this.airdropSpawnedAt = false;
    this.airdropTimer = this.mode === 'blitz' ? 25 : 42;
    this.netStateTimer = 0;

    // Player vitals & starter loadout (G18 + Panela + 1 Medkit + 2 Gloo Walls like Free Fire!)
    this.hp = this.maxHp;
    this.ep = 0;
    this.vestLevel = 0;
    this.vestDur = 0;
    this.helmetLevel = 0;
    this.helmetDur = 0;
    this.stance = 'stand';
    this.ads = false;
    this.healing = false;
    this.eatingMushroom = null;
    this.eatTimer = 0;
    this.reloading = false;
    this.parachuteOpen = false;
    this.slots = [null, null, { id: 'g18', ammo: 15 }, { id: 'pan', ammo: 1 }];
    this.activeSlot = 2;
    this.previousSlot = 3;
    this.ammoReserve = { ar: 0, smg: 45, sg: 0, sr: 0 };
    this.medkits = 1;
    this.glooCount = 2;
    this.glooEquipped = false;
    this.glooPreviewGroup.visible = false;
    this.grenades = { smoke: 2, frag: 2, flash: 1 };
    this.selectedGrenade = 'smoke';
    this.skillActiveTimer = 0;
    this.skillCooldownTimer = 0;
    this.skillVisualKind = 'none';
    this.lobbySkillPreviewTimer = 0;
    this.lockedBotId = null;
    this.lastLookDy = 0;
    this.capaPullTimer = 0;
    this.wasEngagedFiring = false;
    this.playerRig.setWeaponSkin(this.weaponSkin);
    this.playerRig.setGlooInHand(false);
    this.playerRig.setWeapon('g18');
    this.syncBackWeapons();
    this.playerRig.setArmorVisual(0, 0);
    this.playerRig.setSkillEffect('none');
    this.playerRig.setParachuteVisible(false);
    this.world.lobbyPlatform.visible = false;

    // Clear feedback
    this.floatingDamages = [];
    this.killFeed = [];
    this.hitMarker = 'none';
    this.damageFlash = 0;
    this.damageAngle = null;
    this.flashBlind = 0;
    this.inSmoke = 0;
    this.zoneAlertText = null;
    this.squadPings = [];

    // Setup plane path (shared across squad in online matches!)
    if (shared) {
      this.planeStartX = shared.planeStartX;
      this.planeStartZ = shared.planeStartZ;
      this.planeEndX = shared.planeEndX;
      this.planeEndZ = shared.planeEndZ;
    } else {
      const a = Math.random() * Math.PI * 2;
      const offset = (Math.random() - 0.5) * 105;
      const nx = -Math.sin(a);
      const nz = Math.cos(a);
      this.planeStartX = Math.cos(a) * -265 + nx * offset;
      this.planeStartZ = Math.sin(a) * -265 + nz * offset;
      this.planeEndX = Math.cos(a) * 265 + nx * offset;
      this.planeEndZ = Math.sin(a) * 265 + nz * offset;
    }
    this.planeProgress = 0.04;
    this.planeY = 168;
    this.yaw = Math.atan2(this.planeEndX - this.planeStartX, this.planeEndZ - this.planeStartZ) + Math.PI;
    this.bodyYaw = this.yaw;
    this.pitch = 0.36;
    this.world.plane.group.visible = true;
    this.playerRig.root.visible = false;

    // Setup safe zone phase 0 (shared target in squad matches!)
    this.zonePhase = 0;
    this.zoneShrinking = false;
    this.zoneTimer = ZONE_PHASES[0].wait;
    this.zoneCurrentX = 0;
    this.zoneCurrentZ = 0;
    this.zoneCurrentRadius = this.mode === 'blitz' ? 185 : 255;
    this.zoneStartX = this.zoneCurrentX;
    this.zoneStartZ = this.zoneCurrentZ;
    this.zoneStartRadius = this.zoneCurrentRadius;
    if (shared) {
      this.zoneTargetX = shared.zoneTargetX;
      this.zoneTargetZ = shared.zoneTargetZ;
    } else {
      const nextAngle = Math.random() * Math.PI * 2;
      const nextDist = 26 + Math.random() * 52;
      this.zoneTargetX = Math.cos(nextAngle) * nextDist;
      this.zoneTargetZ = Math.sin(nextAngle) * nextDist;
    }
    this.zoneTargetRadius = ZONE_PHASES[0].targetRadius * (this.mode === 'blitz' ? 0.75 : 1);
    this.world.safeZoneRing.visible = true;
    this.world.safeZoneEdge.visible = true;
    this.updateZoneMeshes();

    // Dedicated Treinamento mode: flat firing lane, stationary target dummy, 3D Baú de Armas, infinite supplies
    if (!shared && this.mode === 'training') {
      this.setupTrainingRange();
      return;
    }

    // Populate island loot
    this.spawnAllLoot();

    // Spawn AI bot survivors inside the plane
    this.spawnBots(botCount);

    // Spawn live 3D rigs for remote squadmates
    if (shared && localId) {
      for (const m of members) {
        if (m.id === localId) continue;
        this.upsertRemotePeer(m);
      }
    }

    this.phase = 'plane';
    this.stats.matches += 1;
    saveStats(this.stats);
    this.emitHud();
  }

  private createFloatingLabel(text: string, bg: string, border: string, color: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.fillRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.fillStyle = color;
    ctx.font = 'bold 28px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
    const tex = canvasToDataTexture(canvas, true);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.2, 0.55, 1);
    sprite.renderOrder = 10;
    return sprite;
  }

  private findClearTrainingSpot(): { x: number; z: number } {
    // Prefer scenic North coastal bay so looking downrange (-Z) frames the sparkling turquoise ocean & foam!
    const angles = [-Math.PI / 2, -Math.PI / 2 + 0.14, -Math.PI / 2 - 0.14, -Math.PI / 2 + 0.28, -Math.PI / 2 - 0.28];
    for (const ang of angles) {
      const rEdge = islandRadiusAtAngle(ang);
      const r = Math.min(198, rEdge - 58);
      const cx = Math.round(Math.cos(ang) * r);
      const cz = Math.round(Math.sin(ang) * r);
      if (cz - 34 < -238 || Math.abs(cx) + 22 > 238) continue;
      const blocked = this.world.colliders.some(
        (b) =>
          b.blocksMovement &&
          b.maxX > cx - 17 &&
          b.minX < cx + 22 &&
          b.maxZ > cz - 35 &&
          b.minZ < cz + 8
      );
      if (!blocked) return { x: cx, z: cz };
    }
    const fallbackR = Math.min(182, islandRadiusAtAngle(-Math.PI / 2) - 58);
    return { x: 0, z: -Math.round(fallbackR) };
  }

  private setupTrainingRange(): void {
    const spot = this.findClearTrainingSpot();
    const cx = spot.x;
    const cz = spot.z;

    // Choose a flush, solid coastal elevation so courtyard props never sink or float
    const maxGround = Math.max(
      groundHeightAt(cx, cz),
      groundHeightAt(cx - 8, cz - 12),
      groundHeightAt(cx + 8, cz - 12),
      groundHeightAt(cx, cz - 24),
      groundHeightAt(cx, cz + 5)
    );
    const deckY = Math.max(WATER_LEVEL + 1.85, maxGround + 0.18);

    this.px = cx;
    this.py = deckY;
    this.pz = cz;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.grounded = true;
    this.yaw = 0; // Look straight toward -Z: targets + sparkling turquoise ocean behind them!
    this.bodyYaw = 0;
    this.pitch = 0.02;
    this.world.plane.group.visible = false;
    this.world.safeZoneRing.visible = false;
    this.world.safeZoneEdge.visible = false;
    this.playerRig.root.visible = true;

    // Unlimited training loadout
    this.slots = [
      { id: 'xm8', ammo: WEAPON_SPECS.xm8.magSize },
      { id: 'ump', ammo: WEAPON_SPECS.ump.magSize },
      { id: 'desert', ammo: WEAPON_SPECS.desert.magSize },
      { id: 'pan', ammo: 1 },
    ];
    this.activeSlot = 0;
    this.ammoReserve = { ar: 999, smg: 999, sg: 999, sr: 999 };
    this.medkits = 99;
    this.glooCount = 99;
    this.grenades = { smoke: 99, frag: 99, flash: 99 };
    this.ep = 200;
    this.trainingDummyHits = 0;
    this.totalSurvivors = 4;
    this.playerRig.setWeapon('xm8');
    this.syncBackWeapons();

    // Register walkable courtyard & seaside wooden pier decks
    this.trainingDeckRects = [
      { minX: cx - 15.5, maxX: cx + 11.5, minZ: cz - 32.5, maxZ: cz + 7.5, y: deckY },
      // Wooden coastal pier extending right toward the turquoise ocean & waves
      { minX: cx + 11.0, maxX: cx + 21.5, minZ: cz - 49.0, maxZ: cz - 4.0, y: deckY - 0.14 },
    ];
    this.trainingBullseyes = [];

    const rangeGroup = new THREE.Group();
    const seabedY = WATER_LEVEL - 3.6;

    // Shared lightweight materials (minimal draw overhead on mobile GPUs)
    const matConcrete = new THREE.MeshStandardMaterial({ color: 0xd9d2be, roughness: 0.9, metalness: 0.02 });
    const matSlabSide = new THREE.MeshStandardMaterial({ color: 0x7b7f82, roughness: 0.92, metalness: 0.05 });
    const matAsphalt = new THREE.MeshStandardMaterial({ color: 0x454d59, roughness: 0.95, metalness: 0.02 });
    const matSteel = new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.45, metalness: 0.65 });
    const matOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.18 });
    const matYellow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const matCyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 });
    const matWhiteLine = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const matWood = new THREE.MeshStandardMaterial({ color: 0x9c6d42, roughness: 0.86, metalness: 0.02 });
    const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.9, metalness: 0.02 });
    const matCrate = new THREE.MeshStandardMaterial({ color: 0xb68952, roughness: 0.82, metalness: 0.05 });
    const matSandbag = new THREE.MeshStandardMaterial({ color: 0xc2af82, roughness: 0.96, metalness: 0.0 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.55 });
    const matTargetRed = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    const matTargetWhite = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const matTargetGold = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

    const pushTrainingCollider = (
      minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number,
      kind: 'wall' | 'crate' = 'crate'
    ) => {
      this.world.colliders.push({
        minX, maxX, minY, maxY, minZ, maxZ,
        kind,
        blocksBullets: true,
        blocksMovement: true,
        refId: 'training_prop',
      });
    };

    // 1. Main Free Fire Paved Courtyard Foundation (deep plinth so zero floating edges!)
    const courtW = 27.0;
    const courtD = 40.0;
    const courtCenterX = cx - 2.0;
    const courtCenterZ = cz - 12.5;
    const slabH = deckY - seabedY;
    const courtSlab = new THREE.Mesh(new THREE.BoxGeometry(courtW, slabH, courtD), matSlabSide);
    courtSlab.position.set(courtCenterX, seabedY + slabH / 2 - 0.02, courtCenterZ);
    courtSlab.receiveShadow = true;
    rangeGroup.add(courtSlab);

    const courtTop = new THREE.Mesh(new THREE.BoxGeometry(courtW - 0.2, 0.06, courtD - 0.2), matConcrete);
    courtTop.position.set(courtCenterX, deckY - 0.01, courtCenterZ);
    courtTop.receiveShadow = true;
    rangeGroup.add(courtTop);

    // Shooting lane darker asphalt carpet straight ahead (-Z)
    const laneCarpet = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 31.0), matAsphalt);
    laneCarpet.rotation.x = -Math.PI / 2;
    laneCarpet.position.set(cx + 0.2, deckY + 0.025, cz - 15.5);
    laneCarpet.receiveShadow = true;
    rangeGroup.add(laneCarpet);

    // Signature Free Fire orange firing line + distance bars (10m, 15m, 20m, 28m)
    const fireLine = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 0.42), matOrange);
    fireLine.rotation.x = -Math.PI / 2;
    fireLine.position.set(cx + 0.2, deckY + 0.032, cz - 2.6);
    rangeGroup.add(fireLine);

    for (const d of [10, 15, 20, 28]) {
      const tz = cz - d;
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 0.16), matWhiteLine);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(cx + 0.2, deckY + 0.03, tz);
      rangeGroup.add(bar);
      const distBadge = this.createFloatingLabel(`${d}m`, 'rgba(15,23,42,0.82)', '#fbbf24', '#f8fafc');
      distBadge.scale.set(1.35, 0.36, 1);
      distBadge.position.set(cx + 7.9, deckY + 0.65, tz);
      rangeGroup.add(distBadge);
    }

    // 2. Overhead Free Fire Firing Range Archway & Slanted Sun Canopy
    const pillarGeo = new THREE.BoxGeometry(0.45, 4.4, 0.45);
    for (const pxOff of [-7.3, 7.7]) {
      const pFront = new THREE.Mesh(pillarGeo, matSteel);
      pFront.position.set(cx + pxOff, deckY + 2.2, cz - 2.5);
      rangeGroup.add(pFront);
      const pBack = new THREE.Mesh(pillarGeo, matSteel);
      pBack.position.set(cx + pxOff, deckY + 2.1, cz + 3.2);
      rangeGroup.add(pBack);
      // Orange hazard base sleeve
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.9, 0.54), matOrange);
      sleeve.position.set(cx + pxOff, deckY + 0.45, cz - 2.5);
      rangeGroup.add(sleeve);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.24, 6.8), matRoof);
    canopy.position.set(cx + 0.2, deckY + 4.45, cz + 0.35);
    canopy.rotation.x = 0.05;
    rangeGroup.add(canopy);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(16.3, 0.42, 0.24), matOrange);
    fascia.position.set(cx + 0.2, deckY + 4.3, cz - 3.05);
    rangeGroup.add(fascia);
    const fasciaGlow = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.08, 0.1), matYellow);
    fasciaGlow.position.set(cx + 0.2, deckY + 4.08, cz - 3.12);
    rangeGroup.add(fasciaGlow);

    const signBanner = this.createFloatingLabel('ILHA DE TREINAMENTO', 'rgba(15,23,42,0.9)', '#f97316', '#ffffff');
    signBanner.scale.set(5.2, 1.0, 1);
    signBanner.position.set(cx + 0.2, deckY + 5.15, cz - 3.0);
    rangeGroup.add(signBanner);

    // 3. Dedicated Gloo Wall Practice Zone ("ÁREA DE GELO") on left side
    const glooPad = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 12.0), new THREE.MeshBasicMaterial({ color: 0x0c4a6e, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
    glooPad.rotation.x = -Math.PI / 2;
    glooPad.position.set(cx - 11.4, deckY + 0.03, cz - 14.0);
    rangeGroup.add(glooPad);
    for (const bxOff of [-14.8, -8.0]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 12.0), matCyanGlow);
      strip.position.set(cx + bxOff, deckY + 0.04, cz - 14.0);
      rangeGroup.add(strip);
    }
    const glooLabel = this.createFloatingLabel('ÁREA DE GELO', 'rgba(8,47,73,0.88)', '#22d3ee', '#e0f2fe');
    glooLabel.scale.set(2.8, 0.56, 1);
    glooLabel.position.set(cx - 11.4, deckY + 1.5, cz - 19.6);
    rangeGroup.add(glooLabel);

    // 4. Tactical Cover Barriers (concrete jersey barriers + crates + sandbags)
    const addBarrier = (bx: number, bz: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(bx, deckY + h / 2, bz);
      m.castShadow = !this.isTouchDevice;
      m.receiveShadow = true;
      rangeGroup.add(m);
      pushTrainingCollider(bx - w / 2, bx + w / 2, deckY, deckY + h, bz - d / 2, bz + d / 2, 'crate');
    };
    addBarrier(cx - 5.2, cz - 5.2, 2.8, 1.05, 0.55, matSlabSide);
    addBarrier(cx + 5.6, cz - 5.4, 2.8, 1.05, 0.55, matSlabSide);
    addBarrier(cx + 5.8, cz - 12.5, 1.6, 1.3, 1.6, matCrate);
    addBarrier(cx - 6.0, cz - 16.5, 2.4, 0.92, 0.65, matSandbag);
    addBarrier(cx + 0.2, cz - 32.0, 26.8, 0.95, 0.55, matSlabSide); // Low oceanfront safety wall

    // Orange top stripe along oceanfront coastal wall
    const wallTrim = new THREE.Mesh(new THREE.BoxGeometry(26.9, 0.14, 0.6), matOrange);
    wallTrim.position.set(courtCenterX, deckY + 0.96, cz - 32.0);
    rangeGroup.add(wallTrim);

    // Low concrete divider on back side
    addBarrier(courtCenterX, cz + 7.2, 26.8, 1.15, 0.5, matSlabSide);

    // 5. Iconic Wooden Seaside Pier extending directly over the sparkling turquoise ocean & foam!
    const pierY = deckY - 0.14;
    const pierW = 10.2;
    const pierD = 45.0;
    const pierCX = cx + 16.3;
    const pierCZ = cz - 26.5;
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.26, pierD), matWood);
    pierDeck.position.set(pierCX, pierY - 0.13, pierCZ);
    pierDeck.receiveShadow = true;
    rangeGroup.add(pierDeck);

    // Pier timber edge beams & mooring posts reaching into seabed
    const postH = pierY - seabedY + 0.95;
    const postGeo = new THREE.CylinderGeometry(0.18, 0.22, postH, 6);
    for (let pzOff = -6; pzOff >= -48; pzOff -= 7) {
      for (const sideX of [pierCX - pierW / 2 + 0.3, pierCX + pierW / 2 - 0.3]) {
        const post = new THREE.Mesh(postGeo, matWoodDark);
        post.position.set(sideX, seabedY + postH / 2, cz + pzOff);
        rangeGroup.add(post);
      }
    }
    // Simple wooden pier side rails
    for (const sideX of [pierCX - pierW / 2 + 0.3, pierCX + pierW / 2 - 0.3]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, pierD), matWood);
      rail.position.set(sideX, pierY + 0.85, pierCZ);
      rangeGroup.add(rail);
    }
    // Pier end lookout umbrella (pure Free Fire tropical beach vibe!)
    const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), matWoodDark);
    umbPole.position.set(pierCX + 2.4, pierY + 1.35, cz - 44.5);
    rangeGroup.add(umbPole);
    const umbTop = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.72, 8), matOrange);
    umbTop.position.set(pierCX + 2.4, pierY + 2.65, cz - 44.5);
    rangeGroup.add(umbTop);
    const pierLabel = this.createFloatingLabel('PIER DA PRAIA', 'rgba(12,74,110,0.85)', '#38bdf8', '#f0f9ff');
    pierLabel.scale.set(2.8, 0.56, 1);
    pierLabel.position.set(pierCX, pierY + 1.9, cz - 47.0);
    rangeGroup.add(pierLabel);

    // 6. Classic Free Fire Red/White Bullseye Target Stands (stationary + sliding rails!)
    const addBullseye = (tx: number, tz: number, amp = 0, speed = 1.6, phase = 0) => {
      const pivot = new THREE.Group();
      pivot.position.set(tx, deckY, tz);

      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), matSteel);
      stand.position.set(0, 0.68, 0);
      pivot.add(stand);

      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.58, 16), matTargetRed);
      disc.position.set(0, 1.55, 0.03);
      const ringW = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), matTargetWhite);
      ringW.position.set(0, 1.55, 0.04);
      const ringR2 = new THREE.Mesh(new THREE.CircleGeometry(0.26, 16), matTargetRed);
      ringR2.position.set(0, 1.55, 0.05);
      const bull = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), matTargetGold);
      bull.position.set(0, 1.55, 0.06);
      pivot.add(disc, ringW, ringR2, bull);

      rangeGroup.add(pivot);
      this.trainingBullseyes.push({
        pivot, baseX: tx, x: tx, y: deckY + 1.55, z: tz,
        amp, speed, phase, hitTilt: 0, radius: 0.62,
      });

      if (amp > 0.1) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(amp * 2 + 0.6, 0.12, 0.22), matSteel);
        rail.position.set(tx, deckY + 0.06, tz);
        rangeGroup.add(rail);
      }
    };
    addBullseye(cx - 4.2, cz - 10.2, 0, 0, 0);
    addBullseye(cx + 4.4, cz - 10.2, 0, 0, 0);
    addBullseye(cx - 3.6, cz - 20.0, 2.2, 1.45, 0.4);
    addBullseye(cx + 3.8, cz - 28.0, 3.0, 1.85, 1.8);
    addBullseye(cx - 3.4, cz - 28.0, 2.6, 1.55, 3.1);

    // 7. Landing circle pads for target dummies
    const addDummyPad = (dx: number, dz: number, colorHex: number) => {
      const rOuter = new THREE.Mesh(
        new THREE.RingGeometry(1.05, 1.32, 24),
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide })
      );
      rOuter.rotation.x = -Math.PI / 2;
      rOuter.position.set(dx, deckY + 0.04, dz);
      rangeGroup.add(rOuter);
    };
    addDummyPad(cx, cz - 15, 0xf59e0b);
    addDummyPad(cx - 4.6, cz - 8.2, 0x22d3ee);

    this.dynamicGroup.add(rangeGroup);
    this.trainingRangeGroup = rangeGroup;

    // 8. Upgraded 3D Tactical Weapon Chest & Display Stall (Baú de Armas) beside player
    const chestX = cx - 3.2;
    const chestZ = cz - 1.5;
    const chest = new THREE.Group();
    chest.position.set(chestX, deckY, chestZ);
    chest.rotation.y = 0.65;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x202c3a, roughness: 0.48, metalness: 0.52 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.2), matSteel);
    pedestal.position.y = 0.07;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.58, 0.76), bodyMat);
    base.position.y = 0.43;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.78), bodyMat);
    lid.position.set(0, 0.82, -0.06);
    lid.rotation.x = -0.22;
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.08), trimMat);
    latch.position.set(0, 0.62, 0.4);
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.8), trimMat);
    bandL.position.set(-0.48, 0.45, 0);
    const bandR = bandL.clone();
    bandR.position.x = 0.48;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.06), glowMat);
    strip.position.set(0, 0.76, 0.34);

    const chestLabel = this.createFloatingLabel('BAÚ DE ARMAS', 'rgba(13,18,28,0.9)', '#f59e0b', '#fbbf24');
    chestLabel.position.set(0, 1.72, 0);
    chest.add(pedestal, base, lid, latch, bandL, bandR, strip, chestLabel);
    this.dynamicGroup.add(chest);
    this.trainingChestGroup = chest;
    this.trainingChestPos = { x: chestX, y: deckY, z: chestZ };

    // 9. Spawn 3 iconic Free Fire target dummies (close 8m, stationary 15m, moving strafing 22m!)
    const spawnDummy = (
      id: string,
      label: string,
      accent: string,
      dx: number,
      dz: number,
      strafeAmp = 0,
      strafeSpeed = 0,
      skin: SkinId = 'tropical'
    ) => {
      const dummyRig = createCharacterRig(skin, this.isSoftwareGl);
      dummyRig.setArmorVisual(1, 0);
      dummyRig.setWeapon('pan');
      dummyRig.weaponMount.visible = false;
      dummyRig.root.position.set(dx, deckY, dz);
      dummyRig.root.rotation.y = 0;
      const dummyLabel = this.createFloatingLabel(label, 'rgba(13,18,28,0.88)', accent, '#f8fafc');
      dummyLabel.position.set(0, 2.38, 0);
      dummyRig.root.add(dummyLabel);
      this.dynamicGroup.add(dummyRig.root);

      this.bots.push({
        id,
        name: label,
        skin,
        rig: dummyRig,
        x: dx,
        y: deckY,
        z: dz,
        vx: 0,
        vz: 0,
        vy: 0,
        yaw: 0,
        hp: 200,
        maxHp: 200,
        vestLevel: 0,
        vestDur: 0,
        helmetLevel: 0,
        helmetDur: 0,
        weaponId: 'pan',
        glooWalls: 0,
        medkits: 0,
        alive: true,
        inPlane: false,
        jumpAtProgress: 1,
        skydiving: false,
        parachuting: false,
        targetPoiX: dx,
        targetPoiZ: dz,
        fireCooldown: 999,
        strafeDir: 0,
        strafeTimer: 999,
        decisionTimer: 999,
        roamX: dx,
        roamZ: dz,
        targetId: null,
        recoil: 0,
        pingTimer: 999,
        lastHitBy: null,
        deathTimer: 0,
        glooCooldown: 999,
        healTimer: 0,
        blindTimer: 0,
        isTrainingDummy: true,
        dummySpawnX: dx,
        dummySpawnY: deckY,
        dummySpawnZ: dz,
        dummyStrafeAmp: strafeAmp,
        dummyStrafeSpeed: strafeSpeed,
        dummyStrafePhase: 0,
      });
    };

    spawnDummy('training_dummy_close', 'ALVO 8m', '#22d3ee', cx - 4.6, cz - 8.2, 0, 0, 'fogo');
    spawnDummy('training_dummy_1', 'ALVO 15m', '#f59e0b', cx, cz - 15.0, 0, 0, 'tropical');
    spawnDummy('training_dummy_moving', 'ALVO MÓVEL', '#ef4444', cx, cz - 22.0, 5.4, 1.35, 'carmesim');

    // Re-index spatial hash grid so bullets & movement immediately collide with training barriers
    this.rebuildColliderGrid();

    this.phase = 'playing';
    this.weaponChestOpen = false;
    this.backpackOpen = false;
    this.setZoneAlert('Ilha de Treinamento: use o Baú (E), alvos móveis e o Pier!', 4.2);
    this.emitHud();
  }

  private upsertRemotePeer(m: SquadMemberState): void {
    const existing = this.peers.get(m.id);
    if (existing) return;
    const color = SQUAD_COLORS[m.slot] ?? '#38bdf8';
    const rig = createCharacterRig(m.skin, this.isSoftwareGl);
    rig.setWeapon(m.weaponId || 'g18');
    rig.root.visible = false;
    const badge = createPeerBadge(m.name, m.slot, color);
    rig.root.add(badge.sprite);
    this.dynamicGroup.add(rig.root);

    this.peers.set(m.id, {
      id: m.id,
      name: m.name,
      skin: m.skin,
      slot: m.slot,
      color,
      rig,
      badgeSprite: badge.sprite,
      badgeCanvas: badge.canvas,
      badgeCtx: badge.ctx,
      badgeTex: badge.tex,
      lastBadgeHp: m.hp,
      lastBadgeAlive: m.alive,
      alive: m.alive,
      hp: m.hp,
      maxHp: m.maxHp || 200,
      ep: m.ep,
      kills: m.kills,
      inPlane: true,
      skydiving: false,
      parachuting: false,
      x: this.planeStartX,
      y: this.planeY,
      z: this.planeStartZ,
      tx: this.planeStartX,
      ty: this.planeY,
      tz: this.planeStartZ,
      yaw: this.yaw,
      tyaw: this.yaw,
      stance: 'stand',
      weaponId: m.weaponId || 'g18',
      speed: 0,
      aiming: false,
      animTime: Math.random() * 10,
    });
  }

  public applyRemotePeerState(peer: Partial<RemotePeerSnapshot> & { id: string }): void {
    if (!this.isSquadMatch || peer.id === this.localPlayerId) return;
    const actor = this.peers.get(peer.id);
    if (!actor) return;
    if (typeof peer.alive === 'boolean') actor.alive = peer.alive;
    if (typeof peer.hp === 'number') actor.hp = peer.hp;
    if (typeof peer.maxHp === 'number') actor.maxHp = Math.max(1, peer.maxHp);
    if (typeof peer.ep === 'number') actor.ep = peer.ep;
    if (typeof peer.kills === 'number') actor.kills = peer.kills;
    if (typeof peer.inPlane === 'boolean') actor.inPlane = peer.inPlane;
    if (typeof peer.skydiving === 'boolean') actor.skydiving = peer.skydiving;
    if (typeof peer.parachuting === 'boolean') actor.parachuting = peer.parachuting;
    if (typeof peer.x === 'number') actor.tx = peer.x;
    if (typeof peer.y === 'number') actor.ty = peer.y;
    if (typeof peer.z === 'number') actor.tz = peer.z;
    if (typeof peer.yaw === 'number') actor.tyaw = peer.yaw;
    if (peer.stance) actor.stance = peer.stance;
    if (peer.weaponId && peer.weaponId !== actor.weaponId) {
      actor.weaponId = peer.weaponId;
      actor.rig.setWeapon(peer.weaponId);
    }
    if (typeof peer.speed === 'number') actor.speed = peer.speed;
    if (typeof peer.aiming === 'boolean') actor.aiming = peer.aiming;
  }

  public applyRemoteShot(
    senderId: string,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number
  ): void {
    if (!this.isSquadMatch || senderId === this.localPlayerId) return;
    this.spawnTracer(x0, y0, z0, x1, y1, z1, true);
    if (Math.hypot(x0 - this.px, z0 - this.pz) < 65) {
      this.audio.playShot('m4a1', 0.45);
    }
  }

  public applyRemoteGloo(
    senderId: string,
    id: string,
    x: number,
    y: number,
    z: number,
    yaw: number
  ): void {
    if (!this.isSquadMatch || senderId === this.localPlayerId) return;
    if (this.glooWalls.some((g) => g.id === id)) return;
    this.spawnGlooWallAt(x, y, z, yaw, id);
    if (Math.hypot(x - this.px, z - this.pz) < 48) {
      this.audio.playGlooDeploy();
    }
  }

  public applyRemoteGlooDmg(senderId: string, id: string, dmg: number): void {
    if (!this.isSquadMatch || senderId === this.localPlayerId) return;
    this.damageGlooWall(id, dmg, false);
  }

  public applyRemoteBotKill(
    senderId: string,
    botIndex: number,
    killerName: string,
    weaponName: string,
    headshot: boolean
  ): void {
    if (!this.isSquadMatch || senderId === this.localPlayerId) return;
    const bot = this.bots[botIndex];
    if (!bot || !bot.alive) return;
    bot.hp = 0;
    bot.alive = false;
    bot.deathTimer = 2.6;
    this.spawnSparks(bot.x, bot.y + 1.1, bot.z, 0xf59e0b, 10, 6);
    const by = groundHeightAt(bot.x, bot.z);
    this.spawnLoot({
      type: 'weapon',
      weaponId: bot.weaponId,
      amount: WEAPON_SPECS[bot.weaponId].magSize,
      x: bot.x,
      y: by,
      z: bot.z,
      isBox: true,
    });
    this.spawnLoot({ type: 'medkit', amount: 1, x: bot.x + 0.85, y: by, z: bot.z + 0.4 });
    this.spawnLoot({ type: 'gloo', amount: 2, x: bot.x - 0.85, y: by, z: bot.z - 0.4 });
    this.pushKillFeed(killerName, bot.name, weaponName, headshot, false, false);
    this.checkVictory();
  }

  public applyRemotePing(
    senderId: string,
    senderName: string,
    slot: number,
    x: number,
    z: number,
    kind: 'enemy' | 'loot' | 'move'
  ): void {
    if (!this.isSquadMatch) return;
    const color = SQUAD_COLORS[slot] ?? '#38bdf8';
    this.squadPings.push({
      id: `${senderId}_${Date.now()}`,
      x,
      z,
      color,
      kind,
      label: senderName,
      timer: 7,
    });
    if (this.squadPings.length > 8) this.squadPings.shift();
  }

  public triggerSquadBooyah(): void {
    if (!this.isSquadMatch) return;
    if (this.phase === 'victory' || this.phase === 'lobby') return;
    this.placement = 1;
    this.awardMatchProgress(true);
    this.audio.playBooyahFanfare();
    this.phase = 'victory';
    this.mouseDown = false;
    this.mobileInput.firing = false;
    try {
      document.exitPointerLock?.();
    } catch {
      // ignore
    }
    this.emitHud();
  }

  public sendTacticalPing(kind: 'enemy' | 'move' = 'move'): void {
    if (!this.isSquadMatch || !this.net || this.phase !== 'playing') return;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const px = this.px + fx * 28;
    const pz = this.pz + fz * 28;
    this.net.sendPing(px, pz, kind);
    this.applyRemotePing(
      this.localPlayerId ?? 'self',
      this.localPlayerName,
      this.localSlot,
      px,
      pz,
      kind
    );
  }

  private updateRemotePeers(dt: number): void {
    for (let i = this.squadPings.length - 1; i >= 0; i--) {
      this.squadPings[i].timer -= dt;
      if (this.squadPings[i].timer <= 0) this.squadPings.splice(i, 1);
    }

    if (!this.isSquadMatch) return;

    // Smoothly interpolate every remote squadmate
    for (const p of this.peers.values()) {
      const lerpFactor = 1 - Math.exp(-12 * dt);
      if (Math.hypot(p.tx - p.x, p.tz - p.z) > 35) {
        p.x = p.tx;
        p.y = p.ty;
        p.z = p.tz;
      } else {
        p.x = THREE.MathUtils.lerp(p.x, p.tx, lerpFactor);
        p.y = THREE.MathUtils.lerp(p.y, p.ty, lerpFactor);
        p.z = THREE.MathUtils.lerp(p.z, p.tz, lerpFactor);
      }
      // Shortest-angle yaw lerp
      let diff = p.tyaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * lerpFactor;

      const visible = p.alive && !p.inPlane;
      p.rig.root.visible = visible;
      if (!visible) continue;

      p.animTime += dt;
      p.rig.root.position.set(p.x, p.y, p.z);
      p.rig.root.rotation.y = p.yaw + Math.PI;
      p.rig.setParachuteVisible(p.parachuting);
      p.rig.updateAnim({
        dt,
        time: p.animTime,
        speed: p.speed,
        stance: p.stance,
        grounded: !p.skydiving && !p.parachuting,
        skydiving: p.skydiving,
        parachuting: p.parachuting,
        aiming: p.aiming,
        recoil: 0,
        reloading: false,
        alive: p.alive,
      });

      if (Math.round(p.hp) !== Math.round(p.lastBadgeHp) || p.alive !== p.lastBadgeAlive) {
        p.lastBadgeHp = p.hp;
        p.lastBadgeAlive = p.alive;
        drawPeerBadge(p.badgeCtx, p.badgeCanvas, p.badgeTex, p.name, p.slot, p.color, p.hp, p.maxHp, p.alive);
      }
    }

    // Broadcast local player snapshot (~15 Hz)
    this.netStateTimer += dt;
    if (this.net && this.netStateTimer >= 0.066) {
      this.netStateTimer = 0;
      const activeId = this.slots[this.activeSlot]?.id ?? 'pan';
      this.net.sendState({
        alive: this.hp > 0 && this.phase !== 'eliminated',
        hp: Math.round(this.hp),
        maxHp: this.maxHp,
        ep: Math.round(this.ep),
        kills: this.kills,
        inPlane: this.phase === 'plane',
        skydiving: this.phase === 'skydiving' && !this.parachuteOpen,
        parachuting: this.phase === 'skydiving' && this.parachuteOpen,
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.bodyYaw,
        stance: this.stance,
        weaponId: activeId,
        speed: Math.hypot(this.pvx, this.pvz),
        aiming: this.ads,
      });
    }
  }

  public jumpFromPlane(): void {
    if (this.phase !== 'plane') return;
    if (this.planeProgress < 0.08) return;
    this.px = THREE.MathUtils.lerp(this.planeStartX, this.planeEndX, this.planeProgress);
    this.pz = THREE.MathUtils.lerp(this.planeStartZ, this.planeEndZ, this.planeProgress);
    this.py = this.planeY - 4;
    this.pvx = 0;
    this.pvz = 0;
    this.pvy = -12;
    this.parachuteOpen = false;
    this.playerRig.root.visible = true;
    this.playerRig.setParachuteVisible(false);
    this.phase = 'skydiving';
    this.audio.playParachuteOpen();
    this.emitHud();
  }

  public toggleParachute(): void {
    if (this.phase !== 'skydiving') return;
    if (!this.parachuteOpen) {
      this.parachuteOpen = true;
      this.playerRig.setParachuteVisible(true);
      this.audio.playParachuteOpen();
      this.emitHud();
    }
  }

  public switchSlot(slotIdx: number): void {
    if (this.phase !== 'playing') return;
    if (slotIdx < 0 || slotIdx > 3) return;
    if (!this.slots[slotIdx]) return;
    if (this.activeSlot === slotIdx) {
      if (this.glooEquipped) this.unequipGloo();
      return;
    }
    this.previousSlot = this.activeSlot;
    this.activeSlot = slotIdx;
    if (this.glooEquipped) {
      this.glooEquipped = false;
      this.glooPreviewGroup.visible = false;
      this.playerRig.setGlooInHand(false);
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.healing = false;
    this.ads = false;
    this.playerRig.setWeapon(this.slots[slotIdx]!.id);
    this.syncBackWeapons();
    this.audio.unlock();
    this.audio.playWeaponSwitch();
    this.emitHud();
  }

  public quickSwapWeapon(): void {
    if (this.phase !== 'playing') return;
    if (this.glooEquipped) {
      this.unequipGloo();
      return;
    }
    if (this.previousSlot !== this.activeSlot && this.slots[this.previousSlot]) {
      this.switchSlot(this.previousSlot);
      return;
    }
    const fallback = this.slots.findIndex((s, i) => s !== null && i !== this.activeSlot);
    if (fallback >= 0) {
      this.switchSlot(fallback);
    }
  }

  public reload(): void {
    if (this.phase !== 'playing') return;
    // Same reload/active-weapon tap puts the Gloo Wall away and draws the weapon back!
    if (this.glooEquipped) {
      this.unequipGloo();
      return;
    }
    const w = this.slots[this.activeSlot];
    if (!w) return;
    const spec = WEAPON_SPECS[w.id];
    if (spec.ammoType === 'none' || this.reloading) return;
    if (w.ammo >= spec.magSize) return;
    if (this.ammoReserve[spec.ammoType] <= 0) return;
    this.reloading = true;
    const surgeReload = SKINS[this.skin].abilityKind === 'surge' && this.skillActiveTimer > 0;
    this.reloadDuration = surgeReload ? spec.reloadTime * 0.65 : spec.reloadTime;
    this.reloadTimer = this.reloadDuration;
    this.healing = false;
    this.audio.unlock();
    this.audio.playReload(false);
    this.emitHud();
  }

  private findAssistTarget(coneDeg: number): BotActor | null {
    const activeWep = this.slots[this.activeSlot];
    const spec = activeWep ? WEAPON_SPECS[activeWep.id] : WEAPON_SPECS.pan;
    this.camera.getWorldDirection(_camForward);
    let bestDot = Math.cos((coneDeg * Math.PI) / 180);
    let bestBot: BotActor | null = null;
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.inPlane) continue;
      const ty = b.y + 1.24; // chest center ("grudar no peito")
      const bx = b.x - this.camera.position.x;
      const by = ty - this.camera.position.y;
      const bz = b.z - this.camera.position.z;
      const dist = Math.hypot(bx, by, bz);
      if (dist > spec.range || dist < 0.9) continue;
      const dot = (bx * _camForward.x + by * _camForward.y + bz * _camForward.z) / dist;
      if (dot > bestDot) {
        if (this.hasLineOfSight(this.camera.position.x, this.camera.position.y, this.camera.position.z, b.x, ty, b.z)) {
          bestDot = dot;
          bestBot = b;
        }
      }
    }
    return bestBot;
  }

  private snapAimToTorso(strength: number, coneDeg: number): void {
    if (this.aimAssistMode === 'off' || this.phase !== 'playing') return;
    if (this.capaPullTimer > 0.04) return;
    const target = this.findAssistTarget(coneDeg);
    if (!target) return;
    const vx = target.x - this.camera.position.x;
    const vy = target.y + 1.24 - this.camera.position.y;
    const vz = target.z - this.camera.position.z;
    const horiz = Math.max(0.001, Math.hypot(vx, vz));
    const targetYaw = Math.atan2(-vx, -vz);
    const targetPitch = THREE.MathUtils.clamp(Math.atan2(-vy, horiz), -0.58, 0.85);
    let dYaw = targetYaw - this.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const dPitch = targetPitch - this.pitch;
    this.yaw += dYaw * strength;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch * strength, -0.58, 0.85);
    this.lockedBotId = target.id;
    this.targetLocked = true;
  }

  public toggleAds(): void {
    if (this.phase !== 'playing') return;
    const w = this.slots[this.activeSlot];
    if (!w || w.id === 'pan') return;
    this.ads = !this.ads;
    this.emitHud();
  }

  public setAds(on: boolean): void {
    if (this.phase !== 'playing') return;
    this.ads = on;
  }

  public jump(): void {
    if (this.phase === 'plane') {
      this.jumpFromPlane();
      return;
    }
    if (this.phase === 'skydiving') {
      this.toggleParachute();
      return;
    }
    if (this.phase !== 'playing') return;
    if (this.stance !== 'stand') {
      this.stance = 'stand';
      return;
    }
    if (this.grounded) {
      this.pvy = 8.4;
      this.grounded = false;
    }
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing') return;
    this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
    this.emitHud();
  }

  public toggleProne(): void {
    if (this.phase !== 'playing') return;
    this.stance = this.stance === 'prone' ? 'stand' : 'prone';
    this.emitHud();
  }

  public useMedkit(): void {
    if (this.phase !== 'playing') return;
    if (this.medkits <= 0 || this.healing || this.hp >= this.maxHp) return;
    this.healing = true;
    this.healTimer = 2.8;
    this.reloading = false;
    this.ads = false;
    this.emitHud();
  }

  private computeGlooPlacement(): { x: number; y: number; z: number; rotY: number } {
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    // Moving/looking UP (negative pitch) pushes the gloo farther (up to 11.5m);
    // moving/looking DOWN (positive pitch) pulls the gloo closer (down to 2.5m).
    const pitchT = THREE.MathUtils.clamp((this.pitch + 0.58) / (0.85 + 0.58), 0, 1);
    const desiredDist = THREE.MathUtils.lerp(11.5, 2.5, pitchT);
    const hit = this.raycastSolid(
      this.px,
      this.py + 1.1,
      this.pz,
      forwardX,
      0,
      forwardZ,
      desiredDist + 0.6
    );
    const finalDist =
      hit.box && hit.box.kind !== 'terrain'
        ? Math.max(2.3, hit.dist - 0.85)
        : desiredDist;
    const gx = this.px + forwardX * finalDist;
    const gz = this.pz + forwardZ * finalDist;
    let gy = Math.max(WATER_LEVEL + 0.05, groundHeightAt(gx, gz));
    if (this.mode === 'training' && this.trainingDeckRects.length > 0) {
      for (let i = 0; i < this.trainingDeckRects.length; i++) {
        const r = this.trainingDeckRects[i];
        if (gx >= r.minX && gx <= r.maxX && gz >= r.minZ && gz <= r.maxZ) {
          if (r.y > gy) gy = r.y;
        }
      }
    }
    return { x: gx, y: gy, z: gz, rotY: this.yaw + Math.PI };
  }

  public unequipGloo(silent = false): void {
    if (!this.glooEquipped) return;
    this.glooEquipped = false;
    this.glooPreviewGroup.visible = false;
    this.playerRig.setGlooInHand(false);
    this.syncBackWeapons();
    if (!silent) {
      this.audio.unlock();
      this.audio.playWeaponSwitch();
      this.emitHud();
    }
  }

  private placeGlooWallNow(): void {
    if (this.phase !== 'playing') return;
    if (this.glooCount <= 0) {
      this.unequipGloo();
      this.setZoneAlert('Sem Parede de Gel!', 1.2);
      return;
    }
    this.glooCount -= 1;
    const pos = this.computeGlooPlacement();
    const id = this.isSquadMatch && this.localPlayerId
      ? `net_${this.localPlayerId}_${++this.seq}`
      : undefined;
    const spawnedId = this.spawnGlooWallAt(pos.x, pos.y, pos.z, pos.rotY, id);
    if (this.isSquadMatch && this.net) {
      this.net.sendGloo(spawnedId, pos.x, pos.y, pos.z, pos.rotY);
    }
    this.audio.playGlooDeploy();
    // Kai / Viper Neon sonic passive bonus: +45 HP on Gloo deploy while active
    if (SKINS[this.skin].abilityKind === 'sonic' && this.skillActiveTimer > 0) {
      this.hp = Math.min(this.maxHp, this.hp + 45);
      this.spawnSparks(this.px, this.py + 1.1, this.pz, 0x10b981, 14, 4.5);
      this.audio.playHealDone();
      this.setZoneAlert('Gel curativo: +45 Vida', 1.8);
    }
    // Smoothly return to weapon after placing (like Free Fire)
    this.glooEquipped = false;
    this.glooPreviewGroup.visible = false;
    this.playerRig.setGlooInHand(false);
    this.syncBackWeapons();
    this.emitHud();
  }

  public deployGlooWall(): void {
    if (this.phase !== 'playing') return;
    if (this.glooCount <= 0) {
      this.setZoneAlert('Sem Parede de Gel!', 1.2);
      return;
    }
    if (this.glooEquipped) {
      // Pressing Gloo again while holding it places the wall immediately!
      this.placeGlooWallNow();
      return;
    }
    // Equip Gloo Wall canister in hand & holstering current weapon to back
    this.glooEquipped = true;
    this.aimingGrenade = null;
    this.grenadeArcGroup.visible = false;
    this.reloading = false;
    this.reloadTimer = 0;
    this.healing = false;
    this.ads = false;
    this.mouseDown = false;
    this.mobileInput.firing = false;
    this.playerRig.setGlooInHand(true);
    this.syncBackWeapons();
    const pos = this.computeGlooPlacement();
    this.glooPreviewGroup.position.set(pos.x, pos.y, pos.z);
    this.glooPreviewGroup.rotation.y = pos.rotY;
    this.glooPreviewGroup.visible = true;
    this.audio.unlock();
    this.audio.playWeaponSwitch();
    this.emitHud();
  }

  public activateSkill(): void {
    if (this.phase !== 'playing') return;
    if (this.skillCooldownTimer > 0 || this.skillActiveTimer > 0) return;
    const spec = SKINS[this.skin];
    this.skillActiveTimer = spec.abilityDuration;
    this.skillCooldownTimer = spec.abilityCooldown;

    if (spec.abilityKind === 'heal') {
      // Aura de Cura (+12 HP/s & +18% speed)
      this.skillVisualKind = 'heal';
      this.playerRig.setSkillEffect('heal', 1.0);
      this.audio.playHealDone();
      this.spawnSparks(this.px, this.py + 1.0, this.pz, spec.abilityHex, 18, 4.5);
      this.setZoneAlert('Aura de Cura ativada (+12 Vida/s)', 2.4);
    } else if (spec.abilityKind === 'shield') {
      // Escudo Cinético (60% damage reduction dome)
      this.skillVisualKind = 'shield';
      this.playerRig.setSkillEffect('shield', 1.0);
      this.audio.playGlooDeploy();
      this.spawnSparks(this.px, this.py + 1.1, this.pz, spec.abilityHex, 20, 5.5);
      this.setZoneAlert('Escudo Cinético ativo (-60% dano)', 2.4);
    } else if (spec.abilityKind === 'speed') {
      // Arrancada (speed burst + tighter spread)
      this.skillVisualKind = 'speed';
      this.playerRig.setSkillEffect('speed', 1.0);
      this.audio.playHealDone();
      this.pvx += -Math.sin(this.yaw) * 6.5;
      this.pvz += -Math.cos(this.yaw) * 6.5;
      this.spawnSparks(this.px, this.py + 0.9, this.pz, spec.abilityHex, 16, 6.0);
      this.setZoneAlert('Arrancada ativada (+42% velocidade)', 2.2);
    } else if (spec.abilityKind === 'fury') {
      // Fúria Dourada (+30% cadência e +22% dano)
      this.skillVisualKind = 'fury';
      this.playerRig.setSkillEffect('fury', 1.0);
      this.audio.playHealDone();
      this.spawnSparks(this.px, this.py + 1.1, this.pz, spec.abilityHex, 24, 6.8);
      this.setZoneAlert('Fúria Dourada (+30% cadência · +22% dano)', 2.6);
    } else if (spec.abilityKind === 'samurai') {
      // Corte Carmesim (+35% dano e roubo de vida 25%)
      this.skillVisualKind = 'samurai';
      this.playerRig.setSkillEffect('samurai', 1.0);
      this.audio.playExplosion(14);
      this.screenShake = Math.max(this.screenShake, 0.14);
      this.spawnSparks(this.px, this.py + 1.1, this.pz, spec.abilityHex, 24, 7.2);
      this.setZoneAlert('Corte Carmesim (+35% dano · Roubo de Vida)', 2.6);
    } else if (spec.abilityKind === 'phantom') {
      // Olho Ártico (radar inimigos + +40% dano capa + máxima precisão)
      this.skillVisualKind = 'phantom';
      this.playerRig.setSkillEffect('phantom', 1.0);
      this.audio.playGlooDeploy();
      this.spawnSparks(this.px, this.py + 1.25, this.pz, spec.abilityHex, 22, 6.5);
      let spotted = 0;
      for (const b of this.bots) {
        if (!b.alive || b.inPlane) continue;
        if (Math.hypot(b.x - this.px, b.z - this.pz) <= 130) {
          b.pingTimer = Math.max(b.pingTimer, spec.abilityDuration);
          spotted += 1;
        }
      }
      this.setZoneAlert(
        spotted > 0
          ? `Olho Ártico! ${spotted} inimigo(s) no radar · Capa +40%`
          : 'Olho Ártico ativo · Capa +40% · Precisão',
        2.6
      );
    } else if (spec.abilityKind === 'surge') {
      // Sobrecarga EP (+120 EP instantâneo, conversão rápida, +25% vel., recarga rápida)
      this.skillVisualKind = 'surge';
      this.playerRig.setSkillEffect('surge', 1.0);
      this.ep = Math.min(this.maxEp, this.ep + 120);
      this.audio.playHealDone();
      this.spawnSparks(this.px, this.py + 1.0, this.pz, spec.abilityHex, 26, 7.5);
      this.setZoneAlert('Sobrecarga EP (+120 EP · Recarga rápida)', 2.6);
    } else {
      // Onda Sônica (shatters nearby gloo walls + pulse dmg + heal on gloo deploy)
      this.skillVisualKind = 'sonic';
      this.playerRig.setSkillEffect('sonic', 1.0);
      this.audio.playExplosion(8);
      this.screenShake = Math.max(this.screenShake, 0.22);
      this.spawnSparks(this.px, this.py + 1.0, this.pz, spec.abilityHex, 26, 10.0);
      let broken = 0;
      for (let i = this.glooWalls.length - 1; i >= 0; i--) {
        const gw = this.glooWalls[i];
        if (Math.hypot(gw.x - this.px, gw.z - this.pz) <= 22) {
          this.damageGlooWall(gw.id, 999);
          broken += 1;
        }
      }
      for (const b of this.bots) {
        if (!b.alive || b.inPlane) continue;
        if (Math.hypot(b.x - this.px, b.z - this.pz) <= 14) {
          this.applyBotDamage(b, 25, false, 'player', 'Onda Sônica');
        }
      }
      this.setZoneAlert(
        broken > 0
          ? `Onda Sônica! ${broken} gel quebrado · Gel cura +45`
          : 'Onda Sônica ativa · Gel cura +45 Vida',
        2.6
      );
    }
    this.emitHud();
  }

  private canCollectLoot(item: LootItem, manual: boolean): boolean {
    if (item.taken) return false;
    if (item.type === 'medkit') return this.medkits < 6;
    if (item.type === 'gloo') return this.glooCount < 8;
    if (item.type === 'smoke') return this.grenades.smoke < 6;
    if (item.type === 'frag') return this.grenades.frag < 6;
    if (item.type === 'flash') return this.grenades.flash < 6;
    if (item.type === 'ammo') return Boolean(item.ammoType);
    if (item.type === 'mushroom') return manual ? this.ep < this.maxEp : false;
    if (item.type === 'vest' && item.level) {
      return item.level > this.vestLevel || (item.level === this.vestLevel && this.vestDur < VEST_MAX[item.level]);
    }
    if (item.type === 'helmet' && item.level) {
      return item.level > this.helmetLevel || (item.level === this.helmetLevel && this.helmetDur < HELMET_MAX[item.level]);
    }
    if (item.type === 'weapon' && item.weaponId) {
      if (!this.slots[0]) return true;
      if (!this.slots[1] && this.slots[0].id !== item.weaponId) return true;
      return manual;
    }
    return false;
  }

  public pickupNearby(): void {
    if (this.phase !== 'playing') return;

    // Training mode: open the weapon chest when nearby
    if (
      this.mode === 'training' &&
      this.trainingChestPos &&
      Math.hypot(this.px - this.trainingChestPos.x, this.pz - this.trainingChestPos.z) < 5.0
    ) {
      this.openWeaponChest();
      return;
    }

    // 1) Try the currently prompted item first
    const target = this.lastNearbyLootItem;
    if (target && !target.taken) {
      if (target.type === 'mushroom') {
        this.collectLoot(target, true);
        this.emitHud();
        return;
      }
      if (this.collectLoot(target, true)) {
        this.emitHud();
        return;
      }
    }

    // 2) Fallback: grab the nearest actually-collectable item within generous radius (5.4m)
    let fallback: LootItem | null = null;
    let bestD = 5.4;
    for (let i = 0; i < this.loot.length; i++) {
      const it = this.loot[i];
      if (it.taken) continue;
      const d = Math.hypot(it.x - this.px, it.z - this.pz);
      if (d < bestD && this.canCollectLoot(it, true)) {
        bestD = d;
        fallback = it;
      }
    }
    if (fallback) {
      this.collectLoot(fallback, true);
    } else if (target) {
      if (target.type === 'medkit') this.setZoneAlert('Kits médicos cheios (6/6)', 1.4);
      else if (target.type === 'gloo') this.setZoneAlert('Paredes de gel cheias (8/8)', 1.4);
      else if (target.type === 'vest' || target.type === 'helmet') this.setZoneAlert('Você já usa equipamento igual ou melhor', 1.5);
    }
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase === 'playing' || this.phase === 'skydiving' || this.phase === 'plane') {
      this.phase = 'paused';
      this.weaponChestOpen = false;
      this.backpackOpen = false;
      this.mouseDown = false;
      this.mobileInput.firing = false;
      this.aimingGrenade = null;
      this.grenadeArcGroup.visible = false;
      this.glooPreviewGroup.visible = false;
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.emitHud();
  }

  public returnToLobby(): void {
    if (this.isSquadMatch && this.net) {
      this.net.sendReturnLobby();
    }
    this.isSquadMatch = false;
    this.clearMatchEntities();
    this.eatingMushroom = null;
    this.eatTimer = 0;
    this.aimingGrenade = null;
    this.grenadeArcGroup.visible = false;
    this.glooEquipped = false;
    this.glooPreviewGroup.visible = false;
    this.playerRig.setGlooInHand(false);
    this.phase = 'lobby';
    this.mouseDown = false;
    this.mobileInput.firing = false;
    this.skillActiveTimer = 0;
    this.skillCooldownTimer = 0;
    this.skillVisualKind = 'none';
    this.lobbySkillPreviewTimer = 0;
    this.playerRig.setSkillEffect('none');
    try {
      document.exitPointerLock?.();
    } catch {
      // ignore
    }
    this.placePlayerOnLobby();
    this.emitHud();
  }

  // ---- INTERNAL ENTITY BUILDERS ----
  private clearMatchEntities(): void {
    for (const b of this.bots) {
      this.dynamicGroup.remove(b.rig.root);
      b.rig.dispose();
    }
    this.bots = [];

    for (const p of this.peers.values()) {
      p.rig.root.remove(p.badgeSprite);
      p.badgeTex.dispose();
      (p.badgeSprite.material as THREE.SpriteMaterial).dispose();
      this.dynamicGroup.remove(p.rig.root);
      p.rig.dispose();
    }
    this.peers.clear();
    this.squadPings = [];

    for (const l of this.loot) {
      this.dynamicGroup.remove(l.mesh);
    }
    this.loot = [];

    for (const gw of this.glooWalls) {
      this.dynamicGroup.remove(gw.mesh);
    }
    this.glooWalls = [];
    // Remove gloo & training-only colliders and rebuild spatial hash grid
    this.world.colliders = this.world.colliders.filter(
      (c) => c.kind !== 'gloo' && c.refId !== 'training_prop'
    );
    this.rebuildColliderGrid();

    for (const ad of this.airdrops) {
      this.dynamicGroup.remove(ad.mesh);
    }
    this.airdrops = [];

    for (const t of this.tracers) this.dynamicGroup.remove(t.mesh);
    this.tracers = [];
    for (const p of this.particles) this.dynamicGroup.remove(p.mesh);
    this.particles = [];
    for (const g of this.thrownGrenades) this.dynamicGroup.remove(g.mesh);
    this.thrownGrenades = [];
    for (const sc of this.smokeClouds) {
      this.dynamicGroup.remove(sc.group);
      for (const puff of sc.puffs) puff.mat.dispose();
    }
    this.smokeClouds = [];
    for (const fx of this.blastFX) {
      this.dynamicGroup.remove(fx.group);
      fx.coreMat.dispose();
      fx.shellMat.dispose();
      fx.ringMat.dispose();
      fx.scorchMat?.dispose();
    }
    this.blastFX = [];

    if (this.trainingChestGroup) {
      this.dynamicGroup.remove(this.trainingChestGroup);
      this.trainingChestGroup = null;
    }
    if (this.trainingRangeGroup) {
      this.dynamicGroup.remove(this.trainingRangeGroup);
      this.trainingRangeGroup = null;
    }
    this.trainingDeckRects = [];
    this.trainingBullseyes = [];
    this.trainingChestPos = null;
    this.weaponChestOpen = false;
    this.backpackOpen = false;
  }

  private createGrenadeMesh(type: GrenadeType): THREE.Group {
    const g = new THREE.Group();
    const bodyHex = type === 'smoke' ? 0x64748b : type === 'flash' ? 0x1e293b : 0x3f6212;
    const bandHex = type === 'smoke' ? 0xe2e8f0 : type === 'flash' ? 0xfbbf24 : 0xef4444;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, type === 'smoke' ? 0.34 : 0.28, 10),
      new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.45, metalness: 0.45 })
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.06, 10),
      new THREE.MeshBasicMaterial({ color: bandHex })
    );
    band.position.y = 0.02;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
    );
    cap.position.y = type === 'smoke' ? 0.19 : 0.16;
    const indicatorMat = new THREE.MeshBasicMaterial({ color: bandHex });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), indicatorMat);
    beacon.position.y = type === 'smoke' ? 0.24 : 0.21;
    g.add(body, band, cap, beacon);
    g.userData.indicatorMat = indicatorMat;
    return g;
  }

  // Shared cached geometries & materials for ground loot (eliminates ~1,500 draw calls & leaks!)
  private lootCache: {
    ringGeo: THREE.BufferGeometry;
    smallRingGeo: THREE.BufferGeometry;
    gunBodyGeo: THREE.BufferGeometry;
    gunBarrelGeo: THREE.BufferGeometry;
    gunPanGeo: THREE.BufferGeometry;
    medBoxGeo: THREE.BufferGeometry;
    crossGeo: THREE.BufferGeometry;
    mushStemGeo: THREE.BufferGeometry;
    mushCapGeo: THREE.BufferGeometry;
    vestGeo: THREE.BufferGeometry;
    vestTrimGeo: THREE.BufferGeometry;
    helmetGeo: THREE.BufferGeometry;
    glooGeo: THREE.BufferGeometry;
    ammoGeo: THREE.BufferGeometry;
    gunDarkMat: THREE.MeshStandardMaterial;
    gunSteelMat: THREE.MeshStandardMaterial;
    medMat: THREE.MeshStandardMaterial;
    crossMat: THREE.MeshBasicMaterial;
    stemMat: THREE.MeshStandardMaterial;
    glooMat: THREE.MeshStandardMaterial;
    ringMats: Map<number, THREE.MeshBasicMaterial>;
    stdMats: Map<number, THREE.MeshStandardMaterial>;
    basicMats: Map<number, THREE.MeshBasicMaterial>;
  } | null = null;

  private getLootCache() {
    if (this.lootCache) return this.lootCache;
    const ringGeo = new THREE.RingGeometry(0.45, 0.62, 12);
    ringGeo.rotateX(-Math.PI / 2);
    const smallRingGeo = new THREE.RingGeometry(0.26, 0.4, 10);
    smallRingGeo.rotateX(-Math.PI / 2);
    const gunBodyGeo = new THREE.BoxGeometry(0.11, 0.13, 0.68);
    const gunBarrelGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.42, 6);
    gunBarrelGeo.rotateX(Math.PI / 2);
    const gunPanGeo = new THREE.CylinderGeometry(0.22, 0.2, 0.05, 8);
    gunPanGeo.rotateX(Math.PI / 2);
    const medBoxGeo = new THREE.BoxGeometry(0.55, 0.36, 0.42);
    const crossGeo = new THREE.BoxGeometry(0.24, 0.07, 0.08);
    const mushStemGeo = new THREE.CylinderGeometry(0.09, 0.135, 0.34, 6);
    const mushCapGeo = new THREE.SphereGeometry(0.28, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const vestGeo = new THREE.BoxGeometry(0.52, 0.56, 0.26);
    const vestTrimGeo = new THREE.BoxGeometry(0.54, 0.1, 0.28);
    const helmetGeo = new THREE.SphereGeometry(0.26, 8, 6);
    const glooGeo = new THREE.OctahedronGeometry(0.26, 0);
    const ammoGeo = new THREE.BoxGeometry(0.42, 0.24, 0.32);

    this.lootCache = {
      ringGeo, smallRingGeo, gunBodyGeo, gunBarrelGeo, gunPanGeo,
      medBoxGeo, crossGeo, mushStemGeo, mushCapGeo, vestGeo, vestTrimGeo,
      helmetGeo, glooGeo, ammoGeo,
      gunDarkMat: new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.48, metalness: 0.55 }),
      gunSteelMat: new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.3, metalness: 0.8 }),
      medMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }),
      crossMat: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      stemMat: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }),
      glooMat: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.4, roughness: 0.25 }),
      ringMats: new Map(),
      stdMats: new Map(),
      basicMats: new Map(),
    };
    return this.lootCache;
  }

  private getRingMat(hex: number, opacity = 0.72): THREE.MeshBasicMaterial {
    const c = this.getLootCache();
    const key = hex * 10 + Math.round(opacity * 10);
    let m = c.ringMats.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false });
      c.ringMats.set(key, m);
    }
    return m;
  }

  private getStdMat(hex: number, emissive = 0, ei = 0): THREE.MeshStandardMaterial {
    const c = this.getLootCache();
    const key = hex * 100 + emissive % 97;
    let m = c.stdMats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, emissive, emissiveIntensity: ei, roughness: 0.48, metalness: 0.2 });
      c.stdMats.set(key, m);
    }
    return m;
  }

  private getBasicMat(hex: number): THREE.MeshBasicMaterial {
    const c = this.getLootCache();
    let m = c.basicMats.get(hex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: hex });
      c.basicMats.set(hex, m);
    }
    return m;
  }

  private createLootMesh(type: LootType, weaponId?: WeaponId, level?: number): THREE.Group {
    const c = this.getLootCache();
    const g = new THREE.Group();
    if (type === 'weapon' && weaponId) {
      const spec = WEAPON_SPECS[weaponId];
      const rarHex = RARITY_HEX[spec.rarity] ?? 0xffffff;
      const ring = new THREE.Mesh(c.ringGeo, this.getRingMat(rarHex, 0.85));
      ring.position.y = 0.04;
      g.add(ring);

      if (weaponId === 'pan') {
        const pan = new THREE.Mesh(c.gunPanGeo, c.gunDarkMat);
        pan.position.y = 0.42;
        g.add(pan);
      } else {
        const isPistol = weaponId === 'g18' || weaponId === 'desert';
        const body = new THREE.Mesh(c.gunBodyGeo, c.gunDarkMat);
        body.position.y = 0.44;
        body.scale.set(1, 1, isPistol ? 0.55 : weaponId === 'awm' ? 1.25 : 1);
        const barrel = new THREE.Mesh(c.gunBarrelGeo, c.gunSteelMat);
        barrel.position.set(0, 0.46, isPistol ? 0.22 : 0.44);
        const accent = new THREE.Mesh(c.gunBodyGeo, this.getBasicMat(rarHex));
        accent.position.y = 0.37;
        accent.scale.set(0.7, 0.25, isPistol ? 0.28 : 0.45);
        g.add(body, barrel, accent);
      }
    } else if (type === 'medkit') {
      const box = new THREE.Mesh(c.medBoxGeo, c.medMat);
      box.position.y = 0.32;
      const cross1 = new THREE.Mesh(c.crossGeo, c.crossMat);
      cross1.position.set(0, 0.32, 0.21);
      const cross2 = new THREE.Mesh(c.crossGeo, c.crossMat);
      cross2.position.set(0, 0.32, 0.21);
      cross2.rotation.z = Math.PI / 2;
      g.add(box, cross1, cross2);
    } else if (type === 'mushroom') {
      const lvl = level ?? 1;
      const capHex = lvl === 3 ? 0xfbbf24 : lvl === 2 ? 0xef4444 : 0xf97316;
      const glowHex = lvl === 3 ? 0xf59e0b : lvl === 2 ? 0xdc2626 : 0xea580c;
      const scale = lvl === 3 ? 1.55 : lvl === 2 ? 1.38 : 1.22;

      const ring = new THREE.Mesh(c.smallRingGeo, this.getRingMat(capHex, lvl === 3 ? 0.65 : 0.38));
      ring.position.y = 0.03;
      const stem = new THREE.Mesh(c.mushStemGeo, c.stemMat);
      stem.position.y = 0.17;
      const cap = new THREE.Mesh(c.mushCapGeo, this.getStdMat(capHex, glowHex, lvl === 3 ? 0.5 : 0.28));
      cap.scale.set(1.05, 0.82, 1.05);
      cap.position.y = 0.31;
      g.add(ring, stem, cap);
      g.scale.setScalar(scale);
    } else if (type === 'vest') {
      const col = level === 3 ? 0x18181b : level === 2 ? 0x1e40af : 0x64748b;
      const v = new THREE.Mesh(c.vestGeo, this.getStdMat(col));
      v.position.y = 0.38;
      const trim = new THREE.Mesh(c.vestTrimGeo, this.getBasicMat(level === 3 ? 0xf59e0b : 0x38bdf8));
      trim.position.y = 0.48;
      g.add(v, trim);
    } else if (type === 'helmet') {
      const col = level === 3 ? 0x18181b : level === 2 ? 0x4d7c0f : 0x6b7280;
      const h = new THREE.Mesh(c.helmetGeo, this.getStdMat(col));
      h.position.y = 0.34;
      g.add(h);
    } else if (type === 'gloo') {
      const core = new THREE.Mesh(c.glooGeo, c.glooMat);
      core.position.y = 0.38;
      g.add(core);
    } else if (type === 'smoke' || type === 'frag' || type === 'flash') {
      const gMesh = this.createGrenadeMesh(type);
      gMesh.position.y = 0.38;
      gMesh.rotation.z = 0.32;
      gMesh.scale.setScalar(1.38);
      const ringCol = type === 'smoke' ? 0xe2e8f0 : type === 'flash' ? 0xfbbf24 : 0xef4444;
      const ring = new THREE.Mesh(c.smallRingGeo, this.getRingMat(ringCol, 0.55));
      ring.position.y = 0.04;
      g.add(ring, gMesh);
    } else {
      const col = level === 1 ? 0xd97706 : 0x4ade80;
      const b = new THREE.Mesh(c.ammoGeo, this.getStdMat(col));
      b.position.y = 0.24;
      g.add(b);
    }
    return g;
  }

  private spawnLoot(item: Omit<LootItem, 'id' | 'mesh' | 'taken'>): void {
    const id = `loot_${++this.seq}`;
    const mesh = this.createLootMesh(item.type, item.weaponId, item.level);
    mesh.position.set(item.x, item.y, item.z);
    this.dynamicGroup.add(mesh);
    this.loot.push({ ...item, id, mesh, taken: false });
  }

  private spawnAllLoot(): void {
    const pts = this.world.lootSpawnPoints;
    for (const p of pts) {
      // Always put a weapon + 1-2 tactical items around each compound spawn
      const wid = PRIMARY_LOOT_POOL[Math.floor(Math.random() * PRIMARY_LOOT_POOL.length)];
      const spec = WEAPON_SPECS[wid];
      this.spawnLoot({
        type: 'weapon',
        weaponId: wid,
        amount: spec.magSize,
        x: p.x + (Math.random() - 0.5) * 1.6,
        y: p.y,
        z: p.z + (Math.random() - 0.5) * 1.6,
      });
      if (spec.ammoType !== 'none') {
        this.spawnLoot({
          type: 'ammo',
          ammoType: spec.ammoType,
          amount: DEFAULT_AMMO_PICKUP[spec.ammoType],
          x: p.x + (Math.random() - 0.5) * 2.2,
          y: p.y,
          z: p.z + (Math.random() - 0.5) * 2.2,
        });
      }

      const roll = Math.random();
      if (roll < 0.36) {
        this.spawnLoot({
          type: 'medkit',
          amount: 1,
          x: p.x + (Math.random() - 0.5) * 3.0,
          y: p.y,
          z: p.z + (Math.random() - 0.5) * 3.0,
        });
      } else if (roll < 0.62) {
        this.spawnLoot({
          type: 'gloo',
          amount: 2,
          x: p.x + (Math.random() - 0.5) * 3.0,
          y: p.y,
          z: p.z + (Math.random() - 0.5) * 3.0,
        });
      } else if (roll < 0.8) {
        const lvl = p.tier === 'hot' ? (Math.random() < 0.45 ? 3 : 2) : Math.random() < 0.5 ? 2 : 1;
        this.spawnLoot({
          type: Math.random() < 0.55 ? 'vest' : 'helmet',
          level: lvl,
          amount: 1,
          x: p.x + (Math.random() - 0.5) * 3.0,
          y: p.y,
          z: p.z + (Math.random() - 0.5) * 3.0,
        });
      } else if (roll < 0.88) {
        const gRoll = Math.random();
        const gType: GrenadeType = gRoll < 0.42 ? 'smoke' : gRoll < 0.78 ? 'frag' : 'flash';
        this.spawnLoot({
          type: gType,
          amount: gType === 'smoke' ? 2 : 1,
          x: p.x + (Math.random() - 0.5) * 3.0,
          y: p.y,
          z: p.z + (Math.random() - 0.5) * 3.0,
        });
      } else {
        const mRoll = Math.random();
        const lvl = mRoll < 0.15 ? 3 : mRoll < 0.5 ? 2 : 1;
        const epVal = lvl === 3 ? 120 : lvl === 2 ? 75 : 50;
        this.spawnLoot({
          type: 'mushroom',
          level: lvl,
          amount: epVal,
          x: p.x + (Math.random() - 0.5) * 3.0,
          y: groundHeightAt(p.x, p.z) + 0.02,
          z: p.z + (Math.random() - 0.5) * 3.0,
        });
      }
    }

    // Scatter 28 EP mushrooms across the compact island (balanced for smooth FPS)
    let placedMushrooms = 0;
    for (let attempt = 0; attempt < 130 && placedMushrooms < 28; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const maxR = islandRadiusAtAngle(a) - 18;
      const r = 14 + Math.sqrt(Math.random()) * Math.max(20, maxR - 14);
      const mx = Math.cos(a) * r;
      const mz = Math.sin(a) * r;
      const my = groundHeightAt(mx, mz);
      if (my < WATER_LEVEL + 0.65) continue;

      // Avoid placing mushrooms inside solid building walls
      let blocked = false;
      for (let ci = 0; ci < this.world.colliders.length; ci++) {
        const c = this.world.colliders[ci];
        if (!c.blocksMovement) continue;
        if (mx > c.minX - 1.1 && mx < c.maxX + 1.1 && mz > c.minZ - 1.1 && mz < c.maxZ + 1.1) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const mRoll = Math.random();
      const lvl = mRoll < 0.16 ? 3 : mRoll < 0.52 ? 2 : 1;
      const epVal = lvl === 3 ? 120 : lvl === 2 ? 75 : 50;
      this.spawnLoot({
        type: 'mushroom',
        level: lvl,
        amount: epVal,
        x: mx,
        y: my + 0.02,
        z: mz,
      });
      placedMushrooms += 1;
    }
  }

  private spawnAirdrop(): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * Math.max(12, this.zoneTargetRadius * 0.65);
    const ax = this.zoneTargetX + Math.cos(angle) * dist;
    const az = this.zoneTargetZ + Math.sin(angle) * dist;
    const targetY = groundHeightAt(ax, az);

    const mesh = buildAirdropCrateMesh();
    mesh.position.set(ax, targetY + 62, az);
    const chute = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    chute.position.y = 4.2;
    mesh.add(chute);
    this.dynamicGroup.add(mesh);

    this.airdrops.push({
      mesh,
      chute,
      x: ax,
      y: targetY + 62,
      z: az,
      targetY,
      landed: false,
      opened: false,
    });
    this.setZoneAlert('Airdrop caindo na área!', 4.2);
  }

  private spawnGlooWallAt(x: number, y: number, z: number, rotY: number, explicitId?: string): string {
    const id = explicitId ?? `gloo_${++this.seq}`;
    const mesh = buildGlooWallMesh();
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.dynamicGroup.add(mesh);

    // Movement and bullet hit tests run analytically against the exact curved arc in this.glooWalls.
    // Keep a SolidBox record solely as the refId handle for damageGlooWall and cleanup compatibility.
    const boxIndex = this.world.colliders.length;
    this.world.colliders.push({
      minX: x - GLOO_OUTER_R,
      maxX: x + GLOO_OUTER_R,
      minY: y - 0.9,
      maxY: y + GLOO_HEIGHT + 0.15,
      minZ: z - GLOO_OUTER_R,
      maxZ: z + GLOO_OUTER_R,
      kind: 'gloo',
      blocksBullets: false,
      blocksMovement: false,
      refId: id,
    });
    this.glooWalls.push({ id, mesh, x, y, z, yaw: rotY, hp: 220, maxHp: 220, boxIndex, age: 0 });
    return id;
  }

  private spawnBots(count: number): void {
    const skinList: SkinId[] = ['fogo', 'operador', 'sombra', 'tropical'];
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      const sk = skinList[i % skinList.length];
      const botShadows = !this.isSoftwareGl && !this.isTouchDevice && this.graphicsQuality === 'ultra';
      const rig = createBotRig(sk, botShadows);
      rig.root.visible = false;
      this.dynamicGroup.add(rig.root);

      const poi = POIS[i % POIS.length];
      const wep = PRIMARY_LOOT_POOL[Math.floor(Math.random() * PRIMARY_LOOT_POOL.length)];
      rig.setWeapon(wep);

      this.bots.push({
        id: `bot_${i + 1}`,
        name: names[i % names.length],
        skin: sk,
        rig,
        x: 0,
        y: this.planeY,
        z: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        yaw: 0,
        hp: 150,
        maxHp: 150,
        vestLevel: Math.random() < 0.45 ? 1 : 0,
        vestDur: 70,
        helmetLevel: Math.random() < 0.3 ? 1 : 0,
        helmetDur: 60,
        weaponId: wep,
        glooWalls: Math.random() < 0.55 ? 2 : 1,
        medkits: 1,
        alive: true,
        inPlane: true,
        jumpAtProgress: 0.14 + Math.random() * 0.62,
        skydiving: false,
        parachuting: false,
        targetPoiX: poi.x + (Math.random() - 0.5) * 32,
        targetPoiZ: poi.z + (Math.random() - 0.5) * 32,
        fireCooldown: 0.5 + Math.random(),
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 2,
        decisionTimer: 0.5 + Math.random() * 1.2,
        roamX: poi.x + (Math.random() - 0.5) * 40,
        roamZ: poi.z + (Math.random() - 0.5) * 40,
        targetId: null,
        recoil: 0,
        pingTimer: 0,
        lastHitBy: null,
        deathTimer: 0,
        glooCooldown: 0,
        healTimer: 0,
        blindTimer: 0,
      });
    }
  }

  private rebuildColliderGrid(): void {
    this.colliderGrid.clear();
    const cs = this.colliderCellSize;
    const cols = this.world.colliders;
    if (cols.length > this.colliderVisited.length) {
      const sz = Math.max(cols.length * 2, 2048);
      this.colliderVisited = new Uint16Array(sz);
      this.rayVisited = new Uint16Array(sz);
    }
    for (let i = 0; i < cols.length; i++) {
      const b = cols[i];
      if (!b.blocksMovement && !b.blocksBullets) continue;
      const cx0 = Math.floor(b.minX / cs);
      const cx1 = Math.floor(b.maxX / cs);
      const cz0 = Math.floor(b.minZ / cs);
      const cz1 = Math.floor(b.maxZ / cs);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const key = ((cx + 512) << 10) | (cz + 512);
          let arr = this.colliderGrid.get(key);
          if (!arr) {
            arr = [];
            this.colliderGrid.set(key, arr);
          }
          arr.push(i);
        }
      }
    }
  }

  // ---- COLLISION HELPERS ----
  private resolveActorCollisions(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const innerColR = GLOO_INNER_R - GLOO_BEVEL_SIZE;
    const outerColR = GLOO_OUTER_R + GLOO_BEVEL_SIZE;
    const midColR = (innerColR + outerColR) * 0.5;
    const cs = this.colliderCellSize;
    const cols = this.world.colliders;

    // Two solver passes prevent squeezing between a building wall and a curved gloo shield
    for (let pass = 0; pass < 2; pass++) {
      this.colliderStamp = (this.colliderStamp + 1) & 0xffff;
      if (this.colliderStamp === 0) {
        this.colliderVisited.fill(0);
        this.colliderStamp = 1;
      }
      const stamp = this.colliderStamp;
      const cx0 = Math.floor((rx - radius) / cs);
      const cx1 = Math.floor((rx + radius) / cs);
      const cz0 = Math.floor((rz - radius) / cs);
      const cz1 = Math.floor((rz + radius) / cs);

      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const bucket = this.colliderGrid.get(((cx + 512) << 10) | (cz + 512));
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const idx = bucket[bi];
            if (this.colliderVisited[idx] === stamp) continue;
            this.colliderVisited[idx] = stamp;
            const b = cols[idx];
            if (!b.blocksMovement) continue;
            if (y + height <= b.minY + 0.25 || y >= b.maxY - 0.15) continue;

            const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
            const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
            const dx = rx - closestX;
            const dz = rz - closestZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < radius * radius) {
              const dist = Math.sqrt(distSq);
              if (dist > 0.0001) {
                const push = radius - dist;
                rx += (dx / dist) * push;
                rz += (dz / dist) * push;
              } else {
                const dl = Math.abs(rx - b.minX);
                const dr = Math.abs(b.maxX - rx);
                const dt = Math.abs(rz - b.minZ);
                const db = Math.abs(b.maxZ - rz);
                const m = Math.min(dl, dr, dt, db);
                if (m === dl) rx = b.minX - radius;
                else if (m === dr) rx = b.maxX + radius;
                else if (m === dt) rz = b.minZ - radius;
                else rz = b.maxZ + radius;
              }
            }
          }
        }
      }

      // Exact analytical curved-arc collision for every active gloo wall (inner curve, outer curve, and end-caps)
      for (let i = 0; i < this.glooWalls.length; i++) {
        const gw = this.glooWalls[i];
        if (y + height <= gw.y - 0.95 || y >= gw.y + GLOO_HEIGHT + 0.1) continue;

        const cos = Math.cos(gw.yaw);
        const sin = Math.sin(gw.yaw);
        const dx = rx - gw.x;
        const dz = rz - gw.z;
        // Inverse Three.js rotateY(gw.yaw): world -> wall-local
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;

        // Coordinates relative to the arc's center of curvature (0, GLOO_CENTER_Z)
        const ax = lx;
        const az = lz - GLOO_CENTER_Z;
        const r = Math.hypot(ax, az);
        const ang = Math.atan2(ax, az);

        // Quick broadphase reject outside arc bounding annulus
        if (r > outerColR + radius + 0.08 || r < innerColR - radius - 0.08) continue;

        const clampedAng = Math.max(-GLOO_HALF_ARC, Math.min(GLOO_HALF_ARC, ang));
        const clampedR = Math.max(innerColR, Math.min(outerColR, r));
        const cax = Math.sin(clampedAng) * clampedR;
        const caz = Math.cos(clampedAng) * clampedR;
        const vx = ax - cax;
        const vz = az - caz;
        const d = Math.hypot(vx, vz);

        if (d < radius) {
          let newAx = ax;
          let newAz = az;
          if (d > 0.0001) {
            const push = radius - d;
            newAx = ax + (vx / d) * push;
            newAz = az + (vz / d) * push;
          } else {
            // Actor center is inside the solid ice thickness: push radially out to nearest face
            const pushR = r < midColR ? innerColR - radius : outerColR + radius;
            newAx = Math.sin(clampedAng) * pushR;
            newAz = Math.cos(clampedAng) * pushR;
          }
          const nlx = newAx;
          const nlz = newAz + GLOO_CENTER_Z;
          // Forward Three.js rotateY(gw.yaw): wall-local -> world
          rx = gw.x + nlx * cos + nlz * sin;
          rz = gw.z - nlx * sin + nlz * cos;
        }
      }
    }
    return { x: rx, z: rz };
  }

  private raycastAABB(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    b: SolidBox
  ): number {
    let tmin = 0;
    let tmax = maxDist;

    if (Math.abs(dx) < 1e-6) {
      if (ox < b.minX || ox > b.maxX) return -1;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - ox) * inv;
      let t2 = (b.maxX - ox) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < b.minY || oy > b.maxY) return -1;
    } else {
      const inv = 1 / dy;
      let t1 = (b.minY - oy) * inv;
      let t2 = (b.maxY - oy) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < b.minZ || oz > b.maxZ) return -1;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - oz) * inv;
      let t2 = (b.maxZ - oz) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }

    return tmin >= 0 && tmin <= maxDist ? tmin : -1;
  }

  private raycastGlooWall(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    gw: GlooWallActor
  ): number {
    const cos = Math.cos(gw.yaw);
    const sin = Math.sin(gw.yaw);
    const rx = ox - gw.x;
    const rz = oz - gw.z;
    const lox = rx * cos - rz * sin;
    const loz = rx * sin + rz * cos - GLOO_CENTER_Z;
    const ldx = dx * cos - dz * sin;
    const ldz = dx * sin + dz * cos;

    const minY = gw.y - 0.6;
    const maxY = gw.y + GLOO_HEIGHT + 0.1;
    const innerR = GLOO_INNER_R - GLOO_BEVEL_SIZE;
    const outerR = GLOO_OUTER_R + GLOO_BEVEL_SIZE;
    const arcLimit = GLOO_HALF_ARC + 0.035;
    let best = maxDist;
    let hit = false;

    const a = ldx * ldx + ldz * ldz;
    if (a > 1e-8) {
      const b = 2 * (lox * ldx + loz * ldz);
      const baseC = lox * lox + loz * loz;
      const radii = [outerR, innerR];
      for (let ri = 0; ri < 2; ri++) {
        const rad = radii[ri];
        const disc = b * b - 4 * a * (baseC - rad * rad);
        if (disc < 0) continue;
        const sq = Math.sqrt(disc);
        const ts = [(-b - sq) / (2 * a), (-b + sq) / (2 * a)];
        for (let ti = 0; ti < 2; ti++) {
          const t = ts[ti];
          if (t < 0 || t >= best) continue;
          const hy = oy + dy * t;
          if (hy < minY || hy > maxY) continue;
          const hx = lox + ldx * t;
          const hz = loz + ldz * t;
          if (Math.abs(Math.atan2(hx, hz)) <= arcLimit) {
            best = t;
            hit = true;
          }
        }
      }

      // Check the two flat radial end-caps so edge shots hit cleanly
      for (let s = -1; s <= 1; s += 2) {
        const capAng = s * GLOO_HALF_ARC;
        const sinA = Math.sin(capAng);
        const cosA = Math.cos(capAng);
        const denom = ldx * cosA - ldz * sinA;
        if (Math.abs(denom) < 1e-6) continue;
        const t = -(lox * cosA - loz * sinA) / denom;
        if (t < 0 || t >= best) continue;
        const hy = oy + dy * t;
        if (hy < minY || hy > maxY) continue;
        const hx = lox + ldx * t;
        const hz = loz + ldz * t;
        const r = hx * sinA + hz * cosA;
        if (r >= innerR && r <= outerR) {
          best = t;
          hit = true;
        }
      }
    }

    return hit ? best : -1;
  }

  private raycastTerrain(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): number {
    // Island peak + rolling hills never exceed ~20m
    const MAX_TERRAIN_Y = 20;
    if (oy > MAX_TERRAIN_Y && dy >= 0) return -1;
    if (maxDist <= 0.35) return -1;

    let tPrev = 0.25;
    let prevY = oy + dy * tPrev;
    let prevDiff = prevY - groundHeightAt(ox + dx * tPrev, oz + dz * tPrev);
    if (prevDiff <= 0 && tPrev <= maxDist) {
      return tPrev;
    }

    let t = tPrev;
    while (t < maxDist) {
      const step = t < 24 ? 1.0 : t < 64 ? 1.8 : 2.8;
      t = Math.min(maxDist, t + step);
      const cy = oy + dy * t;
      if (cy > MAX_TERRAIN_Y && dy >= 0) return -1;
      const diff = cy - groundHeightAt(ox + dx * t, oz + dz * t);
      if (diff <= 0) {
        // Binary-refine exact surface crossing to within ~3cm
        let lo = tPrev;
        let hi = t;
        for (let iter = 0; iter < 5; iter++) {
          const mid = (lo + hi) * 0.5;
          const my = oy + dy * mid;
          const mDiff = my - groundHeightAt(ox + dx * mid, oz + dz * mid);
          if (mDiff <= 0) hi = mid;
          else lo = mid;
        }
        return hi;
      }
      tPrev = t;
      prevY = cy;
      prevDiff = diff;
    }
    void prevY;
    void prevDiff;
    return -1;
  }

  private raycastSolid(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): { dist: number; box: SolidBox | null } {
    let best = maxDist;
    let hitBox: SolidBox | null = null;
    const cols = this.world.colliders;
    const cs = this.colliderCellSize;

    // 2D DDA traversal over spatial hash grid (checks ~4 nearby colliders instead of all 500+!)
    this.rayStamp = (this.rayStamp + 1) & 0xffff;
    if (this.rayStamp === 0) {
      this.rayVisited.fill(0);
      this.rayStamp = 1;
    }
    const stamp = this.rayStamp;

    let cx = Math.floor(ox / cs);
    let cz = Math.floor(oz / cs);
    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
    const tDeltaX = stepX !== 0 ? Math.abs(cs / dx) : 1e9;
    const tDeltaZ = stepZ !== 0 ? Math.abs(cs / dz) : 1e9;
    let tMaxX = stepX !== 0 ? (((stepX > 0 ? cx + 1 : cx) * cs) - ox) / dx : 1e9;
    let tMaxZ = stepZ !== 0 ? (((stepZ > 0 ? cz + 1 : cz) * cs) - oz) / dz : 1e9;
    let tCurr = 0;

    for (let iter = 0; iter < 28 && tCurr <= best; iter++) {
      const bucket = this.colliderGrid.get(((cx + 512) << 10) | (cz + 512));
      if (bucket) {
        for (let bi = 0; bi < bucket.length; bi++) {
          const idx = bucket[bi];
          if (this.rayVisited[idx] === stamp) continue;
          this.rayVisited[idx] = stamp;
          const b = cols[idx];
          if (!b.blocksBullets) continue;
          const t = this.raycastAABB(ox, oy, oz, dx, dy, dz, best, b);
          if (t >= 0 && t < best) {
            best = t;
            hitBox = b;
          }
        }
      }
      if (tMaxX < tMaxZ) {
        tCurr = tMaxX;
        tMaxX += tDeltaX;
        cx += stepX;
      } else {
        tCurr = tMaxZ;
        tMaxZ += tDeltaZ;
        cz += stepZ;
      }
    }

    for (let i = 0; i < this.glooWalls.length; i++) {
      const gw = this.glooWalls[i];
      const t = this.raycastGlooWall(ox, oy, oz, dx, dy, dz, best, gw);
      if (t >= 0 && t < best) {
        best = t;
        hitBox = cols[gw.boxIndex] ?? null;
      }
    }
    const terrainT = this.raycastTerrain(ox, oy, oz, dx, dy, dz, best);
    if (terrainT >= 0 && terrainT < best) {
      best = terrainT;
      hitBox = TERRAIN_HIT_BOX;
    }
    return { dist: best, box: hitBox };
  }

  private isLineBlockedBySmoke(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (this.smokeClouds.length === 0) return false;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const lenSq = dx * dx + dy * dy + dz * dz;
    if (lenSq < 0.01) return false;
    for (let i = 0; i < this.smokeClouds.length; i++) {
      const sc = this.smokeClouds[i];
      if (sc.age > sc.duration - 1.2) continue;
      const t = Math.max(0, Math.min(1, ((sc.x - ax) * dx + (sc.y + 1.4 - ay) * dy + (sc.z - az) * dz) / lenSq));
      const px = ax + dx * t;
      const py = ay + dy * t;
      const pz = az + dz * t;
      const dist = Math.hypot(px - sc.x, (py - (sc.y + 1.4)) * 0.7, pz - sc.z);
      if (dist < sc.radius * 0.85) return true;
    }
    return false;
  }

  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (this.isLineBlockedBySmoke(ax, ay, az, bx, by, bz)) return false;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.1) return true;
    const res = this.raycastSolid(ax, ay, az, dx / d, dy / d, dz / d, d - 0.4);
    return res.box === null;
  }

  // ---- VFX HELPERS ----
  private spawnTracer(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    isPlayer: boolean
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.max(0.5, Math.hypot(dx, dy, dz));
    const mesh = new THREE.Mesh(this.tracerGeo, isPlayer ? this.tracerMatPlayer : this.tracerMatEnemy);
    mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    mesh.scale.set(1, 1, len);
    mesh.lookAt(x1, y1, z1);
    this.dynamicGroup.add(mesh);
    this.tracers.push({ mesh, age: 0, maxAge: 0.09 });
  }

  private spawnSparks(x: number, y: number, z: number, color: number, count = 6, spread = 5): void {
    const scaledCount = Math.max(1, Math.round(count * this.particleScale));
    let mat = this.sparkMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.sparkMatCache.set(color, mat);
    }
    for (let i = 0; i < scaledCount; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const s = 0.6 + Math.random() * 0.9;
      m.scale.setScalar(s);
      this.dynamicGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * spread,
        vy: 1.8 + Math.random() * spread * 0.75,
        vz: (Math.random() - 0.5) * spread,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.35,
        scale0: s,
      });
    }
  }

  private pushFloatingDamage(wx: number, wy: number, wz: number, amount: number, headshot: boolean): void {
    _v1.set(wx, wy, wz).project(this.camera);
    if (_v1.z > 1) return;
    const sx = (_v1.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 3.5;
    const sy = (-_v1.y * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 2.5;
    this.floatingDamages.push({
      id: ++this.seq,
      amount: Math.round(amount),
      headshot,
      x: THREE.MathUtils.clamp(sx, 8, 92),
      y: THREE.MathUtils.clamp(sy, 12, 82),
      age: 0,
    });
    if (this.floatingDamages.length > 10) this.floatingDamages.shift();
  }

  private pushKillFeed(
    killer: string,
    victim: string,
    weapon: string,
    headshot: boolean,
    killerIsPlayer: boolean,
    victimIsPlayer: boolean
  ): void {
    this.killFeed.unshift({
      id: ++this.seq,
      killer,
      victim,
      weapon,
      headshot,
      killerIsPlayer,
      victimIsPlayer,
      age: 0,
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private setZoneAlert(text: string, duration = 3.5): void {
    this.zoneAlertText = text;
    this.zoneAlertTimer = duration;
  }

  // ---- BARREL & GLOO DAMAGE ----
  private damageBarrel(barrel: BarrelActor, dmg: number, attacker: string): void {
    if (barrel.exploded) return;
    barrel.hp -= dmg;
    this.spawnSparks(barrel.x, barrel.y + 0.9, barrel.z, 0xff9f0a, 5, 4);
    if (barrel.hp <= 0) {
      barrel.exploded = true;
      barrel.mesh.visible = false;
      const box = this.world.colliders[barrel.boxIndex];
      if (box) {
        box.blocksBullets = false;
        box.blocksMovement = false;
      }
      this.spawnSparks(barrel.x, barrel.y + 1.1, barrel.z, 0xff5722, 22, 13);
      this.spawnSparks(barrel.x, barrel.y + 1.2, barrel.z, 0xffe066, 14, 9);
      const pDist = Math.hypot(this.px - barrel.x, this.pz - barrel.z);
      this.audio.playExplosion(pDist);
      if (pDist < 24) this.screenShake = Math.max(this.screenShake, (1 - pDist / 24) * 0.45);

      const radius = 9.5;
      if (pDist < radius && this.phase === 'playing') {
        const falloff = 1 - pDist / radius;
        this.applyPlayerDamage(120 * falloff, barrel.x, barrel.z, 'Barril Explosivo', false);
      }
      for (const b of this.bots) {
        if (!b.alive || b.inPlane) continue;
        const d = Math.hypot(b.x - barrel.x, b.z - barrel.z);
        if (d < radius) {
          const falloff = 1 - d / radius;
          this.applyBotDamage(b, 145 * falloff, false, attacker, 'Barril');
        }
      }
    }
  }

  private damageGlooWall(id: string, dmg: number, broadcast = true): void {
    const idx = this.glooWalls.findIndex((g) => g.id === id);
    if (idx === -1) return;
    const gw = this.glooWalls[idx];
    gw.hp -= dmg;
    if (broadcast && this.isSquadMatch && this.net) {
      this.net.sendGlooDmg(id, dmg);
    }
    this.spawnSparks(gw.x, gw.y + 1.3, gw.z, 0x7dd3fc, 5, 4);
    if (gw.hp <= 0) {
      this.spawnSparks(gw.x, gw.y + 1.2, gw.z, 0x38bdf8, 16, 8);
      this.dynamicGroup.remove(gw.mesh);
      const b = this.world.colliders[gw.boxIndex];
      if (b) {
        b.blocksBullets = false;
        b.blocksMovement = false;
      }
      this.glooWalls.splice(idx, 1);
    }
  }

  // ---- COMBAT & LOOT ----
  private applyPlayerDamage(
    rawDmg: number,
    srcX: number,
    srcZ: number,
    sourceName: string,
    headshot: boolean
  ): void {
    if (this.phase !== 'playing') return;
    let dmg = rawDmg;
    if (headshot && this.helmetLevel > 0 && this.helmetDur > 0) {
      const red = HELMET_REDUCTION[this.helmetLevel] ?? 0;
      this.helmetDur = Math.max(0, this.helmetDur - dmg * 0.45);
      dmg *= 1 - red;
      if (this.helmetDur <= 0) {
        this.helmetLevel = 0;
        this.playerRig.setArmorVisual(this.vestLevel, 0);
      }
    } else if (!headshot && this.vestLevel > 0 && this.vestDur > 0) {
      const red = VEST_REDUCTION[this.vestLevel] ?? 0;
      this.vestDur = Math.max(0, this.vestDur - dmg * 0.4);
      dmg *= 1 - red;
      if (this.vestDur <= 0) {
        this.vestLevel = 0;
        this.playerRig.setArmorVisual(0, this.helmetLevel);
      }
    }

    if (SKINS[this.skin].abilityKind === 'shield' && this.skillActiveTimer > 0) {
      dmg *= 0.4;
      this.spawnSparks(this.px, this.py + 1.15, this.pz, 0x38bdf8, 8, 4.5);
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.healing = false;
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    this.audio.playPlayerHurt();

    const toSrc = Math.atan2(srcX - this.px, srcZ - this.pz);
    this.damageAngle = toSrc - this.yaw + Math.PI;
    this.damageAngleTimer = 1.1;

    if (this.hp <= 0) {
      const aliveBots = this.bots.filter((b) => b.alive).length;
      this.placement = aliveBots + 1;
      this.awardMatchProgress(false);
      this.pushKillFeed(sourceName, 'Você', 'Combate', headshot, false, true);
      this.phase = 'eliminated';
      this.glooEquipped = false;
      this.glooPreviewGroup.visible = false;
      this.playerRig.setGlooInHand(false);
      this.mouseDown = false;
      this.mobileInput.firing = false;
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
      this.emitHud();
    }
  }

  private applyBotDamage(
    bot: BotActor,
    rawDmg: number,
    headshot: boolean,
    attackerId: string,
    weaponName: string
  ): boolean {
    if (!bot.alive) return false;
    let dmg = rawDmg;
    if (headshot && bot.helmetLevel > 0 && bot.helmetDur > 0) {
      dmg *= 1 - (HELMET_REDUCTION[bot.helmetLevel] ?? 0);
      bot.helmetDur -= rawDmg * 0.4;
    } else if (!headshot && bot.vestLevel > 0 && bot.vestDur > 0) {
      dmg *= 1 - (VEST_REDUCTION[bot.vestLevel] ?? 0);
      bot.vestDur -= rawDmg * 0.4;
    }
    dmg = Math.max(5, Math.round(dmg));
    bot.hp -= dmg;
    bot.lastHitBy = attackerId;

    if (bot.isTrainingDummy) {
      if (attackerId === 'player') {
        this.trainingDummyHits += 1;
        this.damageDealt += dmg;
        this.pushFloatingDamage(bot.x, bot.y + (headshot ? 2.15 : 1.55), bot.z, dmg, headshot);
        if (headshot) this.headshots += 1;
      }
      // Infinite HP: dummy never dies, always stays standing at full HP
      bot.hp = bot.maxHp;
      bot.alive = true;
      this.spawnSparks(bot.x, bot.y + (headshot ? 1.7 : 1.15), bot.z, headshot ? 0xef4444 : 0xf59e0b, headshot ? 8 : 5, 4.5);
      return false;
    }

    // Alert bot to fight back against attacker
    if (bot.targetId === null) bot.targetId = attackerId;

    // Iconic Free Fire bot Gloo Wall reaction when taking heavy damage!
    if (
      bot.hp > 0 &&
      bot.hp < 75 &&
      bot.glooWalls > 0 &&
      bot.glooCooldown <= 0 &&
      !bot.skydiving &&
      !bot.parachuting
    ) {
      bot.glooWalls -= 1;
      bot.glooCooldown = 8;
      const fx = Math.sin(bot.yaw);
      const fz = Math.cos(bot.yaw);
      const gx = bot.x + fx * 2.95;
      const gz = bot.z + fz * 2.95;
      this.spawnGlooWallAt(gx, groundHeightAt(gx, gz), gz, bot.yaw);
      if (Math.hypot(bot.x - this.px, bot.z - this.pz) < 42) this.audio.playGlooDeploy();
    }

    if (attackerId === 'player') {
      this.damageDealt += dmg;
      this.pushFloatingDamage(bot.x, bot.y + (headshot ? 2.15 : 1.55), bot.z, dmg, headshot);
    }

    if (bot.hp <= 0) {
      bot.hp = 0;
      bot.alive = false;
      bot.deathTimer = 2.6;
      this.spawnSparks(bot.x, bot.y + 1.1, bot.z, 0xf59e0b, 10, 6);

      // Drop loot box
      const by = groundHeightAt(bot.x, bot.z);
      this.spawnLoot({
        type: 'weapon',
        weaponId: bot.weaponId,
        amount: WEAPON_SPECS[bot.weaponId].magSize,
        x: bot.x,
        y: by,
        z: bot.z,
        isBox: true,
      });
      this.spawnLoot({ type: 'medkit', amount: 1, x: bot.x + 0.85, y: by, z: bot.z + 0.4 });
      this.spawnLoot({ type: 'gloo', amount: 2, x: bot.x - 0.85, y: by, z: bot.z - 0.4 });

      const killerName =
        attackerId === 'player'
          ? 'Você'
          : attackerId === 'gas'
          ? 'Gás'
          : attackerId === 'barrel'
          ? 'Barril'
          : this.bots.find((x) => x.id === attackerId)?.name ?? 'Inimigo';

      if (attackerId === 'player') {
        this.kills += 1;
        this.stats.kills += 1;
        if (headshot) {
          this.headshots += 1;
          this.stats.headshots += 1;
        }
        if (this.kills > this.stats.bestKills) this.stats.bestKills = this.kills;
        saveStats(this.stats);
      }

      this.pushKillFeed(killerName, bot.name, weaponName, headshot, attackerId === 'player', false);
      if (this.isSquadMatch && this.net && attackerId === 'player') {
        const botIndex = this.bots.indexOf(bot);
        if (botIndex >= 0) {
          this.net.sendBotKill(botIndex, this.localPlayerName, weaponName, headshot);
        }
      }
      this.checkVictory();
      return true;
    }
    return false;
  }

  private awardMatchProgress(won: boolean): void {
    const baseCoins = won
      ? 180 + this.kills * 35
      : Math.round(this.kills * 25 + (this.totalSurvivors - this.placement) * 6);
    const xp = Math.max(
      25,
      Math.round(
        (won ? 160 : 0) +
          this.kills * 45 +
          this.headshots * 25 +
          this.damageDealt * 0.15 +
          this.survivalTime * 0.6 +
          (this.totalSurvivors - this.placement) * 8
      )
    );

    this.stats.xp += xp;
    let ups = 0;
    while (this.stats.xp >= xpForLevel(this.stats.level)) {
      this.stats.xp -= xpForLevel(this.stats.level);
      this.stats.level += 1;
      ups += 1;
    }
    const bonusCoins = ups * 120;
    this.xpEarned = xp;
    this.levelUps = ups;
    this.levelBonusCoins = bonusCoins;
    this.coinsEarned = baseCoins + bonusCoins;
    this.stats.coins += this.coinsEarned;
    if (won) this.stats.booyahs += 1;
    saveStats(this.stats);
  }

  private checkVictory(): void {
    if (this.phase !== 'playing' || this.mode === 'training') return;
    const aliveBots = this.bots.filter((b) => b.alive).length;
    if (aliveBots === 0 && this.hp > 0) {
      this.placement = 1;
      this.awardMatchProgress(true);
      this.audio.playBooyahFanfare();
      this.phase = 'victory';
      this.mouseDown = false;
      this.mobileInput.firing = false;
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
      this.emitHud();
    }
  }

  private playerFireWeapon(): void {
    const inst = this.slots[this.activeSlot];
    if (!inst) return;
    const spec = WEAPON_SPECS[inst.id];
    if (this.reloading || this.fireCooldown > 0) return;
    if (spec.ammoType !== 'none' && inst.ammo <= 0) {
      this.reload();
      return;
    }

    this.healing = false;
    const activeSkill = this.skillActiveTimer > 0 ? SKINS[this.skin].abilityKind : 'none';
    const fireRateMult = activeSkill === 'fury' ? 1.3 : 1.0;
    this.fireCooldown = 1 / (spec.fireRate * fireRateMult);
    if (spec.ammoType !== 'none') inst.ammo -= 1;
    this.playerPingTimer = 1.6;

    this.audio.unlock();
    this.audio.playShot(inst.id, 1.0);
    this.recoilVisual = Math.min(1, this.recoilVisual + 0.5);
    this.recoilRecovery = Math.min(0.08, this.recoilRecovery + spec.recoilPitch);
    this.screenShake = Math.max(this.screenShake, inst.id === 'awm' ? 0.25 : inst.id === 'm1887' ? 0.16 : 0.045);

    // Snap body facing to camera aim direction before sampling muzzle flash position
    this.bodyYaw = this.yaw;
    this.playerRig.root.rotation.y = this.bodyYaw + Math.PI;
    // Muzzle flash light
    this.playerRig.muzzlePoint.getWorldPosition(_v3);
    this.muzzleLight.position.copy(_v3);
    this.muzzleLight.intensity = 5.5;
    this.muzzleLightTimer = 0.05;

    const moving = Math.hypot(this.pvx, this.pvz) > 0.6;
    let spread = this.ads ? spec.spreadAds : spec.spreadBase + (moving ? spec.spreadMove : 0);
    if (this.stance === 'crouch') spread *= 0.72;
    if (this.stance === 'prone') spread *= 0.5;
    if (activeSkill === 'speed') spread *= 0.65;
    if (activeSkill === 'phantom') spread *= 0.25;

    let anyHit = false;
    let anyHeadshot = false;
    let anyKill = false;

    // Pure crosshair ballistics + natural weapon spread (no bullet snapping/redirection)
    for (let p = 0; p < spec.pellets; p++) {
      this.camera.getWorldDirection(_camForward);
      const ox = this.camera.position.x;
      const oy = this.camera.position.y;
      const oz = this.camera.position.z;

      const sx = (Math.random() - 0.5) * spread * 2;
      const sy = (Math.random() - 0.5) * spread * 2;
      const sz = (Math.random() - 0.5) * spread * 2;
      _v2.copy(_camForward).add(_v1.set(sx, sy, sz)).normalize();

      const hLenSq = _v2.x * _v2.x + _v2.z * _v2.z;
      const wallHit = this.raycastSolid(ox, oy, oz, _v2.x, _v2.y, _v2.z, spec.range);
      let bestDist = wallHit.dist;
      let hitBot: BotActor | null = null;
      let hitHead = false;

      // Test every alive bot capsule with exact 3D ray projection (accurate up close, uphill, downhill, and long range)
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.inPlane) continue;
        const bx = b.x - ox;
        const bz = b.z - oz;
        // Divide by cos^2(pitch) (hLenSq) so steep close shots & long hillside shots never fall short
        const t =
          hLenSq > 1e-4
            ? (bx * _v2.x + bz * _v2.z) / hLenSq
            : bx * _v2.x + (b.y + 1.1 - oy) * _v2.y + bz * _v2.z;
        if (t < 0 || t > bestDist) continue;
        const hitX = ox + _v2.x * t;
        const hitY = oy + _v2.y * t;
        const hitZ = oz + _v2.z * t;
        const horiz = Math.hypot(hitX - b.x, hitZ - b.z);

        // Accurate head ("CAPA!") & torso hit zones
        if (horiz < 0.48 && hitY >= b.y + 1.46 && hitY <= b.y + 2.12) {
          bestDist = t;
          hitBot = b;
          hitHead = true;
        } else if (horiz < 0.62 && hitY >= b.y - 0.08 && hitY < b.y + 1.54) {
          bestDist = t;
          hitBot = b;
          hitHead = false;
        }
      }

      const endX = ox + _v2.x * bestDist;
      const endY = oy + _v2.y * bestDist;
      const endZ = oz + _v2.z * bestDist;

      // Test interactive bullseye stands in Training mode
      if (!hitBot && this.mode === 'training' && this.trainingBullseyes.length > 0) {
        for (let bi = 0; bi < this.trainingBullseyes.length; bi++) {
          const b = this.trainingBullseyes[bi];
          if (b.hitTilt > 0.35) continue;
          const bx = b.x - ox;
          const by = b.y - oy;
          const bz = b.z - oz;
          const t = bx * _v2.x + by * _v2.y + bz * _v2.z;
          if (t < 0 || t > bestDist) continue;
          const distToCenter = Math.hypot(
            ox + _v2.x * t - b.x,
            oy + _v2.y * t - b.y,
            oz + _v2.z * t - b.z
          );
          if (distToCenter <= b.radius) {
            b.hitTilt = 1.28;
            this.trainingDummyHits += 1;
            this.spawnSparks(b.x, b.y, b.z + 0.08, 0xfacc15, 7, 5.2);
            anyHit = true;
            if (distToCenter < 0.2) anyHeadshot = true;
            break;
          }
        }
      }

      if (spec.category !== 'melee') {
        this.spawnTracer(_v3.x, _v3.y, _v3.z, endX, endY, endZ, true);
        if (this.isSquadMatch && this.net) {
          this.net.sendShot(_v3.x, _v3.y, _v3.z, endX, endY, endZ);
        }
      }

      if (hitBot) {
        let dmg = spec.damage * (hitHead ? spec.headshotMult : 1);
        if (activeSkill === 'fury') dmg *= 1.22;
        else if (activeSkill === 'samurai') dmg *= 1.35;
        else if (activeSkill === 'phantom' && hitHead) dmg *= 1.4;
        const killed = this.applyBotDamage(hitBot, dmg, hitHead, 'player', spec.name);
        if (activeSkill === 'samurai' && dmg > 0) {
          this.hp = Math.min(this.maxHp, this.hp + dmg * 0.25);
          this.spawnSparks(this.px, this.py + 1.15, this.pz, 0xef4444, 3, 3.2);
        }
        anyHit = true;
        if (hitHead) anyHeadshot = true;
        if (killed) anyKill = true;
        this.spawnSparks(endX, endY, endZ, hitHead ? 0xff4d4f : 0xfde047, 5, 4);
      } else if (wallHit.box) {
        const sparkColor =
          wallHit.box.kind === 'gloo' ? 0x7dd3fc : wallHit.box.kind === 'terrain' ? 0x9c8b68 : 0xd6d3d1;
        this.spawnSparks(endX, endY, endZ, sparkColor, 3, 3);
        if (wallHit.box.kind === 'barrel' && wallHit.box.refId) {
          const barrel = this.world.barrels.find((b) => b.id === wallHit.box!.refId);
          if (barrel) this.damageBarrel(barrel, spec.damage, 'player');
          anyHit = true;
        } else if (wallHit.box.kind === 'gloo' && wallHit.box.refId) {
          this.damageGlooWall(wallHit.box.refId, spec.damage);
        }
      }
    }

    if (anyHit) {
      this.hitMarker = anyKill ? 'kill' : anyHeadshot ? 'headshot' : 'hit';
      this.hitMarkerTimer = anyKill ? 0.34 : 0.18;
      if (anyHeadshot) this.audio.playHeadshot(anyKill);
      else this.audio.playHit(anyKill);
    }

    // Apply subtle Free Fire upward kick
    this.pitch = THREE.MathUtils.clamp(this.pitch - spec.recoilPitch * 0.45, -0.58, 0.85);

    if (spec.ammoType !== 'none' && inst.ammo <= 0) {
      this.reload();
    }
  }

  private collectLoot(item: LootItem, manual: boolean): boolean {
    if (item.taken) return false;
    let grabbed = false;

    if (item.type === 'medkit') {
      if (this.medkits < 6) {
        this.medkits += item.amount;
        grabbed = true;
      }
    } else if (item.type === 'mushroom') {
      if (this.ep >= this.maxEp) {
        this.setZoneAlert('EP já está cheio!', 1.5);
        return false;
      }
      if (!manual) return false;
      if (this.eatingMushroom?.id === item.id) return false;
      this.eatingMushroom = item;
      this.eatTimer = this.eatDuration;
      this.healing = false;
      this.ads = false;
      this.reloading = false;
      this.setZoneAlert('Comendo cogumelo...', 1.4);
      this.emitHud();
      return false;
    } else if (item.type === 'gloo') {
      if (this.glooCount < 8) {
        this.glooCount += item.amount;
        grabbed = true;
      }
    } else if (item.type === 'smoke' || item.type === 'frag' || item.type === 'flash') {
      if (this.grenades[item.type] < 6) {
        this.grenades[item.type] = Math.min(6, this.grenades[item.type] + item.amount);
        this.selectedGrenade = item.type;
        grabbed = true;
      }
    } else if (item.type === 'ammo' && item.ammoType) {
      this.ammoReserve[item.ammoType] += item.amount;
      grabbed = true;
    } else if (item.type === 'vest' && item.level) {
      if (item.level > this.vestLevel || (item.level === this.vestLevel && this.vestDur < VEST_MAX[item.level])) {
        this.vestLevel = item.level;
        this.vestDur = VEST_MAX[item.level];
        this.playerRig.setArmorVisual(this.vestLevel, this.helmetLevel);
        grabbed = true;
      }
    } else if (item.type === 'helmet' && item.level) {
      if (item.level > this.helmetLevel || (item.level === this.helmetLevel && this.helmetDur < HELMET_MAX[item.level])) {
        this.helmetLevel = item.level;
        this.helmetDur = HELMET_MAX[item.level];
        this.playerRig.setArmorVisual(this.vestLevel, this.helmetLevel);
        grabbed = true;
      }
    } else if (item.type === 'weapon' && item.weaponId) {
      const spec = WEAPON_SPECS[item.weaponId];
      // Auto-fill empty primary slot 0 or 1, or swap active primary if manual press E
      if (!this.slots[0]) {
        this.slots[0] = { id: item.weaponId, ammo: spec.magSize };
        if (spec.ammoType !== 'none') this.ammoReserve[spec.ammoType] += spec.magSize;
        if (this.activeSlot >= 2) this.switchSlot(0);
        this.syncBackWeapons();
        grabbed = true;
      } else if (!this.slots[1] && this.slots[0].id !== item.weaponId) {
        this.slots[1] = { id: item.weaponId, ammo: spec.magSize };
        if (spec.ammoType !== 'none') this.ammoReserve[spec.ammoType] += spec.magSize;
        this.syncBackWeapons();
        grabbed = true;
      } else if (manual) {
        const targetSlot = this.activeSlot <= 1 ? this.activeSlot : 0;
        this.slots[targetSlot] = { id: item.weaponId, ammo: spec.magSize };
        if (spec.ammoType !== 'none') this.ammoReserve[spec.ammoType] += spec.magSize;
        this.activeSlot = targetSlot;
        this.reloading = false;
        this.playerRig.setWeapon(item.weaponId);
        this.syncBackWeapons();
        grabbed = true;
      }
    }

    if (grabbed) {
      item.taken = true;
      this.dynamicGroup.remove(item.mesh);
      this.audio.playPickup();
      if (manual) {
        let pickedName = 'Item';
        if (item.type === 'weapon' && item.weaponId) pickedName = WEAPON_SPECS[item.weaponId].name;
        else if (item.type === 'medkit') pickedName = 'Kit Médico';
        else if (item.type === 'gloo') pickedName = 'Parede de Gel';
        else if (item.type === 'smoke') pickedName = 'Granada de Fumaça';
        else if (item.type === 'frag') pickedName = 'Granada Explosiva';
        else if (item.type === 'flash') pickedName = 'Granada de Luz';
        else if (item.type === 'vest') pickedName = `Colete Nv.${item.level}`;
        else if (item.type === 'helmet') pickedName = `Capacete Nv.${item.level}`;
        else if (item.type === 'ammo') pickedName = `Munição ${item.ammoType?.toUpperCase() ?? ''}`.trim();
        this.setZoneAlert(`Pegou: ${pickedName}`, 1.5);
      }
    }
    return grabbed;
  }

  // ---- UPDATE SUBSYSTEMS ----
  private updatePlane(dt: number): void {
    const speed = this.mode === 'blitz' ? 0.039 : 0.028;
    this.planeProgress += dt * speed;
    const x = THREE.MathUtils.lerp(this.planeStartX, this.planeEndX, this.planeProgress);
    const z = THREE.MathUtils.lerp(this.planeStartZ, this.planeEndZ, this.planeProgress);
    this.world.plane.group.position.set(x, this.planeY, z);
    const heading = Math.atan2(this.planeEndX - this.planeStartX, this.planeEndZ - this.planeStartZ);
    this.world.plane.group.rotation.y = heading;
    this.world.plane.propL.rotation.z += dt * 36;
    this.world.plane.propR.rotation.z -= dt * 36;
    this.world.plane.beacon.visible = Math.floor(this.elapsed * 4) % 2 === 0;
    this.audio.setWindIntensity(0.16);

    if (this.phase === 'plane') {
      this.px = x;
      this.pz = z;
      this.py = this.planeY;
      // High-altitude chase cam looking down over the entire tropical island
      const camBack = 38;
      _camDesired.set(
        x - Math.sin(heading) * camBack + Math.sin(this.yaw) * 4.5,
        this.planeY + 13,
        z - Math.cos(heading) * camBack + Math.cos(this.yaw) * 4.5
      );
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(x, this.planeY - 12, z);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 66, 5, dt);
      this.camera.updateProjectionMatrix();

      if (this.planeProgress >= 0.9) {
        this.jumpFromPlane();
      }
    } else if (this.planeProgress >= 1.15) {
      this.world.plane.group.visible = false;
    }
  }

  private updateSkydiving(dt: number): void {
    const forward = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.mobileInput.moveY;
    const strafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.mobileInput.moveX;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rgtX = Math.cos(this.yaw);
    const rgtZ = -Math.sin(this.yaw);

    const hSpeed = this.parachuteOpen ? 18.5 : 32;
    const inputMag = Math.max(1, Math.hypot(forward, strafe));
    const mx = ((fwdX * forward + rgtX * strafe) / inputMag) * hSpeed;
    const mz = ((fwdZ * forward + rgtZ * strafe) / inputMag) * hSpeed;
    this.pvx = THREE.MathUtils.damp(this.pvx, mx, 3.8, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, mz, 3.8, dt);

    const groundY = Math.max(WATER_LEVEL + 0.1, groundHeightAt(this.px, this.pz));
    const alt = this.py - groundY;

    // Auto-deploy parachute at 34m altitude for a satisfying canopy approach
    if (!this.parachuteOpen && alt < 34) {
      this.parachuteOpen = true;
      this.playerRig.setParachuteVisible(true);
      this.audio.playParachuteOpen();
    }

    const fallSpeed = this.parachuteOpen ? -7.8 : forward > 0.3 ? -36 : -22;
    this.pvy = THREE.MathUtils.damp(this.pvy, fallSpeed, 3.6, dt);

    this.px = THREE.MathUtils.clamp(this.px + this.pvx * dt, -236, 236);
    this.pz = THREE.MathUtils.clamp(this.pz + this.pvz * dt, -236, 236);
    this.py += this.pvy * dt;

    this.audio.setWindIntensity(this.parachuteOpen ? 0.11 : 0.26);

    if (this.py <= groundY) {
      this.py = groundY;
      this.pvy = 0;
      this.grounded = true;
      this.parachuteOpen = false;
      this.playerRig.setParachuteVisible(false);
      this.playerRig.root.rotation.z = 0;
      this.bodyYaw = this.yaw;
      this.phase = 'playing';
      this.emitHud();
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw + Math.PI;
    // Gentle realistic canopy bank while steering left/right
    const targetBank = this.parachuteOpen ? THREE.MathUtils.clamp(-strafe * 0.18, -0.22, 0.22) : -strafe * 0.12;
    this.playerRig.root.rotation.z = THREE.MathUtils.damp(this.playerRig.root.rotation.z, targetBank, 5, dt);

    this.playerRig.updateAnim({
      dt,
      time: this.elapsed,
      speed: Math.hypot(this.pvx, this.pvz),
      stance: 'stand',
      grounded: false,
      skydiving: !this.parachuteOpen,
      parachuting: this.parachuteOpen,
      aiming: false,
      recoil: 0,
      reloading: false,
      alive: true,
    });

    // Skydiving / parachute camera framing the entire 9-cell canopy & wide island below
    const back = this.parachuteOpen ? 11.2 : 8.4;
    _camDesired.set(
      this.px + Math.sin(this.yaw) * back,
      this.py + (this.parachuteOpen ? 5.8 : 7.0),
      this.pz + Math.cos(this.yaw) * back
    );
    this.camera.position.lerp(_camDesired, 1 - Math.exp(-8 * dt));
    this.camera.lookAt(this.px, this.py + (this.parachuteOpen ? 2.2 : 0.8), this.pz);
  }

  private updatePlayer(dt: number): void {
    const activeWep = this.slots[this.activeSlot];
    const spec = activeWep ? WEAPON_SPECS[activeWep.id] : WEAPON_SPECS.pan;

    // Input axes (freeze movement & firing while the Weapon Chest or Backpack modal is open)
    const modalLocked = this.weaponChestOpen || this.backpackOpen;
    const forward = modalLocked
      ? 0
      : (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.mobileInput.moveY;
    const strafe = modalLocked
      ? 0
      : (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.mobileInput.moveX;
    const movingInput = Math.hypot(forward, strafe) > 0.1;

    this.sprinting =
      movingInput &&
      !this.ads &&
      !this.healing &&
      !this.eatingMushroom &&
      this.stance === 'stand' &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileInput.sprint);

    let speed = 6.2 * spec.moveSpeedMult;
    if (this.sprinting) speed = 9.2 * spec.moveSpeedMult;
    else if (this.stance === 'crouch') speed = 3.8;
    else if (this.stance === 'prone') speed = 2.0;
    else if (this.ads) speed = 3.6;
    if (this.healing || this.eatingMushroom) speed = 2.1;

    // Active hero ability timers & movement/heal buffs
    if (this.skillCooldownTimer > 0) {
      this.skillCooldownTimer = Math.max(0, this.skillCooldownTimer - dt);
    }
    if (this.skillActiveTimer > 0) {
      this.skillActiveTimer = Math.max(0, this.skillActiveTimer - dt);
      const kind = SKINS[this.skin].abilityKind;
      if (kind === 'heal') {
        this.hp = Math.min(this.maxHp, this.hp + 12 * dt);
        speed *= 1.18;
      } else if (kind === 'speed') {
        speed *= 1.42;
      } else if (kind === 'surge') {
        speed *= 1.25;
      }
      const fade = this.skillActiveTimer < 1 ? this.skillActiveTimer : 1;
      this.playerRig.setSkillEffect(this.skillVisualKind, fade);
      if (this.skillActiveTimer <= 0) {
        this.skillVisualKind = 'none';
        this.playerRig.setSkillEffect('none');
      }
    }

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rgtX = Math.cos(this.yaw);
    const rgtZ = -Math.sin(this.yaw);
    const norm = Math.max(1, Math.hypot(forward, strafe));
    const tx = ((fwdX * forward + rgtX * strafe) / norm) * speed;
    const tz = ((fwdZ * forward + rgtZ * strafe) / norm) * speed;
    this.pvx = THREE.MathUtils.damp(this.pvx, tx, 12, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, tz, 12, dt);

    let nx = this.px + this.pvx * dt;
    let nz = this.pz + this.pvz * dt;
    const resolved = this.resolveActorCollisions(nx, this.py, nz, 0.48, this.stance === 'prone' ? 0.6 : this.stance === 'crouch' ? 1.25 : 1.75);
    nx = THREE.MathUtils.clamp(resolved.x, -242, 242);
    nz = THREE.MathUtils.clamp(resolved.z, -242, 242);

    let groundY = Math.max(WATER_LEVEL + 0.05, groundHeightAt(nx, nz));
    if (this.mode === 'training' && this.trainingDeckRects.length > 0) {
      for (let i = 0; i < this.trainingDeckRects.length; i++) {
        const r = this.trainingDeckRects[i];
        if (nx >= r.minX && nx <= r.maxX && nz >= r.minZ && nz <= r.maxZ) {
          if (r.y > groundY) groundY = r.y;
        }
      }
    }
    this.pvy -= 21.5 * dt;
    this.py += this.pvy * dt;
    if (this.py <= groundY) {
      this.py = groundY;
      this.pvy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    this.px = nx;
    this.pz = nz;
    this.audio.setWindIntensity(this.sprinting ? 0.075 : 0.035);

    // EP to HP auto-conversion (signature Free Fire mushroom mechanic; boosted by Surge!)
    if (this.ep > 0 && this.hp < this.maxHp) {
      const rate =
        SKINS[this.skin].abilityKind === 'surge' && this.skillActiveTimer > 0 ? 24 : 6.5;
      const conv = Math.min(this.ep, dt * rate, this.maxHp - this.hp);
      this.ep -= conv;
      this.hp += conv;
    }

    // Cooldowns
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.playerPingTimer > 0) this.playerPingTimer -= dt;
    this.recoilVisual = THREE.MathUtils.damp(this.recoilVisual, 0, 14, dt);
    this.recoilRecovery = THREE.MathUtils.damp(this.recoilRecovery, 0, 10, dt);

    // Reloading
    if (this.reloading && activeWep) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const at = spec.ammoType;
        if (at !== 'none') {
          const need = spec.magSize - activeWep.ammo;
          const take = Math.min(need, this.ammoReserve[at]);
          activeWep.ammo += take;
          this.ammoReserve[at] -= take;
        }
        this.reloading = false;
        this.audio.playReload(true);
      }
    }

    // Healing channel
    if (this.healing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healing = false;
        this.medkits = Math.max(0, this.medkits - 1);
        this.hp = Math.min(this.maxHp, this.hp + 75);
        this.audio.playHealDone();
      }
    }

    // Mushroom eating channel (Free Fire EP boost!)
    if (this.eatingMushroom) {
      const m = this.eatingMushroom;
      const distM = Math.hypot(m.x - this.px, m.z - this.pz);
      if (m.taken || distM > 5.6 || this.mouseDown || this.mobileInput.firing) {
        this.eatingMushroom = null;
        this.eatTimer = 0;
      } else {
        this.eatTimer -= dt;
        if (this.eatTimer <= 0) {
          this.ep = Math.min(this.maxEp, this.ep + m.amount);
          m.taken = true;
          this.dynamicGroup.remove(m.mesh);
          this.eatingMushroom = null;
          this.eatTimer = 0;
          this.spawnSparks(this.px, this.py + 1.0, this.pz, 0xfbbf24, 14, 4.2);
          this.audio.playHealDone();
          this.setZoneAlert(`Cogumelo consumido: +${m.amount} EP`, 2.0);
        }
      }
    }

    this.lockedBotId = null;
    this.camera.getWorldDirection(_camForward);
    const assistActive = this.aimAssistMode !== 'off';
    const isPadrao = this.aimAssistMode === 'padrao';
    const firingNow =
      !this.weaponChestOpen &&
      !this.backpackOpen &&
      (this.mouseDown || this.mobileInput.firing);
    if (firingNow && !this.wasEngagedFiring && assistActive) {
      // Snap straight onto the enemy's chest ("peito") ONLY when pulling the trigger
      this.snapAimToTorso(isPadrao ? 0.82 : 0.42, isPadrao ? 14.0 : 8.5);
      this.camera.getWorldDirection(_camForward);
    }
    this.wasEngagedFiring = firingNow;
    this.capaPullTimer = Math.max(0, this.capaPullTimer - dt);

    // Wide cone centered on enemy chest (only pulls while firing)
    const assistConeDeg = assistActive
      ? this.ads
        ? isPadrao ? 12.0 : 6.8
        : isPadrao ? 13.5 : 7.8
      : 3.0;
    const reticleLockDeg = this.ads ? 5.2 : 6.2;
    const assistDotThreshold = Math.cos((assistConeDeg * Math.PI) / 180);
    const lockDotThreshold = Math.cos((reticleLockDeg * Math.PI) / 180);
    let bestBot: BotActor | null = null;
    let bestDot = assistDotThreshold;
    let lockBot: BotActor | null = null;
    let bestLockDot = lockDotThreshold;

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.inPlane) continue;
      const ty = b.y + 1.24; // chest center ("peito")
      const bx = b.x - this.camera.position.x;
      const by = ty - this.camera.position.y;
      const bz = b.z - this.camera.position.z;
      const dist = Math.hypot(bx, by, bz);
      if (dist > spec.range || dist < 0.9) continue;
      const dot = (bx * _camForward.x + by * _camForward.y + bz * _camForward.z) / dist;
      if (dot > bestDot) {
        if (this.hasLineOfSight(this.camera.position.x, this.camera.position.y, this.camera.position.z, b.x, ty, b.z)) {
          bestDot = dot;
          bestBot = b;
          if (dot > bestLockDot) {
            bestLockDot = dot;
            lockBot = b;
          }
        }
      }
    }

    // Sticky chest tracking ONLY while actively shooting (zero passive pull while moving/turning/scoping)
    if (bestBot && assistActive && firingNow) {
      this.lockedBotId = bestBot.id;
      const vx = bestBot.x - this.camera.position.x;
      const vy = bestBot.y + 1.24 - this.camera.position.y;
      const vz = bestBot.z - this.camera.position.z;
      const horiz = Math.max(0.001, Math.hypot(vx, vz));
      const targetYaw = Math.atan2(-vx, -vz);
      const targetPitch = THREE.MathUtils.clamp(Math.atan2(-vy, horiz), -0.58, 0.85);
      let dYaw = targetYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const dPitch = targetPitch - this.pitch;

      const yawStrength = isPadrao ? 16.0 : 6.5;
      const yawBlend = 1 - Math.exp(-yawStrength * dt);
      this.yaw += dYaw * yawBlend;

      // Release vertical pull immediately while player drags upward ("puxar capa")
      const pullingUp = this.capaPullTimer > 0 || this.lastLookDy < -1.0;
      if (!pullingUp || dPitch < 0) {
        const pitchStrength = isPadrao ? 12.5 : 4.6;
        const pitchBlend = 1 - Math.exp(-pitchStrength * dt);
        this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch * pitchBlend, -0.58, 0.85);
      }
    }
    this.lastLookDy = THREE.MathUtils.damp(this.lastLookDy, 0, 12, dt);

    const hoverLocked = lockBot !== null;
    this.targetLocked = hoverLocked;

    const shouldFire =
      !this.weaponChestOpen &&
      !this.backpackOpen &&
      !this.glooEquipped &&
      (this.mouseDown ||
        this.mobileInput.firing ||
        (this.touchControlsEnabled && this.autoFire && hoverLocked));
    if (shouldFire) {
      this.playerFireWeapon();
    }

    // Update nearby loot prompt & auto-loot (prioritize items the player can actually pick up!)
    let nearest: LootItem | null = null;
    let nearestD = 4.6;
    for (let i = 0; i < this.loot.length; i++) {
      const it = this.loot[i];
      if (it.taken) continue;
      if (it.type !== 'mushroom') {
        it.mesh.rotation.y += dt * 1.1;
      } else if (it.level === 3) {
        const pulse = 1.52 + Math.sin(this.elapsed * 3.8 + i) * 0.06;
        it.mesh.scale.setScalar(pulse);
      }
      const d = Math.hypot(it.x - this.px, it.z - this.pz);
      if (d < 2.65 && this.autoLoot && it.type !== 'mushroom') {
        this.collectLoot(it, false);
        if (it.taken) continue;
      }
      const maxPromptD = it.type === 'mushroom' ? 4.6 : 4.2;
      if (d < maxPromptD && d < nearestD && this.canCollectLoot(it, true)) {
        nearestD = d;
        nearest = it;
      }
    }
    this.lastNearbyLootItem = nearest;
    if (nearest) {
      let label = 'Item';
      let sublabel = 'Pegar (E)';
      let rarity: string | undefined;
      if (nearest.type === 'weapon' && nearest.weaponId) {
        const ws = WEAPON_SPECS[nearest.weaponId];
        label = ws.name;
        sublabel = 'Trocar arma (E)';
        rarity = ws.rarity;
      } else if (nearest.type === 'medkit') label = 'Kit Médico';
      else if (nearest.type === 'gloo') label = 'Parede de Gel';
      else if (nearest.type === 'smoke') label = 'Granada de Fumaça';
      else if (nearest.type === 'frag') label = 'Granada Explosiva';
      else if (nearest.type === 'flash') label = 'Granada de Luz';
      else if (nearest.type === 'mushroom') {
        label = `Cogumelo Nv.${nearest.level ?? 1} (+${nearest.amount} EP)`;
        sublabel = this.eatingMushroom?.id === nearest.id ? 'Comendo...' : 'Comer (E)';
      } else if (nearest.type === 'vest') label = `Colete Nv.${nearest.level}`;
      else if (nearest.type === 'helmet') label = `Capacete Nv.${nearest.level}`;
      else if (nearest.type === 'ammo') label = `Munição ${nearest.ammoType?.toUpperCase()}`;
      this.nearbyLoot = { id: nearest.id, label, sublabel, type: nearest.type, rarity };
    } else if (
      this.mode === 'training' &&
      this.trainingChestPos &&
      Math.hypot(this.px - this.trainingChestPos.x, this.pz - this.trainingChestPos.z) < 5.0
    ) {
      this.nearbyLoot = {
        id: 'training_chest',
        label: 'Baú de Armas',
        sublabel: 'Abrir Baú (E)',
        type: 'chest',
      };
    } else {
      this.nearbyLoot = null;
    }

    // Free-orbit character facing: stay put when looking around while idle so you can inspect the front & sides!
    // Smoothly turn toward movement direction when running, and snap to aim direction when ADS/firing.
    const moveMag = Math.hypot(tx, tz);
    if (this.ads || shouldFire || this.glooEquipped) {
      let dBody = this.yaw - this.bodyYaw;
      while (dBody > Math.PI) dBody -= Math.PI * 2;
      while (dBody < -Math.PI) dBody += Math.PI * 2;
      this.bodyYaw += dBody * (1 - Math.exp(-24 * dt));
    } else if (moveMag > 0.35) {
      const targetBodyYaw = Math.atan2(-tx, -tz);
      let dBody = targetBodyYaw - this.bodyYaw;
      while (dBody > Math.PI) dBody -= Math.PI * 2;
      while (dBody < -Math.PI) dBody += Math.PI * 2;
      this.bodyYaw += dBody * (1 - Math.exp(-11 * dt));
    }

    // Update live holographic curved Gloo Wall preview when holding gloo in hand
    if (this.glooEquipped) {
      const pos = this.computeGlooPlacement();
      this.glooPreviewGroup.position.set(pos.x, pos.y, pos.z);
      this.glooPreviewGroup.rotation.y = pos.rotY;
      this.glooPreviewGroup.visible = true;
    } else if (this.glooPreviewGroup.visible) {
      this.glooPreviewGroup.visible = false;
    }

    // Update player character model & animations
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.bodyYaw + Math.PI;
    this.playerRig.updateAnim({
      dt,
      time: this.elapsed,
      speed: Math.hypot(this.pvx, this.pvz),
      stance: this.stance,
      grounded: this.grounded,
      skydiving: false,
      parachuting: false,
      aiming: this.ads || shouldFire,
      recoil: this.recoilVisual,
      reloading: this.reloading,
      alive: true,
    });

    // Over-the-shoulder Third-Person Camera with free front/side inspection & scoped 2X/4X alignment
    const eyeH = this.stance === 'prone' ? 0.65 : this.stance === 'crouch' ? 1.25 : 1.72;
    const isScoped = this.ads && spec.hasScopeOverlay;
    let dCamBody = this.yaw - this.bodyYaw;
    while (dCamBody > Math.PI) dCamBody -= Math.PI * 2;
    while (dCamBody < -Math.PI) dCamBody += Math.PI * 2;
    const backAlign = Math.max(0, Math.cos(dCamBody));
    const shoulder = isScoped ? 0.08 : this.ads ? 0.58 : 0.78 * backAlign;
    const camDist = isScoped ? 0.22 : this.ads ? 2.15 : this.sprinting ? 4.4 : 3.9;

    const sx = Math.cos(this.yaw) * shoulder;
    const sz = -Math.sin(this.yaw) * shoulder;
    _camTarget.set(this.px + sx, this.py + eyeH, this.pz + sz);

    const dirX = Math.sin(this.yaw) * Math.cos(this.pitch);
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * Math.cos(this.pitch);

    // Pull camera forward if behind a wall
    const wallHit = this.raycastSolid(_camTarget.x, _camTarget.y, _camTarget.z, dirX, dirY, dirZ, camDist);
    const safeDist = isScoped ? Math.min(camDist, Math.max(0.05, wallHit.dist - 0.12)) : Math.max(0.4, wallHit.dist - 0.35);

    _camDesired.set(
      _camTarget.x + dirX * safeDist,
      Math.max(groundHeightAt(_camTarget.x + dirX * safeDist, _camTarget.z + dirZ * safeDist) + 0.45, _camTarget.y + dirY * safeDist),
      _camTarget.z + dirZ * safeDist
    );

    if (this.screenShake > 0.005) {
      _camDesired.x += (Math.random() - 0.5) * this.screenShake;
      _camDesired.y += (Math.random() - 0.5) * this.screenShake;
      this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 16, dt);
    }

    this.camera.position.lerp(_camDesired, 1 - Math.exp((isScoped ? -26 : -18) * dt));
    // Look downrange from shoulder along yaw/pitch
    _v1.set(
      _camTarget.x - dirX * 28,
      _camTarget.y - dirY * 28,
      _camTarget.z - dirZ * 28
    );
    this.camera.lookAt(_v1);

    // Smooth FOV zoom for ADS & Sprint
    const targetFov = this.ads ? spec.scopeZoom : this.sprinting ? 68 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
      this.camera.updateProjectionMatrix();
    }

    // Hide own head/body when in sniper scope overlay
    this.playerRig.root.visible = !(this.ads && spec.hasScopeOverlay);
  }

  private updateBots(dt: number): void {
    const accMult = this.difficulty === 'facil' ? 0.55 : this.difficulty === 'mestre' ? 1.15 : 0.85;
    const dmgMult = this.difficulty === 'facil' ? 0.55 : this.difficulty === 'mestre' ? 1.05 : 0.8;

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (bot.isTrainingDummy) {
        bot.alive = true;
        bot.hp = bot.maxHp;
        const baseX = bot.dummySpawnX ?? bot.x;
        const amp = bot.dummyStrafeAmp ?? 0;
        const spd = bot.dummyStrafeSpeed ?? 0;
        const phase = bot.dummyStrafePhase ?? 0;
        if (amp > 0.05 && spd > 0.05) {
          const prevX = bot.x;
          bot.x = baseX + Math.sin(this.elapsed * spd + phase) * amp;
          bot.vx = (bot.x - prevX) / Math.max(0.001, dt);
        } else {
          bot.x = baseX;
          bot.vx = 0;
        }
        bot.y = bot.dummySpawnY ?? bot.y;
        bot.z = bot.dummySpawnZ ?? bot.z;
        bot.rig.root.visible = true;
        bot.rig.weaponMount.visible = false;
        bot.yaw = amp > 0.05 ? (bot.vx >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : Math.atan2(this.px - bot.x, this.pz - bot.z);
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.root.rotation.y = bot.yaw;
        bot.rig.updateAnim({
          dt,
          time: this.elapsed,
          speed: Math.abs(bot.vx),
          stance: 'stand',
          grounded: true,
          skydiving: false,
          parachuting: false,
          aiming: false,
          recoil: 0,
          reloading: false,
          alive: true,
        });
        continue;
      }

      if (!bot.alive) {
        if (bot.deathTimer > 0) {
          bot.deathTimer -= dt;
          bot.rig.updateAnim({
            dt,
            time: this.elapsed,
            speed: 0,
            stance: 'stand',
            grounded: true,
            skydiving: false,
            parachuting: false,
            aiming: false,
            recoil: 0,
            reloading: false,
            alive: false,
          });
          if (bot.deathTimer <= 0) bot.rig.root.visible = false;
        }
        continue;
      }

      if (bot.inPlane) {
        if (this.planeProgress >= bot.jumpAtProgress) {
          bot.inPlane = false;
          bot.skydiving = true;
          bot.x = THREE.MathUtils.lerp(this.planeStartX, this.planeEndX, this.planeProgress);
          bot.z = THREE.MathUtils.lerp(this.planeStartZ, this.planeEndZ, this.planeProgress);
          bot.y = this.planeY - 3;
          bot.rig.root.visible = true;
        }
        continue;
      }

      if (bot.skydiving || bot.parachuting) {
        const dx = bot.targetPoiX - bot.x;
        const dz = bot.targetPoiZ - bot.z;
        const d = Math.hypot(dx, dz);
        const hSpd = Math.min(d, bot.parachuting ? 17 : 23);
        if (d > 1) {
          bot.x += (dx / d) * hSpd * dt;
          bot.z += (dz / d) * hSpd * dt;
          bot.yaw = Math.atan2(dx, dz);
        }
        const gy = groundHeightAt(bot.x, bot.z);
        if (bot.skydiving && bot.y - gy < 32) {
          bot.skydiving = false;
          bot.parachuting = true;
          bot.rig.setParachuteVisible(true);
        }
        bot.y -= (bot.parachuting ? 8.2 : 29) * dt;
        if (bot.y <= gy) {
          bot.y = gy;
          bot.skydiving = false;
          bot.parachuting = false;
          bot.rig.setParachuteVisible(false);
        }
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.root.rotation.y = bot.yaw;
        bot.rig.updateAnim({
          dt,
          time: this.elapsed,
          speed: 8,
          stance: 'stand',
          grounded: false,
          skydiving: bot.skydiving,
          parachuting: bot.parachuting,
          aiming: false,
          recoil: 0,
          reloading: false,
          alive: true,
        });
        continue;
      }

      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;
      if (bot.pingTimer > 0) bot.pingTimer -= dt;
      if (bot.glooCooldown > 0) bot.glooCooldown -= dt;
      if (bot.blindTimer > 0) {
        bot.blindTimer = Math.max(0, bot.blindTimer - dt);
        bot.targetId = null;
        bot.yaw += Math.sin(this.elapsed * 7 + bot.x) * 2.8 * dt;
        const bx = bot.x + Math.sin(bot.yaw) * 2.2 * dt;
        const bz = bot.z + Math.cos(bot.yaw) * 2.2 * dt;
        const br = this.resolveActorCollisions(bx, bot.y, bz, 0.45, 1.75);
        bot.x = THREE.MathUtils.clamp(br.x, -226, 226);
        bot.z = THREE.MathUtils.clamp(br.z, -226, 226);
        bot.y = Math.max(WATER_LEVEL + 0.05, groundHeightAt(bot.x, bot.z));
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.root.rotation.y = bot.yaw;
        bot.rig.updateAnim({
          dt,
          time: this.elapsed,
          speed: 2.2,
          stance: 'stand',
          grounded: true,
          skydiving: false,
          parachuting: false,
          aiming: false,
          recoil: 0,
          reloading: false,
          alive: true,
        });
        continue;
      }
      bot.recoil = THREE.MathUtils.damp(bot.recoil, 0, 12, dt);

      // Heal if low HP and safe
      if (bot.hp < 55 && bot.medkits > 0 && bot.targetId === null) {
        bot.healTimer += dt;
        if (bot.healTimer > 2.5) {
          bot.medkits -= 1;
          bot.hp = Math.min(bot.maxHp, bot.hp + 70);
          bot.healTimer = 0;
        }
      } else {
        bot.healTimer = 0;
      }

      // Check safe zone pressure
      const distFromZone = Math.hypot(bot.x - this.zoneTargetX, bot.z - this.zoneTargetZ);
      const mustRotate = distFromZone > this.zoneTargetRadius * 0.9;

      // Acquire nearest visible enemy (player or another bot)
      bot.decisionTimer -= dt;
      if (bot.decisionTimer <= 0) {
        bot.decisionTimer = 0.9 + Math.random() * 0.85;
        let bestId: string | null = null;
        let bestD = 62;

        if (this.phase === 'playing') {
          const pd = Math.hypot(this.px - bot.x, this.pz - bot.z);
          if (pd < bestD && this.hasLineOfSight(bot.x, bot.y + 1.4, bot.z, this.px, this.py + 1.3, this.pz)) {
            bestD = pd;
            bestId = 'player';
          }
        }
        const botSearchD = Math.min(bestD, 50);
        for (let j = 0; j < this.bots.length; j++) {
          if (i === j) continue;
          const o = this.bots[j];
          if (!o.alive || o.inPlane || o.skydiving || o.parachuting) continue;
          const bd = Math.hypot(o.x - bot.x, o.z - bot.z);
          if (bd < botSearchD && bd < bestD && this.hasLineOfSight(bot.x, bot.y + 1.4, bot.z, o.x, o.y + 1.3, o.z)) {
            bestD = bd;
            bestId = o.id;
          }
        }
        bot.targetId = bestId;

        if (!bestId) {
          if (mustRotate) {
            bot.roamX = this.zoneTargetX + (Math.random() - 0.5) * this.zoneTargetRadius * 0.6;
            bot.roamZ = this.zoneTargetZ + (Math.random() - 0.5) * this.zoneTargetRadius * 0.6;
          } else if (Math.hypot(bot.roamX - bot.x, bot.roamZ - bot.z) < 6) {
            const p = POIS[Math.floor(Math.random() * POIS.length)];
            bot.roamX = p.x + (Math.random() - 0.5) * 42;
            bot.roamZ = p.z + (Math.random() - 0.5) * 42;
          }
        }
      }

      let moveX = 0;
      let moveZ = 0;
      let aiming = false;

      if (bot.targetId) {
        let tx = 0;
        let ty = 0;
        let tz = 0;
        let targetBot: BotActor | null = null;
        if (bot.targetId === 'player' && this.phase === 'playing') {
          tx = this.px;
          ty = this.py + 1.25;
          tz = this.pz;
        } else {
          for (let j = 0; j < this.bots.length; j++) {
            const x = this.bots[j];
            if (x.id === bot.targetId && x.alive && !x.inPlane) {
              targetBot = x;
              break;
            }
          }
          if (targetBot) {
            tx = targetBot.x;
            ty = targetBot.y + 1.25;
            tz = targetBot.z;
          } else {
            bot.targetId = null;
          }
        }

        if (bot.targetId) {
          const dx = tx - bot.x;
          const dz = tz - bot.z;
          const dist = Math.hypot(dx, dz);
          bot.yaw = Math.atan2(dx, dz);
          aiming = true;

          bot.strafeTimer -= dt;
          if (bot.strafeTimer <= 0) {
            bot.strafeTimer = 1.2 + Math.random() * 1.4;
            bot.strafeDir *= -1;
          }
          // Strafe & keep comfortable distance
          const fwd = dist > 26 ? 0.65 : dist < 10 ? -0.45 : 0;
          moveX = (dx / Math.max(0.1, dist)) * fwd + (-dz / Math.max(0.1, dist)) * bot.strafeDir * 0.7;
          moveZ = (dz / Math.max(0.1, dist)) * fwd + (dx / Math.max(0.1, dist)) * bot.strafeDir * 0.7;

          if (bot.fireCooldown <= 0 && dist < 68) {
            const spec = WEAPON_SPECS[bot.weaponId];
            bot.fireCooldown = Math.max(0.28, (1.6 / Math.sqrt(spec.fireRate)) + Math.random() * 0.45);
            bot.recoil = 0.75;
            bot.pingTimer = 1.8;

            const pDist = Math.hypot(bot.x - this.px, bot.z - this.pz);
            if (pDist < 95) {
              this.audio.playShot(bot.weaponId, Math.max(0.06, 12 / (pDist + 8)) * 0.55);
            }

            // Trace bullet
            const spread = 0.14 / accMult;
            const aimX = tx + (Math.random() - 0.5) * dist * spread;
            const aimY = ty + (Math.random() - 0.5) * dist * spread * 0.6;
            const aimZ = tz + (Math.random() - 0.5) * dist * spread;
            const ox = bot.x;
            const oy = bot.y + 1.45;
            const oz = bot.z;
            const rayLen = Math.hypot(aimX - ox, aimY - oy, aimZ - oz);
            const rdx = (aimX - ox) / Math.max(0.1, rayLen);
            const rdy = (aimY - oy) / Math.max(0.1, rayLen);
            const rdz = (aimZ - oz) / Math.max(0.1, rayLen);

            const wall = this.raycastSolid(ox, oy, oz, rdx, rdy, rdz, Math.min(72, rayLen + 2));
            if (pDist < 90) {
              this.spawnTracer(ox, oy, oz, ox + rdx * wall.dist, oy + rdy * wall.dist, oz + rdz * wall.dist, false);
            }

            if (wall.box) {
              if (wall.box.kind === 'gloo' && wall.box.refId) {
                this.damageGlooWall(wall.box.refId, spec.damage * 0.7);
              }
            } else {
              const hitRoll = Math.random() < (0.34 * accMult * (1 - dist / 95));
              if (hitRoll) {
                const hs = Math.random() < 0.14 * accMult;
                const dmg = spec.damage * dmgMult * (hs ? 1.55 : 0.65);
                if (bot.targetId === 'player') {
                  this.applyPlayerDamage(dmg, bot.x, bot.z, bot.name, hs);
                } else if (targetBot) {
                  this.applyBotDamage(targetBot, dmg, hs, bot.id, spec.name);
                }
              }
            }
          }
        }
      } else {
        const dx = bot.roamX - bot.x;
        const dz = bot.roamZ - bot.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.5) {
          moveX = dx / d;
          moveZ = dz / d;
          bot.yaw = Math.atan2(dx, dz);
        }
      }

      const spd = mustRotate ? 6.6 : aiming ? 3.8 : 5.0;
      const mNorm = Math.max(1, Math.hypot(moveX, moveZ));
      const nx = bot.x + (moveX / mNorm) * spd * dt;
      const nz = bot.z + (moveZ / mNorm) * spd * dt;
      const res = this.resolveActorCollisions(nx, bot.y, nz, 0.45, 1.75);
      bot.x = THREE.MathUtils.clamp(res.x, -226, 226);
      bot.z = THREE.MathUtils.clamp(res.z, -226, 226);
      bot.y = Math.max(WATER_LEVEL + 0.05, groundHeightAt(bot.x, bot.z));

      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
      const distToPlayer = Math.hypot(bot.x - this.px, bot.z - this.pz);
      const rigVisible = this.ads || distToPlayer < 170;
      if (bot.rig.root.visible !== rigVisible) bot.rig.root.visible = rigVisible;
      if (rigVisible && distToPlayer < 95) {
        bot.rig.updateAnim({
          dt,
          time: this.elapsed,
          speed: Math.hypot(moveX, moveZ) * spd,
          stance: 'stand',
          grounded: true,
          skydiving: false,
          parachuting: false,
          aiming,
          recoil: bot.recoil,
          reloading: false,
          alive: true,
        });
      }
    }
  }

  private updateSafeZone(dt: number): void {
    const cfg = ZONE_PHASES[Math.min(this.zonePhase, ZONE_PHASES.length - 1)];
    this.zoneTimer -= dt;

    if (!this.zoneShrinking) {
      if (this.zoneTimer <= 0) {
        this.zoneShrinking = true;
        this.zoneTimer = cfg.shrink;
        this.zoneStartX = this.zoneCurrentX;
        this.zoneStartZ = this.zoneCurrentZ;
        this.zoneStartRadius = this.zoneCurrentRadius;
        this.setZoneAlert('A zona segura está fechando!', 4);
      }
    } else {
      const progress = 1 - Math.max(0, this.zoneTimer) / cfg.shrink;
      this.zoneCurrentX = THREE.MathUtils.lerp(this.zoneStartX, this.zoneTargetX, progress);
      this.zoneCurrentZ = THREE.MathUtils.lerp(this.zoneStartZ, this.zoneTargetZ, progress);
      this.zoneCurrentRadius = THREE.MathUtils.lerp(this.zoneStartRadius, this.zoneTargetRadius, progress);
      if (this.zoneTimer <= 0) {
        this.zoneShrinking = false;
        this.zonePhase = Math.min(ZONE_PHASES.length - 1, this.zonePhase + 1);
        const next = ZONE_PHASES[this.zonePhase];
        this.zoneTimer = next.wait;
        const a = Math.random() * Math.PI * 2;
        const shift = Math.max(0, this.zoneCurrentRadius - next.targetRadius) * 0.35;
        this.zoneTargetX = this.zoneCurrentX + Math.cos(a) * shift;
        this.zoneTargetZ = this.zoneCurrentZ + Math.sin(a) * shift;
        this.zoneTargetRadius = next.targetRadius * (this.mode === 'blitz' ? 0.78 : 1);
      }
    }

    this.updateZoneMeshes();

    // Gas damage tick every 1.0s
    this.zoneDmgTick += dt;
    if (this.zoneDmgTick >= 1.0) {
      this.zoneDmgTick = 0;
      const dmg = cfg.dmgPerSec;
      if (this.phase === 'playing') {
        const pd = Math.hypot(this.px - this.zoneCurrentX, this.pz - this.zoneCurrentZ);
        if (pd > this.zoneCurrentRadius) {
          this.applyPlayerDamage(dmg, this.zoneCurrentX, this.zoneCurrentZ, 'Gás', false);
        }
      }
      for (const b of this.bots) {
        if (!b.alive || b.inPlane || b.skydiving) continue;
        const bd = Math.hypot(b.x - this.zoneCurrentX, b.z - this.zoneCurrentZ);
        if (bd > this.zoneCurrentRadius) {
          this.applyBotDamage(b, dmg * 1.1, false, 'gas', 'Gás');
        }
      }
    }
  }

  private updateZoneMeshes(): void {
    const r = Math.max(1.5, this.zoneCurrentRadius);
    this.world.safeZoneRing.position.set(this.zoneCurrentX, 85, this.zoneCurrentZ);
    this.world.safeZoneRing.scale.set(r, 1, r);
    this.world.safeZoneEdge.position.set(this.zoneCurrentX, Math.max(WATER_LEVEL + 0.5, 4.5), this.zoneCurrentZ);
    this.world.safeZoneEdge.scale.set(r, r, 1);
  }

  private updateAirdrops(dt: number): void {
    if (!this.airdropSpawnedAt && this.survivalTime >= this.airdropTimer && this.phase === 'playing') {
      this.airdropSpawnedAt = true;
      this.spawnAirdrop();
    }
    for (const ad of this.airdrops) {
      if (!ad.landed) {
        ad.y -= 9.5 * dt;
        if (ad.y <= ad.targetY) {
          ad.y = ad.targetY;
          ad.landed = true;
          ad.chute.visible = false;
        }
        ad.mesh.position.set(ad.x, ad.y, ad.z);
      } else if (!ad.opened) {
        const d = Math.hypot(this.px - ad.x, this.pz - ad.z);
        if (d < 3.4 && this.phase === 'playing') {
          ad.opened = true;
          const wid = AIRDROP_WEAPON_POOL[Math.floor(Math.random() * AIRDROP_WEAPON_POOL.length)];
          const spec = WEAPON_SPECS[wid];
          this.spawnLoot({ type: 'weapon', weaponId: wid, amount: spec.magSize, x: ad.x + 1.4, y: ad.targetY, z: ad.z });
          this.spawnLoot({ type: 'vest', level: 3, amount: 1, x: ad.x - 1.4, y: ad.targetY, z: ad.z });
          this.spawnLoot({ type: 'helmet', level: 3, amount: 1, x: ad.x, y: ad.targetY, z: ad.z + 1.5 });
          this.spawnLoot({ type: 'gloo', amount: 3, x: ad.x, y: ad.targetY, z: ad.z - 1.5 });
          if (spec.ammoType !== 'none') {
            this.spawnLoot({
              type: 'ammo',
              ammoType: spec.ammoType,
              amount: DEFAULT_AMMO_PICKUP[spec.ammoType] * 2,
              x: ad.x + 1.2,
              y: ad.targetY,
              z: ad.z + 1.2,
            });
          }
          const beacon = ad.mesh.getObjectByName('airdropBeacon');
          if (beacon) beacon.visible = false;
          this.setZoneAlert('Airdrop saqueado! Colete os itens lendários.', 3);
        }
      }
    }
  }

  private updateFX(dt: number): void {
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.age += dt;
      if (t.age >= t.maxAge) {
        this.dynamicGroup.remove(t.mesh);
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.dynamicGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(p.scale0 * (1 - p.age / p.maxAge));
      }
    }

    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      this.floatingDamages[i].age += dt;
      this.floatingDamages[i].y -= dt * 10;
      if (this.floatingDamages[i].age > 0.85) this.floatingDamages.splice(i, 1);
    }

    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].age += dt;
      if (this.killFeed[i].age > 5.5) this.killFeed.splice(i, 1);
    }

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);
    }
    if (this.flashBlind > 0) {
      this.flashBlind = Math.max(0, this.flashBlind - dt * 0.48);
    }
    if (this.damageAngleTimer > 0) {
      this.damageAngleTimer -= dt;
      if (this.damageAngleTimer <= 0) this.damageAngle = null;
    }
    if (this.zoneAlertTimer > 0) {
      this.zoneAlertTimer -= dt;
      if (this.zoneAlertTimer <= 0) this.zoneAlertText = null;
    }
  }

  private spawnSmokeCloud(x: number, y: number, z: number): void {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const puffCount = this.graphicsQuality === 'classico' ? 12 : this.graphicsQuality === 'ultra' ? 22 : 16;
    const puffs: SmokeCloud['puffs'] = [];
    for (let i = 0; i < puffCount; i++) {
      const a = (i / puffCount) * Math.PI * 2 + Math.random() * 0.45;
      const isCore = i < 5;
      const isLow = i >= 5 && i < 11;
      const dist = isCore ? Math.random() * 1.6 : isLow ? 2.0 + Math.random() * 3.1 : 1.5 + Math.random() * 3.8;
      const ox = Math.cos(a) * dist;
      const oz = Math.sin(a) * dist;
      const oy = isCore ? 1.1 + Math.random() * 1.6 : isLow ? 0.55 + Math.random() * 0.9 : 1.8 + Math.random() * 2.1;
      const gray = 206 + Math.floor(Math.random() * 36);
      const shade = (gray << 16) | ((gray + 2) << 8) | Math.min(255, gray + 8);
      // MeshBasicMaterial keeps smoke crisp, bright, and very smooth on Android GPUs
      const mat = new THREE.MeshBasicMaterial({
        color: shade,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.smokeGeo, mat);
      const baseScale = isCore ? 2.35 + Math.random() * 0.95 : 1.95 + Math.random() * 1.25;
      mesh.position.set(ox, oy, oz);
      mesh.scale.setScalar(0.35);
      group.add(mesh);
      puffs.push({ mesh, mat, ox, oy, oz, baseScale, phase: Math.random() * Math.PI * 2, riseRate: 0.08 + Math.random() * 0.16 });
    }
    this.dynamicGroup.add(group);
    this.smokeClouds.push({
      id: `smoke_${++this.seq}`,
      group,
      puffs,
      x,
      y,
      z,
      radius: 8.0,
      age: 0,
      duration: 12.0,
    });
  }

  private spawnBlastFX(kind: 'frag' | 'flash', x: number, y: number, z: number): void {
    const group = new THREE.Group();
    const gy = Math.max(WATER_LEVEL + 0.05, groundHeightAt(x, z));
    group.position.set(x, Math.max(gy + 0.15, y), z);

    const coreMat = new THREE.MeshBasicMaterial({
      color: kind === 'frag' ? 0xfff3b0 : 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    });
    const shellMat = new THREE.MeshBasicMaterial({
      color: kind === 'frag' ? 0xff5722 : 0xfef08a,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: kind === 'frag' ? 0xfb923c : 0xffffff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const core = new THREE.Mesh(this.blastSphereGeo, coreMat);
    const shell = new THREE.Mesh(this.blastSphereGeo, shellMat);
    const ring = new THREE.Mesh(this.blastRingGeo, ringMat);
    ring.position.y = gy - group.position.y + 0.1;
    group.add(core, shell, ring);

    let scorch: THREE.Mesh | undefined;
    let scorchMat: THREE.MeshBasicMaterial | undefined;
    if (kind === 'frag') {
      scorchMat = new THREE.MeshBasicMaterial({
        color: 0x111827,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      scorch = new THREE.Mesh(this.scorchGeo, scorchMat);
      scorch.position.y = gy - group.position.y + 0.07;
      scorch.scale.setScalar(2.6);
      group.add(scorch);
    }

    this.dynamicGroup.add(group);
    this.blastFX.push({
      group,
      kind,
      age: 0,
      duration: kind === 'frag' ? 2.4 : 0.45,
      core,
      coreMat,
      shell,
      shellMat,
      ring,
      ringMat,
      scorch,
      scorchMat,
    });
  }

  private detonateGrenade(g: ThrownGrenade): void {
    const pDist = Math.hypot(g.x - this.px, g.z - this.pz);
    const gy = Math.max(WATER_LEVEL + 0.1, groundHeightAt(g.x, g.z));
    if (g.type === 'smoke') {
      this.spawnSmokeCloud(g.x, gy, g.z);
      this.audio.playSmokeHiss(pDist);
    } else if (g.type === 'frag') {
      this.audio.playExplosion(pDist);
      this.spawnBlastFX('frag', g.x, g.y, g.z);
      this.spawnSparks(g.x, g.y + 0.7, g.z, 0xff5722, 32, 16);
      this.spawnSparks(g.x, g.y + 0.9, g.z, 0xfde047, 20, 12);
      if (pDist < 32) {
        this.screenShake = Math.max(this.screenShake, (1 - pDist / 32) * 1.15);
      }
      const radius = 9.5;
      let hitAny = false;
      let killedAny = false;
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.inPlane) continue;
        const d = Math.hypot(b.x - g.x, b.z - g.z);
        if (d < radius) {
          const falloff = 1 - d / radius;
          const clear = this.hasLineOfSight(g.x, g.y + 0.4, g.z, b.x, b.y + 1.1, b.z);
          const coverMul = clear ? 1.0 : 0.42;
          const dmg = (145 * falloff + 20) * coverMul;
          const killed = this.applyBotDamage(b, dmg, false, 'player', 'Granada');
          hitAny = true;
          if (killed) killedAny = true;
        }
      }
      for (const barrel of this.world.barrels) {
        if (barrel.exploded) continue;
        if (Math.hypot(barrel.x - g.x, barrel.z - g.z) < radius) {
          this.damageBarrel(barrel, 95, 'player');
        }
      }
      if (hitAny) {
        this.hitMarker = killedAny ? 'kill' : 'hit';
        this.hitMarkerTimer = killedAny ? 0.36 : 0.22;
      }
      if (pDist < radius * 0.82) {
        const selfClear = this.hasLineOfSight(g.x, g.y + 0.4, g.z, this.px, this.py + 1.1, this.pz);
        const selfFalloff = 1 - pDist / (radius * 0.82);
        const selfDmg = Math.min(48, 56 * selfFalloff * (selfClear ? 1.0 : 0.35));
        if (selfDmg >= 4) {
          this.applyPlayerDamage(selfDmg, g.x, g.z, 'Granada', false);
        }
      }
    } else if (g.type === 'flash') {
      this.audio.playFlashBang(pDist);
      this.spawnBlastFX('flash', g.x, g.y, g.z);
      this.spawnSparks(g.x, g.y + 0.5, g.z, 0xffffff, 22, 12);
      const flashR = 14.0;
      let blindedBots = 0;
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.inPlane) continue;
        const d = Math.hypot(b.x - g.x, b.z - g.z);
        if (d < flashR) {
          const clear = this.hasLineOfSight(g.x, g.y + 0.35, g.z, b.x, b.y + 1.35, b.z);
          if (clear || d < 4.5) {
            b.blindTimer = 4.6 * (1 - d / (flashR * 1.45));
            b.targetId = null;
            blindedBots++;
          }
        }
      }
      if (blindedBots > 0) {
        this.setZoneAlert(`Flash! ${blindedBots} inimigo${blindedBots > 1 ? 's' : ''} cego${blindedBots > 1 ? 's' : ''}!`, 1.6);
      }
      if (pDist < 12.0) {
        const clear = this.hasLineOfSight(g.x, g.y + 0.35, g.z, this.camera.position.x, this.camera.position.y, this.camera.position.z);
        if (clear) {
          const fwd = _camForward;
          this.camera.getWorldDirection(fwd);
          const toFlash = _v1.set(g.x - this.camera.position.x, g.y - this.camera.position.y, g.z - this.camera.position.z).normalize();
          const looking = Math.max(0.22, fwd.dot(toFlash));
          this.flashBlind = Math.min(0.95, Math.max(this.flashBlind, (1 - pDist / 12.5) * looking * 1.15));
        }
      }
    }
  }

  private updateGrenadesAndSmoke(dt: number): void {
    this.updateGrenadeArcPreview();

    for (let i = this.thrownGrenades.length - 1; i >= 0; i--) {
      const g = this.thrownGrenades[i];
      g.fuse -= dt;
      g.vy -= 21 * dt;

      // Axis-separated horizontal sweep prevents clipping through walls or bouncing backwards off roofs
      const dx = g.vx * dt;
      const dz = g.vz * dt;
      if (Math.abs(dx) > 0.0005) {
        const sX = Math.sign(dx);
        const hHitX = this.raycastSolid(g.x, g.y, g.z, sX, 0, 0, Math.abs(dx) + 0.14);
        if (hHitX.box && hHitX.box.kind !== 'terrain') {
          g.vx = -g.vx * 0.45;
          g.vz *= 0.78;
          if (!g.bounced) this.audio.playGrenadeBounce(Math.hypot(g.x - this.px, g.z - this.pz));
          g.bounced = true;
        } else {
          g.x += dx;
        }
      }
      if (Math.abs(dz) > 0.0005) {
        const sZ = Math.sign(dz);
        const hHitZ = this.raycastSolid(g.x, g.y, g.z, 0, 0, sZ, Math.abs(dz) + 0.14);
        if (hHitZ.box && hHitZ.box.kind !== 'terrain') {
          g.vz = -g.vz * 0.45;
          g.vx *= 0.78;
          if (!g.bounced) this.audio.playGrenadeBounce(Math.hypot(g.x - this.px, g.z - this.pz));
          g.bounced = true;
        } else {
          g.z += dz;
        }
      }

      // Vertical sweep handles roofs, crate tops, floors, and terrain accurately
      const dy = g.vy * dt;
      let hitFloorY = Math.max(WATER_LEVEL + 0.08, groundHeightAt(g.x, g.z)) + 0.12;
      if (Math.abs(dy) > 0.0005) {
        const sY = Math.sign(dy);
        const vHit = this.raycastSolid(g.x, g.y, g.z, 0, sY, 0, Math.abs(dy) + 0.13);
        if (vHit.box && vHit.box.kind !== 'terrain') {
          if (sY < 0) {
            hitFloorY = Math.max(hitFloorY, g.y - vHit.dist + 0.12);
          } else {
            // Ceiling hit: reflect downward
            g.vy = -Math.abs(g.vy) * 0.45;
            g.vx *= 0.72;
            g.vz *= 0.72;
            this.audio.playGrenadeBounce(Math.hypot(g.x - this.px, g.z - this.pz));
            g.bounced = true;
          }
        }
      }

      g.y += dy;
      if (g.y < hitFloorY) {
        g.y = hitFloorY;
        if (Math.abs(g.vy) > 1.8) {
          g.vy = -g.vy * 0.36;
          g.vx *= 0.56;
          g.vz *= 0.56;
          this.audio.playGrenadeBounce(Math.hypot(g.x - this.px, g.z - this.pz));
          g.bounced = true;
        } else {
          g.vy = 0;
          const damp = Math.exp(-6.5 * dt);
          g.vx *= damp;
          g.vz *= damp;
        }
      }

      g.mesh.position.set(g.x, g.y, g.z);
      const hSpd = Math.hypot(g.vx, g.vz);
      g.mesh.rotation.x += dt * (hSpd * 1.15);
      g.mesh.rotation.z += dt * (hSpd * 0.85);

      // Blink indicator faster before detonation
      const blinkFreq = g.fuse < 0.75 ? 26 : 10;
      const bright = Math.sin(this.elapsed * blinkFreq) > 0;
      if (g.type === 'frag') g.indicatorMat.color.setHex(bright ? 0xffffff : 0xef4444);
      else if (g.type === 'flash') g.indicatorMat.color.setHex(bright ? 0xffffff : 0xfbbf24);
      else g.indicatorMat.color.setHex(bright ? 0xffffff : 0x94a3b8);

      if (g.fuse <= 0) {
        this.dynamicGroup.remove(g.mesh);
        this.thrownGrenades.splice(i, 1);
        this.detonateGrenade(g);
      }
    }

    // Update explosion / flash FX
    for (let i = this.blastFX.length - 1; i >= 0; i--) {
      const fx = this.blastFX[i];
      fx.age += dt;
      if (fx.age >= fx.duration) {
        this.dynamicGroup.remove(fx.group);
        fx.coreMat.dispose();
        fx.shellMat.dispose();
        fx.ringMat.dispose();
        fx.scorchMat?.dispose();
        this.blastFX.splice(i, 1);
        continue;
      }
      if (fx.kind === 'frag') {
        const t = Math.min(1, fx.age / 0.52);
        const ease = 1 - Math.pow(1 - t, 3);
        fx.core.scale.setScalar(0.5 + ease * 3.8);
        fx.coreMat.opacity = Math.max(0, 1 - t * 1.15);
        fx.shell.scale.setScalar(0.7 + ease * 5.8);
        fx.shellMat.opacity = Math.max(0, 0.82 * (1 - t));
        fx.ring.scale.setScalar(0.9 + ease * 9.5);
        fx.ringMat.opacity = Math.max(0, 0.9 * (1 - t));
        if (fx.scorchMat) {
          fx.scorchMat.opacity = Math.max(0, 0.65 * (1 - fx.age / fx.duration));
        }
      } else {
        const t = Math.min(1, fx.age / fx.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        fx.core.scale.setScalar(0.6 + ease * 5.2);
        fx.coreMat.opacity = Math.max(0, 1 - t);
        fx.shell.scale.setScalar(1.0 + ease * 7.8);
        fx.shellMat.opacity = Math.max(0, 0.6 * (1 - t));
        fx.ring.scale.setScalar(1.2 + ease * 11.5);
        fx.ringMat.opacity = Math.max(0, 0.85 * (1 - t));
      }
    }

    // Update active smoke clouds + compute player haze
    let smokeFactor = 0;
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.age += dt;
      if (sc.age >= sc.duration) {
        this.dynamicGroup.remove(sc.group);
        for (const p of sc.puffs) p.mat.dispose();
        this.smokeClouds.splice(i, 1);
        continue;
      }
      // Fast 0.35s bloom so smoke immediately protects you!
      const fadeIn = Math.min(1, sc.age / 0.35);
      const fadeOut = Math.min(1, (sc.duration - sc.age) / 2.2);
      const alpha = fadeIn * fadeOut;

      for (const p of sc.puffs) {
        const s = p.baseScale * (0.48 + 0.52 * fadeIn + Math.sin(this.elapsed * 1.4 + p.phase) * 0.06);
        p.mesh.scale.setScalar(s);
        p.mesh.position.set(
          p.ox + Math.sin(this.elapsed * 0.6 + p.phase) * 0.32,
          p.oy + Math.min(1.6, sc.age * p.riseRate),
          p.oz + Math.cos(this.elapsed * 0.5 + p.phase) * 0.32
        );
        p.mat.opacity = 0.86 * alpha;
      }

      const dPlayer = Math.hypot(this.px - sc.x, this.pz - sc.z);
      if (dPlayer < sc.radius) {
        smokeFactor = Math.max(smokeFactor, (1 - dPlayer / sc.radius) * alpha * 0.85);
      }
    }
    this.inSmoke = smokeFactor;
  }

  private updateLobby(dt: number): void {
    this.lobbyAngle += dt * 0.25;
    if (!this.lobbyDragging) {
      this.lobbyCharYaw += this.lobbySpinVel * dt;
      this.lobbySpinVel *= Math.exp(-5.0 * dt);
      if (Math.abs(this.lobbySpinVel) < 0.01) this.lobbySpinVel = 0;
    }

    const ly = groundHeightAt(0, -10) + 0.25;
    this.playerRig.root.position.set(0, ly, -10);
    this.playerRig.root.rotation.y = this.lobbyCharYaw;
    this.playerRig.root.rotation.z = 0;

    if (this.lobbySkillPreviewTimer > 0) {
      this.lobbySkillPreviewTimer = Math.max(0, this.lobbySkillPreviewTimer - dt);
      const intensity = this.lobbySkillPreviewTimer < 0.7 ? this.lobbySkillPreviewTimer / 0.7 : 1;
      this.playerRig.setSkillEffect(this.skillVisualKind, intensity);
      if (this.lobbySkillPreviewTimer <= 0) {
        this.skillVisualKind = 'none';
        this.playerRig.setSkillEffect('none');
      }
    }
    this.playerRig.updateAnim({
      dt,
      time: this.elapsed,
      speed: 0,
      stance: 'stand',
      grounded: true,
      skydiving: false,
      parachuting: false,
      aiming: false,
      recoil: 0,
      reloading: false,
      alive: true,
    });

    // Smooth camera offset: centered showcase in main lobby, framed right when Shop is open
    const targetOffsetX = this.lobbyFocusShop ? -0.78 : -0.05;
    this.lobbyCamOffsetX = THREE.MathUtils.damp(this.lobbyCamOffsetX, targetOffsetX, 7, dt);
    const swayX = Math.sin(this.lobbyAngle * 0.45) * 0.14;
    const dist = this.lobbyFocusShop ? 3.5 : 3.65;
    this.camera.position.set(this.lobbyCamOffsetX + swayX, ly + 1.48, -10 + dist);
    this.camera.lookAt(this.lobbyCamOffsetX * 0.92, ly + 1.06, -10);
    if (this.camera.fov !== 44) {
      this.camera.fov = 44;
      this.camera.updateProjectionMatrix();
    }
  }

  // ---- MAIN LOOP ----
  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    // Gentle ocean shader waves, drifting volumetric clouds, & razor-sharp dynamic shadow follow
    this.world.waterUniforms.uTime.value = this.elapsed;
    this.world.cloudGroup.position.x = Math.sin(this.elapsed * 0.015) * 28;
    // Snap shadow camera to grid & refresh shadow map calmly so mobile GPUs never stutter!
    const focusX = this.phase === 'lobby' ? 0 : this.px;
    const focusY = this.phase === 'lobby' ? groundHeightAt(0, -10) : this.py;
    const focusZ = this.phase === 'lobby' ? -10 : this.pz;
    const gridStep = this.isTouchDevice ? 4 : 3;
    const snapX = Math.round(focusX / gridStep) * gridStep;
    const snapZ = Math.round(focusZ / gridStep) * gridStep;
    if (
      this.sunLight.castShadow &&
      (now - this.lastShadowTick > (this.isTouchDevice ? 110 : 48) ||
        Math.abs(snapX - this.lastShadowX) >= gridStep ||
        Math.abs(snapZ - this.lastShadowZ) >= gridStep)
    ) {
      this.lastShadowTick = now;
      this.lastShadowX = snapX;
      this.lastShadowZ = snapZ;
      this.sunLight.target.position.set(snapX, focusY, snapZ);
      this.sunLight.position.set(snapX + 140, focusY + 185, snapZ + 95);
      this.renderer.shadowMap.needsUpdate = true;
    }

    // Distance-cull far ground loot meshes (~4Hz) so distant items cost 0 draw calls
    this.lootCullTimer += dt;
    if (this.lootCullTimer >= 0.25 && this.phase === 'playing') {
      this.lootCullTimer = 0;
      const maxLootDistSq = 68 * 68;
      for (let i = 0; i < this.loot.length; i++) {
        const it = this.loot[i];
        if (it.taken) continue;
        const ldx = it.x - this.px;
        const ldz = it.z - this.pz;
        const vis = ldx * ldx + ldz * ldz < maxLootDistSq;
        if (it.mesh.visible !== vis) it.mesh.visible = vis;
      }
    }

    if (this.ambientMotes && this.ambientMotes.visible) {
      this.ambientMotes.position.set(
        focusX + Math.sin(this.elapsed * 0.18) * 3.0,
        focusY + Math.sin(this.elapsed * 0.32) * 1.1,
        focusZ + Math.cos(this.elapsed * 0.14) * 3.0
      );
      this.ambientMotes.rotation.y += dt * 0.03;
    }

    if (this.phase === 'lobby') {
      this.updateLobby(dt);
    } else if (this.phase === 'plane' || this.phase === 'skydiving' || this.phase === 'playing') {
      this.survivalTime += dt;
      if (this.mode !== 'training') {
        this.updatePlane(dt);
      }
      if (this.phase === 'skydiving') this.updateSkydiving(dt);
      else if (this.phase === 'playing') this.updatePlayer(dt);
      this.updateRemotePeers(dt);
      this.updateBots(dt);
      if (this.mode !== 'training') {
        this.updateSafeZone(dt);
        this.updateAirdrops(dt);
      } else if (this.trainingBullseyes.length > 0) {
        for (let i = 0; i < this.trainingBullseyes.length; i++) {
          const b = this.trainingBullseyes[i];
          if (b.amp > 0.05) {
            b.x = b.baseX + Math.sin(this.elapsed * b.speed + b.phase) * b.amp;
            b.pivot.position.x = b.x;
          }
          if (b.hitTilt > 0.001) {
            b.hitTilt = THREE.MathUtils.damp(b.hitTilt, 0, 2.6, dt);
            b.pivot.rotation.x = -b.hitTilt;
          } else {
            b.pivot.rotation.x = 0;
          }
        }
      }
      this.updateGrenadesAndSmoke(dt);
      this.updateFX(dt);
    } else if (this.phase === 'eliminated' && this.isSquadMatch) {
      this.updateRemotePeers(dt);
    }

    this.renderer.render(this.scene, this.camera);

    // Lighten React HUD re-render frequency (10Hz) to keep frame pacing silky smooth
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private scheduleAfterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private emitHud(): void {
    const activeWep = this.slots[this.activeSlot];
    const spec = activeWep ? WEAPON_SPECS[activeWep.id] : WEAPON_SPECS.pan;
    const aliveBots = this.bots.filter((b) => b.alive).length;
    let alivePeers = 0;
    if (this.isSquadMatch) {
      for (const p of this.peers.values()) {
        if (p.alive) alivePeers += 1;
      }
    }
    const aliveCount =
      aliveBots + alivePeers + (this.phase === 'eliminated' || this.hp <= 0 ? 0 : 1);

    const enemyPings: MinimapEnemyPing[] = [];
    const phantomRadar =
      SKINS[this.skin].abilityKind === 'phantom' && this.skillActiveTimer > 0;
    for (const b of this.bots) {
      if (!b.alive || b.inPlane) continue;
      if (b.pingTimer > 0) {
        enemyPings.push({ x: b.x, z: b.z, intensity: Math.min(1, b.pingTimer / 1.8) });
      } else if (phantomRadar && Math.hypot(b.x - this.px, b.z - this.pz) <= 130) {
        enemyPings.push({ x: b.x, z: b.z, intensity: 1 });
      }
    }

    const mapMarkers: MinimapLootMarker[] = [];
    for (const ad of this.airdrops) {
      if (!ad.opened) mapMarkers.push({ x: ad.x, z: ad.z, kind: 'airdrop' });
    }

    const distZone = Math.hypot(this.px - this.zoneCurrentX, this.pz - this.zoneCurrentZ);
    const groundY = Math.max(WATER_LEVEL + 0.1, groundHeightAt(this.px, this.pz));

    const snap: HudSnapshot = {
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      skin: this.skin,
      weaponSkin: this.weaponSkin,
      pointerLocked: this.pointerLocked,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      ep: Math.round(this.ep),
      maxEp: this.maxEp,
      vestLevel: this.vestLevel,
      vestDurability: Math.round(this.vestDur),
      vestMax: VEST_MAX[this.vestLevel] ?? 0,
      helmetLevel: this.helmetLevel,
      helmetDurability: Math.round(this.helmetDur),
      helmetMax: HELMET_MAX[this.helmetLevel] ?? 0,
      stance: this.stance,
      sprinting: this.sprinting,
      ads: this.ads,
      healing: this.healing,
      healProgress: this.healing ? Math.min(1, 1 - this.healTimer / 2.8) : 0,
      eatingMushroom: this.eatingMushroom !== null,
      eatProgress: this.eatingMushroom ? Math.min(1, 1 - this.eatTimer / this.eatDuration) : 0,
      reloading: this.reloading,
      reloadProgress: this.reloading ? Math.min(1, 1 - this.reloadTimer / Math.max(0.1, this.reloadDuration)) : 0,
      slots: this.slots.map((s) =>
        s
          ? {
              id: s.id,
              ammo: s.ammo,
              magSize: WEAPON_SPECS[s.id].magSize,
              reserve:
                WEAPON_SPECS[s.id].ammoType === 'none'
                  ? 0
                  : this.ammoReserve[WEAPON_SPECS[s.id].ammoType as 'ar' | 'smg' | 'sg' | 'sr'],
            }
          : null
      ),
      activeSlot: this.activeSlot,
      medkits: this.medkits,
      glooWalls: this.glooCount,
      glooEquipped: this.glooEquipped,
      grenades: { ...this.grenades },
      selectedGrenade: this.selectedGrenade,
      aimingGrenade: this.aimingGrenade,
      ammoReserve: { ...this.ammoReserve },
      nearbyLoot: this.nearbyLoot,
      autoLoot: this.autoLoot,
      aliveCount,
      totalSurvivors: this.totalSurvivors,
      kills: this.kills,
      headshots: this.headshots,
      damageDealt: Math.round(this.damageDealt),
      survivalTime: Math.floor(this.survivalTime),
      placement: this.placement,
      coinsEarned: this.coinsEarned,
      xpEarned: this.xpEarned,
      levelUps: this.levelUps,
      levelBonusCoins: this.levelBonusCoins,
      planeProgress: this.planeProgress,
      canJumpFromPlane: this.phase === 'plane' && this.planeProgress >= 0.08,
      altitude: Math.max(0, Math.round(this.py - groundY)),
      parachuteOpen: this.parachuteOpen,
      zonePhase: this.zonePhase + 1,
      zoneShrinking: this.zoneShrinking,
      zoneTimer: Math.max(0, Math.ceil(this.zoneTimer)),
      zoneDamageActive: distZone > this.zoneCurrentRadius && this.phase === 'playing',
      outsideSafeZone: Math.hypot(this.px - this.zoneTargetX, this.pz - this.zoneTargetZ) > this.zoneTargetRadius,
      zoneCurrentX: this.zoneCurrentX,
      zoneCurrentZ: this.zoneCurrentZ,
      zoneCurrentRadius: this.zoneCurrentRadius,
      zoneTargetX: this.zoneTargetX,
      zoneTargetZ: this.zoneTargetZ,
      zoneTargetRadius: this.zoneTargetRadius,
      planeStartX: this.planeStartX,
      planeStartZ: this.planeStartZ,
      planeEndX: this.planeEndX,
      planeEndZ: this.planeEndZ,
      planeX: this.world.plane.group.position.x,
      planeZ: this.world.plane.group.position.z,
      spreadVisual: this.ads ? spec.spreadAds : spec.spreadBase + (Math.hypot(this.pvx, this.pvz) > 0.6 ? spec.spreadMove : 0) + this.recoilVisual * 0.025,
      targetLocked: this.targetLocked,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      damageAngle: this.damageAngle,
      flashBlind: this.flashBlind,
      inSmoke: this.inSmoke,
      floatingDamages: [...this.floatingDamages],
      killFeed: [...this.killFeed],
      zoneAlertText: this.zoneAlertText,
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerYaw: this.yaw,
      enemyPings,
      mapMarkers,
      muted: this.audio.isMuted(),
      isTouchDevice: this.isTouchDevice,
      touchControlsEnabled: this.touchControlsEnabled,
      touchSensitivity: this.touchSensitivity,
      autoFire: this.autoFire,
      aimAssistMode: this.aimAssistMode,
      graphicsQuality: this.graphicsQuality,
      isFullscreen: this.isFullscreen,
      stats: { ...this.stats },
      hasScopeOverlay: spec.hasScopeOverlay,
      scopeType: spec.scopeType,
      activeWeaponId: spec.id,
      activeWeaponName: spec.name,
      trainingMode: this.mode === 'training',
      weaponChestOpen: this.weaponChestOpen,
      backpackOpen: this.backpackOpen,
      trainingDummyHp: this.bots.find((b) => b.isTrainingDummy)?.hp,
      trainingDummyHits: this.trainingDummyHits,
      skillActive: this.skillActiveTimer > 0,
      skillRemaining: Math.ceil(this.skillActiveTimer),
      skillCooldown: Math.ceil(this.skillCooldownTimer),
      skillCooldownMax: SKINS[this.skin].abilityCooldown,
      isSquadMatch: this.isSquadMatch,
      squadMembers: this.isSquadMatch ? this.buildSquadHudMembers() : undefined,
      squadPingMarkers:
        this.isSquadMatch && this.squadPings.length
          ? this.squadPings.map((sp) => ({
              id: sp.id,
              x: sp.x,
              z: sp.z,
              color: sp.color,
              kind: sp.kind,
              label: sp.label,
            }))
          : undefined,
    };
    this.onHud(snap);
  }

  private buildSquadHudMembers(): SquadHudMember[] {
    const list: SquadHudMember[] = [
      {
        id: this.localPlayerId ?? 'self',
        name: this.localPlayerName,
        slot: this.localSlot,
        color: SQUAD_COLORS[this.localSlot] ?? '#38bdf8',
        hp: Math.ceil(this.hp),
        maxHp: this.maxHp,
        ep: Math.round(this.ep),
        alive: this.hp > 0 && this.phase !== 'eliminated',
        kills: this.kills,
        x: this.px,
        z: this.pz,
        inPlane: this.phase === 'plane',
        isSelf: true,
      },
    ];
    for (const p of this.peers.values()) {
      list.push({
        id: p.id,
        name: p.name,
        slot: p.slot,
        color: p.color,
        hp: Math.ceil(p.hp),
        maxHp: p.maxHp,
        ep: Math.round(p.ep),
        alive: p.alive,
        kills: p.kills,
        x: p.x,
        z: p.z,
        inPlane: p.inPlane,
        isSelf: false,
      });
    }
    list.sort((a, b) => a.slot - b.slot);
    return list;
  }

  // ---- EVENT LISTENERS ----
  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.jump();
    } else if (e.code === 'KeyF' || e.code === 'KeyE') {
      if (this.phase === 'plane') this.jumpFromPlane();
      else if (this.phase === 'playing') this.pickupNearby();
    } else if (e.code === 'KeyR') this.reload();
    else if (e.code === 'KeyC') this.toggleCrouch();
    else if (e.code === 'KeyZ') this.toggleProne();
    else if (e.code === 'KeyG' || e.code === 'KeyQ') this.deployGlooWall();
    else if (e.code === 'KeyT') {
      if (!e.repeat) this.startAimGrenade();
    } else if (e.code === 'KeyY') this.cycleGrenade();
    else if (e.code === 'KeyX' || e.code === 'KeyV') this.activateSkill();
    else if (e.code === 'KeyH' || e.code === 'Digit5') this.useMedkit();
    else if (e.code === 'Digit1') this.switchSlot(0);
    else if (e.code === 'Digit2') this.switchSlot(1);
    else if (e.code === 'Digit3') this.switchSlot(2);
    else if (e.code === 'Digit4') this.switchSlot(3);
    else if (e.code === 'Tab' || e.code === 'KeyB' || e.code === 'KeyI') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.toggleBackpack();
      }
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.backpackOpen) {
        this.closeBackpack();
      } else if (this.weaponChestOpen) {
        this.closeWeaponChest();
      } else if (this.aimingGrenade) {
        this.cancelAimGrenade();
      } else if (this.glooEquipped) {
        this.unequipGloo();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      } else {
        this.pauseGame();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyT' && this.aimingGrenade) {
      this.releaseAimGrenade();
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' && this.phase !== 'skydiving' && this.phase !== 'plane') return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, [data-hud-interactive="true"]')) return;
    this.audio.unlock();

    if (e.button === 2) {
      if (this.aimingGrenade) {
        this.cancelAimGrenade();
        return;
      }
      if (this.glooEquipped) {
        this.unequipGloo();
        return;
      }
      this.rightMouseDown = true;
      if (this.phase === 'playing') {
        this.ads = true;
      }
      return;
    }

    if (e.button === 0) {
      if (this.phase === 'playing') {
        if (this.glooEquipped) {
          this.placeGlooWallNow();
          return;
        }
        this.mouseDown = true;
      }
      if (!this.pointerLocked && !this.touchControlsEnabled) {
        this.draggingLook = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // Fallback to drag look seamlessly
        }
      }
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.rightMouseDown = false;
      this.ads = false;
    }
    if (e.button === 0) {
      this.mouseDown = false;
      this.draggingLook = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' && this.phase !== 'skydiving' && this.phase !== 'plane') return;
    if (this.pointerLocked) {
      this.addLookDelta(e.movementX, e.movementY);
    } else if (this.draggingLook || this.rightMouseDown) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.addLookDelta(dx, dy);
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    for (let step = 1; step <= 4; step++) {
      const next = (this.activeSlot + dir * step + 4) % 4;
      if (this.slots[next]) {
        this.switchSlot(next);
        break;
      }
    }
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private handleFullscreenChange = (): void => {
    this.isFullscreen = Boolean(document.fullscreenElement);
    this.emitHud();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleAudioUnlock = (): void => {
    this.audio.unlock();
  };

  private bindEvents(): void {
    window.addEventListener('pointerdown', this.handleAudioUnlock, { capture: true, passive: true });
    window.addEventListener('touchstart', this.handleAudioUnlock, { capture: true, passive: true });
    window.addEventListener('click', this.handleAudioUnlock, { capture: true, passive: true });
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('pointerdown', this.handleAudioUnlock, { capture: true });
    window.removeEventListener('touchstart', this.handleAudioUnlock, { capture: true });
    window.removeEventListener('click', this.handleAudioUnlock, { capture: true });
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearMatchEntities();
    this.playerRig.dispose();
    this.world.dispose();
    this.terrain.dispose();
    this.tracerGeo.dispose();
    this.tracerMatPlayer.dispose();
    this.tracerMatEnemy.dispose();
    this.particleGeo.dispose();
    this.ambientMotesGeo?.dispose();
    this.ambientMotesMat?.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

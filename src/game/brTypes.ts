export type GamePhase =
  | 'lobby'
  | 'plane'
  | 'skydiving'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'eliminated';

export type MatchMode = 'classic' | 'blitz' | 'training';
export type Difficulty = 'facil' | 'medio' | 'mestre';
export type AimAssistMode = 'off' | 'suave' | 'padrao';
export type ScopeType = 'none' | '2x' | '4x';
export type GraphicsQuality = 'classico' | 'padrao' | 'ultra';
export type GrenadeType = 'smoke' | 'frag' | 'flash';
export type WeaponId =
  | 'ak47'
  | 'm4a1'
  | 'scar'
  | 'xm8'
  | 'mp40'
  | 'ump'
  | 'm1014'
  | 'm1887'
  | 'awm'
  | 'desert'
  | 'g18'
  | 'pan';

export type WeaponCategory = 'ar' | 'smg' | 'sg' | 'sr' | 'pistol' | 'melee';
export type SkinId =
  | 'fogo'
  | 'operador'
  | 'sombra'
  | 'tropical'
  | 'ouro'
  | 'carmesim'
  | 'gelo'
  | 'neon';
export type WeaponSkinId =
  | 'padrao'
  | 'titanio'
  | 'dourada'
  | 'rubi'
  | 'gelo_arma'
  | 'neon_arma'
  | 'sombria';
export type Stance = 'stand' | 'crouch' | 'prone';

export type LootType =
  | 'weapon'
  | 'ammo'
  | 'medkit'
  | 'mushroom'
  | 'vest'
  | 'helmet'
  | 'gloo'
  | 'smoke'
  | 'frag'
  | 'flash'
  | 'backpack';

export type AbilityKind =
  | 'heal'
  | 'shield'
  | 'speed'
  | 'sonic'
  | 'fury'
  | 'samurai'
  | 'phantom'
  | 'surge';

export interface SkinSpec {
  id: SkinId;
  name: string;
  role: string;
  abilityKind: AbilityKind;
  abilityName: string;
  abilityShort: string;
  abilityDesc: string;
  abilityColor: string;
  abilityHex: number;
  abilityDuration: number;
  abilityCooldown: number;
  price: number; // 0 = base free skin
  rarity: 'base' | 'rara' | 'epica' | 'lendaria';
  shirt: number;
  undershirt: number;
  pants: number;
  accent: number;
  skinTone: number;
  hair: number;
  visor: number;
  swatch: string;
  hairStyle: 'pompadour' | 'buzz' | 'ponytail' | 'spiked';
  hasHeadphones?: boolean;
  hasBandana?: boolean;
  hasPauldrons?: boolean;
  hasCrownTrim?: boolean;
  hasSamuraiCrest?: boolean;
  hasFrostWings?: boolean;
  hasCyberVisor?: boolean;
}

export const SKINS: Record<SkinId, SkinSpec> = {
  fogo: {
    id: 'fogo',
    name: 'Léo',
    role: 'Suporte',
    abilityKind: 'heal',
    abilityName: 'Aura de Cura',
    abilityShort: 'Cura + Vel.',
    abilityDesc: 'Recupera +12 Vida/s por 8s e aumenta a velocidade em +18%.',
    abilityColor: '#10b981',
    abilityHex: 0x10b981,
    abilityDuration: 8,
    abilityCooldown: 26,
    price: 0,
    rarity: 'base',
    shirt: 0xd93829,
    undershirt: 0xf1f5f9,
    pants: 0x1e293b,
    accent: 0xf5a623,
    skinTone: 0xd9a17a,
    hair: 0x1e1612,
    visor: 0x0f172a,
    swatch: '#d93829',
    hairStyle: 'pompadour',
    hasHeadphones: true,
  },
  operador: {
    id: 'operador',
    name: 'Braga',
    role: 'Defesa',
    abilityKind: 'shield',
    abilityName: 'Escudo Cinético',
    abilityShort: 'Escudo 60%',
    abilityDesc: 'Ativa uma cúpula que bloqueia 60% do dano recebido por 6s.',
    abilityColor: '#38bdf8',
    abilityHex: 0x38bdf8,
    abilityDuration: 6,
    abilityCooldown: 30,
    price: 0,
    rarity: 'base',
    shirt: 0x4b5c3e,
    undershirt: 0x2f3827,
    pants: 0x2a3125,
    accent: 0xd4a942,
    skinTone: 0xc28a62,
    hair: 0x261d16,
    visor: 0x1b242c,
    swatch: '#4b5c3e',
    hairStyle: 'buzz',
    hasPauldrons: true,
  },
  sombra: {
    id: 'sombra',
    name: 'Nyx',
    role: 'Rush',
    abilityKind: 'speed',
    abilityName: 'Arrancada',
    abilityShort: 'Vel. +42%',
    abilityDesc: 'Dá um impulso veloz e aumenta corrida e precisão por 5s.',
    abilityColor: '#06b6d4',
    abilityHex: 0x06b6d4,
    abilityDuration: 5,
    abilityCooldown: 20,
    price: 0,
    rarity: 'base',
    shirt: 0x1f2533,
    undershirt: 0x0f172a,
    pants: 0x111827,
    accent: 0x38bdf8,
    skinTone: 0x8d5b3e,
    hair: 0x121318,
    visor: 0x0ea5e9,
    swatch: '#06b6d4',
    hairStyle: 'ponytail',
    hasBandana: true,
  },
  tropical: {
    id: 'tropical',
    name: 'Kai',
    role: 'Tático',
    abilityKind: 'sonic',
    abilityName: 'Onda Sônica',
    abilityShort: 'Quebra Gel',
    abilityDesc: 'Quebra paredes de gel próximas e cura +45 Vida ao usar Gel por 10s.',
    abilityColor: '#f59e0b',
    abilityHex: 0xf59e0b,
    abilityDuration: 10,
    abilityCooldown: 22,
    price: 0,
    rarity: 'base',
    shirt: 0xf29f05,
    undershirt: 0x1e293b,
    pants: 0x1f404d,
    accent: 0x2a9d8f,
    skinTone: 0xe0b08a,
    hair: 0x3b2618,
    visor: 0x17202e,
    swatch: '#f29f05',
    hairStyle: 'spiked',
    hasBandana: true,
  },
  ouro: {
    id: 'ouro',
    name: 'Rei Dourado',
    role: 'Assalto',
    abilityKind: 'fury',
    abilityName: 'Fúria Dourada',
    abilityShort: 'Cadência +30%',
    abilityDesc: '+30% cadência de tiro e +22% de dano em todas as armas por 7s.',
    abilityColor: '#fbbf24',
    abilityHex: 0xfbbf24,
    abilityDuration: 7,
    abilityCooldown: 28,
    price: 250,
    rarity: 'rara',
    shirt: 0x18181b,
    undershirt: 0xfbbf24,
    pants: 0x0f172a,
    accent: 0xfbbf24,
    skinTone: 0xd9a17a,
    hair: 0xd4a017,
    visor: 0xf59e0b,
    swatch: '#f59e0b',
    hairStyle: 'pompadour',
    hasHeadphones: true,
    hasCrownTrim: true,
  },
  carmesim: {
    id: 'carmesim',
    name: 'Samurai',
    role: 'Duelista',
    abilityKind: 'samurai',
    abilityName: 'Corte Carmesim',
    abilityShort: 'Dano +35% Cura',
    abilityDesc: '+35% dano e rouba 25% do dano causado como Vida por 7s.',
    abilityColor: '#ef4444',
    abilityHex: 0xef4444,
    abilityDuration: 7,
    abilityCooldown: 26,
    price: 350,
    rarity: 'epica',
    shirt: 0x991b1b,
    undershirt: 0x111827,
    pants: 0x18181b,
    accent: 0xef4444,
    skinTone: 0xc99672,
    hair: 0x111827,
    visor: 0xef4444,
    swatch: '#ef4444',
    hairStyle: 'buzz',
    hasPauldrons: true,
    hasSamuraiCrest: true,
  },
  gelo: {
    id: 'gelo',
    name: 'Valkíria',
    role: 'Sniper',
    abilityKind: 'phantom',
    abilityName: 'Olho Ártico',
    abilityShort: 'Radar + Capa',
    abilityDesc: 'Revela inimigos no mapa, +40% dano de capa e tiros precisos por 7s.',
    abilityColor: '#7dd3fc',
    abilityHex: 0x7dd3fc,
    abilityDuration: 7,
    abilityCooldown: 24,
    price: 400,
    rarity: 'epica',
    shirt: 0xe2e8f0,
    undershirt: 0x0ea5e9,
    pants: 0x1e293b,
    accent: 0x38bdf8,
    skinTone: 0xe8be9e,
    hair: 0xcbd5e1,
    visor: 0x06b6d4,
    swatch: '#38bdf8',
    hairStyle: 'ponytail',
    hasBandana: true,
    hasFrostWings: true,
  },
  neon: {
    id: 'neon',
    name: 'Viper Neon',
    role: 'Cyber',
    abilityKind: 'surge',
    abilityName: 'Sobrecarga EP',
    abilityShort: '+120 EP + Rec.',
    abilityDesc: '+120 EP imediato, cura EP rápida, +25% vel. e recarga 35% mais rápida por 8s.',
    abilityColor: '#84cc16',
    abilityHex: 0x84cc16,
    abilityDuration: 8,
    abilityCooldown: 25,
    price: 500,
    rarity: 'lendaria',
    shirt: 0x0f172a,
    undershirt: 0x84cc16,
    pants: 0x090d16,
    accent: 0x84cc16,
    skinTone: 0xb87e5a,
    hair: 0x84cc16,
    visor: 0xa3e635,
    swatch: '#84cc16',
    hairStyle: 'spiked',
    hasBandana: true,
    hasCyberVisor: true,
  },
};

export const BASE_SKIN_IDS: SkinId[] = ['fogo', 'operador', 'sombra', 'tropical'];
export const SHOP_SKIN_IDS: SkinId[] = ['ouro', 'carmesim', 'gelo', 'neon'];
export const ALL_SKIN_IDS: SkinId[] = [...BASE_SKIN_IDS, ...SHOP_SKIN_IDS];

export interface WeaponSkinSpec {
  id: WeaponSkinId;
  name: string;
  desc: string;
  price: number;
  rarity: 'base' | 'rara' | 'epica' | 'lendaria';
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  emissiveHex: number;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
  pattern: 'none' | 'carbon' | 'gold' | 'scales' | 'ice' | 'neon' | 'flame';
  swatch: string;
}

export const WEAPON_SKINS: Record<WeaponSkinId, WeaponSkinSpec> = {
  padrao: {
    id: 'padrao',
    name: 'Padrão',
    desc: 'Acabamento militar clássico de fábrica.',
    price: 0,
    rarity: 'base',
    primaryHex: 0x2a3038,
    secondaryHex: 0x5c6675,
    accentHex: 0x703e1f,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    metalness: 0.72,
    roughness: 0.42,
    pattern: 'none',
    swatch: 'linear-gradient(135deg, #334155 0%, #64748b 60%, #78350f 100%)',
  },
  titanio: {
    id: 'titanio',
    name: 'Titânio Carbono',
    desc: 'Fibra de carbono tática e aço escovado.',
    price: 160,
    rarity: 'rara',
    primaryHex: 0x242830,
    secondaryHex: 0x94a3b8,
    accentHex: 0x38bdf8,
    emissiveHex: 0x0ea5e9,
    emissiveIntensity: 0.14,
    metalness: 0.85,
    roughness: 0.28,
    pattern: 'carbon',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #475569 55%, #38bdf8 100%)',
  },
  dourada: {
    id: 'dourada',
    name: 'Ouro Real',
    desc: 'Liga metálica dourada polida com detalhes ônix.',
    price: 220,
    rarity: 'rara',
    primaryHex: 0xf5b82e,
    secondaryHex: 0x18181b,
    accentHex: 0xfef08a,
    emissiveHex: 0xd97706,
    emissiveIntensity: 0.18,
    metalness: 0.94,
    roughness: 0.18,
    pattern: 'gold',
    swatch: 'linear-gradient(135deg, #92400e 0%, #fbbf24 52%, #fef08a 100%)',
  },
  rubi: {
    id: 'rubi',
    name: 'Dragão Rubi',
    desc: 'Escamas carmesim brilhantes com núcleo em brasa.',
    price: 280,
    rarity: 'epica',
    primaryHex: 0xb91c1c,
    secondaryHex: 0x1c1917,
    accentHex: 0xf97316,
    emissiveHex: 0xef4444,
    emissiveIntensity: 0.32,
    metalness: 0.78,
    roughness: 0.26,
    pattern: 'scales',
    swatch: 'linear-gradient(135deg, #450a0a 0%, #dc2626 55%, #fb923c 100%)',
  },
  gelo_arma: {
    id: 'gelo_arma',
    name: 'Glacial Ártico',
    desc: 'Revestimento cristalino de gelo com brilho ciano.',
    price: 300,
    rarity: 'epica',
    primaryHex: 0xdbeafe,
    secondaryHex: 0x0284c7,
    accentHex: 0x38bdf8,
    emissiveHex: 0x0ea5e9,
    emissiveIntensity: 0.28,
    metalness: 0.65,
    roughness: 0.18,
    pattern: 'ice',
    swatch: 'linear-gradient(135deg, #0369a1 0%, #7dd3fc 52%, #f0f9ff 100%)',
  },
  neon_arma: {
    id: 'neon_arma',
    name: 'Cyber Neon',
    desc: 'Circuitos verde-lima acesos sobre chassi fosco.',
    price: 350,
    rarity: 'lendaria',
    primaryHex: 0x111827,
    secondaryHex: 0x84cc16,
    accentHex: 0xbef264,
    emissiveHex: 0x84cc16,
    emissiveIntensity: 0.45,
    metalness: 0.72,
    roughness: 0.3,
    pattern: 'neon',
    swatch: 'linear-gradient(135deg, #090d16 0%, #4d7c0f 52%, #a3e635 100%)',
  },
  sombria: {
    id: 'sombria',
    name: 'Chama Sombria',
    desc: 'Energia violeta incandescente sobre metal negro.',
    price: 420,
    rarity: 'lendaria',
    primaryHex: 0x581c87,
    secondaryHex: 0x0f172a,
    accentHex: 0xe879f9,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 0.48,
    metalness: 0.82,
    roughness: 0.22,
    pattern: 'flame',
    swatch: 'linear-gradient(135deg, #1e1b4b 0%, #9333ea 55%, #f0abfc 100%)',
  },
};

export const WEAPON_SKIN_IDS: WeaponSkinId[] = [
  'padrao',
  'titanio',
  'dourada',
  'rubi',
  'gelo_arma',
  'neon_arma',
  'sombria',
];

export function xpForLevel(level: number): number {
  return 120 + Math.max(0, level - 1) * 80;
}

export function rankForLevel(level: number): { label: string; color: string } {
  if (level >= 20) return { label: 'Mestre', color: '#ef4444' };
  if (level >= 15) return { label: 'Diamante', color: '#38bdf8' };
  if (level >= 10) return { label: 'Platina', color: '#2dd4bf' };
  if (level >= 6) return { label: 'Ouro', color: '#fbbf24' };
  if (level >= 3) return { label: 'Prata', color: '#cbd5e1' };
  return { label: 'Bronze', color: '#d97706' };
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  spreadBase: number;
  spreadMove: number;
  spreadAds: number;
  recoilPitch: number;
  pellets: number;
  ammoType: 'ar' | 'smg' | 'sg' | 'sr' | 'none';
  scopeZoom: number; // FOV when ADS
  hasScopeOverlay: boolean;
  scopeType: ScopeType;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  color: string;
  auto: boolean;
  moveSpeedMult: number;
}

export interface WeaponInstance {
  id: WeaponId;
  ammo: number;
}

export interface POIDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  tier: 'hot' | 'mid' | 'loot';
}

export interface SolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'wall' | 'roof' | 'crate' | 'rock' | 'tree' | 'barrel' | 'gloo' | 'terrain';
  blocksBullets: boolean;
  blocksMovement: boolean;
  refId?: string;
}

export interface FloatingDamage {
  id: number;
  amount: number;
  headshot: boolean;
  x: number; // screen % 0..100
  y: number; // screen % 0..100
  age: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  killerIsPlayer: boolean;
  victimIsPlayer: boolean;
  age: number;
}

export interface MinimapEnemyPing {
  x: number;
  z: number;
  intensity: number; // 0..1
}

export interface MinimapLootMarker {
  x: number;
  z: number;
  kind: 'airdrop' | 'box';
}

export interface NearbyLootPrompt {
  id: string;
  label: string;
  sublabel: string;
  type: LootType | 'chest';
  rarity?: string;
}

export interface CareerStats {
  booyahs: number;
  matches: number;
  kills: number;
  headshots: number;
  bestKills: number;
  coins: number;
  level: number;
  xp: number;
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  unlockedWeaponSkins: WeaponSkinId[];
  equippedWeaponSkin: WeaponSkinId;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: MatchMode;
  difficulty: Difficulty;
  skin: SkinId;
  weaponSkin: WeaponSkinId;
  pointerLocked: boolean;
  // Player vitals
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  vestLevel: number;
  vestDurability: number;
  vestMax: number;
  helmetLevel: number;
  helmetDurability: number;
  helmetMax: number;
  stance: Stance;
  sprinting: boolean;
  ads: boolean;
  healing: boolean;
  healProgress: number;
  eatingMushroom: boolean;
  eatProgress: number;
  reloading: boolean;
  reloadProgress: number;
  // Inventory
  slots: Array<{ id: WeaponId; ammo: number; magSize: number; reserve: number } | null>;
  activeSlot: number; // 0 primary, 1 secondary, 2 pistol, 3 melee
  medkits: number;
  glooWalls: number;
  glooEquipped: boolean;
  grenades: { smoke: number; frag: number; flash: number };
  selectedGrenade: GrenadeType;
  aimingGrenade: GrenadeType | null;
  ammoReserve: { ar: number; smg: number; sg: number; sr: number };
  nearbyLoot: NearbyLootPrompt | null;
  autoLoot: boolean;
  // Match status
  aliveCount: number;
  totalSurvivors: number;
  kills: number;
  headshots: number;
  damageDealt: number;
  survivalTime: number;
  placement: number;
  coinsEarned: number;
  xpEarned: number;
  levelUps: number;
  levelBonusCoins: number;
  // Plane & Skydiving
  planeProgress: number;
  canJumpFromPlane: boolean;
  altitude: number;
  parachuteOpen: boolean;
  // Safe Zone
  zonePhase: number;
  zoneShrinking: boolean;
  zoneTimer: number;
  zoneDamageActive: boolean;
  outsideSafeZone: boolean;
  zoneCurrentX: number;
  zoneCurrentZ: number;
  zoneCurrentRadius: number;
  zoneTargetX: number;
  zoneTargetZ: number;
  zoneTargetRadius: number;
  // Plane path
  planeStartX: number;
  planeStartZ: number;
  planeEndX: number;
  planeEndZ: number;
  planeX: number;
  planeZ: number;
  // Feedback
  spreadVisual: number;
  targetLocked: boolean;
  hitMarker: 'none' | 'hit' | 'headshot' | 'kill';
  damageFlash: number;
  damageAngle: number | null;
  flashBlind: number;
  inSmoke: number;
  floatingDamages: FloatingDamage[];
  killFeed: KillFeedEntry[];
  zoneAlertText: string | null;
  // Map / Player transform
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  enemyPings: MinimapEnemyPing[];
  mapMarkers: MinimapLootMarker[];
  // Controls & Settings
  muted: boolean;
  isTouchDevice: boolean;
  touchControlsEnabled: boolean;
  touchSensitivity: number;
  autoFire: boolean;
  aimAssistMode: AimAssistMode;
  graphicsQuality: GraphicsQuality;
  isFullscreen: boolean;
  // Career
  stats: CareerStats;
  // Active character ability
  skillActive: boolean;
  skillRemaining: number;
  skillCooldown: number;
  skillCooldownMax: number;
  // Performance / state
  hasScopeOverlay: boolean;
  scopeType: ScopeType;
  activeWeaponId: WeaponId;
  activeWeaponName: string;
  // Training range mode
  trainingMode?: boolean;
  weaponChestOpen?: boolean;
  backpackOpen?: boolean;
  trainingDummyHp?: number;
  trainingDummyHits?: number;
  // Online Squad
  isSquadMatch?: boolean;
  squadMembers?: SquadHudMember[];
  squadPingMarkers?: SquadPingMarker[];
}

export interface SquadHudMember {
  id: string;
  name: string;
  slot: number;
  color: string;
  hp: number;
  maxHp: number;
  ep: number;
  alive: boolean;
  kills: number;
  x: number;
  z: number;
  inPlane: boolean;
  isSelf: boolean;
}

export interface SquadPingMarker {
  id: string;
  x: number;
  z: number;
  color: string;
  kind: 'enemy' | 'loot' | 'move';
  label: string;
}

export interface MobileInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  firing: boolean;
}

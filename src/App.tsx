import { useEffect, useRef, useState } from 'react';
import {
  Bomb,
  CloudFog,
  Coins,
  Crosshair,
  Gamepad2,
  HeartPulse,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Package,
  Pause,
  Plane,
  Play,
  Rotate3d,
  RotateCcw,
  Shield,
  ShoppingBag,
  Skull,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BRBackpackModal } from './components/BRBackpackModal';
import { BRHudEditor } from './components/BRHudEditor';
import { BRMinimap } from './components/BRMinimap';
import { BRMobileControls } from './components/BRMobileControls';
import { BRScopeOverlay } from './components/BRScopeOverlay';
import { BRShopModal } from './components/BRShopModal';
import { BRSquadPanel } from './components/BRSquadPanel';
import { BRWeaponChestModal } from './components/BRWeaponChestModal';
import { BRWeaponSwitcher } from './components/BRWeaponSwitcher';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { BermudaEngine } from './game/brEngine';
import { loadHudLayout, saveHudLayout, type HudLayout } from './game/hudLayout';
import { loadSavedNick, saveNick, SquadNetClient } from './game/netClient';
import type { SquadChatMessage, SquadRoomState, SquadRoomSummary } from './game/netTypes';
import {
  ALL_SKIN_IDS,
  BASE_SKIN_IDS,
  SKINS,
  rankForLevel,
  xpForLevel,
  type AimAssistMode,
  type Difficulty,
  type GraphicsQuality,
  type GrenadeType,
  type HudSnapshot,
  type MatchMode,
  type SkinId,
} from './game/brTypes';
import { WEAPON_SPECS } from './game/brWeapons';

const INITIAL_HUD: HudSnapshot = {
  phase: 'lobby',
  mode: 'classic',
  difficulty: 'medio',
  skin: 'fogo',
  weaponSkin: 'padrao',
  pointerLocked: false,
  hp: 200,
  maxHp: 200,
  ep: 0,
  maxEp: 200,
  vestLevel: 0,
  vestDurability: 0,
  vestMax: 0,
  helmetLevel: 0,
  helmetDurability: 0,
  helmetMax: 0,
  stance: 'stand',
  sprinting: false,
  ads: false,
  healing: false,
  healProgress: 0,
  eatingMushroom: false,
  eatProgress: 0,
  reloading: false,
  reloadProgress: 0,
  slots: [null, null, { id: 'g18', ammo: 15, magSize: 15, reserve: 45 }, { id: 'pan', ammo: 1, magSize: 1, reserve: 0 }],
  activeSlot: 2,
  medkits: 1,
  glooWalls: 2,
  glooEquipped: false,
  grenades: { smoke: 2, frag: 2, flash: 1 },
  selectedGrenade: 'smoke',
  aimingGrenade: null,
  ammoReserve: { ar: 0, smg: 45, sg: 0, sr: 0 },
  nearbyLoot: null,
  autoLoot: true,
  aliveCount: 30,
  totalSurvivors: 30,
  kills: 0,
  headshots: 0,
  damageDealt: 0,
  survivalTime: 0,
  placement: 30,
  coinsEarned: 0,
  xpEarned: 0,
  levelUps: 0,
  levelBonusCoins: 0,
  planeProgress: 0,
  canJumpFromPlane: false,
  altitude: 70,
  parachuteOpen: false,
  zonePhase: 1,
  zoneShrinking: false,
  zoneTimer: 26,
  zoneDamageActive: false,
  outsideSafeZone: false,
  zoneCurrentX: 0,
  zoneCurrentZ: 0,
  zoneCurrentRadius: 215,
  zoneTargetX: 0,
  zoneTargetZ: 0,
  zoneTargetRadius: 122,
  planeStartX: -210,
  planeStartZ: -80,
  planeEndX: 210,
  planeEndZ: 80,
  planeX: 0,
  planeZ: 0,
  spreadVisual: 0.02,
  targetLocked: false,
  hitMarker: 'none',
  damageFlash: 0,
  damageAngle: null,
  flashBlind: 0,
  inSmoke: 0,
  floatingDamages: [],
  killFeed: [],
  zoneAlertText: null,
  playerX: 0,
  playerY: 9,
  playerZ: -12,
  playerYaw: 0,
  enemyPings: [],
  mapMarkers: [],
  muted: false,
  isTouchDevice: false,
  touchControlsEnabled: false,
  touchSensitivity: 1.0,
  autoFire: true,
  aimAssistMode: 'padrao',
  graphicsQuality: 'padrao',
  isFullscreen: false,
  stats: {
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
  },
  hasScopeOverlay: false,
  scopeType: 'none',
  activeWeaponId: 'g18',
  activeWeaponName: 'G18',
  skillActive: false,
  skillRemaining: 0,
  skillCooldown: 0,
  skillCooldownMax: 26,
};

const SKIN_IDS: SkinId[] = ALL_SKIN_IDS;
const MODES: Array<{ id: MatchMode; label: string }> = [
  { id: 'classic', label: 'Clássico (30)' },
  { id: 'blitz', label: 'Rápido (16)' },
  { id: 'training', label: 'Treinamento' },
];
const DIFFS: Array<{ id: Difficulty; label: string }> = [
  { id: 'facil', label: 'Fácil' },
  { id: 'medio', label: 'Médio' },
  { id: 'mestre', label: 'Mestre' },
];
const GRAPHICS_OPTS: Array<{ id: GraphicsQuality; label: string }> = [
  { id: 'classico', label: 'Clássico' },
  { id: 'padrao', label: 'Padrão' },
  { id: 'ultra', label: 'Ultra' },
];
const AIM_ASSIST_OPTS: Array<{ id: AimAssistMode; label: string }> = [
  { id: 'off', label: 'OFF' },
  { id: 'suave', label: 'Suave' },
  { id: 'padrao', label: 'Padrão' },
];
const GRENADE_META: Array<{ id: GrenadeType; label: string; short: string; color: string }> = [
  { id: 'smoke', label: 'Fumaça', short: 'Fum.', color: 'border-slate-300/60 text-slate-200' },
  { id: 'frag', label: 'Granada', short: 'Frag', color: 'border-red-400/60 text-red-300' },
  { id: 'flash', label: 'Luz', short: 'Luz', color: 'border-amber-300/60 text-amber-200' },
];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function compassLabel(yaw: number): string {
  const deg = ((-yaw * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  return `${dirs[Math.round(deg / 45) % 8]} ${Math.round(deg)}°`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BermudaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [hudLayout, setHudLayout] = useState<HudLayout>(() => loadHudLayout());
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [squadOpen, setSquadOpen] = useState(false);
  const [nick, setNick] = useState<string>(() => loadSavedNick());
  const [netConnected, setNetConnected] = useState(false);
  const [netPlayerId, setNetPlayerId] = useState<string | null>(null);
  const [squadRoom, setSquadRoom] = useState<SquadRoomState | null>(null);
  const [publicRooms, setPublicRooms] = useState<SquadRoomSummary[]>([]);
  const [squadMessages, setSquadMessages] = useState<SquadChatMessage[]>([]);
  const [squadError, setSquadError] = useState<string | null>(null);
  const netRef = useRef<SquadNetClient | null>(null);
  const skinRef = useRef<SkinId>(hud.skin);
  const nickRef = useRef<string>(nick);
  const [rotatedOnce, setRotatedOnce] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [dismissRotate, setDismissRotate] = useState(false);
  const lobbyDragXRef = useRef<number | null>(null);
  const lastPickupTapRef = useRef<number>(0);
  const grenadeDragRef = useRef<{ type: GrenadeType; pointerId: number; lastX: number; lastY: number } | null>(null);

  const triggerPickup = () => {
    const now = Date.now();
    if (now - lastPickupTapRef.current < 220) return;
    lastPickupTapRef.current = now;
    engineRef.current?.pickupNearby();
  };

  skinRef.current = hud.skin;
  nickRef.current = nick;

  const openShop = (open: boolean) => {
    if (open) setSquadOpen(false);
    setShopOpen(open);
    engineRef.current?.setLobbyShopOpen(open);
  };

  const openSquad = (open: boolean) => {
    if (open) {
      setShopOpen(false);
      engineRef.current?.setLobbyShopOpen(false);
      netRef.current?.connect();
      netRef.current?.requestRoomList();
      setSquadError(null);
    }
    setSquadOpen(open);
  };

  const handleNickChange = (next: string) => {
    setNick(next);
    const saved = saveNick(next);
    if (saved.length >= 2) {
      netRef.current?.updateProfile(saved, skinRef.current);
    }
  };

  const handleLobbyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lobbyDragXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
    engineRef.current?.beginLobbyDrag();
  };

  const handleLobbyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lobbyDragXRef.current === null) return;
    const dx = e.clientX - lobbyDragXRef.current;
    lobbyDragXRef.current = e.clientX;
    if (Math.abs(dx) > 0.2) {
      engineRef.current?.rotateLobbyCharacter(dx);
      if (!rotatedOnce && Math.abs(dx) > 2) setRotatedOnce(true);
    }
  };

  const handleLobbyPointerUp = () => {
    if (lobbyDragXRef.current === null) return;
    lobbyDragXRef.current = null;
    engineRef.current?.endLobbyDrag();
  };

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const engine = new BermudaEngine(container, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Online Squad WebSocket client & invite-link auto-join (?squad=CODE)
  useEffect(() => {
    const client = new SquadNetClient();
    netRef.current = client;
    client.setCallbacks({
      onStatusChange: (connected, playerId) => {
        setNetConnected(connected);
        setNetPlayerId(playerId);
      },
      onRoomChange: (room) => {
        setSquadRoom(room);
        if (!room) setSquadMessages([]);
      },
      onRoomList: (rooms) => setPublicRooms(rooms),
      onChat: (msg) => setSquadMessages((prev) => [...prev.slice(-39), msg]),
      onError: (message) => setSquadError(message),
      onMatchStart: (match, members) => {
        setSquadOpen(false);
        setShopOpen(false);
        engineRef.current?.setLobbyShopOpen(false);
        const myId = client.playerId ?? '';
        engineRef.current?.startSquadMatch(match, members, myId, client);
      },
      onPeerState: (peer) => engineRef.current?.applyRemotePeerState(peer),
      onShot: (senderId, x0, y0, z0, x1, y1, z1) =>
        engineRef.current?.applyRemoteShot(senderId, x0, y0, z0, x1, y1, z1),
      onGloo: (senderId, id, x, y, z, yaw) =>
        engineRef.current?.applyRemoteGloo(senderId, id, x, y, z, yaw),
      onGlooDmg: (senderId, id, dmg) =>
        engineRef.current?.applyRemoteGlooDmg(senderId, id, dmg),
      onBotKill: (senderId, botIndex, killerName, weaponName, headshot) =>
        engineRef.current?.applyRemoteBotKill(senderId, botIndex, killerName, weaponName, headshot),
      onPing: (senderId, senderName, slot, x, z, kind) =>
        engineRef.current?.applyRemotePing(senderId, senderName, slot, x, z, kind),
      onBooyah: () => engineRef.current?.triggerSquadBooyah(),
    });

    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('squad')?.trim().toUpperCase();
    client.connect();
    if (inviteCode && inviteCode.length >= 2) {
      setSquadOpen(true);
      client.joinSquad(inviteCode, nickRef.current, skinRef.current);
      // Clean URL query so refresh doesn't unexpectedly re-join
      window.history.replaceState({}, '', window.location.pathname);
    }

    return () => {
      client.disconnect();
      netRef.current = null;
    };
  }, []);

  // Sync equipped skin changes to active squad room
  useEffect(() => {
    if (squadRoom) {
      netRef.current?.updateProfile(nickRef.current, hud.skin);
    }
  }, [hud.skin, squadRoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        setMapExpanded((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSaveHud = (next: HudLayout) => {
    setHudLayout(next);
    saveHudLayout(next);
    setHudEditorOpen(false);
  };

  const crosshairGap = Math.round(7 + hud.spreadVisual * 260);
  const touchHud = hud.touchControlsEnabled;
  const inMatch = hud.phase === 'plane' || hud.phase === 'skydiving' || hud.phase === 'playing';

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#111827] text-stone-50">
      <OfflineIndicator />

      {/* Dedicated Isolated WebGL Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Authentic Free Fire-style 2X & 4X Optical Scope Overlay */}
      {hud.phase === 'playing' && hud.ads && hud.hasScopeOverlay && !hud.weaponChestOpen && !hud.backpackOpen && (
        <BRScopeOverlay
          scopeType={hud.scopeType}
          targetLocked={hud.targetLocked}
          weaponName={hud.activeWeaponName}
        />
      )}

      {/* Damage Flash */}
      {hud.damageFlash > 0.03 && hud.phase === 'playing' && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background: `radial-gradient(circle, transparent 42%, rgba(220, 38, 38, ${hud.damageFlash * 0.52}) 100%)`,
          }}
        />
      )}

      {/* Safe Zone Gas Screen Edge Vignette */}
      {hud.zoneDamageActive && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background: 'radial-gradient(circle, transparent 48%, rgba(59, 130, 246, 0.42) 100%)',
          }}
        />
      )}

      {/* ================= LOBBY (CLEAN 360° 3D SHOWCASE) ================= */}
      {hud.phase === 'lobby' && (
        <div className="safe-area-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-hidden px-3 py-2 sm:px-5 sm:py-3 lg:px-8 lg:py-5">
          {/* Subtle edge vignettes keep text readable while leaving center hero 100% open & bright */}
          <div
            className="pointer-events-none fixed inset-0 -z-10"
            style={{
              background:
                'linear-gradient(90deg, rgba(10,14,22,0.78) 0%, rgba(10,14,22,0.18) 32%, rgba(10,14,22,0.02) 55%, rgba(10,14,22,0.34) 100%)',
            }}
          />

          {/* Full-screen 360° touch/mouse spin backdrop (behind buttons, also works on right side of Shop!) */}
          <div
            onPointerDown={handleLobbyPointerDown}
            onPointerMove={handleLobbyPointerMove}
            onPointerUp={handleLobbyPointerUp}
            onPointerCancel={handleLobbyPointerUp}
            className="pointer-events-auto fixed inset-0 z-0 cursor-grab touch-none active:cursor-grabbing"
            aria-label="Girar personagem 360 graus"
          />

          {/* TOP BAR: Compact single-row identity, level/XP, coins & utility controls */}
          <div className="pointer-events-none relative z-10 flex shrink-0 items-center justify-between gap-2">
            <div className="pointer-events-auto flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="font-display text-lg sm:text-2xl font-bold tracking-[0.12em] text-amber-400 whitespace-nowrap drop-shadow">
                BERMUDA MAX
              </div>
              {(() => {
                const needXp = xpForLevel(hud.stats.level);
                const pct = Math.min(100, Math.round((hud.stats.xp / needXp) * 100));
                const rank = rankForLevel(hud.stats.level);
                return (
                  <div className="flex items-center gap-2 border border-white/15 bg-black/60 px-2 py-1">
                    <span
                      className="font-display text-xs sm:text-sm font-bold leading-none whitespace-nowrap"
                      style={{ color: rank.color }}
                    >
                      Nv.{hud.stats.level}
                    </span>
                    <div className="flex w-14 sm:w-20 flex-col gap-0.5">
                      <div className="flex justify-between font-mono-tab text-[8px] sm:text-[9px] leading-none text-stone-300">
                        <span>{rank.label}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1 w-full bg-white/15">
                        <div
                          className="h-full bg-amber-400 transition-[width]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 font-mono-tab text-[11px] sm:text-xs text-stone-200">
              <div className="hidden md:flex items-center gap-2 border border-white/15 bg-black/55 px-2.5 py-1 text-[11px] text-stone-300">
                <span>Booyahs <strong className="text-white">{hud.stats.booyahs}</strong></span>
                <span className="text-stone-600">|</span>
                <span>Abates <strong className="text-white">{hud.stats.kills}</strong></span>
              </div>
              <span className="flex items-center gap-1 border border-amber-400/40 bg-black/65 px-2 py-1 font-bold text-amber-300 whitespace-nowrap">
                <Coins className="h-3.5 w-3.5" />
                {hud.stats.coins}
              </span>
              <PWAInstallButton compact />
              <button
                onClick={() => engineRef.current?.toggleFullscreen()}
                className="flex h-8 w-8 items-center justify-center border border-white/20 bg-black/60 text-stone-100 hover:bg-black/85"
                aria-label="Tela cheia"
              >
                {hud.isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                onClick={() => engineRef.current?.toggleMute()}
                className="flex h-8 w-8 items-center justify-center border border-white/20 bg-black/60 text-stone-100 hover:bg-black/85"
                aria-label="Som"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* MAIN SPLIT: Slim left hero/menu rail | Open 360° center stage | Bottom-right Play dock */}
          <div className="pointer-events-none relative z-10 flex min-h-0 flex-1 items-end justify-between gap-3 pt-2">
            {/* LEFT RAIL: Clean organized Hero selector, compact ability bar, and quick actions */}
            <div className="pointer-events-auto flex w-[238px] sm:w-[270px] lg:w-[292px] flex-col gap-1.5 sm:gap-2">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-300">
                <span>Personagem</span>
                <span className="text-[9px] font-normal normal-case tracking-normal text-stone-400">
                  {SKINS[hud.skin].name} · {SKINS[hud.skin].role}
                </span>
              </div>

              <div className="grid max-h-[168px] sm:max-h-[196px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                {SKIN_IDS.map((id) => {
                  const s = SKINS[id];
                  const owned = hud.stats.unlockedSkins.includes(id);
                  const active = hud.skin === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        if (owned) engineRef.current?.setSkin(id);
                        else openShop(true);
                      }}
                      className={`flex flex-col items-start border px-2 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-black/80 text-white'
                          : owned
                          ? 'border-white/15 bg-black/55 text-stone-300 hover:border-white/35 hover:text-white'
                          : 'border-white/10 bg-black/45 text-stone-400 hover:border-amber-400/50 hover:text-amber-200'
                      }`}
                    >
                      <span className="flex w-full items-center justify-between gap-1 text-[11px] font-bold leading-none">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: s.swatch }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{s.name}</span>
                        </span>
                        {!owned && (
                          <span className="shrink-0 font-mono-tab text-[8px] font-bold text-amber-300">
                            {s.price}
                          </span>
                        )}
                      </span>
                      <span
                        className="mt-1 truncate text-[9px] font-semibold leading-none"
                        style={{ color: s.abilityColor }}
                      >
                        {s.abilityShort}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact ability readout */}
              <div className="flex items-start gap-1.5 border border-white/15 bg-black/65 px-2 py-1.5 text-[10px] leading-snug text-stone-200">
                <Sparkles
                  className="mt-0.5 h-3 w-3 shrink-0"
                  style={{ color: SKINS[hud.skin].abilityColor }}
                />
                <div className="min-w-0">
                  <span className="font-semibold text-white">{SKINS[hud.skin].abilityName}: </span>
                  <span className="text-stone-300">{SKINS[hud.skin].abilityDesc}</span>
                </div>
              </div>

              {/* Quick Actions Bar (Squad, Shop, HUD, Touch) */}
              <div className="grid grid-cols-4 gap-1 pt-0.5">
                <button
                  onClick={() => openSquad(true)}
                  className={`relative flex items-center justify-center gap-1 border px-1 py-2 text-[10px] font-bold whitespace-nowrap ${
                    squadRoom
                      ? 'border-sky-400 bg-sky-500/25 text-sky-200 hover:bg-sky-500/35'
                      : 'border-sky-400/55 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                  <span>{squadRoom ? `${squadRoom.members.length}/4` : 'Squad'}</span>
                </button>
                <button
                  onClick={() => openShop(true)}
                  className="flex items-center justify-center gap-1 border border-amber-400/65 bg-amber-500/20 px-1 py-2 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 whitespace-nowrap"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span>Loja</span>
                </button>
                <button
                  onClick={() => setHudEditorOpen(true)}
                  className="flex items-center justify-center gap-1 border border-white/20 bg-black/65 px-1 py-2 text-[10px] font-medium text-stone-100 hover:bg-black/85 whitespace-nowrap"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>HUD</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleTouchControls()}
                  className={`flex items-center justify-center gap-1 border px-1 py-2 text-[10px] font-medium whitespace-nowrap ${
                    hud.touchControlsEnabled
                      ? 'border-amber-400/70 bg-black/75 text-amber-200'
                      : 'border-white/20 bg-black/60 text-stone-300 hover:bg-black/80'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{hud.touchControlsEnabled ? 'Toque' : 'PC'}</span>
                </button>
              </div>
            </div>

            {/* CENTER 360° ROTATE HINT (fades after user spins once) */}
            {!shopOpen && (
              <div
                className={`pointer-events-none mb-1 hidden sm:flex items-center gap-1.5 border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-medium tracking-wide text-stone-200 transition-opacity duration-500 ${
                  rotatedOnce ? 'opacity-0' : 'opacity-90'
                }`}
              >
                <Rotate3d className="h-3.5 w-3.5 text-amber-400" />
                Arraste para girar 360°
              </div>
            )}

            {/* BOTTOM-RIGHT ACTION DOCK: Match selectors + Big JOGAR button */}
            <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5 sm:gap-2">
              <div className="flex flex-col items-end gap-1">
                <div className="flex border border-white/15 bg-black/60 p-0.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => engineRef.current?.setMode(m.id)}
                      className={`px-2 py-1 sm:px-3 text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        hud.mode === m.id ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="flex border border-white/15 bg-black/60 p-0.5">
                  {DIFFS.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => engineRef.current?.setDifficulty(d.id)}
                      className={`px-2 py-1 sm:px-2.5 text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap ${
                        hud.difficulty === d.id ? 'bg-stone-100 text-stone-950' : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <div className="flex border border-white/15 bg-black/60 p-0.5">
                  {GRAPHICS_OPTS.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => engineRef.current?.setGraphicsQuality(g.id)}
                      className={`px-2 py-1 sm:px-2.5 text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap ${
                        hud.graphicsQuality === g.id ? 'bg-sky-400 text-stone-950 font-bold' : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex border border-emerald-400/35 bg-black/60 p-0.5" title="Assistência de mira">
                  {AIM_ASSIST_OPTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => engineRef.current?.setAimAssistMode(a.id)}
                      className={`px-1.5 py-1 sm:px-2 text-[10px] sm:text-[11px] font-medium transition-colors whitespace-nowrap ${
                        hud.aimAssistMode === a.id
                          ? a.id === 'off'
                            ? 'bg-stone-200 text-stone-950 font-bold'
                            : 'bg-emerald-400 text-stone-950 font-bold'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => engineRef.current?.resetLobbyCharacter()}
                  className="flex h-[46px] sm:h-[54px] w-10 items-center justify-center border border-white/20 bg-black/60 text-stone-200 hover:bg-black/85 active:scale-95"
                  title="Centralizar personagem"
                  aria-label="Centralizar personagem"
                >
                  <Rotate3d className="h-4 w-4 text-amber-400" />
                </button>
                <button
                  onClick={() => {
                    openShop(false);
                    if (squadRoom) {
                      const me = squadRoom.members.find((m) => m.id === netPlayerId);
                      if (me?.isLeader) {
                        netRef.current?.startMatch();
                      } else {
                        openSquad(true);
                      }
                    } else {
                      engineRef.current?.startMatch();
                    }
                  }}
                  className="flex h-[46px] sm:h-[54px] min-w-[158px] sm:min-w-[200px] items-center justify-center gap-2 bg-amber-500 px-6 sm:px-9 font-display text-xl sm:text-2xl font-bold tracking-wider text-stone-950 shadow-lg transition-colors hover:bg-amber-400 active:scale-95 whitespace-nowrap"
                >
                  <Play className="h-5 w-5 fill-current" />
                  {squadRoom ? `JOGAR (${squadRoom.members.length}/4)` : 'JOGAR'}
                </button>
              </div>
            </div>
          </div>

          {/* Quiet desktop-only controls bar (hidden on short Android landscape so nothing clips) */}
          <div className="pointer-events-none relative z-10 hidden [@media(min-height:600px)]:flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/15 pt-2 text-[11px] text-stone-300">
            <span><strong className="text-white">WASD</strong> Mover</span>
            <span><strong className="text-white">Mouse</strong> Mirar / Atirar</span>
            <span><strong className="text-white">Dir.</strong> Mira</span>
            <span><strong className="text-white">Espaço</strong> Pular / Paraquedas</span>
            <span><strong className="text-white">G</strong> Gel</span>
            <span><strong className="text-white">H</strong> Kit Médico</span>
            <span><strong className="text-white">X</strong> Habilidade</span>
            <span><strong className="text-white">C / Z</strong> Agachar / Deitar</span>
            <span><strong className="text-white">M</strong> Mapa</span>
          </div>
        </div>
      )}

      {/* Live 3D Skin Shop Modal (leaves 3D character on the right visible & rotatable 360°!) */}
      {shopOpen && hud.phase === 'lobby' && (
        <BRShopModal
          equippedSkin={hud.skin}
          equippedWeaponSkin={hud.weaponSkin}
          stats={hud.stats}
          onPreview={(id) => engineRef.current?.previewSkin(id)}
          onEquip={(id) => engineRef.current?.setSkin(id)}
          onBuy={(id) => engineRef.current?.buySkin(id) ?? false}
          onPreviewWeaponSkin={(wsId, wepId) =>
            engineRef.current?.previewWeaponSkin(wsId, wepId)
          }
          onEquipWeaponSkin={(wsId) => engineRef.current?.setWeaponSkin(wsId)}
          onBuyWeaponSkin={(wsId) => engineRef.current?.buyWeaponSkin(wsId) ?? false}
          onClose={() => {
            engineRef.current?.restoreEquippedSkin();
            engineRef.current?.restoreEquippedWeaponSkin();
            openShop(false);
          }}
        />
      )}

      {/* Online Squad Room Modal */}
      {squadOpen && hud.phase === 'lobby' && (
        <BRSquadPanel
          connected={netConnected}
          playerId={netPlayerId}
          nick={nick}
          onNickChange={handleNickChange}
          skin={hud.skin}
          mode={hud.mode === 'training' ? 'classic' : hud.mode}
          difficulty={hud.difficulty}
          room={squadRoom}
          publicRooms={publicRooms}
          messages={squadMessages}
          error={squadError}
          onClearError={() => setSquadError(null)}
          onRefreshRooms={() => netRef.current?.requestRoomList()}
          onCreateSquad={(isPublic) =>
            netRef.current?.createSquad(
              nick,
              hud.skin,
              hud.mode === 'training' ? 'classic' : hud.mode,
              hud.difficulty,
              isPublic
            )
          }
          onJoinSquad={(code) => netRef.current?.joinSquad(code, nick, hud.skin)}
          onLeaveSquad={() => netRef.current?.leaveSquad()}
          onToggleReady={() => {
            const me = squadRoom?.members.find((m) => m.id === netPlayerId);
            netRef.current?.setReady(!me?.ready);
          }}
          onUpdateSettings={(mode, difficulty, isPublic) =>
            netRef.current?.setSettings(mode, difficulty, isPublic)
          }
          onStartMatch={() => netRef.current?.startMatch()}
          onSendChat={(text) => netRef.current?.sendChat(text)}
          onClose={() => openSquad(false)}
        />
      )}

      {/* ================= IN-MATCH HUD (PLANE / SKYDIVING / PLAYING) ================= */}
      {inMatch && (
        <div className="safe-area-hud pointer-events-none absolute inset-0 z-20">
          {/* Top-Left: Minimap + Safe Zone Timer */}
          <div className="pointer-events-auto absolute left-3 top-3 z-30 flex flex-col gap-1.5 sm:left-4 sm:top-4">
            <BRMinimap
              hud={hud}
              size={touchHud ? 96 : 138}
              onToggleExpand={() => setMapExpanded(true)}
            />
            {hud.trainingMode ? (
              <div className="flex flex-col gap-1 border border-amber-400/50 bg-[#0c111a]/88 px-2 py-1.5 text-[10px] font-mono-tab">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold tracking-wider text-amber-300">TREINO</span>
                  <span className="font-bold text-emerald-300">∞ HP</span>
                </div>
                <div className="h-1.5 w-full bg-white/15">
                  <div className="h-full w-full bg-emerald-400" />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 border border-white/15 bg-[#0c111a]/82 px-2 py-1 text-[10px] font-mono-tab">
                <span className={hud.zoneShrinking ? 'text-sky-300' : 'text-stone-300'}>
                  {hud.zoneShrinking ? 'Gás' : `Zona ${hud.zonePhase}`}
                </span>
                <span className={hud.zoneShrinking ? 'font-bold text-red-400' : 'text-white'}>
                  {formatTime(hud.zoneTimer)}
                </span>
              </div>
            )}
            {hud.phase === 'playing' && (
              <button
                type="button"
                data-hud-interactive="true"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const order: AimAssistMode[] = ['off', 'suave', 'padrao'];
                  const next = order[(order.indexOf(hud.aimAssistMode) + 1) % order.length];
                  engineRef.current?.setAimAssistMode(next);
                }}
                className={`flex touch-none items-center justify-between gap-1.5 border px-2 py-1 text-[10px] font-bold active:scale-95 ${
                  hud.aimAssistMode === 'off'
                    ? 'border-white/15 bg-[#0c111a]/80 text-stone-300'
                    : 'border-emerald-400/70 bg-emerald-950/90 text-emerald-200'
                }`}
                title="Assistência de mira (OFF / Suave / Padrão)"
              >
                <span>MIRA</span>
                <span className="uppercase">
                  {hud.aimAssistMode === 'off'
                    ? 'OFF'
                    : hud.aimAssistMode === 'suave'
                    ? 'Suave'
                    : 'Padrão'}
                </span>
              </button>
            )}

            {/* Free Fire-style Squad HP Bars (Online Squad Match) */}
            {hud.isSquadMatch && hud.squadMembers && hud.squadMembers.length > 0 && (
              <div className="flex w-[112px] sm:w-[144px] flex-col gap-1 border border-white/15 bg-[#0c111a]/82 p-1.5">
                {hud.squadMembers.map((sm) => {
                  const pct = Math.max(0, Math.min(100, (sm.hp / Math.max(1, sm.maxHp)) * 100));
                  return (
                    <div
                      key={sm.id}
                      className={`flex flex-col gap-0.5 ${sm.alive ? '' : 'opacity-45'}`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[9px] leading-none">
                        <span className="flex items-center gap-1 truncate font-bold text-white">
                          <span
                            className="inline-flex h-3 w-3 shrink-0 items-center justify-center text-[8px] font-black text-stone-950"
                            style={{ backgroundColor: sm.color }}
                          >
                            {sm.slot + 1}
                          </span>
                          <span className="truncate">{sm.name}</span>
                        </span>
                        <span className="shrink-0 font-mono-tab text-[8px] text-amber-300">
                          {sm.kills > 0 ? `${sm.kills}k` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden bg-white/15">
                        <div
                          className="h-full transition-all duration-150"
                          style={{
                            width: `${sm.alive ? pct : 0}%`,
                            backgroundColor:
                              pct > 50 ? '#22c55e' : pct > 25 ? '#f59e0b' : '#ef4444',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                {hud.phase === 'playing' && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.sendTacticalPing('enemy')}
                    className="mt-0.5 border border-sky-400/40 bg-sky-500/15 py-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-200 hover:bg-sky-500/30 active:scale-95"
                  >
                    Marcar Inimigo
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Top-Center: Compass + Zone/Airdrop Alert + Killfeed */}
          <div className="absolute left-1/2 top-3 flex -translate-x-1/2 flex-col items-center gap-1.5">
            <div className="border border-white/15 bg-[#0c111a]/78 px-3 py-1 font-mono-tab text-[11px] font-semibold tracking-wider text-stone-100">
              {compassLabel(hud.playerYaw)}
            </div>

            {hud.zoneAlertText && (
              <div className="border border-sky-400/50 bg-[#0c111a]/90 px-4 py-1 text-xs font-semibold text-sky-200 whitespace-nowrap">
                {hud.zoneAlertText}
              </div>
            )}

            {hud.killFeed.length > 0 && (
              <div className="flex flex-col items-center gap-1">
                {hud.killFeed.slice(0, touchHud ? 2 : 3).map((k) => (
                  <div
                    key={k.id}
                    className="bg-[#0c111a]/76 px-2.5 py-0.5 text-[10px] sm:text-[11px] whitespace-nowrap"
                  >
                    <span className={k.killerIsPlayer ? 'font-semibold text-amber-400' : 'text-stone-200'}>
                      {k.killer}
                    </span>
                    <span className="mx-1.5 text-stone-400">
                      {k.headshot ? 'CAPA' : k.weapon}
                    </span>
                    <span className={k.victimIsPlayer ? 'font-semibold text-red-400' : 'text-stone-300'}>
                      {k.victim}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right: Alive / Kills counters & Quick Utility Buttons (z-30 strictly above mobile controls!) */}
          <div className="pointer-events-auto absolute right-3 top-3 z-30 flex flex-col items-end gap-1.5 sm:right-4 sm:top-4">
            <div className="flex items-center gap-3 border border-white/20 bg-[#0c111a]/84 px-3 py-1.5 font-mono-tab">
              {hud.trainingMode ? (
                <>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Crosshair className="h-3.5 w-3.5 text-red-400" />
                    <span className="text-stone-400 hidden sm:inline">Acertos</span>
                    <span className="text-sm font-bold text-white">{hud.trainingDummyHits ?? 0}</span>
                  </div>
                  <div className="h-4 w-[1px] bg-white/20" />
                  <div className="flex items-center gap-1.5 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-stone-400 hidden sm:inline">Dano</span>
                    <span className="text-sm font-bold text-amber-400">{hud.damageDealt}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Users className="h-3.5 w-3.5 text-stone-300" />
                    <span className="text-stone-400 hidden sm:inline">Vivos</span>
                    <span className="text-sm font-bold text-white">{hud.aliveCount}</span>
                  </div>
                  <div className="h-4 w-[1px] bg-white/20" />
                  <div className="flex items-center gap-1.5 text-xs">
                    <Skull className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-stone-400 hidden sm:inline">Abates</span>
                    <span className="text-sm font-bold text-amber-400">{hud.kills}</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {hud.phase === 'playing' && hud.trainingMode && (
                <button
                  type="button"
                  data-hud-interactive="true"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    engineRef.current?.openWeaponChest();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    engineRef.current?.openWeaponChest();
                  }}
                  className="flex h-9 sm:h-8 touch-none items-center gap-1.5 border border-amber-400/80 bg-[#0c111a]/90 px-2.5 text-[10px] font-bold uppercase tracking-wider text-amber-200 hover:bg-amber-500/25 active:scale-95"
                  aria-label="Baú de Armas"
                >
                  <Package className="h-4 w-4 text-amber-300" />
                  <span>Baú</span>
                </button>
              )}
              <button
                type="button"
                data-hud-interactive="true"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setMapExpanded(true);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setMapExpanded(true);
                }}
                className="flex h-9 w-9 sm:h-8 sm:w-8 touch-none items-center justify-center border border-white/20 bg-[#0c111a]/88 text-stone-100 hover:bg-[#162135] active:scale-95"
                aria-label="Mapa"
              >
                <MapIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                data-hud-interactive="true"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  engineRef.current?.toggleMute();
                }}
                className="flex h-9 w-9 sm:h-8 sm:w-8 touch-none items-center justify-center border border-white/20 bg-[#0c111a]/88 text-stone-100 hover:bg-[#162135] active:scale-95"
                aria-label="Som"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                data-hud-interactive="true"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  engineRef.current?.pauseGame();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  engineRef.current?.pauseGame();
                }}
                className="flex h-9 w-9 sm:h-8 sm:w-8 touch-none items-center justify-center border border-amber-400/50 bg-[#0c111a]/92 text-amber-300 hover:bg-[#162135] active:scale-95"
                aria-label="Pausar"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Plane Drop Overlay */}
          {hud.phase === 'plane' && (
            <div className="pointer-events-auto absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
              <div className="flex items-center gap-2 border border-white/20 bg-[#0c111a]/82 px-4 py-1.5 text-xs text-stone-100">
                <Plane className="h-4 w-4 text-amber-400" />
                <span>Escolha seu ponto no mapa e salte</span>
              </div>
              <button
                data-hud-interactive="true"
                disabled={!hud.canJumpFromPlane}
                onClick={() => engineRef.current?.jumpFromPlane()}
                className={`px-10 py-3.5 font-display text-2xl font-bold tracking-wider transition-colors ${
                  hud.canJumpFromPlane
                    ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                    : 'bg-stone-600/80 text-stone-300'
                }`}
              >
                {hud.canJumpFromPlane ? 'PULAR (F)' : 'SOBREVOANDO...'}
              </button>
            </div>
          )}

          {/* Skydiving Overlay */}
          {hud.phase === 'skydiving' && (
            <div className="pointer-events-auto absolute bottom-12 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2.5">
              <div className="border border-white/20 bg-[#0c111a]/84 px-4 py-1.5 font-mono-tab text-xs">
                Altitude <strong className="text-amber-300">{hud.altitude}m</strong>
              </div>
              {!hud.parachuteOpen && (
                <button
                  data-hud-interactive="true"
                  onClick={() => engineRef.current?.toggleParachute()}
                  className="bg-amber-500 px-8 py-2.5 font-display text-xl font-bold tracking-wide text-stone-950 hover:bg-amber-400"
                >
                  ABRIR PARAQUEDAS (ESPAÇO)
                </button>
              )}
            </div>
          )}

          {/* Floating Damage Numbers (Iconic Free Fire white body / red-gold CAPA!) */}
          {hud.phase === 'playing' &&
            hud.floatingDamages.map((fd) => (
              <div
                key={fd.id}
                className={`pointer-events-none fixed font-display font-bold leading-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)] ${
                  fd.headshot ? 'text-2xl sm:text-3xl text-red-500' : 'text-lg sm:text-xl text-white'
                }`}
                style={{
                  left: `${fd.x}%`,
                  top: `${fd.y}%`,
                  transform: 'translate(-50%, -50%)',
                  opacity: Math.max(0, 1 - fd.age / 0.85),
                }}
              >
                {fd.amount}
              </div>
            ))}

          {/* Iconic Free Fire Circular Segmented Reticle + Hitmarker */}
          {hud.phase === 'playing' && !(hud.ads && hud.hasScopeOverlay) && !hud.weaponChestOpen && !hud.backpackOpen && (() => {
            const locked = hud.targetLocked;
            const ringR = locked ? 11.5 : Math.min(24, Math.max(12.5, 11.5 + crosshairGap * 0.48));
            const color = locked ? '#ff2424' : '#ffffff';
            const strokeW = locked ? 2.2 : 1.75;
            // 4 crisp curved Free Fire arc segments spanning ~52° each with clean gaps
            const arc = (startDeg: number, endDeg: number) => {
              const s = (startDeg * Math.PI) / 180;
              const e = (endDeg * Math.PI) / 180;
              const x1 = 36 + ringR * Math.cos(s);
              const y1 = 36 + ringR * Math.sin(s);
              const x2 = 36 + ringR * Math.cos(e);
              const y2 = 36 + ringR * Math.sin(e);
              return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${ringR.toFixed(2)} ${ringR.toFixed(2)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
            };
            const arcs = [
              arc(-116, -64), // top
              arc(-26, 26),   // right
              arc(64, 116),   // bottom
              arc(154, 206),  // left
            ];
            return (
              <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <svg viewBox="0 0 72 72" className="h-[72px] w-[72px] overflow-visible">
                  {/* Subtle dark outline for high contrast on sky & bright sand */}
                  {arcs.map((d, i) => (
                    <path
                      key={`bg-${i}`}
                      d={d}
                      fill="none"
                      stroke="rgba(0,0,0,0.68)"
                      strokeWidth={strokeW + 1.8}
                      strokeLinecap="round"
                    />
                  ))}
                  {arcs.map((d, i) => (
                    <path
                      key={`fg-${i}`}
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth={strokeW}
                      strokeLinecap="round"
                    />
                  ))}
                  {/* Center precision dot */}
                  <circle
                    cx="36"
                    cy="36"
                    r={locked ? 3.4 : 2.5}
                    fill="rgba(0,0,0,0.65)"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={locked ? 2.5 : 1.7}
                    fill={color}
                  />
                  {locked && (
                    <circle
                      cx="36"
                      cy="36"
                      r="5.5"
                      fill="none"
                      stroke="rgba(255,36,36,0.35)"
                      strokeWidth="1.2"
                    />
                  )}
                </svg>

                {hud.hitMarker !== 'none' && (
                  <div
                    className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${
                      hud.hitMarker === 'kill'
                        ? 'text-red-500 scale-125'
                        : hud.hitMarker === 'headshot'
                        ? 'text-red-400 scale-115'
                        : 'text-white'
                    }`}
                  >
                    <Crosshair className="h-6 w-6 rotate-45 stroke-[2.8]" />
                  </div>
                )}

                {hud.reloading && (
                  <div className="absolute left-1/2 top-[54px] h-1.5 w-16 -translate-x-1/2 bg-black/75 border border-white/15">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                    />
                  </div>
                )}

                {hud.healing && (
                  <div className="absolute left-1/2 top-[58px] -translate-x-1/2 border border-emerald-400/50 bg-[#0c111a]/88 px-3 py-1 text-center whitespace-nowrap">
                    <div className="text-[10px] font-semibold text-emerald-300">
                      Usando Kit Médico {Math.round(hud.healProgress * 100)}%
                    </div>
                    <div className="mt-1 h-1 w-24 bg-white/15">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${Math.round(hud.healProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {hud.eatingMushroom && (
                  <div className="absolute left-1/2 top-[58px] -translate-x-1/2 border border-orange-400/60 bg-[#0c111a]/90 px-3 py-1 text-center whitespace-nowrap">
                    <div className="text-[10px] font-semibold text-amber-300">
                      Comendo Cogumelo {Math.round(hud.eatProgress * 100)}%
                    </div>
                    <div className="mt-1 h-1.5 w-28 bg-white/15">
                      <div
                        className="h-full bg-orange-400"
                        style={{ width: `${Math.round(hud.eatProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Flashbang & Smoke Screen Overlays */}
          {hud.phase === 'playing' && hud.inSmoke > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-10 bg-slate-200"
              style={{ opacity: Math.min(0.84, hud.inSmoke) }}
            />
          )}
          {hud.phase === 'playing' && hud.flashBlind > 0.02 && (
            <div
              className="pointer-events-none fixed inset-0 z-40 bg-white"
              style={{ opacity: Math.min(0.95, hud.flashBlind) }}
            />
          )}

          {/* Directional damage indicator */}
          {hud.damageAngle !== null && hud.phase === 'playing' && (
            <div
              className="absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2"
              style={{
                transform: `translate(-50%, -50%) rotate(${-hud.damageAngle}rad)`,
              }}
            >
              <div className="mx-auto h-2 w-12 bg-red-500/85" />
            </div>
          )}

          {/* Bottom-Center: Authentic Free Fire HP / EP / Vest / Helmet / Medkit / Gloo / Grenades */}
          {hud.phase === 'playing' && (
            <div
              className={`pointer-events-auto absolute left-1/2 z-30 -translate-x-1/2 flex items-end gap-2 ${
                touchHud ? 'bottom-3' : 'bottom-4'
              }`}
            >
              {!touchHud && (
                <>
                  <button
                    data-hud-interactive="true"
                    onClick={() => engineRef.current?.useMedkit()}
                    className="flex h-11 items-center gap-1.5 border border-emerald-400/40 bg-[#0c111a]/86 px-2.5 text-xs text-emerald-300 hover:bg-[#15202e]"
                    title="Kit Médico (H)"
                  >
                    <HeartPulse className="h-4 w-4" />
                    <span className="font-mono-tab font-bold text-white">{hud.medkits}</span>
                  </button>
                  <button
                    data-hud-interactive="true"
                    onClick={() => engineRef.current?.deployGlooWall()}
                    className={`flex h-11 items-center gap-1.5 border px-2.5 text-xs ${
                      hud.glooEquipped
                        ? 'border-sky-300 bg-sky-500/35 text-white ring-1 ring-sky-300/70'
                        : 'border-sky-400/40 bg-[#0c111a]/86 text-sky-300 hover:bg-[#15202e]'
                    }`}
                    title={hud.glooEquipped ? 'Clique/G para colocar · R para guardar' : 'Pegar Parede de Gel (G)'}
                  >
                    <Shield className="h-4 w-4" />
                    <span className="font-mono-tab font-bold text-white">{hud.glooWalls}</span>
                  </button>
                  {(() => {
                    const skinSpec = SKINS[hud.skin];
                    const ready = !hud.skillActive && hud.skillCooldown <= 0;
                    return (
                      <button
                        data-hud-interactive="true"
                        onClick={() => engineRef.current?.activateSkill()}
                        className={`flex h-11 items-center gap-1.5 border px-2.5 text-xs transition-colors ${
                          hud.skillActive ? 'ring-1 ring-white/50' : ''
                        }`}
                        style={{
                          borderColor: ready || hud.skillActive ? skinSpec.abilityColor : 'rgba(255,255,255,0.2)',
                          backgroundColor: hud.skillActive ? `${skinSpec.abilityColor}30` : 'rgba(12,17,26,0.88)',
                          color: ready || hud.skillActive ? skinSpec.abilityColor : '#9ca3af',
                        }}
                        title={`${skinSpec.abilityName} (X)`}
                      >
                        <Sparkles className="h-4 w-4" />
                        <span className="font-mono-tab font-bold text-white">
                          {hud.skillActive
                            ? `${hud.skillRemaining}s`
                            : hud.skillCooldown > 0
                            ? `${hud.skillCooldown}s`
                            : 'X'}
                        </span>
                      </button>
                    );
                  })()}
                  {GRENADE_META.map((gm) => {
                    const count = hud.grenades[gm.id];
                    const active = hud.selectedGrenade === gm.id;
                    const aiming = hud.aimingGrenade === gm.id;
                    return (
                      <button
                        key={gm.id}
                        type="button"
                        data-hud-interactive="true"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (count <= 0) {
                            engineRef.current?.startAimGrenade(gm.id);
                            return;
                          }
                          e.currentTarget.setPointerCapture(e.pointerId);
                          grenadeDragRef.current = {
                            type: gm.id,
                            pointerId: e.pointerId,
                            lastX: e.clientX,
                            lastY: e.clientY,
                          };
                          engineRef.current?.startAimGrenade(gm.id);
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          if (grenadeDragRef.current?.pointerId === e.pointerId) {
                            const gType = grenadeDragRef.current.type;
                            grenadeDragRef.current = null;
                            engineRef.current?.releaseAimGrenade(gType);
                          }
                        }}
                        onPointerCancel={() => {
                          if (grenadeDragRef.current) {
                            grenadeDragRef.current = null;
                            engineRef.current?.cancelAimGrenade();
                          }
                        }}
                        className={`flex h-11 touch-none items-center gap-1 border px-2 text-xs hover:bg-[#15202e] ${
                          aiming
                            ? 'border-white bg-amber-500/35 text-white ring-1 ring-amber-300'
                            : active
                            ? `${gm.color} bg-[#182235]`
                            : 'border-white/20 bg-[#0c111a]/86 text-stone-300'
                        }`}
                        title={`${gm.label} (segure T ou botão para mirar, solte para lançar / Y troca)`}
                      >
                        {gm.id === 'smoke' ? (
                          <CloudFog className="h-3.5 w-3.5" />
                        ) : gm.id === 'frag' ? (
                          <Bomb className="h-3.5 w-3.5" />
                        ) : (
                          <Sun className="h-3.5 w-3.5" />
                        )}
                        <span className="font-mono-tab font-bold text-white">{count}</span>
                      </button>
                    );
                  })}
                </>
              )}

              <div className="flex flex-col items-center gap-1">
                {hud.aimingGrenade && (
                  <div className="flex items-center gap-1.5 border border-amber-400/70 bg-[#0c111a]/94 px-2 py-1 text-[10px] font-bold text-amber-200">
                    <span>Solte p/ lançar</span>
                    <button
                      type="button"
                      data-hud-interactive="true"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        grenadeDragRef.current = null;
                        engineRef.current?.cancelAimGrenade();
                      }}
                      className="border border-red-400/60 bg-red-500/25 px-1.5 py-0.5 text-[10px] font-bold text-red-200"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
                {touchHud && (
                  <div className="flex items-center gap-1.5">
                    {GRENADE_META.map((gm) => {
                      const count = hud.grenades[gm.id];
                      const active = hud.selectedGrenade === gm.id;
                      const aiming = hud.aimingGrenade === gm.id;
                      return (
                        <button
                          key={gm.id}
                          type="button"
                          data-hud-interactive="true"
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (count <= 0) {
                              engineRef.current?.startAimGrenade(gm.id);
                              return;
                            }
                            e.currentTarget.setPointerCapture(e.pointerId);
                            grenadeDragRef.current = {
                              type: gm.id,
                              pointerId: e.pointerId,
                              lastX: e.clientX,
                              lastY: e.clientY,
                            };
                            engineRef.current?.startAimGrenade(gm.id);
                          }}
                          onPointerMove={(e) => {
                            if (!grenadeDragRef.current || grenadeDragRef.current.pointerId !== e.pointerId) return;
                            e.stopPropagation();
                            const dx = e.clientX - grenadeDragRef.current.lastX;
                            const dy = e.clientY - grenadeDragRef.current.lastY;
                            grenadeDragRef.current.lastX = e.clientX;
                            grenadeDragRef.current.lastY = e.clientY;
                            engineRef.current?.addLookDelta(dx * 1.15, dy * 1.15);
                          }}
                          onPointerUp={(e) => {
                            e.stopPropagation();
                            if (grenadeDragRef.current?.pointerId === e.pointerId) {
                              const gType = grenadeDragRef.current.type;
                              grenadeDragRef.current = null;
                              engineRef.current?.releaseAimGrenade(gType);
                            }
                          }}
                          onPointerCancel={() => {
                            if (grenadeDragRef.current) {
                              grenadeDragRef.current = null;
                              engineRef.current?.cancelAimGrenade();
                            }
                          }}
                          className={`flex h-9 touch-none select-none items-center gap-1 border px-2.5 text-[11px] font-bold active:scale-95 ${
                            aiming
                              ? 'border-white bg-amber-500/40 text-white ring-1 ring-amber-300'
                              : active
                              ? `${gm.color} bg-[#182235]/95`
                              : 'border-white/25 bg-[#0c111a]/90 text-stone-200'
                          }`}
                        >
                          {gm.id === 'smoke' ? (
                            <CloudFog className="h-3.5 w-3.5" />
                          ) : gm.id === 'frag' ? (
                            <Bomb className="h-3.5 w-3.5" />
                          ) : (
                            <Sun className="h-3.5 w-3.5" />
                          )}
                          <span>{gm.short}</span>
                          <span className="font-mono-tab text-white">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              <div className={`border border-white/20 bg-[#0c111a]/86 px-3 py-2 ${touchHud ? 'w-48' : 'w-60'}`}>
                {/* EP orange bar (mushrooms!) */}
                <div className="mb-1 flex items-center gap-1.5">
                  <span className="text-[9px] font-bold text-amber-400">EP</span>
                  <div className="h-1 flex-1 bg-white/15">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.max(0, (hud.ep / hud.maxEp) * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono-tab text-[9px] text-amber-200">{hud.ep}</span>
                </div>
                {/* HP main white/red bar */}
                <div className="flex items-center justify-between text-[11px] font-mono-tab mb-1">
                  <span className="text-stone-300">
                    Colete {hud.vestLevel > 0 ? `Nv.${hud.vestLevel}` : '—'} · Cap.{' '}
                    {hud.helmetLevel > 0 ? `Nv.${hud.helmetLevel}` : '—'}
                  </span>
                  <span className={`font-bold ${hud.hp <= 60 ? 'text-red-400' : 'text-white'}`}>
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-white/15">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.hp <= 60 ? 'bg-red-500' : 'bg-stone-100'
                    }`}
                    style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
              </div>
            </div>
          )}

          {/* Free Fire-style Weapon Switcher (top-right on mobile, bottom-right on desktop) */}
          {hud.phase === 'playing' && (
            <BRWeaponSwitcher
              hud={hud}
              touchHud={touchHud}
              onSwitchSlot={(idx) => engineRef.current?.switchSlot(idx)}
              onReload={() => engineRef.current?.reload()}
              onOpenBackpack={() => engineRef.current?.openBackpack()}
            />
          )}

          {/* Touch Controls Layer (active during skydiving and playing!) */}
          {(hud.phase === 'playing' || hud.phase === 'skydiving') && touchHud && !hud.backpackOpen && !hud.weaponChestOpen && (
            <BRMobileControls engineRef={engineRef} hud={hud} layout={hudLayout} />
          )}
        </div>
      )}

      {/* Top-level Nearby Loot / Eat Mushroom / Open Weapon Chest Button — outside inMatch stacking context so nothing can intercept taps */}
      {hud.phase === 'playing' && hud.nearbyLoot && hudLayout.pickup.visible && !mapExpanded && !hudEditorOpen && !hud.weaponChestOpen && !hud.backpackOpen && (
        <div className="pointer-events-none fixed inset-0 z-30">
          <button
            type="button"
            data-hud-interactive="true"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerPickup();
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              triggerPickup();
            }}
            onClick={(e) => {
              e.stopPropagation();
              triggerPickup();
            }}
            className={`pointer-events-auto absolute flex max-w-[196px] touch-none select-none items-center gap-2 border-2 px-3.5 py-2.5 text-left shadow-xl active:scale-95 ${
              hud.nearbyLoot.type === 'mushroom'
                ? 'border-orange-400 bg-orange-950/94 text-amber-100 hover:bg-orange-900'
                : hud.nearbyLoot.type === 'chest'
                ? 'border-sky-400 bg-[#0b1f33]/95 text-sky-100 hover:bg-[#102c47]'
                : 'border-amber-400 bg-[#0d1422]/94 text-white hover:bg-[#162135]'
            }`}
            style={{
              left: `${hudLayout.pickup.x}%`,
              top: `${hudLayout.pickup.y}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.pickup.scale})`,
              opacity: hudLayout.pickup.opacity,
            }}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center border ${
                hud.nearbyLoot.type === 'mushroom'
                  ? 'border-orange-400/70 bg-orange-500/25 text-orange-300'
                  : hud.nearbyLoot.type === 'chest'
                  ? 'border-sky-400/70 bg-sky-500/25 text-sky-300'
                  : 'border-amber-400/60 bg-amber-500/20 text-amber-300'
              }`}
            >
              <Package className="h-4 w-4" />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span
                className={`text-xs font-bold whitespace-nowrap ${
                  hud.nearbyLoot.type === 'mushroom'
                    ? 'text-orange-300'
                    : hud.nearbyLoot.type === 'chest'
                    ? 'text-sky-300'
                    : 'text-amber-300'
                }`}
              >
                {hud.nearbyLoot.type === 'mushroom'
                  ? 'COMER'
                  : hud.nearbyLoot.type === 'chest'
                  ? 'ABRIR (E)'
                  : hud.nearbyLoot.type === 'weapon'
                  ? 'TROCAR (E)'
                  : 'PEGAR (E)'}
              </span>
              <span className="truncate text-[11px] font-medium text-stone-100">{hud.nearbyLoot.label}</span>
            </span>
          </button>
        </div>
      )}

      {/* Training Mode Weapon Chest Modal */}
      {hud.phase === 'playing' && hud.trainingMode && hud.weaponChestOpen && (
        <BRWeaponChestModal
          activeWeaponId={hud.activeWeaponId}
          onSelectWeapon={(id) => engineRef.current?.equipFromChest(id)}
          onRefillSupplies={() => engineRef.current?.refillTrainingSupplies()}
          onClose={() => engineRef.current?.closeWeaponChest()}
        />
      )}

      {/* Backpack Modal (Swap weapons between slots, drop weapons, view ammo & supplies) */}
      {hud.phase === 'playing' && hud.backpackOpen && (
        <BRBackpackModal
          hud={hud}
          onSwapSlots={(fromIdx, toIdx) => engineRef.current?.swapWeaponSlots(fromIdx, toIdx)}
          onEquipSlot={(idx) => engineRef.current?.switchSlot(idx)}
          onDropSlot={(idx) => engineRef.current?.dropWeaponSlot(idx)}
          onUseMedkit={() => engineRef.current?.useMedkit()}
          onOpenChest={hud.trainingMode ? () => engineRef.current?.openWeaponChest() : undefined}
          onClose={() => engineRef.current?.closeBackpack()}
        />
      )}

      {/* Android Portrait Orientation Hint */}
      {touchHud && isPortrait && !dismissRotate && !hudEditorOpen && inMatch && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#090d14]/94 p-6 text-center">
          <Smartphone className="mb-3 h-12 w-12 rotate-90 text-amber-400" />
          <h2 className="font-display text-3xl font-bold text-white">Gire o Celular</h2>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-stone-300">
            Para jogar no Android com o seu HUD personalizado, deixe a tela na horizontal.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              onClick={() => engineRef.current?.toggleFullscreen()}
              className="bg-amber-500 px-5 py-2.5 text-xs font-bold text-stone-950"
            >
              Tela Cheia Horizontal
            </button>
            <button
              onClick={() => setDismissRotate(true)}
              className="border border-white/25 px-4 py-2.5 text-xs text-stone-200"
            >
              Continuar Assim
            </button>
          </div>
        </div>
      )}

      {/* Custom Android HUD Drag-and-Drop Editor */}
      {hudEditorOpen && (
        <BRHudEditor
          initialLayout={hudLayout}
          onSave={handleSaveHud}
          onCancel={() => setHudEditorOpen(false)}
        />
      )}

      {/* Expanded Full-Map Modal (M or tap minimap) */}
      {mapExpanded && inMatch && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4"
          onClick={() => setMapExpanded(false)}
        >
          <div className="relative flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex w-full items-center justify-between text-xs text-stone-200">
              <span className="font-display text-lg font-bold tracking-wide text-amber-400">
                Mapa de Bermuda
              </span>
              <button
                onClick={() => setMapExpanded(false)}
                className="flex h-8 w-8 items-center justify-center border border-white/20 bg-[#0c111a] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <BRMinimap
              hud={hud}
              size={Math.min(460, Math.min(window.innerWidth - 40, window.innerHeight - 120))}
              expanded
            />
          </div>
        </div>
      )}

      {/* ================= PAUSE MENU ================= */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/84 p-2 sm:p-4">
          <div className="max-h-[94dvh] w-full max-w-md overflow-y-auto border border-white/15 bg-[#121926] p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Pausado</h2>
              <p className="text-[11px] text-stone-300 font-mono-tab">
                Vivos {hud.aliveCount} · Abates {hud.kills} · Dano {hud.damageDealt}
              </p>
            </div>

            <div className="mt-3 space-y-2 border-y border-white/10 py-3 text-xs">
              <div>
                <div className="mb-1 text-stone-300">Gráficos</div>
                <div className="grid grid-cols-3 gap-1 border border-white/15 bg-black/40 p-0.5">
                  {GRAPHICS_OPTS.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => engineRef.current?.setGraphicsQuality(g.id)}
                      className={`py-1.5 text-[11px] font-semibold transition-colors ${
                        hud.graphicsQuality === g.id ? 'bg-sky-400 text-stone-950' : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-emerald-300 font-semibold">Assistência de mira</div>
                <div className="grid grid-cols-3 gap-1 border border-emerald-400/35 bg-black/40 p-0.5">
                  {AIM_ASSIST_OPTS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => engineRef.current?.setAimAssistMode(a.id)}
                      className={`py-1.5 text-[11px] font-semibold transition-colors ${
                        hud.aimAssistMode === a.id
                          ? a.id === 'off'
                            ? 'bg-stone-200 text-stone-950'
                            : 'bg-emerald-400 text-stone-950'
                          : 'text-stone-300 hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => engineRef.current?.toggleAutoLoot()}
                  className={`flex items-center justify-between border px-2.5 py-1.5 text-[11px] font-medium ${
                    hud.autoLoot ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-white/20 text-stone-300'
                  }`}
                >
                  <span>Saque Auto</span>
                  <span className="font-bold">{hud.autoLoot ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleTouchControls()}
                  className={`flex items-center justify-between border px-2.5 py-1.5 text-[11px] font-medium ${
                    hud.touchControlsEnabled
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/20 text-stone-300'
                  }`}
                >
                  <span>Toque</span>
                  <span className="font-bold">{hud.touchControlsEnabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>
              {hud.touchControlsEnabled && (
                <div className="flex items-center justify-between">
                  <span className="text-stone-300">Tiro Auto na Mira</span>
                  <button
                    onClick={() => engineRef.current?.setAutoFire(!hud.autoFire)}
                    className={`border px-3 py-1 text-[11px] font-medium ${
                      hud.autoFire
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/20 text-stone-300'
                    }`}
                  >
                    {hud.autoFire ? 'ON' : 'OFF'}
                  </button>
                </div>
              )}
              <div>
                <div className="mb-1 flex items-center justify-between text-stone-300">
                  <span>Sensibilidade</span>
                  <span className="font-mono-tab text-amber-300">
                    {Math.round(hud.touchSensitivity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={hud.touchSensitivity}
                  onChange={(e) => engineRef.current?.setTouchSensitivity(parseFloat(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="flex w-full items-center justify-center gap-2 bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Continuar
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setHudEditorOpen(true)}
                  className="flex items-center justify-center gap-1.5 border border-amber-400/50 bg-amber-500/15 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Configurar HUD
                </button>
                <button
                  onClick={() => engineRef.current?.returnToLobby()}
                  className="flex items-center justify-center gap-1.5 border border-white/20 py-2 text-xs font-medium text-stone-200 hover:bg-white/5"
                >
                  Voltar ao Lobby
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= BOOYAH! / ELIMINATED SCREEN ================= */}
      {(hud.phase === 'victory' || hud.phase === 'eliminated') && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/86 p-2 sm:p-4">
          <div className="max-h-[94dvh] w-full max-w-xl overflow-y-auto border border-white/20 bg-[#121926] p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[1.05fr_1fr] sm:items-center sm:gap-5">
              {/* Left: Title + XP */}
              <div className="text-center">
                {hud.phase === 'victory' ? (
                  <>
                    <Trophy className="mx-auto mb-1 h-9 w-9 sm:h-11 sm:w-11 text-amber-400" />
                    <h2 className="font-display text-4xl sm:text-5xl font-bold leading-none tracking-wider text-amber-400">
                      BOOYAH!
                    </h2>
                    <p className="mt-1 text-[11px] text-stone-300">
                      Posição #1 de {hud.totalSurvivors} · Sobrevivência {formatTime(hud.survivalTime)}
                    </p>
                  </>
                ) : (
                  <>
                    <Skull className="mx-auto mb-1 h-9 w-9 text-red-400" />
                    <h2 className="font-display text-3xl sm:text-4xl font-bold leading-none tracking-wide text-white">
                      Eliminado #{hud.placement}
                    </h2>
                    <p className="mt-1 text-[11px] text-stone-300">
                      Posição #{hud.placement} de {hud.totalSurvivors} · Sobrevivência {formatTime(hud.survivalTime)}
                    </p>
                  </>
                )}

                {/* Match XP & Level Progress Bar */}
                {(() => {
                  const needXp = xpForLevel(hud.stats.level);
                  const pct = Math.min(100, Math.round((hud.stats.xp / needXp) * 100));
                  const rank = rankForLevel(hud.stats.level);
                  return (
                    <div className="mt-3 border border-white/10 bg-black/40 px-3 py-2 text-left">
                      <div className="flex items-center justify-between text-[11px] font-mono-tab">
                        <span className="font-bold" style={{ color: rank.color }}>
                          Nível {hud.stats.level} · {rank.label}
                        </span>
                        <span className="text-amber-300">+{hud.xpEarned} XP</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full bg-white/15">
                        <div
                          className="h-full bg-amber-400 transition-[width]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-stone-400 font-mono-tab">
                        <span>
                          {hud.stats.xp}/{needXp} XP
                        </span>
                        {hud.levelUps > 0 && (
                          <span className="font-bold text-emerald-300">
                            Subiu +{hud.levelUps} {hud.levelUps > 1 ? 'níveis' : 'nível'}!
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right: Stats + Always-Visible Action Buttons */}
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2.5 border border-white/10 bg-black/25 p-3 text-center font-mono-tab">
                  <div>
                    <div className="text-[10px] text-stone-400">Abates</div>
                    <div className="text-xl sm:text-2xl font-bold text-amber-400">{hud.kills}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-stone-400">Dano Causado</div>
                    <div className="text-xl sm:text-2xl font-bold text-white">{hud.damageDealt}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-stone-400">Capas</div>
                    <div className="text-lg sm:text-xl font-bold text-red-400">{hud.headshots}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-stone-400">Moedas Ganhas</div>
                    <div className="text-lg sm:text-xl font-bold text-emerald-300">
                      +{hud.coinsEarned}
                      {hud.levelBonusCoins > 0 && (
                        <span className="block text-[9px] leading-tight text-amber-300">
                          (+{hud.levelBonusCoins} nív.)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.startMatch()}
                    className="flex w-full items-center justify-center gap-2 bg-amber-500 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400 active:scale-95"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Jogar Novamente
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.returnToLobby()}
                    className="w-full border border-white/25 bg-white/5 py-2.5 text-xs font-semibold text-stone-100 hover:bg-white/10 active:scale-95"
                  >
                    Voltar ao Lobby
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

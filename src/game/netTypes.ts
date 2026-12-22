import type { Difficulty, MatchMode, SkinId, Stance, WeaponId } from './brTypes';

export const SQUAD_COLORS = ['#38bdf8', '#22c55e', '#f59e0b', '#c084fc'] as const;

export interface SquadMemberState {
  id: string;
  name: string;
  skin: SkinId;
  slot: number; // 0..3
  isLeader: boolean;
  ready: boolean;
  connected: boolean;
  inMatch: boolean;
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
  yaw: number;
  stance: Stance;
  weaponId: WeaponId;
  speed: number;
  aiming: boolean;
}

export interface SquadRoomSummary {
  code: string;
  leaderName: string;
  memberCount: number;
  maxMembers: number;
  mode: MatchMode;
  difficulty: Difficulty;
  status: 'lobby' | 'playing';
}

export interface SharedMatchSeed {
  matchId: string;
  seed: number;
  mode: MatchMode;
  difficulty: Difficulty;
  planeStartX: number;
  planeStartZ: number;
  planeEndX: number;
  planeEndZ: number;
  zoneTargetX: number;
  zoneTargetZ: number;
  totalSurvivors: number;
  botCount: number;
  startedAt: number;
}

export interface SquadRoomState {
  code: string;
  isPublic: boolean;
  mode: MatchMode;
  difficulty: Difficulty;
  status: 'lobby' | 'playing';
  members: SquadMemberState[];
  match: SharedMatchSeed | null;
}

export interface SquadChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  slot: number;
  text: string;
  ts: number;
}

export interface RemotePeerSnapshot {
  id: string;
  name: string;
  skin: SkinId;
  slot: number;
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
  yaw: number;
  stance: Stance;
  weaponId: WeaponId;
  speed: number;
  aiming: boolean;
}

export type ClientMessage =
  | { type: 'squad:list' }
  | { type: 'squad:create'; name: string; skin: SkinId; mode: MatchMode; difficulty: Difficulty; isPublic: boolean }
  | { type: 'squad:join'; code: string; name: string; skin: SkinId }
  | { type: 'squad:leave' }
  | { type: 'squad:updateProfile'; name: string; skin: SkinId }
  | { type: 'squad:setReady'; ready: boolean }
  | { type: 'squad:setSettings'; mode: MatchMode; difficulty: Difficulty; isPublic: boolean }
  | { type: 'squad:startMatch' }
  | { type: 'squad:chat'; text: string }
  | { type: 'match:state'; state: Partial<RemotePeerSnapshot> }
  | { type: 'match:shot'; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
  | { type: 'match:gloo'; id: string; x: number; y: number; z: number; yaw: number }
  | { type: 'match:glooDmg'; id: string; dmg: number }
  | { type: 'match:botKill'; botIndex: number; killerName: string; weaponName: string; headshot: boolean }
  | { type: 'match:ping'; x: number; z: number; kind: 'enemy' | 'loot' | 'move' }
  | { type: 'match:returnLobby' };

export type ServerMessage =
  | { type: 'welcome'; playerId: string }
  | { type: 'squad:list'; rooms: SquadRoomSummary[] }
  | { type: 'squad:state'; room: SquadRoomState | null }
  | { type: 'squad:error'; message: string }
  | { type: 'squad:chat'; message: SquadChatMessage }
  | { type: 'match:start'; match: SharedMatchSeed; members: SquadMemberState[] }
  | { type: 'match:peerState'; peer: Partial<RemotePeerSnapshot> & { id: string } }
  | { type: 'match:shot'; senderId: string; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
  | { type: 'match:gloo'; senderId: string; id: string; x: number; y: number; z: number; yaw: number }
  | { type: 'match:glooDmg'; senderId: string; id: string; dmg: number }
  | { type: 'match:botKill'; senderId: string; botIndex: number; killerName: string; weaponName: string; headshot: boolean }
  | { type: 'match:ping'; senderId: string; senderName: string; slot: number; x: number; z: number; kind: 'enemy' | 'loot' | 'move' }
  | { type: 'match:booyah'; winnerNames: string[] };

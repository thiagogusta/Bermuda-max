import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import type { Difficulty, MatchMode, SkinId, Stance, WeaponId } from './src/game/brTypes';
import type {
  ClientMessage,
  ServerMessage,
  SharedMatchSeed,
  SquadChatMessage,
  SquadMemberState,
  SquadRoomState,
  SquadRoomSummary,
} from './src/game/netTypes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_SQUAD_SIZE = 4;

const VALID_SKINS = new Set<SkinId>([
  'fogo',
  'operador',
  'sombra',
  'tropical',
  'ouro',
  'carmesim',
  'gelo',
  'neon',
]);
const VALID_MODES = new Set<MatchMode>(['classic', 'blitz']);
const VALID_DIFFS = new Set<Difficulty>(['facil', 'medio', 'mestre']);
const VALID_STANCES = new Set<Stance>(['stand', 'crouch', 'prone']);
const VALID_WEAPONS = new Set<WeaponId>([
  'ak47',
  'm4a1',
  'scar',
  'xm8',
  'mp40',
  'ump',
  'm1887',
  'm1014',
  'awm',
  'desert',
  'g18',
  'pan',
]);

interface ClientSocket extends WebSocket {
  playerId: string;
  roomCode: string | null;
  isAlive: boolean;
}

interface InternalRoom {
  code: string;
  isPublic: boolean;
  mode: MatchMode;
  difficulty: Difficulty;
  status: 'lobby' | 'playing';
  leaderId: string;
  members: Map<string, SquadMemberState>;
  clients: Map<string, ClientSocket>;
  match: SharedMatchSeed | null;
  killedBots: Set<number>;
  createdAt: number;
}

const rooms = new Map<string, InternalRoom>();
let playerSeq = 0;
let chatSeq = 0;

function sanitizeName(raw: unknown): string {
  const s = String(raw ?? '').replace(/[<>\n\r\t]/g, '').trim().slice(0, 16);
  return s || 'Jogador';
}

function sanitizeSkin(raw: unknown): SkinId {
  return VALID_SKINS.has(raw as SkinId) ? (raw as SkinId) : 'fogo';
}

function sanitizeMode(raw: unknown): MatchMode {
  return VALID_MODES.has(raw as MatchMode) ? (raw as MatchMode) : 'classic';
}

function sanitizeDiff(raw: unknown): Difficulty {
  return VALID_DIFFS.has(raw as Difficulty) ? (raw as Difficulty) : 'medio';
}

function clampNum(v: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `S${Math.floor(100 + Math.random() * 899)}`;
}

function firstFreeSlot(room: InternalRoom): number {
  const used = new Set(Array.from(room.members.values()).map((m) => m.slot));
  for (let s = 0; s < MAX_SQUAD_SIZE; s++) {
    if (!used.has(s)) return s;
  }
  return 0;
}

function send(ws: ClientSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function serializeRoom(room: InternalRoom): SquadRoomState {
  const members = Array.from(room.members.values()).sort((a, b) => a.slot - b.slot);
  return {
    code: room.code,
    isPublic: room.isPublic,
    mode: room.mode,
    difficulty: room.difficulty,
    status: room.status,
    members,
    match: room.match,
  };
}

function broadcastRoom(room: InternalRoom, msg: ServerMessage, excludeId?: string): void {
  const payload = JSON.stringify(msg);
  for (const [id, client] of room.clients.entries()) {
    if (excludeId && id === excludeId) continue;
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function broadcastRoomState(room: InternalRoom): void {
  broadcastRoom(room, { type: 'squad:state', room: serializeRoom(room) });
}

function listPublicRooms(): SquadRoomSummary[] {
  const out: SquadRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (!room.isPublic) continue;
    const leader = room.members.get(room.leaderId);
    out.push({
      code: room.code,
      leaderName: leader?.name ?? 'Líder',
      memberCount: room.members.size,
      maxMembers: MAX_SQUAD_SIZE,
      mode: room.mode,
      difficulty: room.difficulty,
      status: room.status,
    });
  }
  out.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'lobby' ? -1 : 1;
    return b.memberCount - a.memberCount;
  });
  return out.slice(0, 20);
}

function leaveCurrentRoom(ws: ClientSocket): void {
  const code = ws.roomCode;
  if (!code) return;
  ws.roomCode = null;
  const room = rooms.get(code);
  if (!room) return;

  room.clients.delete(ws.playerId);
  room.members.delete(ws.playerId);

  if (room.members.size === 0) {
    rooms.delete(code);
    return;
  }

  // Promote a new leader if the leader left
  if (room.leaderId === ws.playerId) {
    const next = Array.from(room.members.values()).sort((a, b) => a.slot - b.slot)[0];
    if (next) {
      room.leaderId = next.id;
      for (const m of room.members.values()) {
        m.isLeader = m.id === next.id;
        if (m.isLeader) m.ready = true;
      }
    }
  }

  broadcastRoomState(room);
}

function createSharedMatch(room: InternalRoom): SharedMatchSeed {
  const angle = Math.random() * Math.PI * 2;
  const offset = (Math.random() - 0.5) * 105;
  const nx = -Math.sin(angle);
  const nz = Math.cos(angle);
  const nextAngle = Math.random() * Math.PI * 2;
  const nextDist = 26 + Math.random() * 52;
  const totalSurvivors = room.mode === 'blitz' ? 16 : 30;
  const squadCount = room.members.size;
  const botCount = Math.max(4, totalSurvivors - squadCount);

  return {
    matchId: `${room.code}_${Date.now()}`,
    seed: Math.floor(Math.random() * 1_000_000),
    mode: room.mode,
    difficulty: room.difficulty,
    planeStartX: Math.cos(angle) * -265 + nx * offset,
    planeStartZ: Math.sin(angle) * -265 + nz * offset,
    planeEndX: Math.cos(angle) * 265 + nx * offset,
    planeEndZ: Math.sin(angle) * 265 + nz * offset,
    zoneTargetX: Math.cos(nextAngle) * nextDist,
    zoneTargetZ: Math.sin(nextAngle) * nextDist,
    totalSurvivors: botCount + squadCount,
    botCount,
    startedAt: Date.now(),
  };
}

function makeDefaultMember(
  id: string,
  name: string,
  skin: SkinId,
  slot: number,
  isLeader: boolean
): SquadMemberState {
  return {
    id,
    name,
    skin,
    slot,
    isLeader,
    ready: isLeader,
    connected: true,
    inMatch: false,
    alive: true,
    hp: 200,
    maxHp: 200,
    ep: 0,
    kills: 0,
    inPlane: true,
    skydiving: false,
    parachuting: false,
    x: 0,
    y: 168,
    z: 0,
    yaw: 0,
    stance: 'stand',
    weaponId: 'g18',
    speed: 0,
    aiming: false,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: listPublicRooms() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (rawWs) => {
    const ws = rawWs as ClientSocket;
    ws.playerId = `p_${++playerSeq}_${Math.random().toString(36).slice(2, 6)}`;
    ws.roomCode = null;
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    send(ws, { type: 'welcome', playerId: ws.playerId });

    ws.on('message', (data) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data)) as ClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'squad:list': {
          send(ws, { type: 'squad:list', rooms: listPublicRooms() });
          break;
        }
        case 'squad:create': {
          leaveCurrentRoom(ws);
          const code = generateRoomCode();
          const name = sanitizeName(msg.name);
          const skin = sanitizeSkin(msg.skin);
          const mode = sanitizeMode(msg.mode);
          const difficulty = sanitizeDiff(msg.difficulty);
          const isPublic = Boolean(msg.isPublic);

          const room: InternalRoom = {
            code,
            isPublic,
            mode,
            difficulty,
            status: 'lobby',
            leaderId: ws.playerId,
            members: new Map(),
            clients: new Map(),
            match: null,
            killedBots: new Set(),
            createdAt: Date.now(),
          };
          const member = makeDefaultMember(ws.playerId, name, skin, 0, true);
          room.members.set(ws.playerId, member);
          room.clients.set(ws.playerId, ws);
          rooms.set(code, room);
          ws.roomCode = code;
          broadcastRoomState(room);
          break;
        }
        case 'squad:join': {
          const code = String(msg.code ?? '').trim().toUpperCase().slice(0, 8);
          const room = rooms.get(code);
          if (!room) {
            send(ws, { type: 'squad:error', message: `Squad "${code}" não encontrado.` });
            return;
          }
          if (room.members.size >= MAX_SQUAD_SIZE && !room.members.has(ws.playerId)) {
            send(ws, { type: 'squad:error', message: 'Este squad já está cheio (4/4).' });
            return;
          }
          if (room.status === 'playing' && !room.members.has(ws.playerId)) {
            send(ws, { type: 'squad:error', message: 'Partida em andamento. Aguarde voltarem ao lobby.' });
            return;
          }

          if (ws.roomCode !== code) {
            leaveCurrentRoom(ws);
          }

          const slot = room.members.get(ws.playerId)?.slot ?? firstFreeSlot(room);
          const member = makeDefaultMember(
            ws.playerId,
            sanitizeName(msg.name),
            sanitizeSkin(msg.skin),
            slot,
            room.leaderId === ws.playerId
          );
          room.members.set(ws.playerId, member);
          room.clients.set(ws.playerId, ws);
          ws.roomCode = code;
          broadcastRoomState(room);
          break;
        }
        case 'squad:leave': {
          leaveCurrentRoom(ws);
          send(ws, { type: 'squad:state', room: null });
          break;
        }
        case 'squad:updateProfile': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room) return;
          const m = room.members.get(ws.playerId);
          if (!m) return;
          m.name = sanitizeName(msg.name);
          m.skin = sanitizeSkin(msg.skin);
          broadcastRoomState(room);
          break;
        }
        case 'squad:setReady': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room) return;
          const m = room.members.get(ws.playerId);
          if (!m) return;
          m.ready = m.isLeader ? true : Boolean(msg.ready);
          broadcastRoomState(room);
          break;
        }
        case 'squad:setSettings': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.leaderId !== ws.playerId || room.status !== 'lobby') return;
          room.mode = sanitizeMode(msg.mode);
          room.difficulty = sanitizeDiff(msg.difficulty);
          room.isPublic = Boolean(msg.isPublic);
          broadcastRoomState(room);
          break;
        }
        case 'squad:chat': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room) return;
          const m = room.members.get(ws.playerId);
          if (!m) return;
          const text = String(msg.text ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, 100);
          if (!text) return;
          const chat: SquadChatMessage = {
            id: `c_${++chatSeq}`,
            senderId: ws.playerId,
            senderName: m.name,
            slot: m.slot,
            text,
            ts: Date.now(),
          };
          broadcastRoom(room, { type: 'squad:chat', message: chat });
          break;
        }
        case 'squad:startMatch': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.leaderId !== ws.playerId) return;
          const match = createSharedMatch(room);
          room.status = 'playing';
          room.match = match;
          room.killedBots.clear();
          for (const m of room.members.values()) {
            m.inMatch = true;
            m.alive = true;
            m.hp = 200;
            m.ep = 0;
            m.kills = 0;
            m.inPlane = true;
            m.skydiving = false;
            m.parachuting = false;
            m.x = match.planeStartX;
            m.y = 168;
            m.z = match.planeStartZ;
          }
          broadcastRoom(room, {
            type: 'match:start',
            match,
            members: Array.from(room.members.values()).sort((a, b) => a.slot - b.slot),
          });
          broadcastRoomState(room);
          break;
        }
        case 'match:state': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.status !== 'playing') return;
          const m = room.members.get(ws.playerId);
          if (!m || !msg.state) return;
          const st = msg.state;
          m.x = clampNum(st.x, -380, 380, m.x);
          m.y = clampNum(st.y, -10, 220, m.y);
          m.z = clampNum(st.z, -380, 380, m.z);
          m.yaw = clampNum(st.yaw, -100, 100, m.yaw);
          m.hp = clampNum(st.hp, 0, 200, m.hp);
          m.ep = clampNum(st.ep, 0, 200, m.ep);
          m.alive = Boolean(st.alive);
          m.inPlane = Boolean(st.inPlane);
          m.skydiving = Boolean(st.skydiving);
          m.parachuting = Boolean(st.parachuting);
          m.kills = clampNum(st.kills, 0, 100, m.kills);
          m.speed = clampNum(st.speed, 0, 45, 0);
          m.aiming = Boolean(st.aiming);
          if (st.stance && VALID_STANCES.has(st.stance)) m.stance = st.stance;
          if (st.weaponId && VALID_WEAPONS.has(st.weaponId)) m.weaponId = st.weaponId;
          broadcastRoom(
            room,
            {
              type: 'match:peerState',
              peer: {
                id: m.id,
                name: m.name,
                skin: m.skin,
                slot: m.slot,
                x: m.x,
                y: m.y,
                z: m.z,
                yaw: m.yaw,
                hp: m.hp,
                maxHp: m.maxHp,
                ep: m.ep,
                alive: m.alive,
                inPlane: m.inPlane,
                skydiving: m.skydiving,
                parachuting: m.parachuting,
                stance: m.stance,
                weaponId: m.weaponId,
                speed: m.speed,
                aiming: m.aiming,
                kills: m.kills,
              },
            },
            ws.playerId
          );
          break;
        }
        case 'match:shot': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.status !== 'playing') return;
          broadcastRoom(
            room,
            {
              type: 'match:shot',
              senderId: ws.playerId,
              x0: clampNum(msg.x0, -400, 400),
              y0: clampNum(msg.y0, -10, 220),
              z0: clampNum(msg.z0, -400, 400),
              x1: clampNum(msg.x1, -400, 400),
              y1: clampNum(msg.y1, -10, 220),
              z1: clampNum(msg.z1, -400, 400),
            },
            ws.playerId
          );
          break;
        }
        case 'match:gloo': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.status !== 'playing') return;
          const id = String(msg.id ?? '').slice(0, 40);
          if (!id) return;
          broadcastRoom(
            room,
            {
              type: 'match:gloo',
              senderId: ws.playerId,
              id,
              x: clampNum(msg.x, -360, 360),
              y: clampNum(msg.y, -10, 40),
              z: clampNum(msg.z, -360, 360),
              yaw: clampNum(msg.yaw, -20, 20),
            },
            ws.playerId
          );
          break;
        }
        case 'match:glooDmg': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.status !== 'playing') return;
          const id = String(msg.id ?? '').slice(0, 40);
          if (!id) return;
          broadcastRoom(
            room,
            {
              type: 'match:glooDmg',
              senderId: ws.playerId,
              id,
              dmg: clampNum(msg.dmg, 1, 500, 20),
            },
            ws.playerId
          );
          break;
        }
        case 'match:botKill': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.status !== 'playing' || !room.match) return;
          const idx = Math.floor(Number(msg.botIndex));
          if (!Number.isFinite(idx) || idx < 0 || idx >= room.match.botCount) return;
          if (room.killedBots.has(idx)) return; // idempotent guard!
          room.killedBots.add(idx);

          const m = room.members.get(ws.playerId);
          if (m) m.kills += 1;

          broadcastRoom(room, {
            type: 'match:botKill',
            senderId: ws.playerId,
            botIndex: idx,
            killerName: sanitizeName(msg.killerName),
            weaponName: String(msg.weaponName ?? 'Arma').slice(0, 20),
            headshot: Boolean(msg.headshot),
          });

          if (room.killedBots.size >= room.match.botCount) {
            const winners = Array.from(room.members.values()).map((mem) => mem.name);
            broadcastRoom(room, { type: 'match:booyah', winnerNames: winners });
            room.status = 'lobby';
            room.match = null;
            for (const mem of room.members.values()) {
              mem.inMatch = false;
              mem.ready = mem.isLeader;
            }
            broadcastRoomState(room);
          }
          break;
        }
        case 'match:ping': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room || room.status !== 'playing') return;
          const m = room.members.get(ws.playerId);
          if (!m) return;
          const kind = msg.kind === 'enemy' || msg.kind === 'loot' ? msg.kind : 'move';
          broadcastRoom(room, {
            type: 'match:ping',
            senderId: ws.playerId,
            senderName: m.name,
            slot: m.slot,
            x: clampNum(msg.x, -360, 360),
            z: clampNum(msg.z, -360, 360),
            kind,
          });
          break;
        }
        case 'match:returnLobby': {
          const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
          if (!room) return;
          const m = room.members.get(ws.playerId);
          if (m) {
            m.inMatch = false;
            m.alive = true;
            m.ready = m.isLeader;
          }
          const anyPlaying = Array.from(room.members.values()).some((mem) => mem.inMatch);
          if (!anyPlaying) {
            room.status = 'lobby';
            room.match = null;
          }
          broadcastRoomState(room);
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });
  });

  // Keep-alive heartbeat so Android Chrome WebSockets don't drop silently
  const heartbeat = setInterval(() => {
    for (const raw of wss.clients) {
      const c = raw as ClientSocket;
      if (!c.isAlive) {
        c.terminate();
        continue;
      }
      c.isAlive = false;
      c.ping();
    }
  }, 25000);
  wss.on('close', () => clearInterval(heartbeat));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Vite 8 still injects /@vite/client and invokes transport.connect even when hmr/ws are false.
    // Serve /@vite/client with the HMR socket connect call disabled while keeping /ws squad multiplayer intact.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          'transport.connect = async () => {}; transport.send = async () => {}; transport.disconnect = async () => {}; transport.invoke = async () => undefined;'
        );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    // Clean up any previously registered dev service worker from earlier sessions
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.registration.unregister().then(() => self.clients.matchAll()).then((clients) => {
      clients.forEach((client) => client.navigate(client.url));
    })
  );
});`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BERMUDA MAX online server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BERMUDA MAX server:', err);
  process.exit(1);
});

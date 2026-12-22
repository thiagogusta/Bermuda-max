import type { Difficulty, MatchMode, SkinId } from './brTypes';
import type {
  ClientMessage,
  RemotePeerSnapshot,
  ServerMessage,
  SharedMatchSeed,
  SquadChatMessage,
  SquadMemberState,
  SquadRoomState,
  SquadRoomSummary,
} from './netTypes';

const NICK_KEY = 'bermuda_max_nick_v1';

export function loadSavedNick(): string {
  try {
    const raw = localStorage.getItem(NICK_KEY)?.trim();
    if (raw && raw.length >= 2) return raw.slice(0, 16);
  } catch {
    // ignore storage errors
  }
  const num = 100 + Math.floor(Math.random() * 899);
  return `Player${num}`;
}

export function saveNick(nick: string): string {
  const clean = nick.trim().replace(/\s+/g, ' ').slice(0, 16);
  if (clean.length >= 2) {
    try {
      localStorage.setItem(NICK_KEY, clean);
    } catch {
      // ignore storage errors
    }
  }
  return clean;
}

export interface SquadNetCallbacks {
  onStatusChange?: (connected: boolean, playerId: string | null) => void;
  onRoomChange?: (room: SquadRoomState | null) => void;
  onRoomList?: (rooms: SquadRoomSummary[]) => void;
  onChat?: (msg: SquadChatMessage) => void;
  onError?: (message: string) => void;
  onMatchStart?: (match: SharedMatchSeed, members: SquadMemberState[]) => void;
  onPeerState?: (peer: Partial<RemotePeerSnapshot> & { id: string }) => void;
  onShot?: (senderId: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => void;
  onGloo?: (senderId: string, id: string, x: number, y: number, z: number, yaw: number) => void;
  onGlooDmg?: (senderId: string, id: string, dmg: number) => void;
  onBotKill?: (senderId: string, botIndex: number, killerName: string, weaponName: string, headshot: boolean) => void;
  onPing?: (senderId: string, senderName: string, slot: number, x: number, z: number, kind: 'enemy' | 'loot' | 'move') => void;
  onBooyah?: (winnerNames: string[]) => void;
}

export class SquadNetClient {
  private ws: WebSocket | null = null;
  private callbacks: SquadNetCallbacks = {};
  private reconnectTimer: number | null = null;
  private reconnectDelay = 1000;
  private manuallyClosed = false;
  private lastProfile: { name: string; skin: SkinId } = { name: loadSavedNick(), skin: 'fogo' };
  private pendingJoinCode: string | null = null;
  private lastRoomCode: string | null = null;

  public connected = false;
  public playerId: string | null = null;
  public room: SquadRoomState | null = null;
  public publicRooms: SquadRoomSummary[] = [];

  public setCallbacks(cb: SquadNetCallbacks): void {
    this.callbacks = cb;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manuallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.connected = true;
      this.reconnectDelay = 1000;
      this.callbacks.onStatusChange?.(true, this.playerId);

      // Auto-rejoin pending invite or last active room on reconnect
      const rejoinCode = this.pendingJoinCode || this.lastRoomCode;
      if (rejoinCode) {
        this.pendingJoinCode = null;
        this.send({
          type: 'squad:join',
          code: rejoinCode,
          name: this.lastProfile.name,
          skin: this.lastProfile.skin,
        });
      }
      this.requestRoomList();
    };

    socket.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data) as ServerMessage;
      } catch {
        return;
      }
      this.handleMessage(msg);
    };

    socket.onclose = () => {
      const wasConnected = this.connected;
      this.connected = false;
      this.ws = null;
      if (wasConnected) {
        this.callbacks.onStatusChange?.(false, this.playerId);
      }
      if (!this.manuallyClosed) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // onclose handles cleanup & reconnect
    };
  }

  public disconnect(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connected = false;
  }

  private scheduleReconnect(): void {
    if (this.manuallyClosed || this.reconnectTimer !== null) return;
    const wait = this.reconnectDelay;
    this.reconnectDelay = Math.min(8000, this.reconnectDelay * 2);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, wait);
  }

  private send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  private handleMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'welcome':
        this.playerId = msg.playerId;
        this.callbacks.onStatusChange?.(true, this.playerId);
        break;
      case 'squad:list':
        this.publicRooms = msg.rooms;
        this.callbacks.onRoomList?.(msg.rooms);
        break;
      case 'squad:state':
        this.room = msg.room;
        this.lastRoomCode = msg.room ? msg.room.code : null;
        this.callbacks.onRoomChange?.(msg.room);
        break;
      case 'squad:error':
        this.callbacks.onError?.(msg.message);
        break;
      case 'squad:chat':
        this.callbacks.onChat?.(msg.message);
        break;
      case 'match:start':
        this.callbacks.onMatchStart?.(msg.match, msg.members);
        break;
      case 'match:peerState':
        this.callbacks.onPeerState?.(msg.peer);
        break;
      case 'match:shot':
        this.callbacks.onShot?.(msg.senderId, msg.x0, msg.y0, msg.z0, msg.x1, msg.y1, msg.z1);
        break;
      case 'match:gloo':
        this.callbacks.onGloo?.(msg.senderId, msg.id, msg.x, msg.y, msg.z, msg.yaw);
        break;
      case 'match:glooDmg':
        this.callbacks.onGlooDmg?.(msg.senderId, msg.id, msg.dmg);
        break;
      case 'match:botKill':
        this.callbacks.onBotKill?.(msg.senderId, msg.botIndex, msg.killerName, msg.weaponName, msg.headshot);
        break;
      case 'match:ping':
        this.callbacks.onPing?.(msg.senderId, msg.senderName, msg.slot, msg.x, msg.z, msg.kind);
        break;
      case 'match:booyah':
        this.callbacks.onBooyah?.(msg.winnerNames);
        break;
    }
  }

  public requestRoomList(): void {
    this.send({ type: 'squad:list' });
  }

  public createSquad(
    name: string,
    skin: SkinId,
    mode: MatchMode,
    difficulty: Difficulty,
    isPublic: boolean,
  ): boolean {
    const clean = saveNick(name) || this.lastProfile.name;
    this.lastProfile = { name: clean, skin };
    this.connect();
    return this.send({ type: 'squad:create', name: clean, skin, mode, difficulty, isPublic });
  }

  public joinSquad(code: string, name: string, skin: SkinId): boolean {
    const cleanCode = code.trim().toUpperCase().slice(0, 6);
    if (!cleanCode) return false;
    const cleanName = saveNick(name) || this.lastProfile.name;
    this.lastProfile = { name: cleanName, skin };
    if (!this.connected) {
      this.pendingJoinCode = cleanCode;
      this.connect();
      return true;
    }
    return this.send({ type: 'squad:join', code: cleanCode, name: cleanName, skin });
  }

  public leaveSquad(): void {
    this.lastRoomCode = null;
    this.pendingJoinCode = null;
    this.send({ type: 'squad:leave' });
  }

  public updateProfile(name: string, skin: SkinId): void {
    const clean = saveNick(name) || this.lastProfile.name;
    this.lastProfile = { name: clean, skin };
    if (this.room) {
      this.send({ type: 'squad:updateProfile', name: clean, skin });
    }
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'squad:setReady', ready });
  }

  public setSettings(mode: MatchMode, difficulty: Difficulty, isPublic: boolean): void {
    this.send({ type: 'squad:setSettings', mode, difficulty, isPublic });
  }

  public startMatch(): void {
    this.send({ type: 'squad:startMatch' });
  }

  public sendChat(text: string): void {
    const clean = text.trim().slice(0, 140);
    if (!clean) return;
    this.send({ type: 'squad:chat', text: clean });
  }

  public sendState(state: Partial<RemotePeerSnapshot>): void {
    this.send({ type: 'match:state', state });
  }

  public sendShot(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    this.send({ type: 'match:shot', x0, y0, z0, x1, y1, z1 });
  }

  public sendGloo(id: string, x: number, y: number, z: number, yaw: number): void {
    this.send({ type: 'match:gloo', id, x, y, z, yaw });
  }

  public sendGlooDmg(id: string, dmg: number): void {
    this.send({ type: 'match:glooDmg', id, dmg });
  }

  public sendBotKill(botIndex: number, killerName: string, weaponName: string, headshot: boolean): void {
    this.send({ type: 'match:botKill', botIndex, killerName, weaponName, headshot });
  }

  public sendPing(x: number, z: number, kind: 'enemy' | 'loot' | 'move'): void {
    this.send({ type: 'match:ping', x, z, kind });
  }

  public sendReturnLobby(): void {
    this.send({ type: 'match:returnLobby' });
  }
}

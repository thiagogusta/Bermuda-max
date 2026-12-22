import { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  Link2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { SKINS, type Difficulty, type MatchMode, type SkinId } from '../game/brTypes';
import {
  SQUAD_COLORS,
  type SquadChatMessage,
  type SquadRoomState,
  type SquadRoomSummary,
} from '../game/netTypes';

interface Props {
  connected: boolean;
  playerId: string | null;
  nick: string;
  onNickChange: (nick: string) => void;
  skin: SkinId;
  mode: MatchMode;
  difficulty: Difficulty;
  room: SquadRoomState | null;
  publicRooms: SquadRoomSummary[];
  messages: SquadChatMessage[];
  error: string | null;
  onClearError: () => void;
  onRefreshRooms: () => void;
  onCreateSquad: (isPublic: boolean) => void;
  onJoinSquad: (code: string) => void;
  onLeaveSquad: () => void;
  onToggleReady: () => void;
  onUpdateSettings: (mode: MatchMode, difficulty: Difficulty, isPublic: boolean) => void;
  onStartMatch: () => void;
  onSendChat: (text: string) => void;
  onClose: () => void;
}

const QUICK_CHATS = ['Bora Peak!', 'Gel aqui!', 'Preciso de kit', 'Pronto!'];

export function BRSquadPanel({
  connected,
  playerId,
  nick,
  onNickChange,
  skin,
  mode,
  difficulty,
  room,
  publicRooms,
  messages,
  error,
  onClearError,
  onRefreshRooms,
  onCreateSquad,
  onJoinSquad,
  onLeaveSquad,
  onToggleReady,
  onUpdateSettings,
  onStartMatch,
  onSendChat,
  onClose,
}: Props) {
  const [joinCode, setJoinCode] = useState('');
  const [isPublicCreate, setIsPublicCreate] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const me = room?.members.find((m) => m.id === playerId) ?? null;
  const isLeader = Boolean(me?.isLeader);

  const copyText = (text: string, kind: 'code' | 'link') => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore clipboard errors on restricted contexts
    }
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleCopyCode = () => {
    if (!room) return;
    copyText(room.code, 'code');
  };

  const handleCopyLink = () => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}?squad=${room.code}`;
    copyText(url, 'link');
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onClearError();
    onJoinSquad(joinCode);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const diffLabel = (d: Difficulty) =>
    d === 'facil' ? 'Recruta' : d === 'medio' ? 'Rank' : 'Pro';

  return (
    <div
      className="safe-area-hud pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/82 p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-[660px] flex-col border border-white/20 bg-[#0f1623] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/15 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-sky-400" />
            <span className="font-display text-xl font-bold tracking-wider text-white">
              SQUAD ONLINE
            </span>
            <span className="flex items-center gap-1.5 border border-white/15 bg-black/45 px-2 py-0.5 text-[10px] font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className={connected ? 'text-emerald-300' : 'text-amber-300'}>
                {connected ? 'Online' : 'Conectando...'}
              </span>
            </span>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center border border-white/20 bg-black/50 text-stone-200 hover:bg-black/80"
            aria-label="Fechar squad"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3 sm:p-3.5">
          {/* Nickname bar */}
          <div className="flex items-center gap-2 border border-white/15 bg-black/45 px-2.5 py-1.5">
            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Seu Nick
            </span>
            <input
              type="text"
              value={nick}
              maxLength={16}
              onChange={(e) => onNickChange(e.target.value)}
              placeholder="Seu nome no squad"
              className="min-w-0 flex-1 bg-transparent text-xs font-bold text-white outline-none placeholder:text-stone-500"
            />
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
              style={{ backgroundColor: SKINS[skin].swatch }}
              title={SKINS[skin].name}
            />
            <span className="shrink-0 text-[10px] font-medium text-stone-300">
              {SKINS[skin].name}
            </span>
          </div>

          {error && (
            <div className="flex items-center justify-between border border-red-500/45 bg-red-950/50 px-3 py-1.5 text-[11px] font-medium text-red-200">
              <span>{error}</span>
              <button onClick={onClearError} className="text-red-300 hover:text-white">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!room ? (
            /* NOT IN A SQUAD */
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {/* Left: Create & Join */}
              <div className="flex flex-col gap-2.5">
                <div className="border border-white/15 bg-black/40 p-2.5">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Criar Squad (até 4)
                  </div>
                  <div className="mb-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsPublicCreate(true)}
                      className={`flex items-center justify-center gap-1 border py-1.5 text-[10px] font-bold ${
                        isPublicCreate
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/15 bg-black/40 text-stone-400'
                      }`}
                    >
                      <Globe className="h-3 w-3" />
                      Pública
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPublicCreate(false)}
                      className={`flex items-center justify-center gap-1 border py-1.5 text-[10px] font-bold ${
                        !isPublicCreate
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/15 bg-black/40 text-stone-400'
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      Só código
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClearError();
                      onCreateSquad(isPublicCreate);
                    }}
                    disabled={!connected}
                    className="flex w-full items-center justify-center gap-1.5 bg-amber-500 py-2 text-xs font-extrabold uppercase tracking-wider text-stone-950 transition-colors hover:bg-amber-400 disabled:bg-stone-700 disabled:text-stone-400"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Criar Squad
                  </button>
                </div>

                <form
                  onSubmit={handleJoinSubmit}
                  className="border border-white/15 bg-black/40 p-2.5"
                >
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Entrar com Código
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={joinCode}
                      maxLength={6}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Ex: BR7K"
                      className="min-w-0 flex-1 border border-white/20 bg-black/60 px-2.5 py-1.5 font-mono-tab text-xs font-bold uppercase tracking-widest text-white outline-none focus:border-sky-400"
                    />
                    <button
                      type="submit"
                      disabled={!connected || joinCode.trim().length < 2}
                      className="shrink-0 bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-stone-950 hover:bg-sky-400 disabled:bg-stone-700 disabled:text-stone-400"
                    >
                      Entrar
                    </button>
                  </div>
                  <div className="mt-1.5 text-[10px] text-stone-400">
                    Atual: {mode === 'classic' ? 'Clássico' : 'Blitz'} · {diffLabel(difficulty)}
                  </div>
                </form>
              </div>

              {/* Right: Public Rooms */}
              <div className="flex min-h-[160px] flex-col border border-white/15 bg-black/40 p-2.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-300">
                    Salas Abertas ({publicRooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="flex items-center gap-1 border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-stone-200 hover:border-white/35"
                  >
                    <RefreshCw className="h-2.5 w-2.5" />
                    Atualizar
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-1 py-4 text-center text-[11px] text-stone-400">
                    <span>Nenhuma sala aberta no momento.</span>
                    <span className="text-[10px] text-stone-500">
                      Crie um squad e mande o link pros amigos!
                    </span>
                  </div>
                ) : (
                  <div className="flex max-h-[180px] flex-col gap-1.5 overflow-y-auto pr-0.5">
                    {publicRooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between gap-2 border border-white/10 bg-[#121b2b] px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-tab text-[11px] font-bold text-amber-300">
                              {r.code}
                            </span>
                            <span className="truncate text-[11px] font-semibold text-white">
                              {r.leaderName}
                            </span>
                          </div>
                          <div className="text-[9px] text-stone-400">
                            {r.mode === 'classic' ? 'Clássico' : 'Blitz'} · {diffLabel(r.difficulty)} ·{' '}
                            {r.memberCount}/{r.maxMembers}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinSquad(r.code)}
                          className="shrink-0 bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-stone-950 hover:bg-emerald-400"
                        >
                          Entrar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* INSIDE A SQUAD ROOM */
            <div className="flex flex-col gap-2.5">
              {/* Room code + invite actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-amber-400/35 bg-amber-500/10 px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-amber-200/80">
                      Código do Squad
                    </div>
                    <div className="font-mono-tab text-xl font-black leading-none tracking-[0.2em] text-amber-300">
                      {room.code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="flex items-center gap-1 border border-white/20 bg-black/50 px-2 py-1 text-[10px] font-bold text-white hover:border-amber-400"
                  >
                    {copied === 'code' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copied === 'code' ? 'Copiado' : 'Copiar'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex items-center gap-1 border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
                  >
                    {copied === 'link' ? <Check className="h-3 w-3 text-emerald-400" /> : <Link2 className="h-3 w-3" />}
                    {copied === 'link' ? 'Link copiado' : 'Link convite'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="border border-white/15 bg-black/50 px-2 py-1 font-mono-tab text-[10px] font-bold text-stone-200">
                    {room.members.length}/4
                  </span>
                  <button
                    type="button"
                    onClick={onLeaveSquad}
                    className="flex items-center gap-1 border border-red-400/35 bg-red-950/45 px-2 py-1 text-[10px] font-bold text-red-200 hover:bg-red-900/60"
                  >
                    <LogOut className="h-3 w-3" />
                    Sair
                  </button>
                </div>
              </div>

              {/* 4 Squad Slots */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {[0, 1, 2, 3].map((slot) => {
                  const m = room.members.find((x) => x.slot === slot);
                  const col = SQUAD_COLORS[slot] ?? '#38bdf8';
                  if (!m) {
                    return (
                      <div
                        key={slot}
                        className="flex min-h-[64px] flex-col items-center justify-center border border-dashed border-white/15 bg-black/30 p-2 text-center"
                      >
                        <span className="text-[10px] font-semibold text-stone-500">
                          Vaga {slot + 1}
                        </span>
                        <span className="text-[9px] text-stone-600">Convide um amigo</span>
                      </div>
                    );
                  }
                  const skinSpec = SKINS[m.skin] ?? SKINS.fogo;
                  return (
                    <div
                      key={m.id}
                      className="relative flex min-h-[64px] flex-col justify-between border border-white/20 bg-[#141d2e] p-2"
                      style={{ borderTopWidth: 3, borderTopColor: col }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="flex items-center gap-1 truncate text-[11px] font-bold text-white">
                          <span
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[9px] font-black text-stone-950"
                            style={{ backgroundColor: col }}
                          >
                            {slot + 1}
                          </span>
                          <span className="truncate">{m.name}</span>
                        </span>
                        {m.isLeader && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1 text-[9px]">
                        <span className="truncate text-stone-300">{skinSpec.name}</span>
                        {m.inMatch ? (
                          <span className="font-bold text-sky-300">Na ilha</span>
                        ) : m.ready || m.isLeader ? (
                          <span className="font-bold text-emerald-300">Pronto</span>
                        ) : (
                          <span className="text-amber-300">Aguardando</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Leader Settings + Start / Ready Button */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-white/15 bg-black/45 px-2.5 py-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <button
                    type="button"
                    disabled={!isLeader}
                    onClick={() =>
                      onUpdateSettings(
                        room.mode === 'classic' ? 'blitz' : 'classic',
                        room.difficulty,
                        room.isPublic,
                      )
                    }
                    className="border border-white/20 bg-black/50 px-2 py-1 font-bold text-white disabled:opacity-70"
                  >
                    {room.mode === 'classic' ? 'Clássico' : 'Blitz'}
                  </button>
                  <button
                    type="button"
                    disabled={!isLeader}
                    onClick={() => {
                      const next: Difficulty =
                        room.difficulty === 'facil'
                          ? 'medio'
                          : room.difficulty === 'medio'
                          ? 'mestre'
                          : 'facil';
                      onUpdateSettings(room.mode, next, room.isPublic);
                    }}
                    className="border border-white/20 bg-black/50 px-2 py-1 font-bold text-amber-300 disabled:opacity-70"
                  >
                    {diffLabel(room.difficulty)}
                  </button>
                  <button
                    type="button"
                    disabled={!isLeader}
                    onClick={() => onUpdateSettings(room.mode, room.difficulty, !room.isPublic)}
                    className="flex items-center gap-1 border border-white/20 bg-black/50 px-2 py-1 font-bold text-stone-200 disabled:opacity-70"
                  >
                    {room.isPublic ? (
                      <>
                        <Globe className="h-3 w-3 text-emerald-400" /> Pública
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3 text-amber-400" /> Privada
                      </>
                    )}
                  </button>
                </div>

                {isLeader ? (
                  <button
                    type="button"
                    onClick={onStartMatch}
                    className="flex items-center gap-1.5 bg-amber-500 px-5 py-2 text-xs font-black uppercase tracking-wider text-stone-950 hover:bg-amber-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Iniciar Partida
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleReady}
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider ${
                      me?.ready
                        ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : 'bg-sky-500 text-stone-950 hover:bg-sky-400'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {me?.ready ? 'Pronto!' : 'Ficar Pronto'}
                  </button>
                )}
              </div>

              {/* Compact Chat */}
              <div className="flex flex-col border border-white/15 bg-black/40 p-2">
                <div className="mb-1.5 flex max-h-[82px] min-h-[42px] flex-col gap-0.5 overflow-y-auto text-[11px]">
                  {messages.length === 0 ? (
                    <span className="text-[10px] text-stone-500">
                      Chat do squad — combine a queda com seus amigos!
                    </span>
                  ) : (
                    messages.slice(-20).map((msg) => (
                      <div key={msg.id} className="leading-snug">
                        <span
                          className="mr-1.5 font-bold"
                          style={{ color: SQUAD_COLORS[msg.slot] ?? '#38bdf8' }}
                        >
                          {msg.senderName}:
                        </span>
                        <span className="text-stone-100">{msg.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="mb-1.5 flex flex-wrap gap-1">
                  {QUICK_CHATS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSendChat(q)}
                      className="border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-semibold text-stone-200 hover:bg-white/15"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleChatSubmit} className="flex gap-1.5">
                  <input
                    type="text"
                    value={chatInput}
                    maxLength={140}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Escreva no chat..."
                    className="min-w-0 flex-1 border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] text-white outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    className="flex items-center justify-center bg-sky-500 px-3 text-stone-950 hover:bg-sky-400"
                    aria-label="Enviar mensagem"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

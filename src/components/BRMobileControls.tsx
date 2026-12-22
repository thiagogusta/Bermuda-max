import { useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  Flame,
  Footprints,
  HeartPulse,
  RotateCw,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { BermudaEngine } from '../game/brEngine';
import { SKINS, type HudSnapshot } from '../game/brTypes';
import type { HudLayout } from '../game/hudLayout';
import { BRQuickSwapIcon } from './BRQuickSwapIcon';

interface Props {
  engineRef: MutableRefObject<BermudaEngine | null>;
  hud: HudSnapshot;
  layout: HudLayout;
}

export function BRMobileControls({ engineRef, hud, layout }: Props) {
  const joyOrigin = useRef<{ x: number; y: number; id: number } | null>(null);
  const lookTouch = useRef<{ x: number; y: number; id: number } | null>(null);
  const fireTouch = useRef<{ x: number; y: number; id: number } | null>(null);
  const leftFireId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [sprintLocked, setSprintLocked] = useState(false);

  const MAX_R = 40;

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, id: e.pointerId };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    if (!joyOrigin.current) return;
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_R) {
      dx = (dx / dist) * MAX_R;
      dy = (dy / dist) * MAX_R;
    }
    setKnob({ x: dx, y: dy, active: true });
    const moveY = -dy / MAX_R;
    engineRef.current?.setMobileInput({
      moveX: dx / MAX_R,
      moveY,
      sprint: sprintLocked || moveY > 0.78,
    });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current || joyOrigin.current.id !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current || joyOrigin.current.id !== e.pointerId) return;
    e.stopPropagation();
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0, active: false });
    engineRef.current?.setMobileInput({
      moveX: 0,
      moveY: sprintLocked ? 1 : 0,
      sprint: sprintLocked,
    });
  };

  const toggleSprintLock = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !sprintLocked;
    setSprintLocked(next);
    engineRef.current?.setMobileInput({
      moveY: next ? 1 : 0,
      sprint: next,
    });
  };

  const handleLookStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (lookTouch.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookTouch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookTouch.current || lookTouch.current.id !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - lookTouch.current.x;
    const dy = e.clientY - lookTouch.current.y;
    lookTouch.current.x = e.clientX;
    lookTouch.current.y = e.clientY;
    engineRef.current?.addLookDelta(dx * 1.4, dy * 1.4);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookTouch.current || lookTouch.current.id !== e.pointerId) return;
    e.stopPropagation();
    lookTouch.current = null;
  };

  const handleFireStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    fireTouch.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    engineRef.current?.setMobileInput({ firing: true });
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fireTouch.current || fireTouch.current.id !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - fireTouch.current.x;
    const dy = e.clientY - fireTouch.current.y;
    fireTouch.current.x = e.clientX;
    fireTouch.current.y = e.clientY;
    // Drag fire button upward to pull headshots ("puxar capa")!
    engineRef.current?.addLookDelta(dx * 1.25, dy * 1.25);
  };

  const handleFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fireTouch.current || fireTouch.current.id !== e.pointerId) return;
    e.stopPropagation();
    fireTouch.current = null;
    if (leftFireId.current === null) engineRef.current?.setMobileInput({ firing: false });
  };

  const handleLeftFireStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    leftFireId.current = e.pointerId;
    engineRef.current?.setMobileInput({ firing: true });
  };

  const handleLeftFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (leftFireId.current !== e.pointerId) return;
    e.stopPropagation();
    leftFireId.current = null;
    if (!fireTouch.current) engineRef.current?.setMobileInput({ firing: false });
  };

  const posStyle = (id: keyof HudLayout): React.CSSProperties => ({
    left: `${layout[id].x}%`,
    top: `${layout[id].y}%`,
    opacity: layout[id].opacity,
    transform: `translate(-50%, -50%) scale(${layout[id].scale})`,
  });

  const isPlaying = hud.phase === 'playing';

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {/* Right-side invisible look drag pad (strictly below top-right HUD buttons & behind all controls!) */}
      <div
        data-hud-interactive="true"
        className="pointer-events-auto absolute bottom-0 right-0 top-24 z-0 w-[58%]"
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
      />

      {/* Movement Joystick (works in both skydiving & ground combat!) */}
      {layout.joystick.visible && (
        <div
          data-hud-interactive="true"
          onPointerDown={handleJoyStart}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          style={posStyle('joystick')}
          className="pointer-events-auto absolute flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-white/35 bg-black/32"
        >
          <div
            className={`h-10 w-10 rounded-full border ${
              knob.active ? 'border-amber-300 bg-amber-500/80' : 'border-white/55 bg-white/30'
            }`}
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      )}

      {/* Ground-only combat buttons */}
      {isPlaying && layout.sprint.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={toggleSprintLock}
          style={posStyle('sprint')}
          className={`pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border active:scale-95 ${
            sprintLocked
              ? 'border-amber-300 bg-amber-500/85 text-stone-950'
              : 'border-white/35 bg-black/50 text-amber-300'
          }`}
          aria-label="Correr"
        >
          <Footprints className="h-4 w-4" />
        </button>
      )}

      {isPlaying && layout.medkit.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.useMedkit();
          }}
          style={posStyle('medkit')}
          className="pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/60 bg-black/58 text-emerald-300 active:scale-95"
          aria-label="Kit Médico"
        >
          <HeartPulse className="h-5 w-5" />
          <span className="font-mono-tab absolute -bottom-1 -right-1 rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-black">
            {hud.medkits}
          </span>
        </button>
      )}

      {isPlaying && layout.gloo.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.deployGlooWall();
          }}
          style={posStyle('gloo')}
          className={`pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border active:scale-95 ${
            hud.glooEquipped
              ? 'border-white bg-sky-500/85 text-white ring-2 ring-sky-300'
              : 'border-sky-400/70 bg-black/58 text-sky-300'
          }`}
          aria-label={hud.glooEquipped ? 'Colocar Parede de Gel' : 'Equipar Parede de Gel'}
        >
          <Shield className="h-5 w-5" />
          <span className="font-mono-tab absolute -bottom-1 -right-1 rounded-full bg-sky-400 px-1.5 text-[10px] font-bold text-black">
            {hud.glooWalls}
          </span>
        </button>
      )}

      {isPlaying && layout.skill.visible && (() => {
        const skinSpec = SKINS[hud.skin];
        const ready = !hud.skillActive && hud.skillCooldown <= 0;
        return (
          <button
            data-hud-interactive="true"
            onPointerDown={(e) => {
              e.stopPropagation();
              engineRef.current?.activateSkill();
            }}
            style={{
              ...posStyle('skill'),
              borderColor: ready || hud.skillActive ? skinSpec.abilityColor : 'rgba(255,255,255,0.28)',
              backgroundColor: hud.skillActive ? `${skinSpec.abilityColor}45` : 'rgba(0,0,0,0.62)',
            }}
            className={`pointer-events-auto absolute flex h-13 w-13 items-center justify-center rounded-full border-2 text-white active:scale-95 ${
              hud.skillActive ? 'ring-2 ring-white/50' : ''
            }`}
            aria-label={skinSpec.abilityName}
          >
            {hud.skillActive ? (
              <span className="font-mono-tab text-sm font-bold text-white">{hud.skillRemaining}s</span>
            ) : hud.skillCooldown > 0 ? (
              <span className="font-mono-tab text-xs font-semibold text-stone-300">{hud.skillCooldown}</span>
            ) : (
              <Sparkles className="h-5 w-5" style={{ color: skinSpec.abilityColor }} />
            )}
          </button>
        );
      })()}

      {/* Secondary Left Fire Button (for 3/4-finger Android claw!) */}
      {isPlaying && layout.fireLeft.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={handleLeftFireStart}
          onPointerUp={handleLeftFireEnd}
          onPointerCancel={handleLeftFireEnd}
          style={posStyle('fireLeft')}
          className="pointer-events-auto absolute flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/80 text-stone-950 active:scale-95"
          aria-label="Atirar Esquerda"
        >
          <Flame className="h-7 w-7 fill-current" />
        </button>
      )}

      {isPlaying && layout.fire.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={handleFireStart}
          onPointerMove={handleFireMove}
          onPointerUp={handleFireEnd}
          onPointerCancel={handleFireEnd}
          style={posStyle('fire')}
          className="pointer-events-auto absolute flex h-16 w-16 touch-none items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/85 text-stone-950 shadow-lg active:scale-95"
          aria-label="Atirar"
        >
          <Flame className="h-7 w-7 fill-current" />
        </button>
      )}

      {isPlaying && layout.ads.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.toggleAds();
          }}
          style={posStyle('ads')}
          className={`pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border active:scale-95 ${
            hud.ads
              ? 'border-amber-300 bg-amber-500/85 text-black'
              : 'border-white/35 bg-black/52 text-white'
          }`}
          aria-label={hud.scopeType === '2x' ? 'Mira 2X' : hud.scopeType === '4x' ? 'Mira 4X' : 'Mira'}
        >
          <Crosshair className="h-5 w-5" />
          {hud.scopeType !== 'none' && (
            <span className="absolute -top-1.5 -right-1.5 rounded bg-stone-950/90 px-1 py-[1px] text-[9px] font-extrabold leading-none tracking-tight text-amber-300 border border-amber-400/60">
              {hud.scopeType.toUpperCase()}
            </span>
          )}
        </button>
      )}

      {isPlaying && layout.jump.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.jump();
          }}
          style={posStyle('jump')}
          className="pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border border-white/35 bg-black/52 text-white active:scale-95"
          aria-label="Pular"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}

      {isPlaying && layout.crouch.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.toggleCrouch();
          }}
          style={posStyle('crouch')}
          className={`pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border active:scale-95 ${
            hud.stance === 'crouch'
              ? 'border-amber-300 bg-amber-500/85 text-black'
              : 'border-white/35 bg-black/52 text-white'
          }`}
          aria-label="Agachar"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
      )}

      {isPlaying && layout.prone.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.toggleProne();
          }}
          style={posStyle('prone')}
          className={`pointer-events-auto absolute flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold active:scale-95 ${
            hud.stance === 'prone'
              ? 'border-amber-300 bg-amber-500/85 text-black'
              : 'border-white/35 bg-black/52 text-white'
          }`}
          aria-label="Deitar"
        >
          Z
        </button>
      )}

      {isPlaying && layout.reload.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.reload();
          }}
          style={posStyle('reload')}
          className="pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-black/52 text-white active:scale-95"
          aria-label="Recarregar"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      )}

      {isPlaying && layout.quickSwap.visible && (
        <button
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            engineRef.current?.quickSwapWeapon();
          }}
          style={posStyle('quickSwap')}
          className="pointer-events-auto absolute flex h-13 w-13 touch-none select-none items-center justify-center rounded-full border-2 border-black/75 bg-black/48 text-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] ring-1 ring-white/25 active:scale-90 active:bg-white/20"
          aria-label="Trocar para arma anterior"
        >
          <BRQuickSwapIcon className="h-10 w-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
        </button>
      )}
    </div>
  );
}

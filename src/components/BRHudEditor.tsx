import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  HeartPulse,
  Package,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HUD_CONTROL_LABELS,
  HUD_CONTROL_ORDER,
  HUD_PRESETS,
  cloneLayout,
  type HudControlId,
  type HudLayout,
  type HudPresetId,
} from '../game/hudLayout';
import { BRQuickSwapIcon } from './BRQuickSwapIcon';

interface Props {
  initialLayout: HudLayout;
  onSave: (layout: HudLayout) => void;
  onCancel: () => void;
}

const PRESET_LIST: Array<{ id: HudPresetId; label: string }> = [
  { id: '2dedos', label: '2 Dedos' },
  { id: '3dedos', label: '3 Dedos' },
  { id: '4dedos', label: '4 Dedos' },
];

export function BRHudEditor({ initialLayout, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<HudLayout>(() => cloneLayout(initialLayout));
  const [selected, setSelected] = useState<HudControlId>('fire');
  const [activePreset, setActivePreset] = useState<HudPresetId>('2dedos');
  const [panelAtBottom, setPanelAtBottom] = useState(false);
  const draggingRef = useRef<{
    id: HudControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const areaRef = useRef<HTMLDivElement | null>(null);

  const selCfg = draft[selected];

  const handleStartDrag = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const area = areaRef.current;
    if (!area) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = area.getBoundingClientRect();
    const curX = (draft[id].x / 100) * rect.width;
    const curY = (draft[id].y / 100) * rect.height;
    draggingRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - rect.left - curX,
      offsetY: e.clientY - rect.top - curY,
    };
    setSelected(id);
    // Keep editor panel out of the way of the dragged button
    setPanelAtBottom(draft[id].y < 42);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    const area = areaRef.current;
    if (!drag || !area || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const rect = area.getBoundingClientRect();
    const px = e.clientX - rect.left - drag.offsetX;
    const py = e.clientY - rect.top - drag.offsetY;
    const nx = Math.max(5, Math.min(95, (px / rect.width) * 100));
    const ny = Math.max(10, Math.min(92, (py / rect.height) * 100));
    setDraft((prev) => ({
      ...prev,
      [drag.id]: { ...prev[drag.id], x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 },
    }));
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || draggingRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    draggingRef.current = null;
  };

  const updateSelected = (patch: Partial<HudLayout[HudControlId]>) => {
    setDraft((prev) => ({
      ...prev,
      [selected]: { ...prev[selected], ...patch },
    }));
  };

  const applyPreset = (id: HudPresetId) => {
    setActivePreset(id);
    setDraft(cloneLayout(HUD_PRESETS[id]));
  };

  const renderControlVisual = (id: HudControlId) => {
    if (id === 'joystick') {
      return (
        <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/50 bg-black/45">
          <div className="h-9 w-9 rounded-full border border-white/70 bg-white/35" />
        </div>
      );
    }
    if (id === 'fire' || id === 'fireLeft') {
      return (
        <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/80 text-stone-950">
          <Flame className="h-7 w-7 fill-current" />
        </div>
      );
    }
    if (id === 'ads') {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/60 bg-black/55 text-white">
          <Crosshair className="h-5 w-5" />
        </div>
      );
    }
    if (id === 'jump') {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/60 bg-black/55 text-white">
          <ArrowUp className="h-5 w-5" />
        </div>
      );
    }
    if (id === 'crouch') {
      return (
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/55 text-white">
          <ArrowDown className="h-5 w-5" />
        </div>
      );
    }
    if (id === 'prone') {
      return (
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-black/55 text-xs font-bold text-white">
          Z
        </div>
      );
    }
    if (id === 'reload') {
      return (
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/55 text-white">
          <RotateCw className="h-4 w-4" />
        </div>
      );
    }
    if (id === 'gloo') {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/80 bg-black/60 text-sky-300">
          <Shield className="h-5 w-5" />
        </div>
      );
    }
    if (id === 'medkit') {
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/80 bg-black/60 text-emerald-300">
          <HeartPulse className="h-5 w-5" />
        </div>
      );
    }
    if (id === 'skill') {
      return (
        <div className="flex h-13 w-13 items-center justify-center rounded-full border-2 border-emerald-400 bg-black/65 text-emerald-300">
          <Sparkles className="h-5 w-5" />
        </div>
      );
    }
    if (id === 'quickSwap') {
      return (
        <div className="flex h-13 w-13 items-center justify-center rounded-full border-2 border-black/75 bg-black/50 text-white ring-1 ring-white/25">
          <BRQuickSwapIcon className="h-10 w-10" />
        </div>
      );
    }
    if (id === 'pickup') {
      return (
        <div className="flex h-12 items-center gap-1.5 border-2 border-amber-400 bg-[#101827]/90 px-3.5 text-xs font-bold text-amber-200 whitespace-nowrap">
          <Package className="h-4 w-4 text-amber-400" />
          PEGAR / COMER
        </div>
      );
    }
    return (
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/55 text-amber-300">
        <Footprints className="h-4 w-4" />
      </div>
    );
  };

  return (
    <div
      ref={areaRef}
      className="fixed inset-0 z-50 touch-none select-none overflow-hidden bg-[#0b111c]/82"
    >
      {/* Subtle alignment grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
          backgroundSize: '10% 12.5%',
        }}
      />

      {/* Center vertical & horizontal reference lines */}
      <div className="pointer-events-none absolute bottom-0 left-1/2 top-0 w-[1px] -translate-x-1/2 bg-amber-400/25" />
      <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 bg-amber-400/25" />

      {/* Reference silhouette of top HUD / bottom HP bar so player places buttons cleanly */}
      <div className="pointer-events-none absolute left-3 top-3 flex h-20 w-20 items-center justify-center border border-dashed border-white/25 bg-black/25 text-[9px] text-white/45">
        Mapa
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 flex h-10 w-44 -translate-x-1/2 items-center justify-center border border-dashed border-white/25 bg-black/25 text-[9px] text-white/45">
        Vida / EP
      </div>
      <div className="pointer-events-none absolute right-3 top-3 flex h-8 w-24 items-center justify-center border border-dashed border-white/25 bg-black/25 text-[9px] text-white/45">
        Vivos / Abates
      </div>

      {/* Draggable HUD Controls */}
      {HUD_CONTROL_ORDER.map((id) => {
        const cfg = draft[id];
        const isSel = selected === id;
        return (
          <div
            key={id}
            onPointerDown={(e) => handleStartDrag(id, e)}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            className={`absolute cursor-move touch-none rounded-full transition-shadow ${
              isSel ? 'z-20 ring-2 ring-amber-400 ring-offset-2 ring-offset-black/40' : 'z-10'
            }`}
            style={{
              left: `${cfg.x}%`,
              top: `${cfg.y}%`,
              opacity: cfg.visible ? cfg.opacity : 0.22,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
            }}
          >
            {renderControlVisual(id)}
            <span className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/75 px-1 text-[9px] font-medium text-white">
              {HUD_CONTROL_LABELS[id]}
            </span>
          </div>
        );
      })}

      {/* Floating Compact Editor Panel (moves automatically top/bottom so it never covers selected control!) */}
      <div
        className={`absolute left-1/2 z-30 w-[min(560px,94vw)] -translate-x-1/2 border border-white/20 bg-[#101826]/96 p-3 shadow-xl ${
          panelAtBottom ? 'bottom-3' : 'top-3'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-bold tracking-wide text-amber-400">
              HUD Personalizado
            </span>
            <span className="text-xs text-stone-300">· {HUD_CONTROL_LABELS[selected]}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {PRESET_LIST.map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id)}
                className={`border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  activePreset === p.id
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-white/20 bg-black/40 text-stone-200 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected button sliders */}
        <div className="mt-2.5 grid grid-cols-2 gap-3 border-y border-white/10 py-2.5 text-[11px]">
          <label className="flex flex-col gap-1 text-stone-300">
            <div className="flex justify-between">
              <span>Tamanho</span>
              <span className="font-mono-tab text-amber-300">{Math.round(selCfg.scale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.05}
              value={selCfg.scale}
              onChange={(e) => updateSelected({ scale: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>
          <label className="flex flex-col gap-1 text-stone-300">
            <div className="flex justify-between">
              <span>Transparência</span>
              <span className="font-mono-tab text-amber-300">{Math.round(selCfg.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1.0}
              step={0.05}
              value={selCfg.opacity}
              onChange={(e) => updateSelected({ opacity: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>
        </div>

        {/* Actions */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {selected !== 'joystick' && selected !== 'fire' && (
              <button
                onClick={() => updateSelected({ visible: !selCfg.visible })}
                className="flex items-center gap-1 border border-white/20 bg-black/40 px-2.5 py-1.5 text-[11px] text-stone-200 hover:bg-black/70"
              >
                {selCfg.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {selCfg.visible ? 'Visível' : 'Oculto'}
              </button>
            )}
            <button
              onClick={() => setDraft(cloneLayout(HUD_PRESETS[activePreset]))}
              className="flex items-center gap-1 border border-white/20 bg-black/40 px-2.5 py-1.5 text-[11px] text-stone-200 hover:bg-black/70"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resetar
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onCancel}
              className="flex items-center gap-1 border border-white/20 px-3 py-1.5 text-xs text-stone-200 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar
            </button>
            <button
              onClick={() => onSave(cloneLayout(draft))}
              className="flex items-center gap-1 bg-amber-500 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              <Check className="h-3.5 w-3.5" />
              Salvar HUD
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

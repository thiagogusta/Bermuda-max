import { useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Bomb,
  CloudFog,
  HeartPulse,
  Package,
  Shield,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { HudSnapshot } from '../game/brTypes';
import { WEAPON_SPECS } from '../game/brWeapons';
import { BRWeaponIcon } from './BRWeaponIcon';

interface Props {
  hud: HudSnapshot;
  onSwapSlots: (fromIdx: number, toIdx: number) => void;
  onEquipSlot: (slotIdx: number) => void;
  onDropSlot: (slotIdx: number) => void;
  onUseMedkit: () => void;
  onOpenChest?: () => void;
  onClose: () => void;
}

const SLOT_LABELS = ['Principal 1', 'Principal 2', 'Pistola / 3', 'Corpo / 4'];

const RARITY_BORDER: Record<string, string> = {
  common: '#94a3b8',
  rare: '#38bdf8',
  epic: '#a855f7',
  legendary: '#f59e0b',
};

const AMMO_META = [
  { key: 'ar' as const, label: 'AR', color: '#f59e0b' },
  { key: 'smg' as const, label: 'SMG', color: '#38bdf8' },
  { key: 'sg' as const, label: 'SG', color: '#ef4444' },
  { key: 'sr' as const, label: 'AWM', color: '#22c55e' },
];

export function BRBackpackModal({
  hud,
  onSwapSlots,
  onEquipSlot,
  onDropSlot,
  onUseMedkit,
  onOpenChest,
  onClose,
}: Props) {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [dragSource, setDragSource] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const nonEmptyCount = hud.slots.filter(Boolean).length;

  const handleSlotTap = (idx: number) => {
    if (selectedSlot === null) {
      // Only select occupied slots to start a swap/move
      if (hud.slots[idx]) setSelectedSlot(idx);
      return;
    }
    if (selectedSlot === idx) {
      setSelectedSlot(null);
      return;
    }
    onSwapSlots(selectedSlot, idx);
    setSelectedSlot(null);
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060910]/86 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden border border-amber-400/50 bg-[#0d1422] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-[#090e18] px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-amber-400/60 bg-amber-500/20 text-amber-300">
              <Backpack className="h-4 w-4" />
            </span>
            <div className="min-w-0 leading-tight">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wider text-amber-300">
                MOCHILA
              </h2>
              <p className="truncate text-[10px] text-stone-300">
                {selectedSlot !== null
                  ? `Toque em outro slot para trocar ${
                      hud.slots[selectedSlot] ? WEAPON_SPECS[hud.slots[selectedSlot]!.id].name : ''
                    }`
                  : 'Toque ou arraste para trocar armas de lugar'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {hud.trainingMode && onOpenChest && (
              <button
                type="button"
                onClick={onOpenChest}
                className="flex items-center gap-1 border border-sky-400/65 bg-sky-500/20 px-2.5 py-1.5 text-[10px] font-bold uppercase text-sky-200 hover:bg-sky-500/30 active:scale-95"
              >
                <Package className="h-3.5 w-3.5" />
                <span>Baú</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center border border-white/20 bg-black/50 text-stone-200 hover:bg-white/10 active:scale-95"
              aria-label="Fechar mochila"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 sm:grid-cols-[1.35fr_1fr] sm:p-4">
          {/* Left: 4 Swappable Weapon Slots */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-300">
              <span>Armas ({nonEmptyCount}/4)</span>
              {selectedSlot !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="text-amber-300 underline"
                >
                  Cancelar troca
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {hud.slots.map((slot, idx) => {
                const isSelected = selectedSlot === idx;
                const isDropTarget = dragOver === idx && dragSource !== null && dragSource !== idx;
                const isSwapTarget = selectedSlot !== null && selectedSlot !== idx;
                const isActive = hud.activeSlot === idx;
                const spec = slot ? WEAPON_SPECS[slot.id] : null;
                const accent = spec ? RARITY_BORDER[spec.rarity] ?? '#94a3b8' : '#334155';

                return (
                  <div
                    key={idx}
                    draggable={Boolean(slot)}
                    onDragStart={(e) => {
                      if (!slot) {
                        e.preventDefault();
                        return;
                      }
                      setDragSource(idx);
                      setSelectedSlot(null);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragEnd={() => {
                      setDragSource(null);
                      setDragOver(null);
                    }}
                    onDragOver={(e) => {
                      if (dragSource === null) return;
                      e.preventDefault();
                      if (dragOver !== idx) setDragOver(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOver === idx) setDragOver(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const raw = e.dataTransfer.getData('text/plain');
                      const from = raw !== '' ? Number(raw) : dragSource;
                      setDragSource(null);
                      setDragOver(null);
                      if (from !== null && !Number.isNaN(from) && from !== idx) {
                        onSwapSlots(from, idx);
                      }
                    }}
                    onClick={() => handleSlotTap(idx)}
                    className={`relative flex min-h-[64px] cursor-pointer select-none items-center justify-between gap-2 border-2 px-2.5 py-2 transition-colors ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/20'
                        : isDropTarget || isSwapTarget
                        ? 'border-sky-400 bg-sky-500/15'
                        : isActive
                        ? 'border-amber-400/70 bg-[#152035]'
                        : 'border-white/15 bg-[#0a101b] hover:border-white/30'
                    }`}
                  >
                    {/* Rarity bottom accent bar */}
                    {spec && (
                      <span
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]"
                        style={{ backgroundColor: accent }}
                      />
                    )}

                    {/* Slot index & weapon silhouette */}
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center border font-mono-tab text-[11px] font-bold ${
                          isActive
                            ? 'border-amber-400 bg-amber-400 text-stone-950'
                            : 'border-white/20 bg-black/50 text-stone-300'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      {slot && spec ? (
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <BRWeaponIcon
                            weaponId={slot.id}
                            className="h-7 w-16 shrink-0 text-stone-100 drop-shadow"
                          />
                          <div className="min-w-0 leading-tight">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs sm:text-sm font-bold text-white">
                                {spec.name}
                              </span>
                              {spec.scopeType !== 'none' && (
                                <span className="shrink-0 border border-amber-400/60 bg-amber-500/20 px-1 py-[1px] text-[9px] font-extrabold text-amber-300">
                                  {spec.scopeType.toUpperCase()}
                                </span>
                              )}
                              {isActive && (
                                <span className="hidden sm:inline shrink-0 text-[9px] font-bold uppercase text-amber-300">
                                  Na mão
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono-tab text-[11px] text-stone-300">
                              {spec.ammoType === 'none'
                                ? 'Corpo a corpo'
                                : `${slot.ammo} / ${slot.reserve}`}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center justify-between text-xs text-stone-500">
                          <span>{SLOT_LABELS[idx]} · Vazio</span>
                          {isSwapTarget && (
                            <span className="text-[10px] font-bold text-sky-300">Mover p/ cá</span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right inline controls */}
                    <div className="flex shrink-0 items-center gap-1">
                      {isSwapTarget && (
                        <span className="flex h-7 items-center gap-1 border border-sky-400/70 bg-sky-500/20 px-2 text-[10px] font-bold text-sky-200">
                          <ArrowLeftRight className="h-3 w-3" />
                          Trocar
                        </span>
                      )}
                      {slot && !isSwapTarget && (
                        <>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEquipSlot(idx);
                                onClose();
                              }}
                              className="border border-amber-400/60 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 active:scale-95"
                            >
                              Usar
                            </button>
                          )}
                          {nonEmptyCount > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (selectedSlot === idx) setSelectedSlot(null);
                                onDropSlot(idx);
                              }}
                              className="flex h-7 w-7 items-center justify-center border border-red-400/40 bg-red-500/10 text-red-300 hover:bg-red-500/25 active:scale-95"
                              title="Soltar arma"
                              aria-label={`Soltar ${spec?.name ?? 'arma'}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Ammo, Consumables & Armor */}
          <div className="flex flex-col gap-2.5">
            {/* Armor */}
            <div className="border border-white/15 bg-[#0a101b] p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-300">
                Proteção
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tab">
                <div>
                  <div className="flex items-center justify-between text-stone-200">
                    <span className="flex items-center gap-1">
                      <Shield className="h-3 w-3 text-sky-300" />
                      Colete
                    </span>
                    <span className="font-bold">{hud.vestLevel > 0 ? `Nv.${hud.vestLevel}` : '—'}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-white/15">
                    <div
                      className="h-full bg-sky-400"
                      style={{
                        width: `${
                          hud.vestMax > 0 ? Math.min(100, (hud.vestDurability / hud.vestMax) * 100) : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-stone-200">
                    <span>Capacete</span>
                    <span className="font-bold">{hud.helmetLevel > 0 ? `Nv.${hud.helmetLevel}` : '—'}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-white/15">
                    <div
                      className="h-full bg-amber-400"
                      style={{
                        width: `${
                          hud.helmetMax > 0
                            ? Math.min(100, (hud.helmetDurability / hud.helmetMax) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Reserve Ammo */}
            <div className="border border-white/15 bg-[#0a101b] p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-300">
                Munição
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono-tab text-xs">
                {AMMO_META.map((a) => (
                  <div
                    key={a.key}
                    className="flex items-center justify-between border border-white/10 bg-black/40 px-2 py-1"
                  >
                    <span className="font-bold" style={{ color: a.color }}>
                      {a.label}
                    </span>
                    <span className="text-white">{hud.ammoReserve[a.key]}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Supplies */}
            <div className="border border-white/15 bg-[#0a101b] p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-300">
                Suprimentos
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-tab">
                <button
                  type="button"
                  disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
                  onClick={() => {
                    onUseMedkit();
                    onClose();
                  }}
                  className="flex items-center justify-between border border-emerald-400/45 bg-emerald-500/10 px-2 py-1.5 text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-45"
                >
                  <span className="flex items-center gap-1">
                    <HeartPulse className="h-3.5 w-3.5" />
                    Kit
                  </span>
                  <span className="font-bold text-white">{hud.medkits}</span>
                </button>
                <div className="flex items-center justify-between border border-sky-400/35 bg-sky-500/10 px-2 py-1.5 text-sky-200">
                  <span className="flex items-center gap-1">
                    <Shield className="h-3.5 w-3.5" />
                    Gel
                  </span>
                  <span className="font-bold text-white">{hud.glooWalls}</span>
                </div>
                <div className="flex items-center justify-between border border-white/15 bg-black/35 px-2 py-1 text-stone-200">
                  <span className="flex items-center gap-1">
                    <CloudFog className="h-3.5 w-3.5 text-slate-300" />
                    Fum.
                  </span>
                  <span className="font-bold text-white">{hud.grenades.smoke}</span>
                </div>
                <div className="flex items-center justify-between border border-white/15 bg-black/35 px-2 py-1 text-stone-200">
                  <span className="flex items-center gap-1">
                    <Bomb className="h-3.5 w-3.5 text-red-400" />
                    Frag
                  </span>
                  <span className="font-bold text-white">{hud.grenades.frag}</span>
                </div>
                <div className="col-span-2 flex items-center justify-between border border-white/15 bg-black/35 px-2 py-1 text-stone-200">
                  <span className="flex items-center gap-1">
                    <Sun className="h-3.5 w-3.5 text-amber-300" />
                    Granada de Luz
                  </span>
                  <span className="font-bold text-white">{hud.grenades.flash}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

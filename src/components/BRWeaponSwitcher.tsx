import { useEffect, useState } from 'react';
import { Backpack } from 'lucide-react';
import type { HudSnapshot } from '../game/brTypes';
import { WEAPON_SPECS } from '../game/brWeapons';
import { BRWeaponIcon } from './BRWeaponIcon';

interface Props {
  hud: HudSnapshot;
  touchHud: boolean;
  onSwitchSlot: (idx: number) => void;
  onReload: () => void;
  onOpenBackpack: () => void;
}

const RARITY_COLOR: Record<string, string> = {
  common: '#cbd5e1',
  rare: '#38bdf8',
  epic: '#a855f7',
  legendary: '#f59e0b',
};

// Authentic Free Fire chamfered top-right corner polygons (outer border shell + inner fill)
const CHAMFER_LG =
  '[clip-path:polygon(0_0,calc(100%-13px)_0,100%_13px,100%_100%,0_100%)]';
const CHAMFER_SM =
  '[clip-path:polygon(0_0,calc(100%-9px)_0,100%_9px,100%_100%,0_100%)]';

/**
 * Authentic original Free Fire weapon switcher:
 * - Top wide chamfered card: ammo (or ∞ for melee) on the left, crisp white weapon silhouette on the right.
 *   Tap to reload the active weapon (or put the held gloo wall away and return to the weapon).
 * - Bottom row of 3 equal chamfered slot boxes tightly underneath for instant 1-tap switching.
 */
export function BRWeaponSwitcher({ hud, touchHud, onSwitchSlot, onReload, onOpenBackpack }: Props) {
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    setPulse(true);
    const t = window.setTimeout(() => setPulse(false), 160);
    return () => window.clearTimeout(t);
  }, [hud.activeSlot, hud.activeWeaponId]);

  const activeSlotObj = hud.slots[hud.activeSlot];
  const activeSpec = activeSlotObj ? WEAPON_SPECS[activeSlotObj.id] : null;
  const activeRarity = activeSpec ? RARITY_COLOR[activeSpec.rarity] ?? '#cbd5e1' : '#cbd5e1';

  // Always show the other 3 weapon slots underneath (empty ones render as dark chamfered boxes like Free Fire)
  const otherSlots = [0, 1, 2, 3].filter((idx) => idx !== hud.activeSlot);

  const handleActivePress = () => {
    if (hud.glooEquipped) {
      onReload();
      return;
    }
    if (!activeSlotObj || !activeSpec) return;
    if (activeSpec.ammoType === 'none') return;
    onReload();
  };

  const activeBorderClass = hud.glooEquipped
    ? 'bg-sky-400'
    : hud.reloading
    ? 'bg-amber-400'
    : pulse
    ? 'bg-amber-300'
    : 'bg-white/32';

  if (touchHud) {
    return (
      <div className="pointer-events-auto absolute right-3 top-[88px] z-30 flex items-start gap-1.5 sm:right-4">
        {/* Compact backpack toggle tucked cleanly to the left */}
        <button
          type="button"
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenBackpack();
          }}
          className={`mt-1 p-[1px] bg-white/25 transition-transform active:scale-95 ${CHAMFER_SM}`}
          aria-label="Abrir Mochila"
        >
          <span
            className={`flex h-9 w-9 touch-none select-none items-center justify-center bg-black/52 text-amber-300 ${CHAMFER_SM}`}
          >
            <Backpack className="h-4 w-4" />
          </span>
        </button>

        {/* Free Fire chamfered weapon stack: 1 wide active box on top + 3 equal boxes below */}
        <div className="flex w-[198px] flex-col gap-[3px]">
          {/* Top wide active weapon box — tap to reload (or put gloo away) */}
          <div
            className={`p-[1px] transition-transform duration-100 ${CHAMFER_LG} ${activeBorderClass} ${
              pulse ? 'scale-[1.03]' : ''
            }`}
          >
            <button
              type="button"
              data-hud-interactive="true"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleActivePress();
              }}
              aria-label={hud.glooEquipped ? 'Guardar gelo' : 'Recarregar arma'}
              className={`relative flex h-[54px] w-full touch-none select-none items-center justify-between overflow-hidden bg-black/48 px-3.5 text-white active:bg-white/12 ${CHAMFER_LG}`}
            >
              {/* Reload progress bar */}
              {hud.reloading && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/28"
                  style={{ width: `${Math.min(100, Math.max(0, hud.reloadProgress * 100))}%` }}
                />
              )}

              {activeSlotObj && activeSpec ? (
                <>
                  {/* Left: big crisp ammo count or ∞ infinity symbol */}
                  <div className="relative z-10 flex flex-col items-start justify-center leading-none">
                    {activeSpec.ammoType === 'none' ? (
                      <span className="text-[30px] font-light leading-none tracking-tight text-white">
                        ∞
                      </span>
                    ) : (
                      <div className="font-mono-tab flex items-baseline gap-0.5">
                        <span className="text-[24px] font-bold leading-none text-white">
                          {activeSlotObj.ammo}
                        </span>
                        <span className="text-[11px] font-semibold text-white/60">
                          /{activeSlotObj.reserve}
                        </span>
                      </div>
                    )}
                    {hud.glooEquipped ? (
                      <span className="mt-0.5 text-[7px] font-extrabold tracking-wider text-sky-300">
                        TIRAR GELO
                      </span>
                    ) : hud.reloading ? (
                      <span className="mt-0.5 text-[7px] font-extrabold tracking-wider text-amber-300">
                        RECARREGANDO
                      </span>
                    ) : (
                      activeSpec.scopeType !== 'none' && (
                        <span className="mt-0.5 text-[7px] font-bold tracking-wider text-amber-300/90">
                          {activeSpec.scopeType.toUpperCase()}
                        </span>
                      )
                    )}
                  </div>

                  {/* Right: large crisp white weapon silhouette */}
                  <BRWeaponIcon
                    weaponId={activeSlotObj.id}
                    className="relative z-10 h-9 w-[96px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]"
                  />

                  {/* Hairline bottom rarity accent */}
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] opacity-80"
                    style={{ backgroundColor: activeRarity }}
                  />
                </>
              ) : (
                <span className="mx-auto text-[10px] text-stone-400">Vazio</span>
              )}
            </button>
          </div>

          {/* Bottom row: 3 equal chamfered slot boxes */}
          <div className="grid grid-cols-3 gap-[3px]">
            {otherSlots.map((idx) => {
              const slot = hud.slots[idx];
              const spec = slot ? WEAPON_SPECS[slot.id] : null;
              const rarity = spec ? RARITY_COLOR[spec.rarity] ?? '#cbd5e1' : 'transparent';
              return (
                <div
                  key={idx}
                  className={`p-[1px] ${CHAMFER_SM} ${slot ? 'bg-white/24' : 'bg-white/14'}`}
                >
                  <button
                    type="button"
                    data-hud-interactive="true"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (slot) onSwitchSlot(idx);
                    }}
                    disabled={!slot}
                    aria-label={spec ? `Equipar ${spec.name}` : `Slot ${idx + 1} vazio`}
                    className={`relative flex h-[34px] w-full touch-none select-none items-center justify-center overflow-hidden ${
                      slot
                        ? 'bg-black/48 text-white/90 active:bg-amber-500/28'
                        : 'bg-black/38 text-transparent'
                    } ${CHAMFER_SM}`}
                  >
                    {slot && spec && (
                      <>
                        <BRWeaponIcon
                          weaponId={slot.id}
                          className="h-5 w-[50px] text-white/92"
                        />
                        <span
                          className="absolute inset-x-0 bottom-0 h-[2px] opacity-75"
                          style={{ backgroundColor: rarity }}
                        />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Desktop: matching Free Fire chamfered weapon stack in bottom-right
  return (
    <div className="pointer-events-auto absolute bottom-4 right-4 z-30 flex flex-col items-end gap-1.5">
      <div className="flex items-end gap-1.5">
        <button
          type="button"
          data-hud-interactive="true"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenBackpack();
          }}
          className={`p-[1px] bg-white/28 transition-transform hover:bg-amber-400/70 active:scale-95 ${CHAMFER_SM}`}
          title="Abrir Mochila (Tab / B)"
          aria-label="Abrir Mochila"
        >
          <span
            className={`flex h-[54px] w-[48px] flex-col items-center justify-center gap-0.5 bg-black/60 text-amber-300 ${CHAMFER_SM}`}
          >
            <Backpack className="h-4 w-4" />
            <span className="font-mono-tab text-[8px] font-bold text-white/80">TAB</span>
          </span>
        </button>

        <div className="flex w-[240px] flex-col gap-[4px]">
          {/* Top wide active weapon box */}
          <div
            className={`p-[1px] transition-transform duration-100 ${CHAMFER_LG} ${activeBorderClass} ${
              pulse ? 'scale-[1.02]' : ''
            }`}
          >
            <button
              type="button"
              data-hud-interactive="true"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleActivePress();
              }}
              title={hud.glooEquipped ? 'Clique para guardar o gelo' : 'Clique para recarregar (R)'}
              className={`relative flex h-[56px] w-full items-center justify-between overflow-hidden bg-black/58 px-4 text-white hover:bg-black/68 active:scale-[0.99] ${CHAMFER_LG}`}
            >
              {hud.reloading && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/26"
                  style={{ width: `${Math.min(100, Math.max(0, hud.reloadProgress * 100))}%` }}
                />
              )}
              {activeSlotObj && activeSpec ? (
                <>
                  <div className="relative z-10 flex flex-col items-start leading-none">
                    {activeSpec.ammoType === 'none' ? (
                      <span className="text-[30px] font-light leading-none text-white">∞</span>
                    ) : (
                      <div className="font-mono-tab flex items-baseline gap-1">
                        <span className="text-[24px] font-bold text-white">{activeSlotObj.ammo}</span>
                        <span className="text-[11px] text-white/60">/{activeSlotObj.reserve}</span>
                      </div>
                    )}
                    <span
                      className={`mt-0.5 text-[8px] font-bold tracking-wider ${
                        hud.glooEquipped
                          ? 'text-sky-300'
                          : hud.reloading
                          ? 'text-amber-300'
                          : 'text-white/65'
                      }`}
                    >
                      {hud.glooEquipped
                        ? 'TIRAR GELO'
                        : hud.reloading
                        ? 'RECARREGANDO'
                        : activeSpec.shortName}
                    </span>
                  </div>
                  <BRWeaponIcon
                    weaponId={activeSlotObj.id}
                    className="relative z-10 h-9 w-[112px] text-white"
                  />
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] opacity-85"
                    style={{ backgroundColor: activeRarity }}
                  />
                </>
              ) : (
                <span className="mx-auto text-[10px] text-stone-400">Vazio</span>
              )}
            </button>
          </div>

          {/* Bottom row: 3 equal chamfered slot boxes */}
          <div className="grid grid-cols-3 gap-[4px]">
            {otherSlots.map((idx) => {
              const slot = hud.slots[idx];
              const spec = slot ? WEAPON_SPECS[slot.id] : null;
              const rarity = spec ? RARITY_COLOR[spec.rarity] ?? '#cbd5e1' : 'transparent';
              return (
                <div
                  key={idx}
                  className={`p-[1px] ${CHAMFER_SM} ${
                    slot ? 'bg-white/25 hover:bg-amber-400/60' : 'bg-white/14'
                  }`}
                >
                  <button
                    type="button"
                    data-hud-interactive="true"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (slot) onSwitchSlot(idx);
                    }}
                    disabled={!slot}
                    title={spec ? `Equipar ${spec.name} (${idx + 1})` : `Slot ${idx + 1} vazio`}
                    className={`relative flex h-[36px] w-full items-center justify-center overflow-hidden ${
                      slot ? 'bg-black/52 text-white/90 hover:bg-black/68' : 'bg-black/38'
                    } ${CHAMFER_SM}`}
                  >
                    <span className="font-mono-tab absolute left-1.5 top-0.5 text-[7px] font-bold text-white/40">
                      {idx + 1}
                    </span>
                    {slot && spec && (
                      <>
                        <BRWeaponIcon weaponId={slot.id} className="h-5 w-[56px] text-white/92" />
                        <span
                          className="absolute inset-x-0 bottom-0 h-[2px] opacity-75"
                          style={{ backgroundColor: rarity }}
                        />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {!hud.pointerLocked && (
        <div className="border border-white/10 bg-[#0c111a]/75 px-2.5 py-0.5 text-[10px] text-stone-300/90">
          Clique na tela para travar mira · Tab Mochila
        </div>
      )}
    </div>
  );
}

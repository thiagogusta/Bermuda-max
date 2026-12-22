import { Package, RefreshCw, X } from 'lucide-react';
import { ALL_WEAPON_IDS, WEAPON_SPECS } from '../game/brWeapons';
import type { WeaponCategory, WeaponId } from '../game/brTypes';

interface Props {
  activeWeaponId: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  onRefillSupplies: () => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: WeaponCategory; label: string }> = [
  { id: 'ar', label: 'Fuzis (AR)' },
  { id: 'smg', label: 'Submetralhadoras' },
  { id: 'sg', label: 'Escopetas' },
  { id: 'sr', label: 'Sniper' },
  { id: 'pistol', label: 'Pistolas' },
  { id: 'melee', label: 'Corpo a Corpo' },
];

const RARITY_BORDER: Record<string, string> = {
  common: 'border-slate-500/40',
  rare: 'border-sky-400/55',
  epic: 'border-amber-400/65',
  legendary: 'border-red-400/75',
};

export function BRWeaponChestModal({
  activeWeaponId,
  onSelectWeapon,
  onRefillSupplies,
  onClose,
}: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 px-3 py-2"
      data-hud-interactive="true"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden border border-amber-400/40 bg-[#0d121c] text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#121926] px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider text-amber-400 leading-none">
                BAÚ DE ARMAS
              </h2>
              <p className="text-[10px] text-stone-400 mt-0.5">
                Escolha qualquer arma com munição infinita para treinar
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefillSupplies}
              className="flex items-center gap-1 border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 active:scale-95"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reabastecer
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center border border-white/20 text-stone-300 hover:bg-white/10 hover:text-white active:scale-95"
              aria-label="Fechar baú"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* All Weapons Grid grouped by Category */}
        <div className="overflow-y-auto px-3 py-2.5 sm:px-4 sm:py-3 space-y-3">
          {CATEGORIES.map((cat) => {
            const list = ALL_WEAPON_IDS.filter((id) => WEAPON_SPECS[id].category === cat.id);
            if (!list.length) return null;
            return (
              <div key={cat.id}>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400">
                  {cat.label}
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {list.map((id) => {
                    const spec = WEAPON_SPECS[id];
                    const equipped = id === activeWeaponId;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectWeapon(id)}
                        className={`flex flex-col items-start justify-between border p-2 text-left transition-colors active:scale-95 ${
                          equipped
                            ? 'border-amber-400 bg-amber-500/20'
                            : `${RARITY_BORDER[spec.rarity] ?? 'border-white/15'} bg-[#141b27] hover:bg-[#1b2434]`
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className="text-xs font-bold leading-tight truncate"
                            style={{ color: equipped ? '#fbbf24' : '#f8fafc' }}
                          >
                            {spec.name}
                          </span>
                          {spec.scopeType !== 'none' && (
                            <span className="shrink-0 rounded bg-amber-400/15 px-1 text-[9px] font-bold text-amber-300 border border-amber-400/40">
                              {spec.scopeType.toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex w-full items-center justify-between text-[10px] text-stone-400 font-mono-tab">
                          <span>Dano {spec.damage * spec.pellets}</span>
                          {equipped ? (
                            <span className="text-[9px] font-bold uppercase text-amber-300">Na mão</span>
                          ) : (
                            <span className="text-[9px] uppercase text-stone-400">Pegar</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

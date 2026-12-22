import { useState } from 'react';
import { Check, Coins, Crosshair, Lock, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import {
  ALL_SKIN_IDS,
  SKINS,
  WEAPON_SKINS,
  WEAPON_SKIN_IDS,
  type CareerStats,
  type SkinId,
  type SkinSpec,
  type WeaponId,
  type WeaponSkinId,
} from '../game/brTypes';
import { WEAPON_SPECS } from '../game/brWeapons';

interface Props {
  equippedSkin: SkinId;
  equippedWeaponSkin: WeaponSkinId;
  stats: CareerStats;
  onPreview: (id: SkinId) => void;
  onEquip: (id: SkinId) => void;
  onBuy: (id: SkinId) => boolean;
  onPreviewWeaponSkin: (id: WeaponSkinId, weaponId: WeaponId) => void;
  onEquipWeaponSkin: (id: WeaponSkinId) => void;
  onBuyWeaponSkin: (id: WeaponSkinId) => boolean;
  onClose: () => void;
}

const RARITY_LABEL: Record<SkinSpec['rarity'], { text: string; color: string }> = {
  base: { text: 'Base', color: '#94a3b8' },
  rara: { text: 'Rara', color: '#38bdf8' },
  epica: { text: 'Épica', color: '#c084fc' },
  lendaria: { text: 'Lendária', color: '#fbbf24' },
};

const PREVIEW_WEAPONS: WeaponId[] = ['ak47', 'm4a1', 'scar', 'xm8', 'mp40', 'ump', 'm1887', 'awm', 'desert'];

export function BRShopModal({
  equippedSkin,
  equippedWeaponSkin,
  stats,
  onPreview,
  onEquip,
  onBuy,
  onPreviewWeaponSkin,
  onEquipWeaponSkin,
  onBuyWeaponSkin,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'chars' | 'weapons'>('chars');
  const [selectedId, setSelectedId] = useState<SkinId>(equippedSkin);
  const [selectedWeaponSkinId, setSelectedWeaponSkinId] = useState<WeaponSkinId>(equippedWeaponSkin);
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>('ak47');
  const [feedback, setFeedback] = useState<string | null>(null);

  const selected = SKINS[selectedId];
  const owned = stats.unlockedSkins.includes(selectedId);
  const equipped = equippedSkin === selectedId;
  const canAfford = stats.coins >= selected.price;
  const rarity = RARITY_LABEL[selected.rarity];

  const selWep = WEAPON_SKINS[selectedWeaponSkinId];
  const wepOwned = stats.unlockedWeaponSkins.includes(selectedWeaponSkinId);
  const wepEquipped = equippedWeaponSkin === selectedWeaponSkinId;
  const wepCanAfford = stats.coins >= selWep.price;
  const wepRarity = RARITY_LABEL[selWep.rarity];

  const handleTab = (next: 'chars' | 'weapons') => {
    setTab(next);
    setFeedback(null);
    if (next === 'weapons') {
      onPreviewWeaponSkin(selectedWeaponSkinId, previewWeapon);
    } else {
      onPreview(selectedId);
    }
  };

  const handleSelect = (id: SkinId) => {
    setSelectedId(id);
    setFeedback(null);
    onPreview(id);
  };

  const handleSelectWeaponSkin = (id: WeaponSkinId) => {
    setSelectedWeaponSkinId(id);
    setFeedback(null);
    onPreviewWeaponSkin(id, previewWeapon);
  };

  const handlePickWeaponModel = (wid: WeaponId) => {
    setPreviewWeapon(wid);
    onPreviewWeaponSkin(selectedWeaponSkinId, wid);
  };

  const handleAction = () => {
    if (tab === 'chars') {
      if (equipped) return;
      if (owned) {
        onEquip(selectedId);
        setFeedback(`${selected.name} equipado!`);
        return;
      }
      const ok = onBuy(selectedId);
      if (ok) {
        setFeedback(`${selected.name} comprado e equipado!`);
      } else {
        setFeedback(`Faltam ${selected.price - stats.coins} moedas`);
      }
    } else {
      if (wepEquipped) return;
      if (wepOwned) {
        onEquipWeaponSkin(selectedWeaponSkinId);
        setFeedback(`${selWep.name} equipada!`);
        return;
      }
      const ok = onBuyWeaponSkin(selectedWeaponSkinId);
      if (ok) {
        setFeedback(`${selWep.name} comprada e equipada!`);
      } else {
        setFeedback(`Faltam ${selWep.price - stats.coins} moedas`);
      }
    }
  };

  return (
    <div
      className="safe-area-hud pointer-events-none fixed inset-0 z-30 flex items-center justify-start px-3 py-2.5 sm:px-6 sm:py-4"
      style={{
        background:
          'linear-gradient(90deg, rgba(9,13,20,0.92) 0%, rgba(9,13,20,0.68) 44%, rgba(9,13,20,0.0) 100%)',
      }}
    >
      {/* Left-docked Shop panel leaving the live 3D character on the right 100% unobstructed and draggable 360° */}
      <div className="pointer-events-auto flex max-h-[92dvh] w-full max-w-[365px] sm:max-w-[420px] flex-col border border-white/20 bg-[#0f1623]/95 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/15 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-amber-400" />
            <span className="font-display text-xl font-bold tracking-wider text-white">
              LOJA
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono-tab text-xs font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              {stats.coins}
            </span>
            <button
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center border border-white/20 bg-black/50 text-stone-200 hover:bg-black/80"
              aria-label="Fechar loja"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs: Personagens | Armas */}
        <div className="grid shrink-0 grid-cols-2 border-b border-white/15 bg-black/40">
          <button
            type="button"
            onClick={() => handleTab('chars')}
            className={`flex items-center justify-center gap-1.5 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors ${
              tab === 'chars'
                ? 'border-b-2 border-amber-400 bg-amber-500/15 text-amber-300'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Personagens
          </button>
          <button
            type="button"
            onClick={() => handleTab('weapons')}
            className={`flex items-center justify-center gap-1.5 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors ${
              tab === 'weapons'
                ? 'border-b-2 border-amber-400 bg-amber-500/15 text-amber-300'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            Skins de Armas
          </button>
        </div>

        {tab === 'chars' ? (
          /* Scrollable 2-col character skin grid */
          <div className="grid flex-1 grid-cols-2 gap-1.5 overflow-y-auto p-2.5 sm:gap-2 sm:p-3">
            {ALL_SKIN_IDS.map((id) => {
              const s = SKINS[id];
              const isOwned = stats.unlockedSkins.includes(id);
              const isEquipped = equippedSkin === id;
              const isSel = selectedId === id;
              const rar = RARITY_LABEL[s.rarity];
              return (
                <button
                  key={id}
                  onClick={() => handleSelect(id)}
                  className={`flex flex-col items-start border p-2 text-left transition-colors ${
                    isSel
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-white/15 bg-black/45 hover:border-white/35'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5 truncate text-xs font-bold text-white">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                        style={{ backgroundColor: s.swatch }}
                      />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span
                      className="shrink-0 text-[9px] font-semibold uppercase"
                      style={{ color: rar.color }}
                    >
                      {rar.text}
                    </span>
                  </div>

                  <div
                    className="mt-1 flex items-center gap-1 text-[10px] font-medium"
                    style={{ color: s.abilityColor }}
                  >
                    <Sparkles className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{s.abilityShort}</span>
                  </div>

                  <div className="mt-1.5 flex w-full items-center justify-between border-t border-white/10 pt-1 text-[10px] font-mono-tab">
                    {isEquipped ? (
                      <span className="flex items-center gap-1 font-bold text-emerald-300">
                        <Check className="h-3 w-3" />
                        Equipado
                      </span>
                    ) : isOwned ? (
                      <span className="text-stone-300">Adquirida</span>
                    ) : (
                      <span
                        className={`flex items-center gap-1 font-bold ${
                          stats.coins >= s.price ? 'text-amber-300' : 'text-red-400'
                        }`}
                      >
                        <Lock className="h-2.5 w-2.5" />
                        {s.price}
                      </span>
                    )}
                    <span className="text-[9px] text-stone-400">{s.role}</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* Weapon Skins Tab */
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2.5 sm:p-3">
            {/* Weapon Model Preview Selector */}
            <div className="flex flex-wrap gap-1">
              {PREVIEW_WEAPONS.map((wid) => {
                const active = previewWeapon === wid;
                return (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => handlePickWeaponModel(wid)}
                    className={`border px-2 py-1 text-[10px] font-bold transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500 text-stone-950'
                        : 'border-white/15 bg-black/50 text-stone-300 hover:text-white'
                    }`}
                  >
                    {WEAPON_SPECS[wid].name}
                  </button>
                );
              })}
            </div>

            {/* 2-col Weapon Skin Grid */}
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {WEAPON_SKIN_IDS.map((id) => {
                const ws = WEAPON_SKINS[id];
                const isOwned = stats.unlockedWeaponSkins.includes(id);
                const isEquipped = equippedWeaponSkin === id;
                const isSel = selectedWeaponSkinId === id;
                const rar = RARITY_LABEL[ws.rarity];
                return (
                  <button
                    key={id}
                    onClick={() => handleSelectWeaponSkin(id)}
                    className={`flex flex-col items-start border p-2 text-left transition-colors ${
                      isSel
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-white/15 bg-black/45 hover:border-white/35'
                    }`}
                  >
                    <div
                      className="mb-1.5 h-3.5 w-full border border-white/25"
                      style={{ background: ws.swatch }}
                    />
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-bold text-white">{ws.name}</span>
                      <span
                        className="shrink-0 text-[9px] font-semibold uppercase"
                        style={{ color: rar.color }}
                      >
                        {rar.text}
                      </span>
                    </div>
                    <div className="mt-1 flex w-full items-center justify-between border-t border-white/10 pt-1 text-[10px] font-mono-tab">
                      {isEquipped ? (
                        <span className="flex items-center gap-1 font-bold text-emerald-300">
                          <Check className="h-3 w-3" />
                          Equipada
                        </span>
                      ) : isOwned ? (
                        <span className="text-stone-300">Adquirida</span>
                      ) : (
                        <span
                          className={`flex items-center gap-1 font-bold ${
                            stats.coins >= ws.price ? 'text-amber-300' : 'text-red-400'
                          }`}
                        >
                          <Lock className="h-2.5 w-2.5" />
                          {ws.price}
                        </span>
                      )}
                      <span className="text-[9px] text-stone-400">Todas</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Item Action Footer */}
        <div className="shrink-0 border-t border-white/15 bg-black/55 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0">
              {tab === 'chars' ? (
                <>
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <span className="truncate">{selected.name}</span>
                    <span
                      className="text-[9px] font-semibold uppercase"
                      style={{ color: rarity.color }}
                    >
                      {rarity.text}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-stone-300">{selected.abilityDesc}</div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <span className="truncate">{selWep.name}</span>
                    <span
                      className="text-[9px] font-semibold uppercase"
                      style={{ color: wepRarity.color }}
                    >
                      {wepRarity.text}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-stone-300">{selWep.desc}</div>
                </>
              )}
            </div>
            <button
              onClick={handleAction}
              disabled={
                tab === 'chars'
                  ? equipped || (!owned && !canAfford)
                  : wepEquipped || (!wepOwned && !wepCanAfford)
              }
              className={`shrink-0 px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                (tab === 'chars' ? equipped : wepEquipped)
                  ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                  : (tab === 'chars' ? owned : wepOwned)
                  ? 'bg-stone-100 text-stone-950 hover:bg-white'
                  : (tab === 'chars' ? canAfford : wepCanAfford)
                  ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                  : 'border border-white/15 bg-stone-800 text-stone-400'
              }`}
            >
              {tab === 'chars'
                ? equipped
                  ? 'Equipado'
                  : owned
                  ? 'Equipar'
                  : `Comprar · ${selected.price}`
                : wepEquipped
                ? 'Equipada'
                : wepOwned
                ? 'Equipar'
                : `Comprar · ${selWep.price}`}
            </button>
          </div>
          {feedback && (
            <div className="mt-1.5 text-[10px] font-medium text-amber-300">{feedback}</div>
          )}
        </div>
      </div>
    </div>
  );
}

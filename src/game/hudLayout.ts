export type HudControlId =
  | 'joystick'
  | 'fire'
  | 'fireLeft'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'reload'
  | 'gloo'
  | 'medkit'
  | 'sprint'
  | 'skill'
  | 'quickSwap'
  | 'pickup';

export type HudPresetId = '2dedos' | '3dedos' | '4dedos';

export interface HudControlConfig {
  x: number; // % of viewport width (center)
  y: number; // % of viewport height (center)
  scale: number; // 0.6 .. 1.8
  opacity: number; // 0.25 .. 1.0
  visible: boolean;
}

export type HudLayout = Record<HudControlId, HudControlConfig>;

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  joystick: 'Analógico',
  fire: 'Atirar',
  fireLeft: 'Atirar Esq.',
  ads: 'Mira',
  jump: 'Pular',
  crouch: 'Agachar',
  prone: 'Deitar',
  reload: 'Recarregar',
  gloo: 'Parede de Gel',
  medkit: 'Kit Médico',
  sprint: 'Correr',
  skill: 'Habilidade',
  quickSwap: 'Troca Rápida',
  pickup: 'Pegar / Comer',
};

export const HUD_CONTROL_ORDER: HudControlId[] = [
  'joystick',
  'fire',
  'fireLeft',
  'ads',
  'jump',
  'crouch',
  'prone',
  'reload',
  'gloo',
  'medkit',
  'sprint',
  'skill',
  'quickSwap',
  'pickup',
];

export const HUD_PRESETS: Record<HudPresetId, HudLayout> = {
  '2dedos': {
    joystick: { x: 14, y: 76, scale: 1.05, opacity: 0.85, visible: true },
    sprint: { x: 14, y: 51, scale: 0.9, opacity: 0.85, visible: true },
    medkit: { x: 26, y: 80, scale: 0.95, opacity: 0.9, visible: true },
    gloo: { x: 34, y: 80, scale: 1.0, opacity: 0.92, visible: true },
    fireLeft: { x: 13, y: 34, scale: 1.0, opacity: 0.85, visible: false },
    fire: { x: 85, y: 72, scale: 1.12, opacity: 0.92, visible: true },
    ads: { x: 91, y: 49, scale: 1.0, opacity: 0.88, visible: true },
    jump: { x: 82, y: 52, scale: 1.0, opacity: 0.88, visible: true },
    crouch: { x: 74, y: 80, scale: 0.95, opacity: 0.88, visible: true },
    prone: { x: 66, y: 83, scale: 0.85, opacity: 0.82, visible: true },
    reload: { x: 73, y: 63, scale: 0.92, opacity: 0.85, visible: true },
    skill: { x: 42, y: 80, scale: 1.0, opacity: 0.92, visible: true },
    quickSwap: { x: 69, y: 50, scale: 1.0, opacity: 0.88, visible: true },
    pickup: { x: 60, y: 36, scale: 1.0, opacity: 0.96, visible: true },
  },
  '3dedos': {
    joystick: { x: 13, y: 77, scale: 1.0, opacity: 0.8, visible: true },
    sprint: { x: 24, y: 64, scale: 0.88, opacity: 0.8, visible: true },
    medkit: { x: 27, y: 83, scale: 0.9, opacity: 0.88, visible: true },
    gloo: { x: 23, y: 46, scale: 1.12, opacity: 0.92, visible: true },
    fireLeft: { x: 12, y: 34, scale: 1.18, opacity: 0.9, visible: true },
    fire: { x: 85, y: 73, scale: 1.08, opacity: 0.9, visible: true },
    ads: { x: 90, y: 48, scale: 1.05, opacity: 0.88, visible: true },
    jump: { x: 80, y: 52, scale: 1.02, opacity: 0.88, visible: true },
    crouch: { x: 72, y: 79, scale: 1.02, opacity: 0.9, visible: true },
    prone: { x: 64, y: 84, scale: 0.85, opacity: 0.8, visible: true },
    reload: { x: 72, y: 63, scale: 0.92, opacity: 0.85, visible: true },
    skill: { x: 35, y: 83, scale: 1.0, opacity: 0.92, visible: true },
    quickSwap: { x: 22, y: 31, scale: 1.0, opacity: 0.88, visible: true },
    pickup: { x: 60, y: 36, scale: 1.0, opacity: 0.96, visible: true },
  },
  '4dedos': {
    joystick: { x: 12, y: 77, scale: 0.96, opacity: 0.78, visible: true },
    sprint: { x: 22, y: 65, scale: 0.85, opacity: 0.78, visible: true },
    medkit: { x: 30, y: 85, scale: 0.88, opacity: 0.85, visible: true },
    gloo: { x: 23, y: 31, scale: 1.12, opacity: 0.92, visible: true },
    fireLeft: { x: 11, y: 29, scale: 1.22, opacity: 0.92, visible: true },
    fire: { x: 85, y: 75, scale: 1.05, opacity: 0.88, visible: true },
    ads: { x: 89, y: 27, scale: 1.12, opacity: 0.92, visible: true },
    jump: { x: 78, y: 28, scale: 1.08, opacity: 0.92, visible: true },
    crouch: { x: 72, y: 46, scale: 1.02, opacity: 0.9, visible: true },
    prone: { x: 66, y: 85, scale: 0.85, opacity: 0.8, visible: true },
    reload: { x: 91, y: 50, scale: 0.95, opacity: 0.86, visible: true },
    skill: { x: 33, y: 46, scale: 1.04, opacity: 0.92, visible: true },
    quickSwap: { x: 22, y: 48, scale: 1.0, opacity: 0.88, visible: true },
    pickup: { x: 56, y: 38, scale: 1.0, opacity: 0.96, visible: true },
  },
};

export const HUD_STORAGE_KEY = 'bermuda_max_hud_layout_v1';

export function cloneLayout(layout: HudLayout): HudLayout {
  const out = {} as HudLayout;
  for (const id of HUD_CONTROL_ORDER) {
    out[id] = { ...layout[id] };
  }
  return out;
}

export function loadHudLayout(): HudLayout {
  try {
    const raw = localStorage.getItem(HUD_STORAGE_KEY);
    if (!raw) return cloneLayout(HUD_PRESETS['2dedos']);
    const parsed = JSON.parse(raw) as Partial<HudLayout>;
    const base = cloneLayout(HUD_PRESETS['2dedos']);
    for (const id of HUD_CONTROL_ORDER) {
      const c = parsed[id];
      if (!c) continue;
      base[id] = {
        x: clamp(Number(c.x), 4, 96, base[id].x),
        y: clamp(Number(c.y), 8, 94, base[id].y),
        scale: clamp(Number(c.scale), 0.6, 1.8, base[id].scale),
        opacity: clamp(Number(c.opacity), 0.25, 1, base[id].opacity),
        visible: typeof c.visible === 'boolean' ? c.visible : base[id].visible,
      };
    }
    return base;
  } catch {
    return cloneLayout(HUD_PRESETS['2dedos']);
  }
}

export function saveHudLayout(layout: HudLayout): void {
  try {
    localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors
  }
}

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

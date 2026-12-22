import type { WeaponId } from '../game/brTypes';

interface Props {
  weaponId: WeaponId;
  className?: string;
}

/**
 * High-contrast monochrome SVG silhouettes inspired by classic battle royale weapon HUD slots.
 */
export function BRWeaponIcon({ weaponId, className = 'h-5 w-12' }: Props) {
  switch (weaponId) {
    case 'ak47':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M2 16l14-4 1-2h28l4 1h20v2.5H50v2.5H39l-2 9-4-1 1-8h-5l-4 7-4-1 2-6-6 0-12 5-3-1z" />
          <path d="M68 10h2v3h-2zM35 8h7v2h-7z" />
        </svg>
      );
    case 'm4a1':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M2 14h15l2-3h30l2 1h25v2H54v2H41l-1 8-4-.5.5-7.5h-6l-2.5 7-4-.5 1.5-6.5H19l-3 5-3-.5 2-4.5H2v-2z" />
          <path d="M26 7h12v4h-2V9h-8v2h-2V7zM69 9h2v3h-2z" />
        </svg>
      );
    case 'scar':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M2 12h18l2-3h31v2h22v2.5H53v2.5H40l-1 8-4-.5.5-7.5h-6l-2.5 7-4-.5 1.5-6.5H19l-1 6-14 0-2-2v-6z" />
          <path d="M29 6h14v3H29z" />
        </svg>
      );
    case 'xm8':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          {/* Iconic XM8 curved carry handle & integrated 2X optic pod */}
          <path d="M4 13h14c3-5 10-7 21-7h10l3 4h19v2.5H54v2.5H41l-2 9-4-.5 1.5-8.5H30l-2.5 7-4-.5 1.5-6.5H19l-4 5-11 0 0-7z" />
          <path d="M25 10h16c0-1.5-2-2.2-8-2.2S25 8.5 25 10z" fill="#0c111a" opacity="0.65" />
          <circle cx="45" cy="8.5" r="2.1" />
        </svg>
      );
    case 'ump':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          {/* Compact tactical UMP with straight .45 mag & vertical foregrip */}
          <path d="M8 12h14l1-2.5h29v2h15v2.8H53v1.7h-4v7h-3.5v-7H38l-1.5 10-4-.4 1.2-9.6H27l-2.5 7-3.8-.5 1.8-6.5H14l-3 4-3-1 0-7z" />
          <path d="M28 6.5h12v3H28z" />
          <rect x="46" y="16" width="3" height="6" rx="0.8" />
        </svg>
      );
    case 'mp40':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M6 12h16v2H10v2h12v-1h31v2h18v2.2H52V18H40l-1 8.5h-4l.5-8.5h-6l-2 6.5h-4l1.5-6.5H20V14H6v-2z" />
          <path d="M35 8h5v3h-5z" />
        </svg>
      );
    case 'm1014':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M3 16l16-4h40v-1h16v2.5H59v2.2H34l-3 1-11 4-14 3-3-1.5v-6z" />
          <path d="M41 16h14v2.2H41z" />
        </svg>
      );
    case 'm1887':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M4 17l13-5h57v2.4H41v2.2H27c-1 2.2-2.6 4.4-5.5 4.4-1.5 0-2.8-.6-3.2-1.8l-11 5.2L4 22.5V17z" />
          <path d="M19 16.6h6v2.2h-6z" fill="#0c111a" opacity="0.65" />
        </svg>
      );
    case 'awm':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          {/* Long sniper barrel + elevated 4X scope + thumbhole stock */}
          <path d="M1 14h20l2-1.5h28v1h28v2.2H51v2H38v5.5h-4.5v-5.5H27l-2 5h-4.5l1.5-5H13l-2 4H1v-7.7z" />
          <path d="M23 6.5h20l2 1.2v2.4l-2 1.2H23l-2-1.2V7.7l2-1.2z" />
          <path d="M27 10.5h2v2.5h-2zM38 10.5h2v2.5h-2z" />
        </svg>
      );
    case 'desert':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          {/* Iconic heavy Desert Eagle triangular barrel & bulky slide */}
          <path d="M18 8h38l5 1.5v6.5H39l-2 1-4 9.5h-9.5l3-9.5H23l-4-2v-3l-1-4z" />
          <path d="M35 16h6.5v2.2H35z" fill="#0c111a" opacity="0.65" />
          <rect x="44" y="6.8" width="10" height="1.8" />
        </svg>
      );
    case 'g18':
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <path d="M22 9h31v5.8H37l-2.5 10.5h-7.5l2.5-10.5h-5.5L22 12V9z" />
          <path d="M33 14.8h5.5v2H33z" fill="#0c111a" opacity="0.6" />
        </svg>
      );
    case 'pan':
    default:
      return (
        <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="52" cy="14" r="10.5" />
          <circle cx="52" cy="14" r="7.2" fill="#0c111a" opacity="0.45" />
          <rect x="14" y="11.5" width="29" height="5" rx="2.5" />
          <circle cx="18" cy="14" r="1.2" fill="#0c111a" />
        </svg>
      );
  }
}

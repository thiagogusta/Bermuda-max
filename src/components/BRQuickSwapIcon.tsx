/**
 * Authentic Free Fire "Troca Rápida" (Quick Weapon Switch) SVG glyph:
 * angled white pistol silhouette framed by two sweeping curved swap arrows.
 */
export function BRQuickSwapIcon({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Top-right sweeping curved arrow */}
      <path
        d="M21 15.5C30.5 11.2 40.5 13.8 46.5 21.2L49.5 18.8L48.6 26.8L40.8 24.4L43.4 22.6C38.6 16.9 30.2 14.2 21 15.5Z"
        fill="currentColor"
      />
      {/* Bottom-left sweeping curved arrow */}
      <path
        d="M43 48.5C33.5 52.8 23.5 50.2 17.5 42.8L14.5 45.2L15.4 37.2L23.2 39.6L20.6 41.4C25.4 47.1 33.8 49.8 43 48.5Z"
        fill="currentColor"
      />
      {/* Angled pistol silhouette pointing up-left */}
      <g transform="rotate(-14 32 32)">
        <path
          d="M17.5 22.5H20L21.2 21.2H41.5L43.5 23.8L45.2 23.2L44.2 26.2L46.4 26.8L43.8 28.4L39.6 28.6L43 41.6L35.2 43.2L31.4 32.4L27.2 32.4L26.5 29.2L17.2 28.5L16 25.8L17.5 22.5Z"
          fill="currentColor"
        />
        {/* Trigger guard cutout */}
        <path
          d="M28.2 29.2H31.2L31.8 31.3H28.9L28.2 29.2Z"
          fill="rgba(0,0,0,0.68)"
        />
      </g>
    </svg>
  );
}

import type { ScopeType } from '../game/brTypes';

interface BRScopeOverlayProps {
  scopeType: ScopeType;
  targetLocked: boolean;
  weaponName: string;
}

export function BRScopeOverlay({ scopeType, targetLocked, weaponName }: BRScopeOverlayProps) {
  if (scopeType === 'none') return null;

  const is2x = scopeType === '2x';

  if (is2x) {
    // Authentic Free Fire 2X tactical optic:
    // Clear peripheral vision around a realistic matte-black metallic housing, knurled top/right turrets,
    // lower tactical rail mount, and a glowing cyan hollow ring + center dot reticle.
    const reticleColor = targetLocked ? '#ff3b3b' : '#00f5c4';
    const reticleGlow = targetLocked ? 'rgba(255,59,59,0.55)' : 'rgba(0,245,196,0.5)';

    return (
      <div
        className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="relative h-[78vmin] w-[78vmin] max-h-[82vh] max-w-[82vh]">
          <svg viewBox="0 0 460 460" className="h-full w-full overflow-visible">
            <defs>
              <radialGradient id="ff2x-glass" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(0,0,0,0)" />
                <stop offset="72%" stopColor="rgba(8,14,20,0.03)" />
                <stop offset="88%" stopColor="rgba(0,0,0,0.28)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.72)" />
              </radialGradient>
              <radialGradient id="ff2x-reticle-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={reticleGlow} />
                <stop offset="55%" stopColor={reticleGlow} stopOpacity="0.22" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
              <linearGradient id="ff2x-housing" x1="15%" y1="10%" x2="88%" y2="90%">
                <stop offset="0%" stopColor="#3c4047" />
                <stop offset="22%" stopColor="#1d1f24" />
                <stop offset="55%" stopColor="#0f1115" />
                <stop offset="82%" stopColor="#26292e" />
                <stop offset="100%" stopColor="#111317" />
              </linearGradient>
              <linearGradient id="ff2x-metal-bevel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#595f68" />
                <stop offset="35%" stopColor="#1c1f24" />
                <stop offset="70%" stopColor="#0c0d10" />
                <stop offset="100%" stopColor="#434851" />
              </linearGradient>
              <linearGradient id="ff2x-turret" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#121417" />
                <stop offset="28%" stopColor="#3b3f46" />
                <stop offset="68%" stopColor="#17191d" />
                <stop offset="100%" stopColor="#2a2d33" />
              </linearGradient>
              <linearGradient id="ff2x-turret-v" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#14161a" />
                <stop offset="32%" stopColor="#3e4249" />
                <stop offset="72%" stopColor="#15171b" />
                <stop offset="100%" stopColor="#2c2f35" />
              </linearGradient>
              <linearGradient id="ff2x-sheen" x1="10%" y1="5%" x2="70%" y2="65%">
                <stop offset="0%" stopColor="rgba(210,235,255,0.16)" />
                <stop offset="45%" stopColor="rgba(255,255,255,0.03)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
              <clipPath id="ff2x-lens-clip">
                <circle cx="230" cy="222" r="158" />
              </clipPath>
            </defs>

            {/* Lower tactical weapon mount base curving down to bottom edge */}
            <g>
              <path
                d="M150 364 L310 364 L322 462 L138 462 Z"
                fill="url(#ff2x-housing)"
                stroke="#07080a"
                strokeWidth="3"
              />
              {/* Central recessed mount slots */}
              <rect x="206" y="402" width="14" height="58" rx="6" fill="#090b0e" stroke="#2c3037" strokeWidth="1.5" />
              <rect x="240" y="402" width="14" height="58" rx="6" fill="#090b0e" stroke="#2c3037" strokeWidth="1.5" />
              {/* Left & right angled support shoulders */}
              <path d="M138 456 L176 382 L192 388 L174 458 Z" fill="#1b1e23" stroke="#363a42" strokeWidth="1.2" />
              <path d="M322 456 L284 382 L268 388 L286 458 Z" fill="#1b1e23" stroke="#363a42" strokeWidth="1.2" />
              {/* Small silver bolts on lower left mount */}
              <circle cx="174" cy="404" r="4.2" fill="#2c3037" stroke="#5b6069" strokeWidth="1.1" />
              <circle cx="182" cy="417" r="3.6" fill="#2c3037" stroke="#5b6069" strokeWidth="1.1" />
              {/* Right side round knurled adjustment dial/cap */}
              <circle cx="330" cy="416" r="24" fill="#15171b" stroke="#3a3f47" strokeWidth="2.5" />
              <circle cx="330" cy="416" r="17" fill="#0d0f12" stroke="#4f545d" strokeWidth="1.5" />
              <circle cx="330" cy="416" r="11" fill="#1d2026" stroke="#2e3239" strokeWidth="1.2" />
              {/* Left lower angled grip rail */}
              <rect x="92" y="438" width="66" height="24" rx="5" fill="url(#ff2x-turret-v)" stroke="#090a0d" strokeWidth="2" />
              {[104, 114, 124, 134, 144].map((rx) => (
                <line key={rx} x1={rx} y1="440" x2={rx} y2="460" stroke="#0c0d10" strokeWidth="2" />
              ))}
            </g>

            {/* Top elevation knurled turret knob */}
            <g>
              <rect
                x="170"
                y="12"
                width="120"
                height="42"
                rx="6"
                fill="url(#ff2x-turret)"
                stroke="#07080a"
                strokeWidth="2.5"
              />
              {[20, 28, 36, 44].map((ry) => (
                <line key={ry} x1="173" y1={ry} x2="287" y2={ry} stroke="#0b0d10" strokeWidth="2" strokeOpacity="0.82" />
              ))}
              {[184, 198, 212, 226, 240, 254, 268, 280].map((rx) => (
                <line key={rx} x1={rx} y1="14" x2={rx} y2="52" stroke="rgba(255,255,255,0.12)" strokeWidth="1.4" />
              ))}
              <rect x="180" y="0" width="100" height="14" rx="4" fill="#1c1f24" stroke="#454a53" strokeWidth="1.4" />
            </g>

            {/* Right side windage knurled turret knob */}
            <g>
              <rect
                x="378"
                y="144"
                width="48"
                height="136"
                rx="7"
                fill="url(#ff2x-turret-v)"
                stroke="#07080a"
                strokeWidth="2.5"
              />
              {[388, 397, 406, 415].map((rx) => (
                <line key={rx} x1={rx} y1="148" x2={rx} y2="276" stroke="#0b0d10" strokeWidth="2.1" strokeOpacity="0.84" />
              ))}
              {[160, 176, 192, 208, 224, 240, 256].map((ry) => (
                <line key={ry} x1="380" y1={ry} x2="424" y2={ry} stroke="rgba(255,255,255,0.1)" strokeWidth="1.4" />
              ))}
              {/* Right turret protective cap rim */}
              <rect x="424" y="156" width="14" height="112" rx="4" fill="#23262c" stroke="#4a4f58" strokeWidth="1.4" />
            </g>

            {/* Clear optic lens interior with subtle inner rim shadow & glass sheen */}
            <g clipPath="url(#ff2x-lens-clip)">
              <circle cx="230" cy="222" r="158" fill="url(#ff2x-glass)" />
              {/* Subtle inner glass arc reflection */}
              <path
                d="M112 162 A136 136 0 0 1 215 74"
                fill="none"
                stroke="rgba(200,232,255,0.18)"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <ellipse
                cx="178"
                cy="144"
                rx="88"
                ry="32"
                transform="rotate(-24 178 144)"
                fill="url(#ff2x-sheen)"
              />

              {/* Iconic Free Fire 2X glowing cyan hollow ring + center dot reticle */}
              <circle cx="230" cy="222" r="24" fill="url(#ff2x-reticle-glow)" />
              <circle
                cx="230"
                cy="222"
                r="10.5"
                fill="none"
                stroke={reticleColor}
                strokeWidth="2.8"
              />
              <circle
                cx="230"
                cy="222"
                r="10.5"
                fill="none"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="0.9"
              />
              <circle cx="230" cy="222" r="2.6" fill={reticleColor} />
            </g>

            {/* Thick sculpted outer matte-black scope housing ring */}
            <circle cx="230" cy="222" r="174" fill="none" stroke="#08090c" strokeWidth="6" />
            <circle cx="230" cy="222" r="168" fill="none" stroke="url(#ff2x-housing)" strokeWidth="26" />
            {/* Inner metallic chamfered bevel catching subtle light */}
            <circle cx="230" cy="222" r="157" fill="none" stroke="url(#ff2x-metal-bevel)" strokeWidth="5.5" />
            <circle
              cx="230"
              cy="222"
              r="180"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1.4"
            />
          </svg>
        </div>
      </div>
    );
  }

  // ---------- CLASSIC FREE FIRE AWM 4X SNIPER SCOPE ----------
  const lensSize = '68vmin';
  const dotColor = targetLocked ? '#ff2d2d' : '#fbbf24';
  const maskId = 'ff-scope-mask-4x';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Matte outer blackout with crisp circular optical cutout */}
      <svg
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            <circle cx="50%" cy="50%" r="33vmin" fill="black" />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(3, 4, 7, 0.96)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Optical housing, machined gunmetal bezel, glass reflection, and Free Fire 4X reticle */}
      <div
        className="relative flex items-center justify-center"
        style={{ width: lensSize, height: lensSize }}
      >
        <svg viewBox="0 0 400 400" className="h-full w-full overflow-visible">
          <defs>
            <radialGradient id="ff-lens-vignette" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(0,0,0,0)" />
              <stop offset="76%" stopColor="rgba(0,0,0,0.03)" />
              <stop offset="92%" stopColor="rgba(0,0,0,0.34)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.72)" />
            </radialGradient>
            <linearGradient id="ff-bezel-metal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3b424d" />
              <stop offset="30%" stopColor="#1b1f26" />
              <stop offset="68%" stopColor="#0f1217" />
              <stop offset="100%" stopColor="#2f3640" />
            </linearGradient>
            <linearGradient id="ff-glass-sheen" x1="15%" y1="10%" x2="65%" y2="65%">
              <stop offset="0%" stopColor="rgba(186,230,253,0.16)" />
              <stop offset="38%" stopColor="rgba(255,255,255,0.04)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
            <clipPath id="ff-lens-clip">
              <circle cx="200" cy="200" r="186" />
            </clipPath>
          </defs>

          <g clipPath="url(#ff-lens-clip)">
            <circle cx="200" cy="200" r="186" fill="url(#ff-lens-vignette)" />
            <ellipse
              cx="148"
              cy="118"
              rx="118"
              ry="48"
              transform="rotate(-26 148 118)"
              fill="url(#ff-glass-sheen)"
            />

            <g>
              <line x1="14" y1="200" x2="386" y2="200" stroke="#0b0d12" strokeWidth="1.25" strokeOpacity="0.92" />
              <line x1="200" y1="14" x2="200" y2="386" stroke="#0b0d12" strokeWidth="1.25" strokeOpacity="0.92" />
              <rect x="14" y="196.8" width="76" height="6.4" fill="#080a0d" />
              <rect x="310" y="196.8" width="76" height="6.4" fill="#080a0d" />
              <rect x="196.8" y="302" width="6.4" height="84" fill="#080a0d" />
              <rect x="197.4" y="14" width="5.2" height="58" fill="#080a0d" />
              {[114, 136, 158, 180, 220, 242, 264, 286].map((x) => (
                <circle key={`hx-${x}`} cx={x} cy="200" r="2.1" fill="#090b0f" />
              ))}
              {[114, 136, 158, 180, 220, 242, 264, 286].map((y) => (
                <circle key={`vy-${y}`} cx="200" cy={y} r="2.1" fill="#090b0f" />
              ))}
              {[
                { y: 230, half: 10 },
                { y: 252, half: 16 },
                { y: 274, half: 22 },
              ].map((t) => (
                <line
                  key={`rf-${t.y}`}
                  x1={200 - t.half}
                  y1={t.y}
                  x2={200 + t.half}
                  y2={t.y}
                  stroke="#090b0f"
                  strokeWidth="1.3"
                />
              ))}
              <circle
                cx="200"
                cy="200"
                r="14"
                fill="none"
                stroke={targetLocked ? 'rgba(255, 65, 65, 0.9)' : 'rgba(251, 191, 36, 0.55)'}
                strokeWidth="1.2"
              />
              <circle cx="200" cy="200" r="2.4" fill={dotColor} />
            </g>
          </g>

          <rect x="180" y="-2" width="40" height="14" rx="3" fill="#181c22" stroke="#3b424d" strokeWidth="1.2" />
          <rect x="-2" y="180" width="14" height="40" rx="3" fill="#181c22" stroke="#3b424d" strokeWidth="1.2" />
          <rect x="388" y="180" width="14" height="40" rx="3" fill="#181c22" stroke="#3b424d" strokeWidth="1.2" />

          <circle cx="200" cy="200" r="191" fill="none" stroke="url(#ff-bezel-metal)" strokeWidth="12" />
          <circle
            cx="200"
            cy="200"
            r="185"
            fill="none"
            stroke={targetLocked ? 'rgba(248,113,113,0.45)' : 'rgba(255,255,255,0.16)'}
            strokeWidth="1.4"
          />
          <circle cx="200" cy="200" r="196.5" fill="none" stroke="rgba(0,0,0,0.85)" strokeWidth="1.6" />

          <g transform="translate(200, 381)">
            <rect x="-22" y="-10" width="44" height="20" rx="4" fill="#0d1015" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill="#fbbf24"
              fontSize="12"
              fontWeight="800"
              fontFamily="'Barlow Condensed', sans-serif"
              letterSpacing="1"
            >
              4X
            </text>
          </g>
        </svg>

        <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold tracking-[0.18em] text-white/65 uppercase">
          {weaponName} · MIRA 4X
        </div>
      </div>
    </div>
  );
}

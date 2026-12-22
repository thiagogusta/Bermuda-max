import { useEffect, useRef } from 'react';
import { POIS, WORLD_SIZE, buildMinimapBackdropCanvas } from '../game/brTerrain';
import type { HudSnapshot } from '../game/brTypes';

interface Props {
  hud: HudSnapshot;
  size: number;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

let cachedBackdrop: HTMLCanvasElement | null = null;

function getBackdrop(): HTMLCanvasElement {
  if (!cachedBackdrop) {
    cachedBackdrop = buildMinimapBackdropCanvas(320);
  }
  return cachedBackdrop;
}

export function BRMinimap({ hud, size, expanded = false, onToggleExpand }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const toPx = (wx: number, wz: number): [number, number] => [
      (wx / WORLD_SIZE + 0.5) * size,
      (wz / WORLD_SIZE + 0.5) * size,
    ];
    const toR = (r: number) => (r / WORLD_SIZE) * size;

    // 1. Island terrain backdrop
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(getBackdrop(), 0, 0, size, size);

    // 2. Blue gas tint outside current safe zone
    const [zx, zz] = toPx(hud.zoneCurrentX, hud.zoneCurrentZ);
    const zr = toR(hud.zoneCurrentRadius);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(zx, zz, Math.max(1, zr), 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.38)';
    ctx.fill();
    ctx.restore();

    // Current blue zone border
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = expanded ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.arc(zx, zz, Math.max(1, zr), 0, Math.PI * 2);
    ctx.stroke();

    // Next white safe zone circle
    const [tx, tz] = toPx(hud.zoneTargetX, hud.zoneTargetZ);
    const tr = toR(hud.zoneTargetRadius);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = expanded ? 1.8 : 1.25;
    ctx.beginPath();
    ctx.arc(tx, tz, Math.max(1, tr), 0, Math.PI * 2);
    ctx.stroke();

    // POI names (shown cleanly on expanded map, subtle on corner map)
    if (expanded || size >= 130) {
      ctx.font = expanded ? '600 11px "Plus Jakarta Sans", sans-serif' : '600 7.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of POIS) {
        const [px, pz] = toPx(p.x, p.z);
        ctx.fillStyle = 'rgba(10,12,16,0.68)';
        ctx.fillText(p.name, px + 0.7, pz + 0.7);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(p.name, px, pz);
      }
    }

    // Plane flight route while in plane or skydiving
    if (hud.phase === 'plane' || hud.phase === 'skydiving') {
      const [sx, sz] = toPx(hud.planeStartX, hud.planeStartZ);
      const [ex, ez] = toPx(hud.planeEndX, hud.planeEndZ);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sz);
      ctx.lineTo(ex, ez);
      ctx.stroke();
      ctx.restore();

      const [plx, plz] = toPx(hud.planeX, hud.planeZ);
      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(plx, plz, expanded ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dashed guide line from player to next safe zone if outside
    const [mx, mz] = toPx(hud.playerX, hud.playerZ);
    if (hud.outsideSafeZone && hud.phase === 'playing') {
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, mz);
      ctx.lineTo(tx, tz);
      ctx.stroke();
      ctx.restore();
    }

    // Airdrop markers
    for (const m of hud.mapMarkers) {
      const [ax, az] = toPx(m.x, m.z);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ax - 3.5, az - 3.5, 7, 7);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ax - 3.5, az - 3.5, 7, 7);
    }

    // Enemy gunfire pings (classic Free Fire red flash!)
    for (const ping of hud.enemyPings) {
      const [ex, ez] = toPx(ping.x, ping.z);
      ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(1, ping.intensity)})`;
      ctx.beginPath();
      ctx.arc(ex, ez, expanded ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Squad tactical pings
    if (hud.squadPingMarkers?.length) {
      for (const sp of hud.squadPingMarkers) {
        const [px, pz] = toPx(sp.x, sp.z);
        ctx.strokeStyle = sp.kind === 'enemy' ? '#ef4444' : sp.color;
        ctx.lineWidth = expanded ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(px, pz, expanded ? 6.5 : 4.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = sp.kind === 'enemy' ? '#ef4444' : sp.color;
        ctx.beginPath();
        ctx.arc(px, pz, expanded ? 2.5 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Squadmates (numbered colored dots)
    if (hud.squadMembers?.length) {
      for (const sm of hud.squadMembers) {
        if (sm.isSelf || !sm.alive) continue;
        const [sx, sz] = toPx(sm.x, sm.z);
        const r = expanded ? 7 : 5.2;
        ctx.fillStyle = sm.color;
        ctx.strokeStyle = '#0b1019';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sz, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0b1019';
        ctx.font = expanded ? '800 9px "Plus Jakarta Sans", sans-serif' : '800 7px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(sm.slot + 1), sx, sz + 0.5);
      }
    }

    // Player chevron arrow
    ctx.save();
    ctx.translate(mx, mz);
    // engine forward is (-sin(yaw), -cos(yaw))
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = '#f5a623';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, expanded ? -7 : -5.5);
    ctx.lineTo(expanded ? 5 : 4, expanded ? 6 : 4.5);
    ctx.lineTo(0, expanded ? 3 : 2);
    ctx.lineTo(expanded ? -5 : -4, expanded ? 6 : 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud, size, expanded]);

  return (
    <button
      type="button"
      onClick={onToggleExpand}
      data-hud-interactive="true"
      className="relative block overflow-hidden border border-white/25 bg-[#0f172a] p-0 transition-transform active:scale-95"
      style={{ width: size, height: size }}
      aria-label="Abrir mapa"
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} />
    </button>
  );
}

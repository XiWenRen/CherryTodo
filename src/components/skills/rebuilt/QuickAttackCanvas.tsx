import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface DashSegment {
  from: Point;
  to: Point;
  angle: number;
  length: number;
  startMs: number;
  endMs: number;
  isFinal: boolean;
}

interface AfterimageNode {
  x: number;
  y: number;
  angle: number;
  triggerMs: number;
  maxLife: number;
  scaleX: number;
  scaleY: number;
  peakAlpha: number;
}

interface SpeedLine {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  offset: number;
  triggerMs: number;
  maxLife: number;
  dark: boolean;
}

interface StarFlashEvent {
  x: number;
  y: number;
  triggerMs: number;
  maxLife: number;
  size: number;
  rotation: number;
  isPrimary: boolean;
}

interface ShockwaveEvent {
  x: number;
  y: number;
  triggerMs: number;
  maxLife: number;
  maxRadius: number;
  isPrimary: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  trail: Point[];
  isGold: boolean;
}

interface DustPuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  growRate: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
}

interface WindShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  width: number;
  height: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
}

// ---------------------------------------------------------------------------
// Procedural Offscreen Sprites (8 baked sprites — ZERO shadowBlur)
// ---------------------------------------------------------------------------

function createSpeedGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  halo.addColorStop(0.22, 'rgba(254, 240, 138, 0.78)');
  halo.addColorStop(0.55, 'rgba(226, 232, 240, 0.25)');
  halo.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Sharp 4-point anime glint (horizontal longer than vertical)
  const drawSpike = (rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy);
    ctx.quadraticCurveTo(cx - ry * 0.28, cy - ry * 0.22, cx, cy - ry);
    ctx.quadraticCurveTo(cx + ry * 0.28, cy - ry * 0.22, cx + rx, cy);
    ctx.quadraticCurveTo(cx + ry * 0.28, cy + ry * 0.22, cx, cy + ry);
    ctx.quadraticCurveTo(cx - ry * 0.28, cy + ry * 0.22, cx - rx, cy);
    ctx.closePath();
    ctx.fill();
  };

  drawSpike(size * 0.49, size * 0.34, 'rgba(254, 240, 138, 0.88)');
  drawSpike(size * 0.44, size * 0.26, '#FFFFFF');
  return c;
}

function createImpactStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.28, 'rgba(253, 224, 71, 0.72)');
  halo.addColorStop(0.62, 'rgba(203, 213, 225, 0.22)');
  halo.addColorStop(1, 'rgba(100, 116, 139, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const drawBurst = (outerLong: number, outerShort: number, inner: number, color: string) => {
    const points = 12;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2;
      const isPeak = i % 2 === 0;
      const r = isPeak ? (i % 4 === 0 ? outerLong : outerShort) : inner;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  drawBurst(size * 0.49, size * 0.34, size * 0.085, 'rgba(254, 240, 138, 0.92)');
  drawBurst(size * 0.41, size * 0.26, size * 0.06, '#FFFFFF');
  return c;
}

function createWhiteGoldGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  g.addColorStop(0.28, 'rgba(254, 249, 195, 0.82)');
  g.addColorStop(0.62, 'rgba(253, 224, 71, 0.28)');
  g.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSlateWakeGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(30, 41, 59, 0.55)');
  g.addColorStop(0.45, 'rgba(71, 85, 105, 0.34)');
  g.addColorStop(0.8, 'rgba(148, 163, 184, 0.12)');
  g.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createDustPuffSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy - rad * 0.16, rad * 0.06, cx, cy, rad);
    g.addColorStop(0, inner);
    g.addColorStop(0.62, mid);
    g.addColorStop(1, 'rgba(100, 116, 139, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  };

  // Stylized warm-slate anime dust cloud (readable on light backgrounds)
  drawLobe(size * 0.5, size * 0.58, size * 0.34, 'rgba(148, 163, 184, 0.64)', 'rgba(71, 85, 105, 0.38)');
  drawLobe(size * 0.34, size * 0.49, size * 0.25, 'rgba(203, 213, 225, 0.72)', 'rgba(100, 116, 139, 0.36)');
  drawLobe(size * 0.66, size * 0.50, size * 0.26, 'rgba(203, 213, 225, 0.68)', 'rgba(100, 116, 139, 0.34)');
  drawLobe(size * 0.49, size * 0.37, size * 0.24, 'rgba(241, 245, 249, 0.82)', 'rgba(148, 163, 184, 0.32)');
  return c;
}

function createWindCrescentSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Contrast slate shadow crescent behind leading edge
  ctx.fillStyle = 'rgba(51, 65, 85, 0.52)';
  ctx.beginPath();
  ctx.moveTo(width * 0.06, height * 0.88);
  ctx.quadraticCurveTo(width * 0.5, height * -0.02, width * 0.94, height * 0.88);
  ctx.quadraticCurveTo(width * 0.5, height * 0.32, width * 0.06, height * 0.88);
  ctx.closePath();
  ctx.fill();

  // Sharp aerodynamic silver-white leading arc
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, 'rgba(226, 232, 240, 0)');
  grad.addColorStop(0.28, 'rgba(241, 245, 249, 0.86)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.72, 'rgba(254, 240, 138, 0.88)');
  grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.82);
  ctx.quadraticCurveTo(width * 0.5, height * 0.06, width * 0.92, height * 0.82);
  ctx.quadraticCurveTo(width * 0.5, height * 0.25, width * 0.08, height * 0.82);
  ctx.closePath();
  ctx.fill();

  return c;
}

function createAfterimageCapsuleSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Tapered anime ghost-blur (残像) streak capsule pointing right (+X)
  const cy = height * 0.5;
  const grad = ctx.createLinearGradient(0, cy, width, cy);
  grad.addColorStop(0, 'rgba(51, 65, 85, 0)');
  grad.addColorStop(0.35, 'rgba(71, 85, 105, 0.36)');
  grad.addColorStop(0.74, 'rgba(30, 41, 59, 0.62)');
  grad.addColorStop(0.92, 'rgba(203, 213, 225, 0.72)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(width * 0.52, height * 0.06, width * 0.88, height * 0.22);
  ctx.quadraticCurveTo(width, cy, width * 0.88, height * 0.78);
  ctx.quadraticCurveTo(width * 0.52, height * 0.94, 0, cy);
  ctx.closePath();
  ctx.fill();

  // Inner sharp white-gold speed glint spine
  const spineGrad = ctx.createLinearGradient(width * 0.2, cy, width * 0.96, cy);
  spineGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
  spineGrad.addColorStop(0.65, 'rgba(254, 249, 195, 0.78)');
  spineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spineGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.2, cy);
  ctx.quadraticCurveTo(width * 0.68, cy - height * 0.14, width * 0.95, cy);
  ctx.quadraticCurveTo(width * 0.68, cy + height * 0.14, width * 0.2, cy);
  ctx.closePath();
  ctx.fill();

  return c;
}

function createSparkStreakSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = height * 0.5;
  const g = ctx.createLinearGradient(0, cy, width, cy);
  g.addColorStop(0, 'rgba(253, 224, 71, 0)');
  g.addColorStop(0.55, 'rgba(254, 240, 138, 0.88)');
  g.addColorStop(0.88, 'rgba(255, 255, 255, 1)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(width * 0.72, 0, width, cy);
  ctx.quadraticCurveTo(width * 0.72, height, 0, cy);
  ctx.closePath();
  ctx.fill();
  return c;
}

// ---------------------------------------------------------------------------
// Drawing Helpers
// ---------------------------------------------------------------------------

function rectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.01 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawTaperedDashRibbon(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  tailWidth: number,
  headWidth: number,
  color: string
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(from.x + nx * tailWidth * 0.5, from.y + ny * tailWidth * 0.5);
  ctx.lineTo(to.x + nx * headWidth * 0.5, to.y + ny * headWidth * 0.5);
  ctx.lineTo(to.x - nx * headWidth * 0.5, to.y - ny * headWidth * 0.5);
  ctx.lineTo(from.x - nx * tailWidth * 0.5, from.y - ny * tailWidth * 0.5);
  ctx.closePath();
  ctx.fill();
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const QuickAttackCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1400,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 8 offscreen procedural sprites once per mount
    const speedGlintSprite = createSpeedGlintSprite(128);
    const impactStarSprite = createImpactStarSprite(160);
    const whiteGoldGlowSprite = createWhiteGoldGlowSprite(128);
    const slateWakeGlowSprite = createSlateWakeGlowSprite(128);
    const dustPuffSprite = createDustPuffSprite(128);
    const windCrescentSprite = createWindCrescentSprite(160, 80);
    const afterimageSprite = createAfterimageCapsuleSprite(140, 64);
    const sparkStreakSprite = createSparkStreakSprite(96, 24);

    // Build zigzag dash waypoints traversing every cardRect
    const targetCenter = rectCenter(target);
    const rawTargets: Point[] =
      cardRects.length > 0 ? cardRects.map((r) => rectCenter(r)) : [targetCenter];

    // Sort cards slightly left-to-right or nearest-neighbor zigzag for anime flow
    const orderedHits: Point[] = [];
    const remaining = [...rawTargets];
    let cursor: Point = { x: origin.x, y: origin.y };
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = Math.hypot(remaining[i].x - cursor.x, remaining[i].y - cursor.y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const next = remaining.splice(bestIdx, 1)[0];
      orderedHits.push(next);
      cursor = next;
    }

    // Add a sharp anime entry fake-out zigzag if there's only 1 target so the trajectory always snaps
    const waypoints: Point[] = [{ x: origin.x, y: origin.y }];
    if (orderedHits.length === 1) {
      const hit = orderedHits[0];
      const dx = hit.x - origin.x;
      const dy = hit.y - origin.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      waypoints.push({
        x: origin.x + dx * 0.38 + nx * Math.min(110, len * 0.28),
        y: origin.y + dy * 0.38 + ny * Math.min(110, len * 0.28),
      });
      waypoints.push({
        x: origin.x + dx * 0.72 - nx * Math.min(95, len * 0.24),
        y: origin.y + dy * 0.72 - ny * Math.min(95, len * 0.24),
      });
      waypoints.push(hit);
    } else {
      for (let i = 0; i < orderedHits.length; i++) {
        const hit = orderedHits[i];
        const prev = waypoints[waypoints.length - 1];
        const dx = hit.x - prev.x;
        const dy = hit.y - prev.y;
        const len = Math.hypot(dx, dy);
        // Subtle lateral snap on long legs for crisp zigzag energy
        if (len > 260 && i === 0) {
          const nx = -dy / len;
          const ny = dx / len;
          waypoints.push({
            x: prev.x + dx * 0.45 + nx * 64,
            y: prev.y + dy * 0.45 + ny * 64,
          });
        }
        waypoints.push(hit);
      }
    }

    // Overshoot exit dash past the final target for anime follow-through
    const lastHit = waypoints[waypoints.length - 1];
    const prevPt = waypoints[waypoints.length - 2] ?? origin;
    const finalAngle = Math.atan2(lastHit.y - prevPt.y, lastHit.x - prevPt.x);
    waypoints.push({
      x: lastHit.x + Math.cos(finalAngle) * 115,
      y: lastHit.y + Math.sin(finalAngle) * 115,
    });

    // Timing schedule: Charge (0-180ms), Dash legs (140-560ms), Impact climax (340-700ms)
    const dashStartMs = 155;
    const dashTotalMs = 365;
    const segCount = waypoints.length - 1;
    const segs: DashSegment[] = [];
    for (let i = 0; i < segCount; i++) {
      const from = waypoints[i];
      const to = waypoints[i + 1];
      const t0 = i / segCount;
      const t1 = (i + 1) / segCount;
      segs.push({
        from,
        to,
        angle: Math.atan2(to.y - from.y, to.x - from.x),
        length: Math.hypot(to.x - from.x, to.y - from.y),
        startMs: dashStartMs + t0 * dashTotalMs,
        endMs: dashStartMs + t1 * dashTotalMs,
        isFinal: i === segCount - 1,
      });
    }

    // Build staggered afterimages, speed lines, star flashes & shockwaves
    const afterimages: AfterimageNode[] = [];
    const speedLines: SpeedLine[] = [];
    const starFlashes: StarFlashEvent[] = [];
    const shockwaves: ShockwaveEvent[] = [];

    // Launch shockwave & glint at origin
    shockwaves.push({
      x: origin.x,
      y: origin.y,
      triggerMs: 115,
      maxLife: 340,
      maxRadius: 92,
      isPrimary: false,
    });
    starFlashes.push({
      x: origin.x,
      y: origin.y,
      triggerMs: 85,
      maxLife: 240,
      size: 116,
      rotation: 0.12,
      isPrimary: false,
    });

    segs.forEach((seg, sIdx) => {
      const steps = Math.max(3, Math.min(7, Math.floor(seg.length / 58)));
      for (let k = 0; k < steps; k++) {
        const f = k / steps;
        const x = seg.from.x + (seg.to.x - seg.from.x) * f;
        const y = seg.from.y + (seg.to.y - seg.from.y) * f;
        afterimages.push({
          x,
          y,
          angle: seg.angle,
          triggerMs: seg.startMs + (seg.endMs - seg.startMs) * f,
          maxLife: 280 + Math.random() * 140,
          scaleX: 0.72 + Math.random() * 0.45,
          scaleY: 0.65 + Math.random() * 0.35,
          peakAlpha: seg.isFinal ? 0.48 : 0.72,
        });
      }

      // Parallel manga speed lines flanking each dash segment
      const lineCount = seg.isFinal ? 4 : 7;
      for (let l = 0; l < lineCount; l++) {
        const f = 0.08 + Math.random() * 0.84;
        const spread = (Math.random() - 0.5) * 86;
        const nx = -Math.sin(seg.angle);
        const ny = Math.cos(seg.angle);
        speedLines.push({
          x: seg.from.x + (seg.to.x - seg.from.x) * f + nx * spread,
          y: seg.from.y + (seg.to.y - seg.from.y) * f + ny * spread,
          angle: seg.angle,
          length: 64 + Math.random() * 125,
          width: 1.5 + Math.random() * 2.8,
          offset: (Math.random() - 0.5) * 40,
          triggerMs: seg.startMs + (seg.endMs - seg.startMs) * (f * 0.65),
          maxLife: 240 + Math.random() * 190,
          dark: l % 2 === 0,
        });
      }

      // Star impact flash + shockwave at segment end (if hitting a real card)
      const isCardHit = orderedHits.some(
        (h) => Math.hypot(h.x - seg.to.x, h.y - seg.to.y) < 12
      );
      if (isCardHit) {
        const isLastReal =
          Math.hypot(lastHit.x - seg.to.x, lastHit.y - seg.to.y) < 12;
        starFlashes.push({
          x: seg.to.x,
          y: seg.to.y,
          triggerMs: seg.endMs,
          maxLife: isLastReal ? 360 : 270,
          size: isLastReal ? 178 : 132,
          rotation: seg.angle + sIdx * 0.45,
          isPrimary: isLastReal,
        });
        shockwaves.push({
          x: seg.to.x,
          y: seg.to.y,
          triggerMs: seg.endMs,
          maxLife: isLastReal ? 460 : 340,
          maxRadius: isLastReal ? 156 : 108,
          isPrimary: isLastReal,
        });
      }
    });

    // Stateful physics particle pools
    const sparks: SparkParticle[] = [];
    const dustPuffs: DustPuffParticle[] = [];
    const windShards: WindShardParticle[] = [];
    let launchBurstSpawned = false;
    const hitBurstSpawned = new Set<number>();

    const spawnLaunchBurst = (launchAngle: number) => {
      // Grounded slate-gray dust puffs kicking backward opposite dash heading
      for (let i = 0; i < 14; i++) {
        const spread = (Math.random() - 0.5) * 1.65;
        const a = launchAngle + Math.PI + spread;
        const speed = 1.6 + Math.random() * 4.4;
        dustPuffs.push({
          x: origin.x + (Math.random() - 0.5) * 18,
          y: origin.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.5,
          drag: 0.9,
          life: 0,
          maxLife: 460 + Math.random() * 320,
          size: 24 + Math.random() * 28,
          growRate: 0.08 + Math.random() * 0.06,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          alpha: 0.68 + Math.random() * 0.22,
        });
      }
      // Sharp white-gold launch sparks snapping forward
      for (let i = 0; i < 14; i++) {
        const a = launchAngle + (Math.random() - 0.5) * 1.25;
        const speed = 5.5 + Math.random() * 9.5;
        sparks.push({
          x: origin.x,
          y: origin.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.91,
          life: 0,
          maxLife: 240 + Math.random() * 210,
          size: 10 + Math.random() * 14,
          rotation: a,
          trail: [{ x: origin.x, y: origin.y }],
          isGold: i % 3 !== 0,
        });
      }
    };

    const spawnImpactBurst = (pt: Point, impactAngle: number, isPrimary: boolean) => {
      const sparkCount = isPrimary ? 26 : 16;
      for (let i = 0; i < sparkCount; i++) {
        const a = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const speed = (isPrimary ? 5.2 : 3.8) + Math.random() * (isPrimary ? 10.8 : 7.2);
        sparks.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.92,
          life: 0,
          maxLife: (isPrimary ? 340 : 250) + Math.random() * 240,
          size: (isPrimary ? 16 : 12) + Math.random() * 14,
          rotation: a,
          trail: [{ x: pt.x, y: pt.y }],
          isGold: i % 2 === 0,
        });
      }

      const puffCount = isPrimary ? 12 : 7;
      for (let i = 0; i < puffCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * (isPrimary ? 4.2 : 2.9);
        dustPuffs.push({
          x: pt.x + (Math.random() - 0.5) * 24,
          y: pt.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.35,
          drag: 0.91,
          life: 0,
          maxLife: (isPrimary ? 520 : 380) + Math.random() * 280,
          size: (isPrimary ? 30 : 22) + Math.random() * 26,
          growRate: 0.075,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.05,
          alpha: isPrimary ? 0.62 : 0.48,
        });
      }

      const shardCount = isPrimary ? 6 : 3;
      for (let i = 0; i < shardCount; i++) {
        const a = impactAngle + (Math.random() - 0.5) * 2.1;
        const speed = 4.2 + Math.random() * 5.8;
        windShards.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.89,
          life: 0,
          maxLife: 290 + Math.random() * 190,
          width: 46 + Math.random() * 44,
          height: 18 + Math.random() * 18,
          rotation: a,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          alpha: isPrimary ? 0.84 : 0.66,
        });
      }
    };

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const render = (now: number) => {
      const elapsed = now - startTs;
      const dtMs = Math.min(48, Math.max(8, now - prevTs));
      prevTs = now;
      const dtFactor = dtMs / 16.6667;

      ctx.clearRect(0, 0, width, height);

      if (elapsed > durationMs) {
        return;
      }

      // Trigger one-shot physics spawns aligned with timeline
      if (!launchBurstSpawned && elapsed >= 115) {
        launchBurstSpawned = true;
        spawnLaunchBurst(segs[0]?.angle ?? 0);
      }
      segs.forEach((seg, idx) => {
        if (elapsed >= seg.endMs && !hitBurstSpawned.has(idx)) {
          const isCardHit = orderedHits.some(
            (h) => Math.hypot(h.x - seg.to.x, h.y - seg.to.y) < 12
          );
          if (isCardHit) {
            hitBurstSpawned.add(idx);
            const isLastReal =
              Math.hypot(lastHit.x - seg.to.x, lastHit.y - seg.to.y) < 12;
            spawnImpactBurst(seg.to, seg.angle, isLastReal);
          }
        }
      });

      // Micro camera shake during impact climax (~340-700ms)
      let shakeX = 0;
      let shakeY = 0;
      for (const fl of starFlashes) {
        const dt = elapsed - fl.triggerMs;
        if (dt >= 0 && dt < 220) {
          const decay = Math.pow(1 - dt / 220, 2);
          const mag = fl.isPrimary ? 7.5 : 4.2;
          shakeX += Math.sin(dt * 0.24) * mag * decay;
          shakeY += Math.cos(dt * 0.31) * mag * 0.72 * decay;
        }
      }

      const globalFade =
        elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Angle 1: Caster Crouch-Burst Charge & Speed Glint (0 - 210ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 230) {
        const p = clamp01(elapsed / 145);
        const outFade = elapsed > 145 ? clamp01(1 - (elapsed - 145) / 85) : 1;
        const chargeAlpha = outFade * globalFade;

        // Grounded slate contrast shadow ring pulling inward before snapping off
        const ringR = 54 * (1 - easeOutCubic(p) * 0.65);
        ctx.save();
        ctx.strokeStyle = `rgba(51, 65, 85, ${0.46 * chargeAlpha})`;
        ctx.lineWidth = 4.5 - p * 2;
        ctx.beginPath();
        ctx.ellipse(origin.x, origin.y + 8, ringR * 1.25, ringR * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Dark contrast halo beneath origin glint
        const darkSz = 88 * (0.65 + p * 0.55);
        ctx.globalAlpha = 0.42 * chargeAlpha;
        ctx.drawImage(
          slateWakeGlowSprite,
          origin.x - darkSz * 0.5,
          origin.y - darkSz * 0.5,
          darkSz,
          darkSz
        );

        // Contracting focus speed spikes around origin
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.25;
          const rOut = 68 - p * 34;
          const rIn = 22 - p * 8;
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(51, 65, 85, ${0.5 * chargeAlpha})`
              : `rgba(254, 240, 138, ${0.82 * chargeAlpha})`;
          ctx.lineWidth = i % 2 === 0 ? 2.4 : 2;
          ctx.beginPath();
          ctx.moveTo(origin.x + Math.cos(a) * rOut, origin.y + Math.sin(a) * rOut);
          ctx.lineTo(origin.x + Math.cos(a) * rIn, origin.y + Math.sin(a) * rIn);
          ctx.stroke();
        }
        ctx.restore();

        // Additive crisp white-gold speed glint snapping off at launch
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glintSz = (52 + easeOutQuint(p) * 68) * (outFade * 0.5 + 0.5);
        stampRotated(
          ctx,
          speedGlintSprite,
          origin.x,
          origin.y,
          glintSz,
          glintSz,
          (segs[0]?.angle ?? 0) * 0.15,
          0.95 * chargeAlpha
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Render Dust Puffs (source-over BEFORE additive highlights)
      // ---------------------------------------------------------------------
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const d = dustPuffs[i];
        d.life += dtMs;
        if (d.life >= d.maxLife) {
          dustPuffs.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(d.drag, dtFactor);
        d.vx *= dragPow;
        d.vy *= dragPow;
        d.x += d.vx * dtFactor;
        d.y += d.vy * dtFactor;
        d.size += d.growRate * dtMs;
        d.rotation += d.rotSpeed * dtFactor;

        const lp = d.life / d.maxLife;
        const a = d.alpha * (1 - lp) * (lp < 0.12 ? lp / 0.12 : 1) * globalFade;
        stampRotated(ctx, dustPuffSprite, d.x, d.y, d.size, d.size, d.rotation, a);
      }

      // ---------------------------------------------------------------------
      // Angle 2: Zigzag Dash Afterimages, Contrast Wakes & Speed Lines
      // ---------------------------------------------------------------------

      // Layer 2A: Deep slate-blue/silver source-over contrast wakes
      for (const seg of segs) {
        if (elapsed < seg.startMs) continue;
        const segDur = Math.max(1, seg.endMs - seg.startMs);
        const travelP = clamp01((elapsed - seg.startMs) / segDur);
        const fadeAge = elapsed - seg.endMs;
        const trailFade = fadeAge > 0 ? clamp01(1 - fadeAge / 340) : 1;
        if (trailFade <= 0.01) continue;

        const head: Point = {
          x: seg.from.x + (seg.to.x - seg.from.x) * easeOutCubic(travelP),
          y: seg.from.y + (seg.to.y - seg.from.y) * easeOutCubic(travelP),
        };
        const tailFrac = Math.max(0, (fadeAge > 0 ? fadeAge / 340 : 0) * 0.48);
        const tail: Point = {
          x: seg.from.x + (seg.to.x - seg.from.x) * tailFrac,
          y: seg.from.y + (seg.to.y - seg.from.y) * tailFrac,
        };

        // Deep slate outer wake for light-UI pop
        drawTaperedDashRibbon(
          ctx,
          tail,
          head,
          6,
          seg.isFinal ? 20 : 28,
          `rgba(30, 41, 59, ${0.42 * trailFade * globalFade})`
        );
        // Silver-blue mid aerodynamic slipstream
        drawTaperedDashRibbon(
          ctx,
          tail,
          head,
          3,
          seg.isFinal ? 12 : 18,
          `rgba(100, 116, 139, ${0.52 * trailFade * globalFade})`
        );

        // Curved sonic-boom Mach crescent slicing midway along dash
        if (travelP > 0.35 && fadeAge < 220) {
          const crescentAlpha =
            clamp01(1 - Math.max(0, fadeAge) / 220) * 0.78 * globalFade;
          const midPt = {
            x: seg.from.x + (seg.to.x - seg.from.x) * 0.58,
            y: seg.from.y + (seg.to.y - seg.from.y) * 0.58,
          };
          stampRotated(
            ctx,
            windCrescentSprite,
            midPt.x,
            midPt.y,
            seg.isFinal ? 68 : 92,
            seg.isFinal ? 32 : 44,
            seg.angle + Math.PI * 0.5,
            crescentAlpha
          );
        }
      }

      // Layer 2B: Staggered ghost afterimages (残像)
      for (const ai of afterimages) {
        const age = elapsed - ai.triggerMs;
        if (age < 0 || age > ai.maxLife) continue;
        const lp = age / ai.maxLife;
        const alpha = ai.peakAlpha * Math.pow(1 - lp, 1.45) * globalFade;
        stampRotated(
          ctx,
          afterimageSprite,
          ai.x,
          ai.y,
          104 * ai.scaleX,
          44 * ai.scaleY,
          ai.angle,
          alpha
        );
      }

      // Layer 2C: Parallel manga speed lines
      for (const sl of speedLines) {
        const age = elapsed - sl.triggerMs;
        if (age < 0 || age > sl.maxLife) continue;
        const lp = age / sl.maxLife;
        const alpha = (1 - lp) * (lp < 0.15 ? lp / 0.15 : 1) * globalFade;
        const drift = sl.offset + lp * 44;
        const dx = Math.cos(sl.angle);
        const dy = Math.sin(sl.angle);
        const x1 = sl.x + dx * (drift - sl.length * 0.5);
        const y1 = sl.y + dy * (drift - sl.length * 0.5);
        const x2 = sl.x + dx * (drift + sl.length * 0.5);
        const y2 = sl.y + dy * (drift + sl.length * 0.5);

        ctx.save();
        ctx.strokeStyle = sl.dark
          ? `rgba(51, 65, 85, ${0.46 * alpha})`
          : `rgba(254, 240, 138, ${0.78 * alpha})`;
        ctx.lineWidth = sl.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3: Sonic Shockwave Rings (contrast rim + bright inner ring)
      // ---------------------------------------------------------------------
      for (const sw of shockwaves) {
        const age = elapsed - sw.triggerMs;
        if (age < 0 || age > sw.maxLife) continue;
        const lp = age / sw.maxLife;
        const eased = easeOutQuint(lp);
        const rad = 10 + eased * sw.maxRadius;
        const alpha = (1 - lp) * globalFade;

        ctx.save();
        // Slate outer contrast ring
        ctx.strokeStyle = `rgba(51, 65, 85, ${0.44 * alpha})`;
        ctx.lineWidth = (sw.isPrimary ? 10 : 7) * (1 - lp * 0.65);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, rad + 2, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp white-gold inner shock ring
        ctx.strokeStyle = `rgba(254, 249, 195, ${0.9 * alpha})`;
        ctx.lineWidth = (sw.isPrimary ? 4.5 : 3) * (1 - lp * 0.55);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Wind shards flying off impacts
      for (let i = windShards.length - 1; i >= 0; i--) {
        const w = windShards[i];
        w.life += dtMs;
        if (w.life >= w.maxLife) {
          windShards.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(w.drag, dtFactor);
        w.vx *= dragPow;
        w.vy *= dragPow;
        w.x += w.vx * dtFactor;
        w.y += w.vy * dtFactor;
        w.rotation += w.rotSpeed * dtFactor;

        const lp = w.life / w.maxLife;
        stampRotated(
          ctx,
          windCrescentSprite,
          w.x,
          w.y,
          w.width * (0.85 + lp * 0.35),
          w.height * (1 - lp * 0.35),
          w.rotation,
          w.alpha * (1 - lp) * globalFade
        );
      }

      // ---------------------------------------------------------------------
      // Additive ('lighter') White-Gold Speed Cores, Star Flashes & Sparks
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Piercing white-gold cores layered over slate dash wakes
      for (const seg of segs) {
        if (elapsed < seg.startMs) continue;
        const segDur = Math.max(1, seg.endMs - seg.startMs);
        const travelP = clamp01((elapsed - seg.startMs) / segDur);
        const fadeAge = elapsed - seg.endMs;
        const trailFade = fadeAge > 0 ? clamp01(1 - fadeAge / 280) : 1;
        if (trailFade <= 0.01) continue;

        const head: Point = {
          x: seg.from.x + (seg.to.x - seg.from.x) * easeOutCubic(travelP),
          y: seg.from.y + (seg.to.y - seg.from.y) * easeOutCubic(travelP),
        };
        const tailFrac = Math.max(0, (fadeAge > 0 ? fadeAge / 280 : 0) * 0.62);
        const tail: Point = {
          x: seg.from.x + (seg.to.x - seg.from.x) * tailFrac,
          y: seg.from.y + (seg.to.y - seg.from.y) * tailFrac,
        };

        drawTaperedDashRibbon(
          ctx,
          tail,
          head,
          2,
          seg.isFinal ? 10 : 14,
          `rgba(254, 240, 138, ${0.88 * trailFade * globalFade})`
        );
        drawTaperedDashRibbon(
          ctx,
          tail,
          head,
          0.8,
          seg.isFinal ? 4.5 : 6.5,
          `rgba(255, 255, 255, ${0.98 * trailFade * globalFade})`
        );

        // Moving white-gold spearhead flash at dash tip
        if (travelP < 1 || fadeAge < 90) {
          const tipAlpha =
            (travelP < 1 ? 1 : clamp01(1 - fadeAge / 90)) * globalFade;
          const glowSz = seg.isFinal ? 68 : 88;
          ctx.globalAlpha = 0.85 * tipAlpha;
          ctx.drawImage(
            whiteGoldGlowSprite,
            head.x - glowSz * 0.5,
            head.y - glowSz * 0.5,
            glowSz,
            glowSz
          );
          stampRotated(
            ctx,
            speedGlintSprite,
            head.x,
            head.y,
            glowSz * 1.15,
            glowSz * 0.65,
            seg.angle,
            0.96 * tipAlpha
          );
        }
      }

      // Anime impact star-flashes
      for (const fl of starFlashes) {
        const age = elapsed - fl.triggerMs;
        if (age < 0 || age > fl.maxLife) continue;
        const lp = age / fl.maxLife;
        const scale =
          lp < 0.16 ? 0.55 + easeOutCubic(lp / 0.16) * 0.72 : 1.27 - (lp - 0.16) * 0.5;
        const alpha = Math.pow(1 - lp, 1.35) * globalFade;
        const sz = fl.size * scale;

        ctx.globalAlpha = 0.72 * alpha;
        ctx.drawImage(
          whiteGoldGlowSprite,
          fl.x - sz * 0.6,
          fl.y - sz * 0.6,
          sz * 1.2,
          sz * 1.2
        );
        stampRotated(
          ctx,
          impactStarSprite,
          fl.x,
          fl.y,
          sz,
          sz,
          fl.rotation + lp * 0.18,
          alpha
        );
      }

      // Scattering white-gold spark streaks with motion trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dtMs;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(s.drag, dtFactor);
        s.vx *= dragPow;
        s.vy *= dragPow;
        s.x += s.vx * dtFactor;
        s.y += s.vy * dtFactor;
        s.rotation = Math.atan2(s.vy, s.vx);
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        const lp = s.life / s.maxLife;
        const alpha = Math.pow(1 - lp, 1.25) * globalFade;

        if (s.trail.length >= 2) {
          ctx.strokeStyle = s.isGold
            ? `rgba(254, 240, 138, ${0.8 * alpha})`
            : `rgba(255, 255, 255, ${0.9 * alpha})`;
          ctx.lineWidth = Math.max(0.8, (1 - lp) * 2.8);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let t = 1; t < s.trail.length; t++) {
            ctx.lineTo(s.trail[t].x, s.trail[t].y);
          }
          ctx.stroke();
        }

        stampRotated(
          ctx,
          sparkStreakSprite,
          s.x,
          s.y,
          s.size * (1.2 - lp * 0.45),
          s.size * 0.34,
          s.rotation,
          alpha
        );
      }

      ctx.restore();
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};

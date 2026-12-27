import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeMote {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  variant: 'jade' | 'violet' | 'gold';
}

interface TorrentPlume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  life: number;
  maxLife: number;
  baseSize: number;
  growRate: number;
  rot: number;
  rotSpeed: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  variant: 'deep' | 'jade' | 'violet';
  trail: Point[];
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  variant: 'jade' | 'violet' | 'gold';
  trail: Point[];
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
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
  rot: number;
  rotSpeed: number;
  phase: number;
  isGold: boolean;
  trail: Point[];
}

interface ParalysisBolt {
  points: Point[];
  forks: Point[][];
  life: number;
  maxLife: number;
  thickness: number;
  hue: 'gold' | 'jade';
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (8 baked textures, zero blur filters)
// ---------------------------------------------------------------------------

function createDeepDragonCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stamp = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string,
    c2: string
  ) => {
    const r = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, c0);
    g.addColorStop(0.52, c1);
    g.addColorStop(0.84, c2);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // High-contrast deep emerald-teal-indigo bed so dragon fire reads vividly on light UI
  stamp(
    size * 0.50,
    size * 0.53,
    size * 0.46,
    'rgba(6, 78, 59, 0.86)',
    'rgba(17, 94, 89, 0.62)',
    'rgba(30, 27, 75, 0.28)'
  );
  stamp(
    size * 0.35,
    size * 0.42,
    size * 0.32,
    'rgba(30, 27, 75, 0.72)',
    'rgba(49, 46, 129, 0.44)',
    'rgba(17, 24, 39, 0.16)'
  );
  stamp(
    size * 0.65,
    size * 0.44,
    size * 0.30,
    'rgba(15, 118, 110, 0.66)',
    'rgba(19, 78, 74, 0.40)',
    'rgba(15, 23, 42, 0.12)'
  );
  stamp(
    size * 0.49,
    size * 0.30,
    size * 0.26,
    'rgba(76, 29, 149, 0.52)',
    'rgba(30, 27, 75, 0.30)',
    'rgba(15, 23, 42, 0.08)'
  );
  return c;
}

function createDragonPlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stamp = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string,
    c2: string
  ) => {
    const r = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, c0);
    g.addColorStop(0.46, c1);
    g.addColorStop(0.82, c2);
    g.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Billowing mystic dragon-fire cloud: deep teal/indigo rim -> emerald-jade body -> mint-cyan pocket
  stamp(
    size * 0.50,
    size * 0.53,
    size * 0.46,
    'rgba(16, 185, 129, 0.88)',
    'rgba(13, 148, 136, 0.62)',
    'rgba(49, 46, 129, 0.22)'
  );
  stamp(
    size * 0.34,
    size * 0.43,
    size * 0.30,
    'rgba(45, 212, 191, 0.78)',
    'rgba(15, 118, 110, 0.46)',
    'rgba(30, 27, 75, 0.14)'
  );
  stamp(
    size * 0.66,
    size * 0.42,
    size * 0.28,
    'rgba(139, 92, 246, 0.62)',
    'rgba(67, 56, 202, 0.36)',
    'rgba(30, 27, 75, 0.10)'
  );
  stamp(
    size * 0.48,
    size * 0.28,
    size * 0.24,
    'rgba(52, 211, 153, 0.74)',
    'rgba(20, 184, 166, 0.38)',
    'rgba(13, 148, 136, 0.08)'
  );
  // Incandescent off-center jade-mint hot core
  stamp(
    size * 0.48,
    size * 0.56,
    size * 0.23,
    'rgba(236, 253, 245, 0.96)',
    'rgba(110, 231, 183, 0.80)',
    'rgba(45, 212, 191, 0.24)'
  );
  return c;
}

function createJadeGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(240, 253, 250, 0.98)');
  g.addColorStop(0.22, 'rgba(94, 234, 212, 0.86)');
  g.addColorStop(0.52, 'rgba(16, 185, 129, 0.52)');
  g.addColorStop(0.82, 'rgba(15, 118, 110, 0.20)');
  g.addColorStop(1, 'rgba(15, 118, 110, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createVioletGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(237, 233, 254, 0.94)');
  g.addColorStop(0.28, 'rgba(167, 139, 250, 0.72)');
  g.addColorStop(0.60, 'rgba(109, 40, 217, 0.40)');
  g.addColorStop(0.86, 'rgba(49, 46, 129, 0.16)');
  g.addColorStop(1, 'rgba(30, 27, 75, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createGoldArcGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  g.addColorStop(0.25, 'rgba(253, 224, 71, 0.88)');
  g.addColorStop(0.55, 'rgba(52, 211, 153, 0.44)');
  g.addColorStop(0.85, 'rgba(16, 185, 129, 0.14)');
  g.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createDragonLickSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Mystic teal-indigo base aura
  const haloR = Math.max(1, width * 0.48);
  const halo = ctx.createRadialGradient(
    width * 0.5,
    height * 0.7,
    0,
    width * 0.5,
    height * 0.7,
    haloR
  );
  halo.addColorStop(0, 'rgba(20, 184, 166, 0.50)');
  halo.addColorStop(0.58, 'rgba(67, 56, 202, 0.24)');
  halo.addColorStop(1, 'rgba(30, 27, 75, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  const drawTongue = (
    scaleX: number,
    topY: number,
    baseY: number,
    tipOffsetX: number,
    stops: Array<[number, string]>
  ) => {
    const cx = width * 0.5;
    const hw = width * 0.42 * scaleX;
    const midY = (topY + baseY) * 0.52;
    const tipX = cx + tipOffsetX;

    const grad = ctx.createLinearGradient(cx, baseY, tipX, topY);
    for (const [o, col] of stops) grad.addColorStop(o, col);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(
      cx - hw * 1.18,
      baseY - (baseY - midY) * 0.30,
      cx - hw * 0.80,
      midY + 2,
      tipX,
      topY
    );
    ctx.bezierCurveTo(
      cx + hw * 0.96,
      midY - 2,
      cx + hw * 1.05,
      baseY - (baseY - midY) * 0.24,
      cx,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  };

  // Outer indigo-violet mystic sheath
  drawTongue(1.0, height * 0.05, height * 0.90, -width * 0.07, [
    [0, 'rgba(49, 46, 129, 0.88)'],
    [0.42, 'rgba(13, 148, 136, 0.82)'],
    [0.80, 'rgba(109, 40, 217, 0.60)'],
    [1, 'rgba(139, 92, 246, 0)'],
  ]);

  // Mid vivid emerald-teal blade
  drawTongue(0.68, height * 0.14, height * 0.84, width * 0.05, [
    [0, 'rgba(6, 95, 70, 0.92)'],
    [0.45, 'rgba(16, 185, 129, 0.92)'],
    [0.82, 'rgba(94, 234, 212, 0.78)'],
    [1, 'rgba(153, 246, 228, 0)'],
  ]);

  // Inner bright mint-white filament
  drawTongue(0.36, height * 0.28, height * 0.78, -width * 0.02, [
    [0, 'rgba(110, 231, 183, 0.96)'],
    [0.60, 'rgba(236, 253, 245, 0.94)'],
    [1, 'rgba(240, 253, 250, 0)'],
  ]);

  return c;
}

function createMysticSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stamp = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const r = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stamp(size * 0.50, size * 0.52, size * 0.44, 'rgba(30, 27, 75, 0.72)', 'rgba(15, 23, 42, 0.36)');
  stamp(size * 0.36, size * 0.40, size * 0.29, 'rgba(17, 94, 89, 0.52)', 'rgba(19, 78, 74, 0.24)');
  stamp(size * 0.64, size * 0.43, size * 0.28, 'rgba(55, 48, 163, 0.48)', 'rgba(30, 27, 75, 0.20)');
  return c;
}

function createParalysisSparkSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size * 0.5;
  const glowR = Math.max(1, half * 0.78);
  const g = ctx.createRadialGradient(half, half, 0, half, half, glowR);
  g.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  g.addColorStop(0.32, 'rgba(253, 224, 71, 0.72)');
  g.addColorStop(0.65, 'rgba(52, 211, 153, 0.28)');
  g.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point electric star
  ctx.fillStyle = 'rgba(255, 254, 240, 0.98)';
  ctx.beginPath();
  const outer = half * 0.92;
  const inner = half * 0.14;
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const ang = (i * Math.PI) / 4;
    const x = half + Math.cos(ang) * rad;
    const y = half + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

// ---------------------------------------------------------------------------
// Draw & Geometry Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeOutQuad(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

function stampRotatedSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function stampFlameLick(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  baseX: number,
  baseY: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(angle);
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.86, w, h);
  ctx.restore();
}

function buildFractalBolt(
  a: Point,
  b: Point,
  segments: number,
  jitter: number
): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Point[] = [{ x: a.x, y: a.y }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const offset = (Math.random() - 0.5) * 2 * jitter * (0.4 + 0.6 * envelope);
    pts.push({
      x: a.x + dx * t + nx * offset,
      y: a.y + dy * t + ny * offset,
    });
  }
  pts.push({ x: b.x, y: b.y });
  return pts;
}

function createParalysisBolt(
  a: Point,
  b: Point,
  maxLife: number,
  thickness: number,
  jitter: number,
  hue: 'gold' | 'jade'
): ParalysisBolt {
  const segs = Math.max(5, Math.min(12, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 36)));
  const points = buildFractalBolt(a, b, segs, jitter);
  const forks: Point[][] = [];
  if (points.length >= 4) {
    const forkCount = Math.random() > 0.45 ? 2 : 1;
    for (let f = 0; f < forkCount; f++) {
      const idx = 1 + Math.floor(Math.random() * (points.length - 2));
      const p0 = points[idx];
      const ang = Math.atan2(b.y - a.y, b.x - a.x) + (Math.random() - 0.5) * 1.8;
      const flen = 22 + Math.random() * 44;
      const p1 = { x: p0.x + Math.cos(ang) * flen, y: p0.y + Math.sin(ang) * flen };
      forks.push(buildFractalBolt(p0, p1, 3, jitter * 0.55));
    }
  }
  return { points, forks, life: 0, maxLife, thickness, hue };
}

function strokePolyline(ctx: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function drawGaleShockRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  rx: number,
  ry: number,
  angle: number,
  alpha: number,
  strokeColor: string,
  lineWidth: number,
  phase: number
) {
  if (alpha <= 0.005 || rx <= 2 || ry <= 2) return;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(angle);
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const warp = 1 + Math.sin(a * 5 + phase) * 0.08 + Math.cos(a * 3 - phase * 0.7) * 0.05;
    const x = Math.cos(a) * rx * warp;
    const y = Math.sin(a) * ry * warp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const DragonBreathCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1460,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = window.innerWidth;
    let h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Handle resize gracefully during playback
    const handleResize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener('resize', handleResize);

    // Bake 8 procedural offscreen sprites once per mount
    const deepCloudSprite = createDeepDragonCloudSprite(160);
    const dragonPlumeSprite = createDragonPlumeSprite(160);
    const jadeGlowSprite = createJadeGlowSprite(128);
    const violetGlowSprite = createVioletGlowSprite(128);
    const goldArcGlowSprite = createGoldArcGlowSprite(112);
    const dragonLickSprite = createDragonLickSprite(96, 148);
    const mysticSmokeSprite = createMysticSmokeSprite(156);
    const paralysisSparkSprite = createParalysisSparkSprite(96);

    // Target geometry
    const safeCards: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const cardAnchors: Point[] = safeCards.map((r) => ({
      x: r.x + r.width * 0.5,
      y: r.y + r.height * 0.5,
    }));

    const primaryImpact: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    const aimDx = primaryImpact.x - origin.x;
    const aimDy = primaryImpact.y - origin.y;
    const aimDist = Math.max(80, Math.hypot(aimDx, aimDy));
    const ux = aimDx / aimDist;
    const uy = aimDy / aimDist;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(aimDy, aimDx);

    const muzzlePt: Point = {
      x: origin.x + ux * 28,
      y: origin.y + uy * 28,
    };

    // Angle 1: Charge motes pulling into muzzle
    const chargeMotes: ChargeMote[] = [];
    for (let i = 0; i < 30; i++) {
      const mod = i % 5;
      chargeMotes.push({
        angle: (i / 30) * Math.PI * 2 + Math.random() * 0.3,
        startDist: 56 + Math.random() * 72,
        swirlSpeed: 2.2 + Math.random() * 2.4,
        pullSpeed: 0.72 + Math.random() * 0.32,
        size: 10 + Math.random() * 14,
        variant: mod === 0 ? 'gold' : mod % 2 === 0 ? 'violet' : 'jade',
      });
    }

    // Stateful particle physics arrays
    const torrentPlumes: TorrentPlume[] = [];
    const embers: EmberParticle[] = [];
    const smokePuffs: SmokePuff[] = [];
    const sparks: SparkParticle[] = [];
    const paralysisBolts: ParalysisBolt[] = [];

    let lastTorrentSpawnTs = -999;
    let lastBoltSpawnTs = -999;
    let lastCardEmberTs = -999;
    let climaxBurst1 = false;
    let climaxBurst2 = false;
    let chargeBoltSpawned = false;

    const spawnCardImpactWave = (countPerCard: number, smokePerCard: number) => {
      for (const anchor of cardAnchors) {
        for (let i = 0; i < countPerCard; i++) {
          const ang = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 4.8;
          const mod = i % 6;
          embers.push({
            x: anchor.x + (Math.random() - 0.5) * 44,
            y: anchor.y + (Math.random() - 0.5) * 34,
            vx: Math.cos(ang) * speed + ux * (0.8 + Math.random() * 1.4),
            vy: Math.sin(ang) * speed - (0.7 + Math.random() * 1.6),
            drag: 0.965,
            buoyancy: -0.045 - Math.random() * 0.04,
            life: 0,
            maxLife: 480 + Math.random() * 420,
            size: 9 + Math.random() * 13,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.14,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.009 + Math.random() * 0.008,
            swirlAmp: 0.09 + Math.random() * 0.14,
            variant: mod === 0 ? 'gold' : mod % 2 === 0 ? 'violet' : 'jade',
            trail: [],
          });
        }
        for (let s = 0; s < smokePerCard; s++) {
          smokePuffs.push({
            x: anchor.x + (Math.random() - 0.5) * 58,
            y: anchor.y + (Math.random() - 0.5) * 38,
            vx: (Math.random() - 0.5) * 1.4 + ux * 0.65,
            vy: -0.7 - Math.random() * 1.4,
            drag: 0.975,
            buoyancy: -0.028,
            life: 0,
            maxLife: 580 + Math.random() * 420,
            size: 62 + Math.random() * 58,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.03,
            alpha: 0.42 + Math.random() * 0.22,
          });
        }
        for (let sp = 0; sp < 5; sp++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 2.4 + Math.random() * 5.2;
          sparks.push({
            x: anchor.x + (Math.random() - 0.5) * 36,
            y: anchor.y + (Math.random() - 0.5) * 28,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.6,
            drag: 0.94,
            life: 0,
            maxLife: 240 + Math.random() * 240,
            size: 16 + Math.random() * 18,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.2,
            phase: Math.random() * Math.PI * 2,
            isGold: sp % 2 === 0,
            trail: [],
          });
        }
      }
    };

    const spawnParalysisArcSet = (elapsed: number) => {
      // Torrent corridor crackling arcs (Angle 2)
      if (elapsed >= 220 && elapsed <= 760) {
        const reach = easeOutCubic((elapsed - 220) / 210);
        for (let k = 0; k < 2; k++) {
          const t0 = Math.max(0.02, reach * (0.08 + Math.random() * 0.38));
          const t1 = Math.min(1, t0 + 0.26 + Math.random() * 0.34);
          const spread0 = (Math.random() - 0.5) * (18 + t0 * 88);
          const spread1 = (Math.random() - 0.5) * (24 + t1 * 124);
          const p0: Point = {
            x: muzzlePt.x + aimDx * t0 + px * spread0,
            y: muzzlePt.y + aimDy * t0 + py * spread0,
          };
          const p1: Point = {
            x: muzzlePt.x + aimDx * t1 + px * spread1,
            y: muzzlePt.y + aimDy * t1 + py * spread1,
          };
          paralysisBolts.push(
            createParalysisBolt(p0, p1, 110 + Math.random() * 75, 2.0 + Math.random() * 1.4, 24, k === 0 ? 'gold' : 'jade')
          );
        }
      }

      // Target card paralysis zigzags (Angle 3)
      if (elapsed >= 340 && elapsed <= 1040) {
        for (let i = 0; i < safeCards.length; i++) {
          if (Math.random() > 0.72 && i > 0) continue;
          const r = safeCards[i];
          const p0: Point = {
            x: r.x + Math.random() * r.width,
            y: r.y + Math.random() * r.height,
          };
          const p1: Point = {
            x: r.x + Math.random() * r.width,
            y: r.y + Math.random() * r.height,
          };
          paralysisBolts.push(
            createParalysisBolt(p0, p1, 105 + Math.random() * 90, 2.2 + Math.random() * 1.5, 20, Math.random() > 0.35 ? 'gold' : 'jade')
          );
        }
        // Jump arc between adjacent cards
        if (cardAnchors.length >= 2) {
          const iA = Math.floor(Math.random() * cardAnchors.length);
          const iB = (iA + 1) % cardAnchors.length;
          paralysisBolts.push(
            createParalysisBolt(cardAnchors[iA], cardAnchors[iB], 125, 2.4, 26, 'gold')
          );
        }
      }
    };

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(8, now - prevTs));
      const dtScale = dt / 16.67;
      prevTs = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric micro-shake during peak torrent impact (360-780ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 340 && elapsed <= 820) {
        const shakeP = (elapsed - 340) / 480;
        const mag = Math.sin(shakeP * Math.PI) * 3.8;
        shakeX = Math.sin(elapsed * 0.11) * mag;
        shakeY = Math.cos(elapsed * 0.14) * mag * 0.85;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Subtle cool emerald-indigo backdrop tint during peak climax (light UI safe)
      // ---------------------------------------------------------------------
      if (elapsed >= 160 && elapsed <= 1060) {
        const dimIn = clamp01((elapsed - 160) / 180);
        const dimOut = elapsed > 760 ? clamp01(1 - (elapsed - 760) / 300) : 1;
        const dimAlpha = dimIn * dimOut * 0.14;
        ctx.fillStyle = `rgba(10, 22, 34, ${dimAlpha})`;
        ctx.fillRect(-10, -10, w + 20, h + 20);
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge Spiral Vortex (0 - 290ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 290) {
        const chargeP = clamp01(elapsed / 220);
        const fadeOut = elapsed > 210 ? clamp01(1 - (elapsed - 210) / 80) : 1;

        if (elapsed >= 90 && !chargeBoltSpawned) {
          chargeBoltSpawned = true;
          for (let k = 0; k < 3; k++) {
            const a0 = aimAngle + (k - 1) * 1.1;
            const a1 = a0 + 1.4;
            paralysisBolts.push(
              createParalysisBolt(
                { x: muzzlePt.x + Math.cos(a0) * 44, y: muzzlePt.y + Math.sin(a0) * 44 },
                { x: muzzlePt.x + Math.cos(a1) * 36, y: muzzlePt.y + Math.sin(a1) * 36 },
                140,
                1.8,
                14,
                k === 1 ? 'gold' : 'jade'
              )
            );
          }
        }

        // Source-over deep emerald-indigo spiral aura around origin
        const spiralRadius = 26 + (1 - chargeP * 0.45) * 46;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        stampRotatedSprite(
          ctx,
          deepCloudSprite,
          origin.x,
          origin.y,
          spiralRadius * 2.2,
          spiralRadius * 2.2,
          elapsed * 0.014,
          0.54 * chargeP * fadeOut
        );
        for (let s = 0; s < 3; s++) {
          const baseAng = elapsed * 0.022 + (s * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.strokeStyle = s === 1 ? 'rgba(67, 56, 202, 0.72)' : 'rgba(6, 95, 70, 0.78)';
          ctx.lineWidth = 4.5 - s * 0.6;
          ctx.globalAlpha = (0.35 + 0.65 * chargeP) * fadeOut;
          for (let step = 0; step <= 18; step++) {
            const t = step / 18;
            const r = spiralRadius * (1.28 - t * 0.92);
            const a = baseAng + t * 2.4;
            const x = muzzlePt.x + Math.cos(a) * r;
            const y = muzzlePt.y + Math.sin(a) * r;
            if (step === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Lighter jade-violet muzzle glow & inward-pulling mystic fire motes
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const outerSz = 48 + chargeP * 54;
        const innerSz = 26 + chargeP * 36;
        stampRotatedSprite(
          ctx,
          violetGlowSprite,
          origin.x,
          origin.y,
          outerSz * 1.15,
          outerSz * 1.15,
          -elapsed * 0.018,
          0.74 * fadeOut
        );
        stampRotatedSprite(
          ctx,
          dragonPlumeSprite,
          muzzlePt.x,
          muzzlePt.y,
          outerSz * 0.92,
          outerSz * 0.92,
          aimAngle + Math.sin(elapsed * 0.03) * 0.28,
          0.84 * fadeOut
        );
        ctx.globalAlpha = 0.95 * fadeOut;
        ctx.drawImage(
          jadeGlowSprite,
          muzzlePt.x - innerSz * 0.5,
          muzzlePt.y - innerSz * 0.5,
          innerSz,
          innerSz
        );

        // Swirling mystic fire motes pulled into muzzle
        for (const mote of chargeMotes) {
          const dist = Math.max(0, mote.startDist * (1 - chargeP * mote.pullSpeed));
          const ang = mote.angle + chargeP * mote.swirlSpeed;
          const mx = muzzlePt.x + Math.cos(ang) * dist;
          const my = muzzlePt.y + Math.sin(ang) * dist;
          const sz = mote.size * (0.65 + 0.45 * chargeP);
          const spr =
            mote.variant === 'gold'
              ? goldArcGlowSprite
              : mote.variant === 'violet'
                ? violetGlowSprite
                : jadeGlowSprite;
          ctx.globalAlpha = 0.9 * fadeOut;
          ctx.drawImage(spr, mx - sz * 0.5, my - sz * 0.5, sz, sz);
        }

        // Small sculpted dragon-fire licks flaring from muzzle
        for (let tIdx = 0; tIdx < 4; tIdx++) {
          const spread = (tIdx - 1.5) * 0.30;
          const wobble = Math.sin(elapsed * 0.036 + tIdx * 1.8) * 0.14;
          const lH = (24 + chargeP * 34) * (tIdx === 1 || tIdx === 2 ? 1.18 : 0.84);
          stampFlameLick(
            ctx,
            dragonLickSprite,
            origin.x + ux * 10,
            origin.y + uy * 10,
            lH * 0.60,
            lH,
            aimAngle + Math.PI * 0.5 + spread + wobble,
            (0.45 + 0.55 * chargeP) * fadeOut * 0.86
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Volumetric Conical Dragon-Fire Torrent + Helical Ribbons (190 - 790ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 190 && elapsed <= 790) {
        const travelP = easeOutCubic((elapsed - 190) / 185);
        const fadeOut = elapsed > 590 ? clamp01(1 - (elapsed - 590) / 200) : 1;
        const coneWidthAtEnd = Math.max(96, Math.min(200, target.width * 0.62 + 54));

        // Emit stateful billowing torrent plume particles along the cone
        if (elapsed - lastTorrentSpawnTs >= 18 && elapsed <= 640) {
          lastTorrentSpawnTs = elapsed;
          for (let i = 0; i < 3; i++) {
            const lat = (Math.random() - 0.5) * 0.42;
            const spd = (aimDist / 16) * (0.72 + Math.random() * 0.48);
            const dirX = ux * Math.cos(lat) - uy * Math.sin(lat);
            const dirY = ux * Math.sin(lat) + uy * Math.cos(lat);
            const vMod = i % 3;
            torrentPlumes.push({
              x: muzzlePt.x + (Math.random() - 0.5) * 14,
              y: muzzlePt.y + (Math.random() - 0.5) * 14,
              vx: dirX * spd,
              vy: dirY * spd,
              drag: 0.968,
              buoyancy: -0.025 + (Math.random() - 0.5) * 0.04,
              life: 0,
              maxLife: 290 + Math.random() * 210,
              baseSize: 28 + Math.random() * 22,
              growRate: 2.3 + Math.random() * 1.4,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.09,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.014 + Math.random() * 0.012,
              swirlAmp: 0.45 + Math.random() * 0.65,
              variant: vMod === 0 ? 'deep' : vMod === 1 ? 'jade' : 'violet',
              trail: [],
            });
          }
        }

        // Step A (source-over): Deep emerald-indigo volumetric cone bed for crisp LIGHT UI contrast
        const slices = 22;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < slices; i++) {
          const t = i / (slices - 1);
          const distT = t * travelP;
          const wobble = Math.sin(t * 7.4 - elapsed * 0.032) * (6 + distT * 18);
          const cx = muzzlePt.x + aimDx * distT + px * wobble;
          const cy = muzzlePt.y + aimDy * distT + py * wobble;
          const plumeSz = (44 + coneWidthAtEnd * 0.92 * distT) * (0.9 + 0.14 * Math.sin(elapsed * 0.036 + i));
          stampRotatedSprite(
            ctx,
            deepCloudSprite,
            cx,
            cy,
            plumeSz * 1.24,
            plumeSz * 1.08,
            aimAngle + i * 0.48 + elapsed * 0.004,
            0.56 * fadeOut * (0.72 + 0.28 * distT)
          );
        }
        ctx.restore();

        // Step B: Expanding translucent gale wind rings along the corridor (Gen II-V homage)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const ringT = ((elapsed - 190) * 0.0024 + rIdx * 0.34) % 1;
          if (ringT > travelP + 0.05) continue;
          const rCenter: Point = {
            x: muzzlePt.x + aimDx * ringT,
            y: muzzlePt.y + aimDy * ringT,
          };
          const rx = 14 + ringT * coneWidthAtEnd * 0.26;
          const ry = 26 + ringT * coneWidthAtEnd * 0.62;
          drawGaleShockRing(
            ctx,
            rCenter,
            rx,
            ry,
            aimAngle,
            Math.sin(ringT * Math.PI) * 0.52 * fadeOut,
            rIdx % 2 === 0 ? 'rgba(20, 184, 166, 0.85)' : 'rgba(99, 102, 241, 0.78)',
            3.0,
            elapsed * 0.015 + rIdx
          );
        }
        ctx.restore();

        // Step C (lighter): Vivid jade-emerald core plumes & sculpted flame licks
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < slices; i++) {
          const t = i / (slices - 1);
          const distT = t * travelP;
          const wobble = Math.sin(t * 7.4 - elapsed * 0.036 + 0.8) * (4 + distT * 14);
          const cx = muzzlePt.x + aimDx * distT + px * wobble;
          const cy = muzzlePt.y + aimDy * distT + py * wobble;
          const plumeSz = (34 + coneWidthAtEnd * 0.64 * distT) * (0.9 + 0.16 * Math.sin(elapsed * 0.044 + i));

          stampRotatedSprite(
            ctx,
            dragonPlumeSprite,
            cx,
            cy,
            plumeSz,
            plumeSz,
            aimAngle + Math.sin(elapsed * 0.024 + i) * 0.55,
            0.78 * fadeOut
          );

          if (i % 2 === 0) {
            const lickSide = i % 4 === 0 ? 1 : -1;
            const lickAngle =
              aimAngle + Math.PI * 0.5 + lickSide * 0.22 + Math.sin(elapsed * 0.038 + i * 1.3) * 0.22;
            stampFlameLick(
              ctx,
              dragonLickSprite,
              cx,
              cy,
              plumeSz * 0.46,
              plumeSz * 0.96,
              lickAngle,
              0.68 * fadeOut
            );
          }

          if (i % 3 === 0) {
            const coreSz = plumeSz * 0.68;
            ctx.globalAlpha = 0.62 * fadeOut;
            ctx.drawImage(jadeGlowSprite, cx - coreSz * 0.5, cy - coreSz * 0.5, coreSz, coreSz);
          }
        }

        // Step D: Counter-rotating helical cyan/jade & violet energy ribbons
        const ribbonSteps = 34;
        const drawHelix = (phaseOffset: number, strokeCol: string, widthPx: number, alphaMul: number) => {
          ctx.beginPath();
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = widthPx;
          ctx.lineCap = 'round';
          ctx.globalAlpha = fadeOut * alphaMul;
          for (let s = 0; s <= ribbonSteps; s++) {
            const u = s / ribbonSteps;
            const distT = u * travelP;
            const amp = 10 + distT * coneWidthAtEnd * 0.48;
            const wave = Math.sin(u * Math.PI * 4.2 - elapsed * 0.028 + phaseOffset) * amp;
            const x = muzzlePt.x + aimDx * distT + px * wave;
            const y = muzzlePt.y + aimDy * distT + py * wave;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };

        drawHelix(0, 'rgba(94, 234, 212, 0.94)', 5.2, 0.88);
        drawHelix(Math.PI, 'rgba(167, 139, 250, 0.90)', 4.6, 0.82);
        drawHelix(Math.PI * 0.5, 'rgba(236, 253, 245, 0.92)', 2.4, 0.72);

        // Leading torrent crest head
        const headX = muzzlePt.x + aimDx * travelP;
        const headY = muzzlePt.y + aimDy * travelP;
        const headSz = 82 + travelP * 38;
        stampRotatedSprite(
          ctx,
          violetGlowSprite,
          headX,
          headY,
          headSz * 1.24,
          headSz * 1.24,
          elapsed * 0.015,
          0.74 * fadeOut
        );
        stampRotatedSprite(
          ctx,
          dragonPlumeSprite,
          headX,
          headY,
          headSz,
          headSz,
          aimAngle + elapsed * 0.018,
          0.92 * fadeOut
        );
        ctx.globalAlpha = 0.9 * fadeOut;
        ctx.drawImage(jadeGlowSprite, headX - headSz * 0.36, headY - headSz * 0.36, headSz * 0.72, headSz * 0.72);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact / Climax Engulfment (330 - 1180ms, peak 360-780ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 330 && elapsed <= 1180) {
        const impElapsed = elapsed - 330;
        const fadeIn = easeOutQuad(impElapsed / 85);
        const fadeOut = elapsed > 820 ? clamp01(1 - (elapsed - 820) / 360) : 1;
        const climaxAlpha = fadeIn * fadeOut;

        if (!climaxBurst1) {
          climaxBurst1 = true;
          spawnCardImpactWave(16, 4);
        }
        if (elapsed >= 520 && !climaxBurst2) {
          climaxBurst2 = true;
          spawnCardImpactWave(11, 3);
        }

        // Ongoing dragon-fire embers rising off engulfed cards
        if (elapsed - lastCardEmberTs >= 36 && elapsed <= 960) {
          lastCardEmberTs = elapsed;
          for (const anchor of cardAnchors) {
            embers.push({
              x: anchor.x + (Math.random() - 0.5) * 68,
              y: anchor.y + (Math.random() - 0.5) * 28,
              vx: (Math.random() - 0.5) * 1.8 + ux * 0.45,
              vy: -1.6 - Math.random() * 2.4,
              drag: 0.975,
              buoyancy: -0.055,
              life: 0,
              maxLife: 460 + Math.random() * 340,
              size: 8 + Math.random() * 10,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.1,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.011,
              swirlAmp: 0.12,
              variant: Math.random() > 0.72 ? 'gold' : Math.random() > 0.45 ? 'jade' : 'violet',
              trail: [],
            });
          }
        }

        // Stage emerald-indigo ambient wash during peak impact (330-660ms)
        if (elapsed <= 660) {
          const washP = (elapsed - 330) / 330;
          const washAlpha = Math.sin(washP * Math.PI) * 0.24;
          const washR = Math.max(1, Math.max(240, Math.max(target.width, target.height) * 0.95));
          const g = ctx.createRadialGradient(
            primaryImpact.x,
            primaryImpact.y,
            0,
            primaryImpact.x,
            primaryImpact.y,
            washR
          );
          g.addColorStop(0, `rgba(94, 234, 212, ${washAlpha * 0.85})`);
          g.addColorStop(0.42, `rgba(16, 185, 129, ${washAlpha * 0.58})`);
          g.addColorStop(0.76, `rgba(99, 102, 241, ${washAlpha * 0.34})`);
          g.addColorStop(1, 'rgba(30, 27, 75, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Staggered mystic shockwave rings across target area
        if (elapsed >= 330 && elapsed <= 740) {
          const r1P = (elapsed - 330) / 410;
          const rad = 40 + easeOutCubic(r1P) * Math.max(190, Math.max(target.width, target.height) * 0.76);
          drawGaleShockRing(
            ctx,
            primaryImpact,
            rad,
            rad * 0.62,
            aimAngle * 0.2,
            (1 - r1P) * 0.82,
            'rgba(6, 95, 70, 0.9)',
            5.0,
            elapsed * 0.012
          );
          drawGaleShockRing(
            ctx,
            primaryImpact,
            rad * 0.94,
            rad * 0.58,
            aimAngle * 0.2,
            (1 - r1P) * 0.9,
            'rgba(110, 231, 183, 0.95)',
            2.4,
            elapsed * 0.014 + 1.2
          );
        }
        if (elapsed >= 430 && elapsed <= 820) {
          const r2P = (elapsed - 430) / 390;
          const rad = 32 + easeOutCubic(r2P) * Math.max(165, Math.max(target.width, target.height) * 0.70);
          drawGaleShockRing(
            ctx,
            primaryImpact,
            rad,
            rad * 0.56,
            -aimAngle * 0.15,
            (1 - r2P) * 0.74,
            'rgba(139, 92, 246, 0.9)',
            3.2,
            elapsed * 0.016 + 2.5
          );
        }

        // Deep source-over swirling dragon-fire engulfing each card FIRST (light UI contrast!)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < cardAnchors.length; i++) {
          const a = cardAnchors[i];
          const card = safeCards[i];
          const sz = Math.max(96, Math.min(180, Math.max(card.width, card.height) * 1.15));
          stampRotatedSprite(
            ctx,
            deepCloudSprite,
            a.x,
            a.y,
            sz * 1.25,
            sz * 1.12,
            elapsed * 0.008 + i * 1.2,
            0.58 * climaxAlpha
          );
        }
        ctx.restore();

        // Lighter vivid jade/violet plumes & swirling dragon flame licks around each card
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < cardAnchors.length; i++) {
          const a = cardAnchors[i];
          const card = safeCards[i];
          const pulse = 0.9 + 0.16 * Math.sin(elapsed * 0.028 + i * 1.7);
          const sz = Math.max(82, Math.min(156, Math.max(card.width, card.height) * 0.96)) * pulse;

          stampRotatedSprite(
            ctx,
            violetGlowSprite,
            a.x,
            a.y,
            sz * 1.18,
            sz * 1.18,
            -elapsed * 0.01 + i,
            0.66 * climaxAlpha
          );
          stampRotatedSprite(
            ctx,
            dragonPlumeSprite,
            a.x,
            a.y,
            sz,
            sz,
            elapsed * 0.011 + i * 0.9,
            0.84 * climaxAlpha
          );
          ctx.globalAlpha = 0.85 * climaxAlpha;
          ctx.drawImage(jadeGlowSprite, a.x - sz * 0.35, a.y - sz * 0.35, sz * 0.7, sz * 0.7);

          // 5 swirling flame licks embracing each card
          for (let f = 0; f < 5; f++) {
            const ang =
              (f / 5) * Math.PI * 2 +
              elapsed * 0.006 +
              i * 0.8 +
              Math.sin(elapsed * 0.024 + f) * 0.2;
            const lickH = (36 + Math.sin(climaxAlpha * Math.PI * 0.5) * 26) * (f % 2 === 0 ? 1.15 : 0.82);
            stampFlameLick(
              ctx,
              dragonLickSprite,
              a.x + Math.cos(ang) * 14,
              a.y + Math.sin(ang) * 14,
              lickH * 0.58,
              lickH,
              ang + Math.PI * 0.5,
              climaxAlpha * 0.82
            );
          }
        }
        ctx.restore();
      }

      // Periodically spawn crackling paralysis bolts (honors 30% paralysis signature!)
      if (elapsed >= 220 && elapsed <= 1020 && elapsed - lastBoltSpawnTs >= 64) {
        lastBoltSpawnTs = elapsed;
        spawnParalysisArcSet(elapsed);
      }

      // ---------------------------------------------------------------------
      // Update & Render Stateful Particle Physics
      // ---------------------------------------------------------------------

      // 1. Billowing Mystic Smoke Puffs (source-over behind bright sparks)
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        s.vx *= Math.pow(s.drag, dtScale);
        s.vy = s.vy * Math.pow(s.drag, dtScale) + s.buoyancy * dtScale;
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.rot += s.rotSpeed * dtScale;
        const p = s.life / s.maxLife;
        const alpha = Math.sin(p * Math.PI) * s.alpha;
        const sz = s.size * (0.72 + p * 0.92);
        stampRotatedSprite(ctx, mysticSmokeSprite, s.x, s.y, sz, sz, s.rot, alpha);
      }
      ctx.restore();

      // 2. Traveling Torrent Plumes (deep pass then bright pass)
      for (let i = torrentPlumes.length - 1; i >= 0; i--) {
        const tp = torrentPlumes[i];
        tp.life += dt;
        if (tp.life >= tp.maxLife) {
          torrentPlumes.splice(i, 1);
          continue;
        }
        tp.trail.push({ x: tp.x, y: tp.y });
        if (tp.trail.length > 4) tp.trail.shift();

        const swirl = Math.sin(tp.life * tp.swirlFreq + tp.swirlPhase) * tp.swirlAmp;
        tp.vx = tp.vx * Math.pow(tp.drag, dtScale) + px * swirl * dtScale;
        tp.vy = tp.vy * Math.pow(tp.drag, dtScale) + (py * swirl + tp.buoyancy) * dtScale;
        tp.x += tp.vx * dtScale;
        tp.y += tp.vy * dtScale;
        tp.rot += tp.rotSpeed * dtScale;

        const p = tp.life / tp.maxLife;
        const sz = tp.baseSize + p * tp.baseSize * tp.growRate;
        const alpha = (1 - p) * (0.35 + 0.65 * Math.min(1, p * 4));

        if (tp.variant === 'deep') {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          stampRotatedSprite(ctx, deepCloudSprite, tp.x, tp.y, sz, sz, tp.rot, alpha * 0.64);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampRotatedSprite(
            ctx,
            tp.variant === 'violet' ? violetGlowSprite : dragonPlumeSprite,
            tp.x,
            tp.y,
            sz * (tp.variant === 'violet' ? 1.05 : 0.92),
            sz * (tp.variant === 'violet' ? 1.05 : 0.92),
            tp.rot,
            alpha * (tp.variant === 'violet' ? 0.62 : 0.72)
          );
          ctx.restore();
        }
      }

      // 3. Rising Glowing Embers with Curved Motion Trails
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 6) e.trail.shift();

        const swirl = Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp;
        e.vx = e.vx * Math.pow(e.drag, dtScale) + swirl * dtScale;
        e.vy = e.vy * Math.pow(e.drag, dtScale) + e.buoyancy * dtScale;
        e.x += e.vx * dtScale;
        e.y += e.vy * dtScale;
        e.rot += e.rotSpeed * dtScale;

        const p = e.life / e.maxLife;
        const alpha = (1 - p * p) * 0.92;

        // Motion trail
        if (e.trail.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(e.trail[0].x, e.trail[0].y);
          for (let k = 1; k < e.trail.length; k++) ctx.lineTo(e.trail[k].x, e.trail[k].y);
          ctx.lineTo(e.x, e.y);
          ctx.strokeStyle =
            e.variant === 'gold'
              ? 'rgba(253, 224, 71, 0.78)'
              : e.variant === 'violet'
                ? 'rgba(167, 139, 250, 0.72)'
                : 'rgba(94, 234, 212, 0.76)';
          ctx.lineWidth = Math.max(1, e.size * 0.22 * (1 - p));
          ctx.lineCap = 'round';
          ctx.globalAlpha = alpha * 0.65;
          ctx.stroke();
        }

        const sz = e.size * (1 - p * 0.45);
        const spr =
          e.variant === 'gold'
            ? goldArcGlowSprite
            : e.variant === 'violet'
              ? violetGlowSprite
              : jadeGlowSprite;
        stampRotatedSprite(ctx, spr, e.x, e.y, sz * 1.4, sz * 1.4, e.rot, alpha);
      }
      ctx.restore();

      // 4. Crackling Paralysis Bolts (dark emerald outline -> vivid gold/jade core -> white filament)
      for (let i = paralysisBolts.length - 1; i >= 0; i--) {
        const b = paralysisBolts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          paralysisBolts.splice(i, 1);
          continue;
        }
        const p = b.life / b.maxLife;
        const flicker = Math.sin(elapsed * 0.25 + i * 2.1) > -0.35 ? 1 : 0.45;
        const alpha = (1 - p) * flicker;

        // Contrast outer stroke (source-over)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = b.hue === 'gold' ? 'rgba(120, 53, 15, 0.65)' : 'rgba(6, 78, 59, 0.72)';
        ctx.lineWidth = b.thickness * 2.2;
        ctx.globalAlpha = alpha * 0.58;
        strokePolyline(ctx, b.points);
        ctx.restore();

        // Bright additive bolt & forks
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle =
          b.hue === 'gold' ? 'rgba(253, 224, 71, 0.96)' : 'rgba(52, 211, 153, 0.96)';
        ctx.lineWidth = b.thickness * 1.35;
        ctx.globalAlpha = alpha * 0.9;
        strokePolyline(ctx, b.points);
        for (const fk of b.forks) {
          ctx.lineWidth = Math.max(1, b.thickness * 0.85);
          strokePolyline(ctx, fk);
        }

        ctx.strokeStyle = 'rgba(255, 254, 240, 0.98)';
        ctx.lineWidth = Math.max(1, b.thickness * 0.55);
        ctx.globalAlpha = alpha;
        strokePolyline(ctx, b.points);
        for (const fk of b.forks) {
          ctx.lineWidth = Math.max(0.8, b.thickness * 0.4);
          strokePolyline(ctx, fk);
        }

        // Endpoint glow nodes
        const head = b.points[0];
        const tail = b.points[b.points.length - 1];
        const nodeSpr = b.hue === 'gold' ? goldArcGlowSprite : jadeGlowSprite;
        stampRotatedSprite(ctx, nodeSpr, head.x, head.y, 26, 26, 0, alpha * 0.78);
        stampRotatedSprite(ctx, nodeSpr, tail.x, tail.y, 22, 22, 0, alpha * 0.72);
        ctx.restore();
      }

      // 5. Electric Paralysis Sparkles
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 3) sp.trail.shift();

        sp.vx *= Math.pow(sp.drag, dtScale);
        sp.vy *= Math.pow(sp.drag, dtScale);
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.rot += sp.rotSpeed * dtScale;

        const p = sp.life / sp.maxLife;
        const pulse = 0.7 + 0.3 * Math.sin(elapsed * 0.04 + sp.phase);
        const alpha = (1 - p) * pulse;
        const sz = sp.size * (0.7 + 0.3 * (1 - p));
        stampRotatedSprite(
          ctx,
          sp.isGold ? paralysisSparkSprite : jadeGlowSprite,
          sp.x,
          sp.y,
          sz,
          sz,
          sp.rot,
          alpha
        );
      }
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      ctx.clearRect(0, 0, w, h);
    };
  }, [origin.x, origin.y, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};

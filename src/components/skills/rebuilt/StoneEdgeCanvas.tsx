import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface FaultBranch {
  points: Point[];
  subBranches: Point[][];
  revealStart: number;
  revealDur: number;
  width: number;
  lastDustIdx: number;
}

interface SpireNode {
  baseX: number;
  baseY: number;
  width: number;
  height: number;
  tilt: number;
  delayMs: number;
  riseDur: number;
  holdEndMs: number;
  shatterDur: number;
  spriteIdx: 0 | 1 | 2;
  flipX: boolean;
  layer: 'back' | 'mid' | 'front';
  erupted: boolean;
  shattered: boolean;
  hasCritGlint: boolean;
  critPhase: number;
  cracks: Point[][];
}

interface RockDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  spriteIdx: 0 | 1 | 2;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  bounceY: number | null;
  bounced: boolean;
  trail: Point[];
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  alpha: number;
  variant: 'tan' | 'slate';
}

interface CritSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
  isSlash: boolean;
  trail: Point[];
}

interface GravelChip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  trail: Point[];
}

interface AmberSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface ShockRing {
  cx: number;
  cy: number;
  startMs: number;
  durMs: number;
  maxRx: number;
  maxRy: number;
  thickness: number;
  color: string;
  accent: string;
}

// ---------------------------------------------------------------------------
// Deterministic pseudo-random helper for repeatable jagged silhouettes
// ---------------------------------------------------------------------------
function seededRand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInQuad(t: number): number {
  return t * t;
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

// ---------------------------------------------------------------------------
// Procedural Offscreen Sprite Bakers (opaque faceted stone + crisp highlights)
// ---------------------------------------------------------------------------
interface RockPalette {
  outline: string;
  shadow: string;
  shadowDeep: string;
  mid: string;
  warm: string;
  bevel: string;
  rim: string;
  crack: string;
}

const SLATE_PALETTE: RockPalette = {
  outline: '#1E293B',
  shadow: '#334155',
  shadowDeep: '#1E293B',
  mid: '#475569',
  warm: '#64748B',
  bevel: '#CBD5E1',
  rim: '#F1F5F9',
  crack: '#0F172A',
};

const SANDSTONE_PALETTE: RockPalette = {
  outline: '#292524',
  shadow: '#57534E',
  shadowDeep: '#3F3A36',
  mid: '#78716C',
  warm: '#A8947A',
  bevel: '#E7D8C3',
  rim: '#FBF5EC',
  crack: '#292524',
};

const OBSIDIAN_PALETTE: RockPalette = {
  outline: '#0F172A',
  shadow: '#1E293B',
  shadowDeep: '#0F172A',
  mid: '#334155',
  warm: '#576478',
  bevel: '#94A3B8',
  rim: '#E2E8F0',
  crack: '#020617',
};

function createFacetedSpireSprite(
  width: number,
  height: number,
  palette: RockPalette,
  seed: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rnd = seededRand(seed);
  const cx = width * 0.5;
  const tipX = cx + (rnd() - 0.5) * width * 0.14;
  const tipY = height * 0.04;
  const baseY = height * 0.96;

  // Outer jagged polygonal silhouette
  const leftShoulder: Point = {
    x: cx - width * (0.34 + rnd() * 0.08),
    y: height * (0.38 + rnd() * 0.14),
  };
  const leftKnee: Point = {
    x: cx - width * (0.43 + rnd() * 0.05),
    y: height * (0.70 + rnd() * 0.10),
  };
  const leftBase: Point = {
    x: cx - width * 0.36,
    y: baseY,
  };
  const rightBase: Point = {
    x: cx + width * 0.36,
    y: baseY,
  };
  const rightKnee: Point = {
    x: cx + width * (0.42 + rnd() * 0.06),
    y: height * (0.64 + rnd() * 0.12),
  };
  const rightShoulder: Point = {
    x: cx + width * (0.28 + rnd() * 0.10),
    y: height * (0.34 + rnd() * 0.14),
  };

  // Central offset ridge crest
  const ridgeTop: Point = {
    x: cx + (rnd() - 0.48) * width * 0.12,
    y: height * 0.28,
  };
  const ridgeMid: Point = {
    x: cx + (rnd() - 0.52) * width * 0.18,
    y: height * 0.58,
  };
  const ridgeBase: Point = {
    x: cx + (rnd() - 0.5) * width * 0.14,
    y: baseY,
  };

  // 1. Base outer clip & dark slate drop contour for crisp readability on light UI
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(rightShoulder.x, rightShoulder.y);
  ctx.lineTo(rightKnee.x, rightKnee.y);
  ctx.lineTo(rightBase.x, rightBase.y);
  ctx.lineTo(leftBase.x, leftBase.y);
  ctx.lineTo(leftKnee.x, leftKnee.y);
  ctx.lineTo(leftShoulder.x, leftShoulder.y);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, tipY, 0, baseY);
  bodyGrad.addColorStop(0, palette.warm);
  bodyGrad.addColorStop(0.55, palette.mid);
  bodyGrad.addColorStop(1, palette.shadowDeep);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // 2. Left lit chisel facet (warm sandstone/slate sunlit side)
  const leftLitGrad = ctx.createLinearGradient(leftShoulder.x, tipY, ridgeMid.x, baseY);
  leftLitGrad.addColorStop(0, palette.rim);
  leftLitGrad.addColorStop(0.28, palette.bevel);
  leftLitGrad.addColorStop(0.75, palette.warm);
  leftLitGrad.addColorStop(1, palette.mid);
  ctx.fillStyle = leftLitGrad;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(ridgeTop.x, ridgeTop.y);
  ctx.lineTo(ridgeMid.x, ridgeMid.y);
  ctx.lineTo(leftKnee.x, leftKnee.y);
  ctx.lineTo(leftShoulder.x, leftShoulder.y);
  ctx.closePath();
  ctx.fill();

  // 3. Lower-left mid facet
  ctx.fillStyle = palette.mid;
  ctx.beginPath();
  ctx.moveTo(leftKnee.x, leftKnee.y);
  ctx.lineTo(ridgeMid.x, ridgeMid.y);
  ctx.lineTo(ridgeBase.x, ridgeBase.y);
  ctx.lineTo(leftBase.x, leftBase.y);
  ctx.closePath();
  ctx.fill();

  // 4. Right shadow facet (cool dark carving for bold 3D plane separation)
  const rightShadowGrad = ctx.createLinearGradient(ridgeTop.x, tipY, rightKnee.x, baseY);
  rightShadowGrad.addColorStop(0, palette.mid);
  rightShadowGrad.addColorStop(0.32, palette.shadow);
  rightShadowGrad.addColorStop(1, palette.shadowDeep);
  ctx.fillStyle = rightShadowGrad;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(rightShoulder.x, rightShoulder.y);
  ctx.lineTo(rightKnee.x, rightKnee.y);
  ctx.lineTo(ridgeMid.x, ridgeMid.y);
  ctx.lineTo(ridgeTop.x, ridgeTop.y);
  ctx.closePath();
  ctx.fill();

  // 5. Lower-right deepest occlusion facet
  ctx.fillStyle = palette.shadowDeep;
  ctx.beginPath();
  ctx.moveTo(ridgeMid.x, ridgeMid.y);
  ctx.lineTo(rightKnee.x, rightKnee.y);
  ctx.lineTo(rightBase.x, rightBase.y);
  ctx.lineTo(ridgeBase.x, ridgeBase.y);
  ctx.closePath();
  ctx.fill();

  // 6. Sharp specular upper-left bevel slice
  ctx.fillStyle = palette.rim;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(ridgeTop.x - width * 0.03, ridgeTop.y);
  ctx.lineTo(leftShoulder.x + width * 0.07, leftShoulder.y + height * 0.04);
  ctx.lineTo(leftShoulder.x, leftShoulder.y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // 7. Etched rock strata & fracture lines
  ctx.strokeStyle = palette.crack;
  ctx.lineWidth = Math.max(1.5, width * 0.018);
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(ridgeTop.x, ridgeTop.y);
  ctx.lineTo(ridgeMid.x, ridgeMid.y);
  ctx.lineTo(ridgeBase.x, ridgeBase.y);
  ctx.stroke();

  ctx.lineWidth = Math.max(1, width * 0.012);
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 3; i++) {
    const sy = height * (0.36 + i * 0.18 + (rnd() - 0.5) * 0.05);
    ctx.beginPath();
    ctx.moveTo(leftShoulder.x + width * (0.04 + rnd() * 0.08), sy);
    ctx.lineTo(ridgeMid.x + (rnd() - 0.5) * width * 0.08, sy + height * 0.04);
    ctx.lineTo(rightKnee.x - width * (0.06 + rnd() * 0.1), sy - height * 0.02);
    ctx.stroke();
  }

  // 8. Pale chisel ridge highlight line
  ctx.strokeStyle = palette.rim;
  ctx.lineWidth = Math.max(1.4, width * 0.02);
  ctx.globalAlpha = 0.82;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY + height * 0.01);
  ctx.lineTo(ridgeTop.x, ridgeTop.y);
  ctx.lineTo(ridgeMid.x, ridgeMid.y);
  ctx.stroke();

  // 9. Clean dark ink outline for instant silhouette pop on light UI
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = Math.max(2, width * 0.024);
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(rightShoulder.x, rightShoulder.y);
  ctx.lineTo(rightKnee.x, rightKnee.y);
  ctx.lineTo(rightBase.x, rightBase.y);
  ctx.lineTo(leftBase.x, leftBase.y);
  ctx.lineTo(leftKnee.x, leftKnee.y);
  ctx.lineTo(leftShoulder.x, leftShoulder.y);
  ctx.closePath();
  ctx.stroke();

  return c;
}

function createRockShardSprite(
  size: number,
  palette: RockPalette,
  seed: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rnd = seededRand(seed);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const verts = 6;
  const pts: Point[] = [];
  for (let i = 0; i < verts; i++) {
    const ang = (i / verts) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    const rad = size * (0.28 + rnd() * 0.16);
    pts.push({
      x: cx + Math.cos(ang) * rad,
      y: cy + Math.sin(ang) * rad,
    });
  }

  ctx.lineJoin = 'round';
  // Main dark shadow base
  ctx.fillStyle = palette.shadow;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();

  // Lit top-left plane
  ctx.fillStyle = palette.warm;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.lineTo(pts[4].x, pts[4].y);
  ctx.lineTo(pts[5].x, pts[5].y);
  ctx.closePath();
  ctx.fill();

  // Crisp pale bevel plane
  ctx.fillStyle = palette.bevel;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(pts[4].x, pts[4].y);
  ctx.lineTo(pts[5].x, pts[5].y);
  ctx.closePath();
  ctx.fill();

  // Deep shadow underside plane
  ctx.fillStyle = palette.shadowDeep;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.closePath();
  ctx.fill();

  // Crisp dark rim
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = Math.max(1.4, size * 0.045);
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();

  return c;
}

function createDustCloudSprite(size: number, variant: 'tan' | 'slate'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string, outer: string) => {
    const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.56, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  if (variant === 'tan') {
    drawLobe(
      size * 0.5,
      size * 0.56,
      size * 0.42,
      'rgba(168, 148, 122, 0.82)',
      'rgba(148, 128, 102, 0.50)',
      'rgba(148, 128, 102, 0)'
    );
    drawLobe(
      size * 0.34,
      size * 0.46,
      size * 0.28,
      'rgba(214, 198, 174, 0.72)',
      'rgba(168, 148, 122, 0.36)',
      'rgba(148, 128, 102, 0)'
    );
    drawLobe(
      size * 0.66,
      size * 0.48,
      size * 0.26,
      'rgba(196, 176, 148, 0.68)',
      'rgba(138, 118, 94, 0.34)',
      'rgba(138, 118, 94, 0)'
    );
    drawLobe(
      size * 0.5,
      size * 0.32,
      size * 0.24,
      'rgba(229, 216, 195, 0.64)',
      'rgba(176, 156, 130, 0.28)',
      'rgba(176, 156, 130, 0)'
    );
  } else {
    drawLobe(
      size * 0.5,
      size * 0.56,
      size * 0.42,
      'rgba(71, 85, 105, 0.76)',
      'rgba(51, 65, 85, 0.46)',
      'rgba(51, 65, 85, 0)'
    );
    drawLobe(
      size * 0.36,
      size * 0.44,
      size * 0.28,
      'rgba(100, 116, 139, 0.62)',
      'rgba(71, 85, 105, 0.34)',
      'rgba(51, 65, 85, 0)'
    );
    drawLobe(
      size * 0.65,
      size * 0.46,
      size * 0.27,
      'rgba(87, 102, 122, 0.60)',
      'rgba(51, 65, 85, 0.30)',
      'rgba(30, 41, 59, 0)'
    );
  }
  return c;
}

function createAmberGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  g.addColorStop(0.24, 'rgba(251, 191, 36, 0.80)');
  g.addColorStop(0.55, 'rgba(217, 119, 6, 0.42)');
  g.addColorStop(0.84, 'rgba(146, 64, 14, 0.14)');
  g.addColorStop(1, 'rgba(146, 64, 14, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCritGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft lime-gold radial halo
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  g.addColorStop(0, 'rgba(247, 254, 231, 0.98)');
  g.addColorStop(0.28, 'rgba(217, 249, 157, 0.72)');
  g.addColorStop(0.62, 'rgba(250, 204, 21, 0.28)');
  g.addColorStop(1, 'rgba(163, 230, 53, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Razor 4-point primary star
  ctx.fillStyle = '#F7FEE7';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? size * 0.46 : size * 0.065;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Secondary rotated lime-gold cross sparkle
  ctx.fillStyle = 'rgba(217, 249, 157, 0.9)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 4;
    const rad = i % 2 === 0 ? size * 0.28 : size * 0.04;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  return c;
}

function createImpactHaloSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.06, r, r, r);
  g.addColorStop(0, 'rgba(255, 253, 240, 0.96)');
  g.addColorStop(0.28, 'rgba(254, 240, 138, 0.72)');
  g.addColorStop(0.58, 'rgba(214, 198, 174, 0.34)');
  g.addColorStop(1, 'rgba(148, 128, 102, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Path Builder for Jagged Seismic Fault Cracks
// ---------------------------------------------------------------------------
function buildFaultPolyline(p0: Point, p1: Point, segments: number, jitter: number, seed: number): Point[] {
  const rnd = seededRand(seed);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const env = Math.sin(t * Math.PI);
    const offset = i === 0 || i === segments ? 0 : (rnd() - 0.5) * 2 * jitter * env;
    pts.push({
      x: p0.x + dx * t + nx * offset,
      y: p0.y + dy * t + ny * offset,
    });
  }
  return pts;
}

function buildFaultBranch(
  p0: Point,
  p1: Point,
  revealStart: number,
  revealDur: number,
  width: number,
  seed: number
): FaultBranch {
  const rnd = seededRand(seed);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.max(40, Math.hypot(dx, dy));
  const segments = Math.max(6, Math.min(18, Math.round(len / 34)));
  const points = buildFaultPolyline(p0, p1, segments, Math.min(34, len * 0.08), seed);

  const subBranches: Point[][] = [];
  const subCount = Math.max(2, Math.min(5, Math.floor(segments / 3)));
  for (let i = 0; i < subCount; i++) {
    const anchorIdx = 1 + Math.floor(((i + 0.5) / subCount) * (points.length - 2));
    const anchor = points[anchorIdx];
    const baseAng = Math.atan2(dy, dx);
    const side = i % 2 === 0 ? 1 : -1;
    const forkAng = baseAng + side * (0.55 + rnd() * 0.55);
    const forkLen = 28 + rnd() * 48;
    const endPt = {
      x: anchor.x + Math.cos(forkAng) * forkLen,
      y: anchor.y + Math.sin(forkAng) * forkLen,
    };
    subBranches.push(buildFaultPolyline(anchor, endPt, 3, 10, seed + 97 * (i + 1)));
  }

  return {
    points,
    subBranches,
    revealStart,
    revealDur,
    width,
    lastDustIdx: -1,
  };
}

function drawPartialPolyline(ctx: CanvasRenderingContext2D, pts: Point[], progress: number) {
  if (pts.length < 2 || progress <= 0.001) return;
  const totalSegs = pts.length - 1;
  const scaled = clamp01(progress) * totalSegs;
  const whole = Math.floor(scaled);
  const frac = scaled - whole;

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= whole && i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  if (whole < totalSegs && frac > 0.001) {
    const a = pts[whole];
    const b = pts[whole + 1];
    ctx.lineTo(a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac);
  }
  ctx.stroke();
}

function pointAlongPolyline(pts: Point[], progress: number): Point {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1 || progress <= 0) return pts[0];
  if (progress >= 1) return pts[pts.length - 1];
  const scaled = progress * (pts.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = pts[idx];
  const b = pts[Math.min(pts.length - 1, idx + 1)];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
  };
}

// ---------------------------------------------------------------------------
// Component: StoneEdgeCanvas (尖石攻击 / rock_stoneedge — Tyranitar)
// ---------------------------------------------------------------------------
export const StoneEdgeCanvas: React.FC<SkillCanvasProps> = ({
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 11 procedural offscreen sprites
    const spireSprites = [
      createFacetedSpireSprite(128, 220, SLATE_PALETTE, 104729),
      createFacetedSpireSprite(120, 206, SANDSTONE_PALETTE, 224737),
      createFacetedSpireSprite(112, 198, OBSIDIAN_PALETTE, 350377),
    ];
    const shardSprites = [
      createRockShardSprite(56, SLATE_PALETTE, 1301),
      createRockShardSprite(56, SANDSTONE_PALETTE, 2609),
      createRockShardSprite(48, OBSIDIAN_PALETTE, 4099),
    ];
    const dustTanSprite = createDustCloudSprite(128, 'tan');
    const dustSlateSprite = createDustCloudSprite(128, 'slate');
    const amberGlowSprite = createAmberGlowSprite(128);
    const critGlintSprite = createCritGlintSprite(128);
    const impactHaloSprite = createImpactHaloSprite(192);

    // Determine target anchors
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    const effectiveRects: RectBox[] =
      cardRects.length > 0
        ? cardRects
        : [
            {
              x: targetCenter.x - Math.max(84, target.width * 0.45),
              y: targetCenter.y - 36,
              width: Math.max(168, target.width * 0.9),
              height: 72,
            },
          ];

    // Sort card rects by distance from origin so the rock forest erupts in a sweeping wave
    const sortedRects = [...effectiveRects].sort((a, b) => {
      const da = Math.hypot(a.x + a.width * 0.5 - origin.x, a.y + a.height * 0.5 - origin.y);
      const db = Math.hypot(b.x + b.width * 0.5 - origin.x, b.y + b.height * 0.5 - origin.y);
      return da - db;
    });

    // Build seismic fault cracks from origin to each cardRect (Angle 1)
    const faults: FaultBranch[] = [];
    const mainEnd: Point = {
      x: targetCenter.x,
      y: target.y + target.height * 0.78,
    };
    faults.push(buildFaultBranch(origin, mainEnd, 45, 250, 5.2, 501));

    sortedRects.forEach((rect, idx) => {
      const anchor: Point = {
        x: rect.x + rect.width * 0.5,
        y: rect.y + rect.height * 0.88,
      };
      const startOff = 55 + idx * 24;
      faults.push(buildFaultBranch(origin, anchor, startOff, 240 + idx * 14, 3.8, 701 + idx * 131));
    });

    // Build staggered forest of towering faceted rock spires (Angle 2)
    const spires: SpireNode[] = [];
    const rnd = seededRand(8873);

    sortedRects.forEach((rect, rIdx) => {
      const cx = rect.x + rect.width * 0.5;
      const baseY = rect.y + rect.height * 0.96;
      const span = Math.max(66, rect.width * 0.92);
      const waveDelay = 250 + Math.min(260, rIdx * 62);
      const spiresPerRect = sortedRects.length > 5 ? 3 : 5;

      for (let i = 0; i < spiresPerRect; i++) {
        const u = i / (spiresPerRect - 1);
        const isCenter = Math.abs(u - 0.5) < 0.16;
        const bx = cx + (u - 0.5) * span + (rnd() - 0.5) * 14;
        const by = baseY + (isCenter ? 8 : (rnd() - 0.5) * 14);
        const spireH = isCenter
          ? 148 + rnd() * 54
          : 92 + rnd() * 54;
        const spireW = spireH * (0.48 + rnd() * 0.12);
        const tilt = (u - 0.5) * 0.44 + (rnd() - 0.5) * 0.12;
        const spriteIdx = (isCenter ? (rIdx % 2 === 0 ? 0 : 1) : (i + rIdx) % 3) as 0 | 1 | 2;
        const layer: SpireNode['layer'] = isCenter ? 'front' : i % 2 === 0 ? 'back' : 'mid';
        const delayMs = waveDelay + Math.abs(u - 0.5) * 78 + rnd() * 34;

        // Pre-compute internal stress crack lines for pre-shatter telegraph
        const cracks: Point[][] = [];
        for (let c = 0; c < 2; c++) {
          cracks.push([
            { x: (rnd() - 0.5) * spireW * 0.18, y: -spireH * (0.28 + c * 0.25) },
            { x: (rnd() - 0.5) * spireW * 0.30, y: -spireH * (0.42 + c * 0.20) },
            { x: (rnd() - 0.5) * spireW * 0.22, y: -spireH * (0.62 + c * 0.14) },
          ]);
        }

        spires.push({
          baseX: bx,
          baseY: by,
          width: spireW,
          height: spireH,
          tilt,
          delayMs,
          riseDur: 135 + rnd() * 35,
          holdEndMs: 650 + Math.min(200, rIdx * 40) + rnd() * 90,
          shatterDur: 110,
          spriteIdx,
          flipX: rnd() > 0.5,
          layer,
          erupted: false,
          shattered: false,
          hasCritGlint: isCenter || rnd() > 0.58,
          critPhase: rnd() * Math.PI * 2,
          cracks,
        });
      }
    });

    // Sort draw order back -> mid -> front
    const layerRank: Record<SpireNode['layer'], number> = { back: 0, mid: 1, front: 2 };
    spires.sort((a, b) => layerRank[a.layer] - layerRank[b.layer] || a.baseY - b.baseY);

    // Shockwave ground rings
    const shockRings: ShockRing[] = [
      {
        cx: origin.x,
        cy: origin.y + 12,
        startMs: 0,
        durMs: 360,
        maxRx: 118,
        maxRy: 44,
        thickness: 9,
        color: '#57534E',
        accent: '#FBBF24',
      },
      {
        cx: origin.x,
        cy: origin.y + 12,
        startMs: 70,
        durMs: 410,
        maxRx: 168,
        maxRy: 62,
        thickness: 5.5,
        color: '#475569',
        accent: '#FDE68A',
      },
    ];

    // Dynamic physics particle pools
    const debris: RockDebris[] = [];
    const dustPuffs: DustPuff[] = [];
    const critSparks: CritSpark[] = [];
    const gravelChips: GravelChip[] = [];
    const amberSparks: AmberSpark[] = [];

    // Seed initial heavy stomp dust at origin (Angle 1)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 1.6 + Math.random() * 2.8;
      dustPuffs.push({
        x: origin.x + Math.cos(a) * 18,
        y: origin.y + 10 + Math.sin(a) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.4 - (0.6 + Math.random() * 1.1),
        size: 32 + Math.random() * 28,
        grow: 0.085,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.03,
        life: 0,
        maxLife: 420 + Math.random() * 260,
        alpha: 0.72,
        variant: i % 2 === 0 ? 'tan' : 'slate',
      });
    }

    // State trackers for shake and impact flashes
    let shakeIntensity = 5.5;
    let climaxFlashAlpha = 0;
    let lastTimestamp = performance.now();
    const startTs = lastTimestamp;
    let rafId = 0;

    const spawnEruptionBurst = (spire: SpireNode) => {
      shakeIntensity = Math.max(shakeIntensity, spire.layer === 'front' ? 11.5 : 7.0);
      climaxFlashAlpha = Math.max(climaxFlashAlpha, spire.layer === 'front' ? 0.28 : 0.14);

      shockRings.push({
        cx: spire.baseX,
        cy: spire.baseY,
        startMs: performance.now() - startTs,
        durMs: 310,
        maxRx: spire.width * 1.25,
        maxRy: spire.width * 0.42,
        thickness: 6,
        color: '#57534E',
        accent: '#D9F99D',
      });

      // Erupting ground dust collar
      const puffCount = spire.layer === 'front' ? 6 : 4;
      for (let i = 0; i < puffCount; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        dustPuffs.push({
          x: spire.baseX + (Math.random() - 0.5) * spire.width * 0.65,
          y: spire.baseY - Math.random() * 10,
          vx: side * (1.2 + Math.random() * 2.8),
          vy: -(0.7 + Math.random() * 1.8),
          size: 30 + Math.random() * 28,
          grow: 0.095,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.04,
          life: 0,
          maxLife: 480 + Math.random() * 320,
          alpha: 0.78,
          variant: i % 3 === 0 ? 'slate' : 'tan',
        });
      }

      // Ejected upward stone chips
      const chipCount = spire.layer === 'front' ? 7 : 4;
      for (let i = 0; i < chipCount; i++) {
        const vx = (Math.random() - 0.5) * 6.5 + Math.sin(spire.tilt) * 2.4;
        const vy = -(6.2 + Math.random() * 6.5);
        gravelChips.push({
          x: spire.baseX + (Math.random() - 0.5) * spire.width * 0.4,
          y: spire.baseY - 8,
          vx,
          vy,
          size: 3 + Math.random() * 4,
          life: 0,
          maxLife: 460 + Math.random() * 320,
          color: i % 2 === 0 ? '#334155' : '#A8947A',
          trail: [],
        });
      }

      // Lime-gold critical-hit glint burst on peak spire emergence
      if (spire.hasCritGlint) {
        const tipX = spire.baseX + Math.sin(spire.tilt) * spire.height * 0.85;
        const tipY = spire.baseY - Math.cos(spire.tilt) * spire.height * 0.85;
        for (let i = 0; i < 3; i++) {
          const ang = (Math.random() - 0.5) * Math.PI * 2;
          const spd = 1.4 + Math.random() * 3.2;
          critSparks.push({
            x: tipX + (Math.random() - 0.5) * 18,
            y: tipY + (Math.random() - 0.5) * 22,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.6,
            rot: ang,
            vRot: (Math.random() - 0.5) * 0.14,
            size: 18 + Math.random() * 20,
            life: 0,
            maxLife: 240 + Math.random() * 190,
            phase: Math.random() * Math.PI * 2,
            isSlash: i === 0,
            trail: [],
          });
        }
      }
    };

    const spawnShatterBurst = (spire: SpireNode) => {
      shakeIntensity = Math.max(shakeIntensity, spire.layer === 'front' ? 13.0 : 8.5);
      climaxFlashAlpha = Math.max(climaxFlashAlpha, spire.layer === 'front' ? 0.34 : 0.18);

      const shardCount = spire.layer === 'front' ? 8 : 5;
      for (let i = 0; i < shardCount; i++) {
        const frac = 0.25 + (i / shardCount) * 0.68;
        const sx = spire.baseX + Math.sin(spire.tilt) * spire.height * frac + (Math.random() - 0.5) * 16;
        const sy = spire.baseY - Math.cos(spire.tilt) * spire.height * frac;
        const burstAng = Math.atan2(-1, (Math.random() - 0.5) * 1.9);
        const speed = 4.2 + Math.random() * 7.8;

        debris.push({
          x: sx,
          y: sy,
          vx: Math.cos(burstAng) * speed,
          vy: Math.sin(burstAng) * speed - 1.5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.32,
          size: 16 + Math.random() * 22,
          spriteIdx: ((spire.spriteIdx + i) % 3) as 0 | 1 | 2,
          life: 0,
          maxLife: 620 + Math.random() * 360,
          gravity: 0.42 + Math.random() * 0.12,
          drag: 0.988,
          bounceY: Math.min(height - 14, spire.baseY + 8 + Math.random() * 26),
          bounced: false,
          trail: [],
        });
      }

      // Billowing shatter dust plume
      const dustCount = spire.layer === 'front' ? 6 : 3;
      for (let i = 0; i < dustCount; i++) {
        dustPuffs.push({
          x: spire.baseX + (Math.random() - 0.5) * spire.width * 0.7,
          y: spire.baseY - spire.height * (0.2 + Math.random() * 0.5),
          vx: (Math.random() - 0.5) * 3.8,
          vy: -(0.8 + Math.random() * 2.2),
          size: 38 + Math.random() * 36,
          grow: 0.088,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.03,
          life: 0,
          maxLife: 560 + Math.random() * 340,
          alpha: 0.72,
          variant: i % 2 === 0 ? 'tan' : 'slate',
        });
      }

      // Amber fracture sparks + lime-gold crit flashes
      for (let i = 0; i < 4; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 5.2;
        amberSparks.push({
          x: spire.baseX + Math.sin(spire.tilt) * spire.height * 0.5,
          y: spire.baseY - Math.cos(spire.tilt) * spire.height * 0.5,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          size: 7 + Math.random() * 9,
          life: 0,
          maxLife: 300 + Math.random() * 240,
          trail: [],
        });
      }

      if (spire.hasCritGlint) {
        critSparks.push({
          x: spire.baseX + Math.sin(spire.tilt) * spire.height * 0.55,
          y: spire.baseY - Math.cos(spire.tilt) * spire.height * 0.55,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(1.2 + Math.random() * 2.0),
          rot: Math.random() * Math.PI,
          vRot: 0.08,
          size: 34 + Math.random() * 20,
          life: 0,
          maxLife: 240,
          phase: 0,
          isSlash: true,
          trail: [],
        });
      }
    };

    // Main animation loop
    const tick = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(40, Math.max(8, now - lastTimestamp));
      const dtScale = dt / 16.6667;
      lastTimestamp = now;

      ctx.clearRect(0, 0, width, height);

      if (elapsed >= durationMs) {
        return;
      }

      // Global end fade out over final 260ms
      const globalFade = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Damped violent camera shake
      shakeIntensity *= Math.pow(0.89, dtScale);
      if (elapsed < 220) {
        shakeIntensity = Math.max(shakeIntensity, 4.0 * (1 - elapsed / 220));
      }
      const shakeX = shakeIntensity > 0.3 ? (Math.random() - 0.5) * 2 * shakeIntensity : 0;
      const shakeY = shakeIntensity > 0.3 ? (Math.random() - 0.5) * 2 * shakeIntensity : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);
      ctx.globalAlpha = globalFade;

      // ---------------------------------------------------------------------
      // Subtle warm-slate contrast backdrop dim so carved rocks pop on light UI
      // ---------------------------------------------------------------------
      const dimIn = clamp01(elapsed / 140);
      const dimOut = elapsed > 940 ? clamp01((durationMs - elapsed) / (durationMs - 940)) : 1;
      const dimAlpha = 0.14 * dimIn * dimOut;
      if (dimAlpha > 0.005) {
        ctx.fillStyle = `rgba(28, 25, 23, ${dimAlpha})`;
        ctx.fillRect(-30, -30, width + 60, height + 60);
      }

      // ---------------------------------------------------------------------
      // ANGLE 1: Seismic fault cracks sprinting from origin -> cardRects
      // ---------------------------------------------------------------------
      const faultFade = elapsed > 900 ? clamp01(1 - (elapsed - 900) / 480) : 1;
      if (faultFade > 0.01) {
        // Layer A: dark etched earthen trenches (source-over for crisp light UI contrast)
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const f of faults) {
          const p = clamp01((elapsed - f.revealStart) / f.revealDur);
          if (p <= 0) continue;

          // Spawn dust puffs right behind the sprinting fault crack head
          const headIdx = Math.min(f.points.length - 1, Math.floor(p * (f.points.length - 1)));
          if (headIdx > f.lastDustIdx && p < 0.99) {
            f.lastDustIdx = headIdx;
            const pt = f.points[headIdx];
            dustPuffs.push({
              x: pt.x + (Math.random() - 0.5) * 10,
              y: pt.y + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 1.8,
              vy: -(0.5 + Math.random() * 1.2),
              size: 18 + Math.random() * 18,
              grow: 0.09,
              rot: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 0.05,
              life: 0,
              maxLife: 360 + Math.random() * 200,
              alpha: 0.62,
              variant: headIdx % 2 === 0 ? 'tan' : 'slate',
            });
          }

          ctx.strokeStyle = `rgba(30, 41, 59, ${0.86 * faultFade})`;
          ctx.lineWidth = f.width * 2.1;
          drawPartialPolyline(ctx, f.points, p);

          ctx.strokeStyle = `rgba(120, 113, 108, ${0.72 * faultFade})`;
          ctx.lineWidth = f.width * 1.15;
          drawPartialPolyline(ctx, f.points, p);

          // Sub-branch hairline fractures
          ctx.strokeStyle = `rgba(41, 37, 36, ${0.78 * faultFade})`;
          ctx.lineWidth = f.width * 0.9;
          for (let s = 0; s < f.subBranches.length; s++) {
            const subGate = clamp01((p - (0.18 + s * 0.14)) * 3.5);
            if (subGate > 0) drawPartialPolyline(ctx, f.subBranches[s], subGate);
          }
        }
        ctx.restore();

        // Layer B: glowing amber-gold energy fissure core ('lighter' on top of dark trench)
        const amberEnergyFade = elapsed > 640 ? clamp01(1 - (elapsed - 640) / 360) : 1;
        if (amberEnergyFade > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (const f of faults) {
            const p = clamp01((elapsed - f.revealStart) / f.revealDur);
            if (p <= 0) continue;

            ctx.strokeStyle = `rgba(245, 158, 11, ${0.72 * amberEnergyFade})`;
            ctx.lineWidth = f.width * 0.95;
            drawPartialPolyline(ctx, f.points, p);

            ctx.strokeStyle = `rgba(254, 243, 199, ${0.88 * amberEnergyFade})`;
            ctx.lineWidth = Math.max(1.4, f.width * 0.4);
            drawPartialPolyline(ctx, f.points, p);

            // Leading geothermal head glow
            if (p < 1) {
              const head = pointAlongPolyline(f.points, p);
              const gsz = 46;
              ctx.globalAlpha = 0.92 * amberEnergyFade * globalFade;
              ctx.drawImage(amberGlowSprite, head.x - gsz * 0.5, head.y - gsz * 0.5, gsz, gsz);
              ctx.globalAlpha = globalFade;
            }
          }
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Ground Shock Rings (origin stomp + spire eruptions)
      // ---------------------------------------------------------------------
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const ring = shockRings[i];
        const rp = (elapsed - ring.startMs) / ring.durMs;
        if (rp < 0) continue;
        if (rp >= 1) {
          shockRings.splice(i, 1);
          continue;
        }
        const eased = easeOutCubic(rp);
        const rx = Math.max(4, ring.maxRx * eased);
        const ry = Math.max(2, ring.maxRy * eased);
        const a = (1 - rp) * globalFade;

        ctx.save();
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = a * 0.72;
        ctx.lineWidth = ring.thickness * (1 - rp * 0.65);
        ctx.beginPath();
        ctx.ellipse(ring.cx, ring.cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = ring.accent;
        ctx.globalAlpha = a * 0.55;
        ctx.lineWidth = Math.max(1.5, ring.thickness * 0.35 * (1 - rp * 0.5));
        ctx.beginPath();
        ctx.ellipse(ring.cx, ring.cy, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Caster stomp amber core glow (0–320ms)
      if (elapsed < 320) {
        const sp = elapsed / 320;
        const sz = 78 + sp * 110;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - sp) * 0.75 * globalFade;
        ctx.drawImage(amberGlowSprite, origin.x - sz * 0.5, origin.y + 8 - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & draw back-layer dust clouds (behind spires)
      // ---------------------------------------------------------------------
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          dustPuffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.vx *= Math.pow(0.95, dtScale);
        p.vy *= Math.pow(0.96, dtScale);
        p.size += p.size * p.grow * 0.16 * dtScale;
        p.rot += p.vRot * dtScale;

        const lr = p.life / p.maxLife;
        const alpha = p.alpha * (lr < 0.2 ? lr / 0.2 : 1 - easeInQuad((lr - 0.2) / 0.8)) * globalFade;
        if (alpha <= 0.01) continue;

        const spr = p.variant === 'tan' ? dustTanSprite : dustSlateSprite;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.drawImage(spr, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // ANGLE 2: Towering Razor-Faceted Rock Spires (strictly source-over)
      // ---------------------------------------------------------------------
      for (const spire of spires) {
        if (elapsed < spire.delayMs) continue;

        if (!spire.erupted) {
          spire.erupted = true;
          spawnEruptionBurst(spire);
        }

        if (elapsed >= spire.holdEndMs && !spire.shattered) {
          spire.shattered = true;
          spawnShatterBurst(spire);
        }

        const riseP = clamp01((elapsed - spire.delayMs) / spire.riseDur);
        const shatterP = spire.shattered
          ? clamp01((elapsed - spire.holdEndMs) / spire.shatterDur)
          : 0;

        if (shatterP >= 1) continue;

        const scaleY = riseP < 1 ? easeOutBack(riseP) : 1 - easeInQuad(shatterP) * 0.35;
        const scaleX = riseP < 1 ? 0.78 + 0.22 * easeOutCubic(riseP) : 1 + shatterP * 0.14;
        const spireAlpha = (1 - easeInQuad(shatterP)) * globalFade;

        ctx.save();
        ctx.translate(spire.baseX, spire.baseY);
        ctx.rotate(spire.tilt);
        ctx.scale(spire.flipX ? -scaleX : scaleX, Math.max(0.05, scaleY));
        ctx.globalAlpha = spireAlpha;

        // Ground occlusion shadow directly under spire base
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 2, spire.width * 0.52, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pre-baked faceted rock spire (dark shadow facet, mid stone, crisp pale bevel)
        const sprite = spireSprites[spire.spriteIdx];
        ctx.drawImage(sprite, -spire.width * 0.5, -spire.height, spire.width, spire.height);

        // Pre-shatter glowing fracture telegraph lines (120ms before holdEndMs)
        const crackGate = clamp01((elapsed - (spire.holdEndMs - 140)) / 140);
        if (crackGate > 0.01) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (const cr of spire.cracks) {
            ctx.strokeStyle = `rgba(250, 204, 21, ${crackGate * 0.85 * spireAlpha})`;
            ctx.lineWidth = 3.2;
            drawPartialPolyline(ctx, cr, crackGate);
            ctx.strokeStyle = `rgba(247, 254, 231, ${crackGate * 0.95 * spireAlpha})`;
            ctx.lineWidth = 1.4;
            drawPartialPolyline(ctx, cr, crackGate);
          }
        }

        ctx.restore();

        // Signature lime-gold critical-hit tip glint
        if (spire.hasCritGlint && riseP > 0.55 && !spire.shattered) {
          const pulse = 0.72 + 0.28 * Math.sin(elapsed * 0.032 + spire.critPhase);
          const tipX = spire.baseX + Math.sin(spire.tilt) * spire.height * 0.88 * scaleY;
          const tipY = spire.baseY - Math.cos(spire.tilt) * spire.height * 0.88 * scaleY;
          const gsz = (spire.layer === 'front' ? 56 : 38) * pulse;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.88 * spireAlpha;
          ctx.drawImage(critGlintSprite, tipX - gsz * 0.5, tipY - gsz * 0.5, gsz, gsz);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // ANGLE 3: Ballistic Tumbling Rock Debris under Gravity + Trails
      // ---------------------------------------------------------------------
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          debris.splice(i, 1);
          continue;
        }

        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 6) d.trail.shift();

        d.vy += d.gravity * dtScale;
        d.vx *= Math.pow(d.drag, dtScale);
        d.vy *= Math.pow(d.drag, dtScale);
        d.x += d.vx * dtScale;
        d.y += d.vy * dtScale;
        d.rot += d.vRot * dtScale;

        // Ground bounce with energy loss
        if (d.bounceY !== null && d.y >= d.bounceY && d.vy > 0) {
          d.y = d.bounceY;
          d.vy *= -0.36;
          d.vx *= 0.68;
          d.vRot *= 0.6;
          if (!d.bounced) {
            d.bounced = true;
            dustPuffs.push({
              x: d.x,
              y: d.y,
              vx: (Math.random() - 0.5) * 1.6,
              vy: -0.7,
              size: d.size * 1.4,
              grow: 0.08,
              rot: Math.random() * Math.PI * 2,
              vRot: 0.02,
              life: 0,
              maxLife: 280,
              alpha: 0.55,
              variant: 'tan',
            });
          }
        }

        const lr = d.life / d.maxLife;
        const a = (lr > 0.7 ? (1 - lr) / 0.3 : 1) * globalFade;

        // Soft sandy motion streak behind tumbling shard
        if (d.trail.length >= 2) {
          ctx.save();
          ctx.strokeStyle = `rgba(148, 128, 102, ${a * 0.38})`;
          ctx.lineWidth = Math.max(1.5, d.size * 0.22);
          ctx.lineCap = 'round';
          ctx.beginPath();
          d.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.restore();
        }

        const spr = shardSprites[d.spriteIdx];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.globalAlpha = a;
        ctx.drawImage(spr, -d.size * 0.5, -d.size * 0.5, d.size, d.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // High-velocity Gravel Chips
      // ---------------------------------------------------------------------
      for (let i = gravelChips.length - 1; i >= 0; i--) {
        const g = gravelChips[i];
        g.life += dt;
        if (g.life >= g.maxLife) {
          gravelChips.splice(i, 1);
          continue;
        }
        g.trail.push({ x: g.x, y: g.y });
        if (g.trail.length > 4) g.trail.shift();

        g.vy += 0.44 * dtScale;
        g.x += g.vx * dtScale;
        g.y += g.vy * dtScale;

        const lr = g.life / g.maxLife;
        const a = (1 - lr) * globalFade;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Glowing Amber Fracture Sparks ('lighter')
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = amberSparks.length - 1; i >= 0; i--) {
        const s = amberSparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          amberSparks.splice(i, 1);
          continue;
        }
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        s.vy += 0.14 * dtScale;
        s.vx *= Math.pow(0.96, dtScale);
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;

        const lr = s.life / s.maxLife;
        const a = (1 - lr) * globalFade;
        if (s.trail.length >= 2) {
          ctx.strokeStyle = `rgba(251, 191, 36, ${a * 0.65})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          s.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
        }
        const sz = s.size * (1 - lr * 0.45);
        ctx.globalAlpha = a;
        ctx.drawImage(amberGlowSprite, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }

      // ---------------------------------------------------------------------
      // Lime-Gold Critical-Hit Glints & Sharp Diagonal Slash Streaks
      // ---------------------------------------------------------------------
      for (let i = critSparks.length - 1; i >= 0; i--) {
        const c = critSparks[i];
        c.life += dt;
        if (c.life >= c.maxLife) {
          critSparks.splice(i, 1);
          continue;
        }
        c.trail.push({ x: c.x, y: c.y });
        if (c.trail.length > 4) c.trail.shift();

        c.x += c.vx * dtScale;
        c.y += c.vy * dtScale;
        c.vx *= Math.pow(0.92, dtScale);
        c.vy *= Math.pow(0.92, dtScale);
        c.rot += c.vRot * dtScale;

        const lr = c.life / c.maxLife;
        const env = Math.sin(lr * Math.PI);
        const a = env * globalFade;
        const sz = c.size * (0.65 + easeOutQuad(lr) * 0.6);

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = a;
        ctx.drawImage(critGlintSprite, -sz * 0.5, -sz * 0.5, sz, sz);

        if (c.isSlash) {
          ctx.strokeStyle = `rgba(247, 254, 231, ${a * 0.9})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-sz * 1.15, -sz * 0.14);
          ctx.lineTo(sz * 1.15, sz * 0.14);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Crisp Impact Climax Flash Halo (peaks ~360–780ms on eruption/shatter)
      // ---------------------------------------------------------------------
      if (climaxFlashAlpha > 0.01) {
        climaxFlashAlpha *= Math.pow(0.84, dtScale);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = climaxFlashAlpha * globalFade;
        const haloSz = Math.max(target.width, target.height, 220) * 1.35;
        ctx.drawImage(
          impactHaloSprite,
          targetCenter.x - haloSz * 0.5,
          targetCenter.y - haloSz * 0.5,
          haloSz,
          haloSz
        );
        ctx.restore();
      }

      ctx.restore(); // end camera shake transform
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

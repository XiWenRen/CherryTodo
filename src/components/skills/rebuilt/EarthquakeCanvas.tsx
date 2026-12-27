import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Point {
  x: number;
  y: number;
}

interface CrackSegment {
  points: Point[];
  /** Normalized progress start (0..1) relative to fissure expansion phase */
  startDelay: number;
  /** Normalized duration (0.1..0.6) */
  growSpan: number;
  /** Base fissure mouth width in px */
  width: number;
  /** Whether this is a major fault line (gets stronger molten glow) */
  major: boolean;
  /** Side fractures branching softly off main points */
  branches: Array<{ points: Point[]; width: number; triggerAt: number }>;
}

interface RockParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotSpeed: number;
  size: number;
  gravity: number;
  drag: number;
  groundY: number;
  bounces: number;
  maxBounces: number;
  restitution: number;
  life: number;
  maxLife: number;
  variant: 0 | 1 | 2 | 3; // 0-2 rock boulders, 3 dirt clod
  trail: Point[];
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  growRate: number;
  rotation: number;
  rotSpeed: number;
  drag: number;
  buoyancy: number;
  alpha: number;
  life: number;
  maxLife: number;
  dark: boolean;
  trail: Point[];
}

interface EmberGritParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  flickerPhase: number;
  trail: Point[];
}

interface EarthSpike {
  x: number;
  y: number;
  width: number;
  height: number;
  tilt: number;
  delayMs: number;
  holdMs: number;
  retractMs: number;
  flipped: boolean;
}

interface ShockCrest {
  x: number;
  y: number;
  vx: number;
  radius: number;
  width: number;
  life: number;
  maxLife: number;
  alpha: number;
}

// ---------------------------------------------------------------------------
// Deterministic Hash & Math Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutQuad(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) * (1 - c);
}

function easeInQuad(t: number): number {
  const c = clamp01(t);
  return c * c;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getBoxCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Factories (7 families, 9 canvases, zero blur)
// ---------------------------------------------------------------------------

function createDustCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (
    cx: number,
    cy: number,
    rad: number,
    inner: string,
    mid: string,
    outer: string
  ) => {
    const r = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, inner);
    g.addColorStop(0.56, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Opaque-core warm ochre-brown / sienna dust puff for crisp contrast on light UI
  stampLobe(
    size * 0.5,
    size * 0.56,
    size * 0.44,
    'rgba(146, 107, 72, 0.92)',
    'rgba(120, 86, 56, 0.72)',
    'rgba(120, 86, 56, 0)'
  );
  stampLobe(
    size * 0.34,
    size * 0.48,
    size * 0.31,
    'rgba(168, 128, 86, 0.88)',
    'rgba(138, 98, 63, 0.62)',
    'rgba(120, 86, 56, 0)'
  );
  stampLobe(
    size * 0.66,
    size * 0.46,
    size * 0.29,
    'rgba(135, 96, 61, 0.86)',
    'rgba(104, 72, 46, 0.58)',
    'rgba(104, 72, 46, 0)'
  );
  // Warm sunlit top highlight lobe
  stampLobe(
    size * 0.48,
    size * 0.35,
    size * 0.26,
    'rgba(214, 179, 134, 0.78)',
    'rgba(182, 141, 96, 0.48)',
    'rgba(182, 141, 96, 0)'
  );
  // Darker grounded under-belly
  stampLobe(
    size * 0.52,
    size * 0.66,
    size * 0.28,
    'rgba(92, 62, 38, 0.74)',
    'rgba(78, 52, 31, 0.42)',
    'rgba(78, 52, 31, 0)'
  );

  return c;
}

function createDarkSmokePuffSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stamp = (cx: number, cy: number, rad: number, c0: string, c1: string) => {
    const r = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, r * 0.06, cx, cy, r);
    g.addColorStop(0, c0);
    g.addColorStop(0.58, c1);
    g.addColorStop(1, 'rgba(42, 28, 19, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stamp(size * 0.5, size * 0.54, size * 0.42, 'rgba(72, 49, 34, 0.88)', 'rgba(54, 36, 24, 0.58)');
  stamp(size * 0.36, size * 0.44, size * 0.29, 'rgba(92, 64, 44, 0.80)', 'rgba(64, 44, 29, 0.48)');
  stamp(size * 0.64, size * 0.42, size * 0.28, 'rgba(62, 41, 27, 0.82)', 'rgba(46, 30, 20, 0.44)');
  return c;
}

function createAmberGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 235, 0.96)'); // white-hot core
  g.addColorStop(0.22, 'rgba(253, 224, 71, 0.82)'); // molten gold
  g.addColorStop(0.52, 'rgba(245, 158, 11, 0.46)'); // amber energy
  g.addColorStop(0.8, 'rgba(180, 83, 9, 0.18)'); // deep ochre-amber
  g.addColorStop(1, 'rgba(180, 83, 9, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createRockBoulderSprite(size: number, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rand = seededRand(seed);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const baseR = size * 0.36;
  const verts = 7 + Math.floor(rand() * 3);
  const pts: Point[] = [];
  for (let i = 0; i < verts; i++) {
    const a = (i / verts) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const rr = baseR * (0.72 + rand() * 0.42);
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
  }

  // Soft grounded rock silhouette fill
  ctx.save();
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(cx - baseR, cy - baseR, cx + baseR, cy + baseR);
  bodyGrad.addColorStop(0, '#9A7553');
  bodyGrad.addColorStop(0.42, '#694B33');
  bodyGrad.addColorStop(0.78, '#463120');
  bodyGrad.addColorStop(1, '#2D1E13');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.clip();

  // Faceted lighting planes
  const topFacet: Point[] = [
    pts[0],
    pts[1],
    { x: cx + (rand() - 0.5) * baseR * 0.3, y: cy - baseR * 0.1 },
    pts[pts.length - 1],
  ];
  ctx.beginPath();
  topFacet.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(202, 166, 126, 0.38)';
  ctx.fill();

  const shadowFacet: Point[] = [
    pts[Math.floor(verts * 0.4)],
    pts[Math.floor(verts * 0.55)],
    pts[Math.floor(verts * 0.72)],
    { x: cx, y: cy + baseR * 0.08 },
  ];
  ctx.beginPath();
  shadowFacet.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(26, 16, 10, 0.45)';
  ctx.fill();

  // Micro strata / crack line
  ctx.strokeStyle = 'rgba(32, 20, 12, 0.65)';
  ctx.lineWidth = Math.max(1, size * 0.025);
  ctx.beginPath();
  ctx.moveTo(pts[1].x * 0.7 + cx * 0.3, pts[1].y * 0.7 + cy * 0.3);
  ctx.lineTo(cx + (rand() - 0.5) * baseR * 0.25, cy + (rand() - 0.5) * baseR * 0.25);
  ctx.lineTo(pts[verts - 2].x * 0.75 + cx * 0.25, pts[verts - 2].y * 0.75 + cy * 0.25);
  ctx.stroke();
  ctx.restore();

  // Crisp dark rim for readability on light UI
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(38, 25, 16, 0.85)';
  ctx.lineWidth = Math.max(1.2, size * 0.03);
  ctx.stroke();

  // Warm upper-left specular edge
  ctx.beginPath();
  ctx.moveTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  ctx.lineTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.strokeStyle = 'rgba(232, 204, 166, 0.6)';
  ctx.lineWidth = Math.max(1, size * 0.024);
  ctx.stroke();

  return c;
}

function createDirtClodSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.9, cy + r * 0.2);
  ctx.lineTo(cx - r * 0.55, cy - r * 0.75);
  ctx.lineTo(cx + r * 0.35, cy - r * 0.9);
  ctx.lineTo(cx + r * 0.95, cy - r * 0.15);
  ctx.lineTo(cx + r * 0.5, cy + r * 0.85);
  ctx.lineTo(cx - r * 0.35, cy + r * 0.78);
  ctx.closePath();

  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#8A6240');
  g.addColorStop(0.55, '#593C26');
  g.addColorStop(1, '#322014');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 22, 13, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  return c;
}

function createEarthSpikeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const baseL = { x: width * 0.08, y: height * 0.96 };
  const baseR = { x: width * 0.92, y: height * 0.96 };
  const ridge = { x: width * 0.44, y: height * 0.96 };
  const tip = { x: width * 0.48, y: height * 0.04 };
  const midL = { x: width * 0.24, y: height * 0.46 };
  const midR = { x: width * 0.74, y: height * 0.52 };

  // Left sunlit bevel
  const leftGrad = ctx.createLinearGradient(baseL.x, baseL.y, tip.x, tip.y);
  leftGrad.addColorStop(0, '#5A3E28');
  leftGrad.addColorStop(0.55, '#926B46');
  leftGrad.addColorStop(1, '#CFA474');
  ctx.beginPath();
  ctx.moveTo(baseL.x, baseL.y);
  ctx.lineTo(midL.x, midL.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(ridge.x, ridge.y);
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right shadowed bevel
  const rightGrad = ctx.createLinearGradient(ridge.x, height * 0.2, baseR.x, baseR.y);
  rightGrad.addColorStop(0, '#4E3422');
  rightGrad.addColorStop(0.6, '#332215');
  rightGrad.addColorStop(1, '#1E130C');
  ctx.beginPath();
  ctx.moveTo(ridge.x, ridge.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(midR.x, midR.y);
  ctx.lineTo(baseR.x, baseR.y);
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Outer silhouette ink
  ctx.beginPath();
  ctx.moveTo(baseL.x, baseL.y);
  ctx.lineTo(midL.x, midL.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(midR.x, midR.y);
  ctx.lineTo(baseR.x, baseR.y);
  ctx.strokeStyle = 'rgba(30, 19, 12, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner ridge highlight
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y + 2);
  ctx.lineTo(ridge.x, ridge.y - 4);
  ctx.strokeStyle = 'rgba(232, 201, 160, 0.62)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Subtle molten amber base glow seam
  const baseGlow = ctx.createLinearGradient(0, height * 0.72, 0, height * 0.98);
  baseGlow.addColorStop(0, 'rgba(245, 158, 11, 0)');
  baseGlow.addColorStop(1, 'rgba(245, 158, 11, 0.48)');
  ctx.fillStyle = baseGlow;
  ctx.fillRect(width * 0.14, height * 0.72, width * 0.72, height * 0.26);

  return c;
}

function createShockRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.47;
  const innerR = size * 0.28;

  const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  g.addColorStop(0, 'rgba(120, 86, 56, 0)');
  g.addColorStop(0.28, 'rgba(92, 62, 38, 0.42)');
  g.addColorStop(0.55, 'rgba(168, 126, 82, 0.84)');
  g.addColorStop(0.76, 'rgba(245, 185, 92, 0.62)');
  g.addColorStop(0.92, 'rgba(72, 48, 30, 0.48)');
  g.addColorStop(1, 'rgba(72, 48, 30, 0)');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

// ---------------------------------------------------------------------------
// Fault-Line Geometry Builders
// ---------------------------------------------------------------------------

function buildJaggedPath(
  from: Point,
  to: Point,
  segments: number,
  jitterAmp: number,
  rand: () => number
): Point[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Point[] = [{ x: from.x, y: from.y }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const env = Math.sin(t * Math.PI);
    const off = (rand() - 0.5) * 2 * jitterAmp * (0.35 + 0.65 * env);
    pts.push({
      x: from.x + dx * t + nx * off,
      y: from.y + dy * t + ny * off,
    });
  }
  pts.push({ x: to.x, y: to.y });
  return pts;
}

function buildBranchesForPath(
  pts: Point[],
  branchCount: number,
  maxLen: number,
  baseWidth: number,
  rand: () => number
): Array<{ points: Point[]; width: number; triggerAt: number }> {
  const out: Array<{ points: Point[]; width: number; triggerAt: number }> = [];
  if (pts.length < 3) return out;
  for (let b = 0; b < branchCount; b++) {
    const tIdx = 1 + Math.floor(rand() * (pts.length - 2));
    const p = pts[tIdx];
    const prev = pts[Math.max(0, tIdx - 1)];
    const baseAngle = Math.atan2(p.y - prev.y, p.x - prev.x);
    const side = b % 2 === 0 ? 1 : -1;
    const angle = baseAngle + side * (0.55 + rand() * 0.72);
    const len = maxLen * (0.48 + rand() * 0.56);
    const end = { x: p.x + Math.cos(angle) * len, y: p.y + Math.sin(angle) * len };
    out.push({
      points: buildJaggedPath(p, end, 4, len * 0.16, rand),
      width: baseWidth * (0.45 + rand() * 0.25),
      triggerAt: tIdx / (pts.length - 1),
    });
  }
  return out;
}

function drawPolylinePartial(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  progress: number
): void {
  const p = clamp01(progress);
  if (p <= 0 || pts.length < 2) return;
  const totalSegs = pts.length - 1;
  const exact = p * totalSegs;
  const fullSegs = Math.floor(exact);
  const rem = exact - fullSegs;

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= Math.min(fullSegs, totalSegs); i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  if (fullSegs < totalSegs && rem > 0) {
    const a = pts[fullSegs];
    const b = pts[fullSegs + 1];
    ctx.lineTo(a.x + (b.x - a.x) * rem, a.y + (b.y - a.y) * rem);
  }
  ctx.stroke();
}

function drawFissureLayers(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  progress: number,
  width: number,
  fadeAlpha: number,
  moltenIntensity: number,
  pass: 'opaque' | 'glow'
): void {
  if (progress <= 0 || fadeAlpha <= 0.01) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pass === 'opaque') {
    // 1. Raised cracked earthen lip
    ctx.strokeStyle = `rgba(176, 134, 92, ${0.68 * fadeAlpha})`;
    ctx.lineWidth = width * 1.62;
    drawPolylinePartial(ctx, pts, progress);

    // 2. Fractured rock bevel wall
    ctx.strokeStyle = `rgba(76, 51, 32, ${0.9 * fadeAlpha})`;
    ctx.lineWidth = width * 1.18;
    drawPolylinePartial(ctx, pts, progress);

    // 3. Abyssal dark seismic core
    ctx.strokeStyle = `rgba(24, 15, 10, ${0.96 * fadeAlpha})`;
    ctx.lineWidth = width * 0.62;
    drawPolylinePartial(ctx, pts, progress);
  } else if (moltenIntensity > 0.02) {
    // Molten-amber energy trace glowing up out of the split earth
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.56 * fadeAlpha * moltenIntensity})`;
    ctx.lineWidth = width * 0.56;
    drawPolylinePartial(ctx, pts, progress);

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.88 * fadeAlpha * moltenIntensity})`;
    ctx.lineWidth = Math.max(1.4, width * 0.24);
    drawPolylinePartial(ctx, pts, progress);

    ctx.strokeStyle = `rgba(255, 251, 235, ${0.78 * fadeAlpha * moltenIntensity})`;
    ctx.lineWidth = Math.max(0.8, width * 0.1);
    drawPolylinePartial(ctx, pts, progress);
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const EarthquakeCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1480,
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

    // Bake 7 procedural sprite families (9 offscreen canvases, zero shadowBlur)
    const dustSprite = createDustCloudSprite(128);
    const darkSmokeSprite = createDarkSmokePuffSprite(112);
    const amberGlowSprite = createAmberGlowSprite(128);
    const rockSprites: HTMLCanvasElement[] = [
      createRockBoulderSprite(64, 101),
      createRockBoulderSprite(64, 277),
      createRockBoulderSprite(64, 541),
      createDirtClodSprite(40),
    ];
    const earthSpikeSprite = createEarthSpikeSprite(76, 132);
    const shockRingSprite = createShockRingSprite(160);

    const rand = seededRand(
      Math.floor(origin.x * 3 + origin.y * 7 + target.x * 11 + target.y * 13) + 42
    );

    const targetCenter = getBoxCenter(target);
    const targetGroundY = target.y + target.height * 0.88;
    const originGround = { x: origin.x, y: origin.y + 16 };

    const activeCards =
      cardRects && cardRects.length > 0 ? cardRects : [target];

    // Build seismic fault-line network spanning origin -> target -> every cardRect
    const cracks: CrackSegment[] = [];

    // Main fault line from caster slam base directly beneath target
    const mainPts = buildJaggedPath(
      originGround,
      { x: targetCenter.x, y: targetGroundY },
      11,
      Math.min(48, Math.hypot(targetCenter.x - originGround.x, targetGroundY - originGround.y) * 0.08 + 18),
      rand
    );
    cracks.push({
      points: mainPts,
      startDelay: 0.0,
      growSpan: 0.42,
      width: 11.5,
      major: true,
      branches: buildBranchesForPath(mainPts, 5, 92, 9.5, rand),
    });

    // Twin flanking tremor fissures from origin toward left/right edges of target zone
    const dxOT = targetCenter.x - originGround.x;
    const dyOT = targetGroundY - originGround.y;
    const distOT = Math.hypot(dxOT, dyOT) || 1;
    const perpX = -dyOT / distOT;
    const perpY = dxOT / distOT;
    for (const side of [-1, 1]) {
      const spread = side * Math.max(85, target.width * 0.55);
      const flankPts = buildJaggedPath(
        { x: originGround.x + perpX * side * 14, y: originGround.y + perpY * side * 10 },
        {
          x: targetCenter.x + perpX * spread + side * 46,
          y: targetGroundY + perpY * spread * 0.35 + side * 12,
        },
        9,
        28,
        rand
      );
      cracks.push({
        points: flankPts,
        startDelay: 0.08,
        growSpan: 0.46,
        width: 7.5,
        major: false,
        branches: buildBranchesForPath(flankPts, 3, 68, 6.5, rand),
      });
    }

    // Horizontal splitting chasms tearing under every cardRect
    activeCards.forEach((rect, idx) => {
      const left = rect.x - 28 - rand() * 34;
      const right = rect.x + rect.width + 28 + rand() * 34;
      const baseY = rect.y + rect.height - 4 + (rand() - 0.5) * 10;
      const cardPts = buildJaggedPath(
        { x: left, y: baseY + (rand() - 0.5) * 8 },
        { x: right, y: baseY + (rand() - 0.5) * 8 },
        8,
        16,
        rand
      );
      cracks.push({
        points: cardPts,
        startDelay: 0.14 + Math.min(0.28, idx * 0.055),
        growSpan: 0.34,
        width: idx === 0 ? 10.5 : 8.5,
        major: true,
        branches: buildBranchesForPath(cardPts, 3, 56, 7.2, rand),
      });

      // Short diagonal rupture shooting up across the lower corner of each card
      const fromPt = cardPts[Math.floor(cardPts.length * (0.3 + rand() * 0.4))];
      const upAngle = -Math.PI * 0.5 + (rand() - 0.5) * 1.15;
      const upLen = Math.min(rect.height * 0.85, 68 + rand() * 44);
      const diagPts = buildJaggedPath(
        fromPt,
        { x: fromPt.x + Math.cos(upAngle) * upLen, y: fromPt.y + Math.sin(upAngle) * upLen },
        5,
        12,
        rand
      );
      cracks.push({
        points: diagPts,
        startDelay: 0.24 + Math.min(0.28, idx * 0.055),
        growSpan: 0.24,
        width: 5.5,
        major: false,
        branches: [],
      });
    });

    // Build erupting earthen spikes around target and cards
    const spikes: EarthSpike[] = [];
    const spawnSpikeCluster = (cx: number, groundY: number, spanW: number, count: number, baseDelay: number) => {
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
        spikes.push({
          x: cx + frac * spanW + (rand() - 0.5) * 26,
          y: groundY + 6 + (rand() - 0.5) * 10,
          width: 30 + rand() * 30,
          height: 54 + rand() * 58,
          tilt: frac * 0.32 + (rand() - 0.5) * 0.16,
          delayMs: baseDelay + Math.abs(frac) * 110 + rand() * 70,
          holdMs: 320 + rand() * 140,
          retractMs: 340 + rand() * 160,
          flipped: rand() > 0.5,
        });
      }
    };
    spawnSpikeCluster(targetCenter.x, targetGroundY, Math.max(160, target.width * 0.9), 5, 360);
    activeCards.slice(0, 6).forEach((rect, i) => {
      const c = getBoxCenter(rect);
      spawnSpikeCluster(c.x, rect.y + rect.height, rect.width * 0.78, 2, 410 + i * 38);
    });

    // Stateful physics arrays
    const rocks: RockParticle[] = [];
    const dusts: DustParticle[] = [];
    const embers: EmberGritParticle[] = [];
    const shockCrests: ShockCrest[] = [];

    const emitDustBurst = (cx: number, cy: number, count: number, spreadX: number, upwardSpeed: number, sizeScale = 1, darkChance = 0.28) => {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.95;
        const spd = upwardSpeed * (0.45 + rand() * 0.85);
        dusts.push({
          x: cx + (rand() - 0.5) * spreadX,
          y: cy + (rand() - 0.5) * 16,
          vx: Math.cos(ang) * spd * 1.05,
          vy: Math.sin(ang) * spd,
          size: (38 + rand() * 44) * sizeScale,
          growRate: (0.045 + rand() * 0.05) * sizeScale,
          rotation: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.0028,
          drag: 0.955,
          buoyancy: -0.0011 - rand() * 0.0016,
          alpha: 0.62 + rand() * 0.3,
          life: 0,
          maxLife: 480 + rand() * 440,
          dark: rand() < darkChance,
          trail: [],
        });
      }
    };

    const emitRockVolley = (cx: number, cy: number, count: number, spreadX: number, power = 1) => {
      for (let i = 0; i < count; i++) {
        const isClod = rand() < 0.36;
        const vx = (rand() - 0.5) * 0.72 * power;
        const vy = -(0.38 + rand() * 0.62) * power;
        const floorOffset = 10 + rand() * 34;
        rocks.push({
          x: cx + (rand() - 0.5) * spreadX,
          y: cy - rand() * 14,
          vx,
          vy,
          rotation: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.018,
          size: isClod ? 10 + rand() * 11 : 16 + rand() * 24,
          gravity: 0.00165 + rand() * 0.00055,
          drag: 0.992,
          groundY: Math.min(height - 14, cy + floorOffset),
          bounces: 0,
          maxBounces: isClod ? 1 : 2,
          restitution: isClod ? 0.3 : 0.44 + rand() * 0.14,
          life: 0,
          maxLife: 760 + rand() * 460,
          variant: isClod ? 3 : (Math.floor(rand() * 3) as 0 | 1 | 2),
          trail: [],
        });
      }
    };

    const emitAmberGrit = (cx: number, cy: number, count: number, spreadX: number) => {
      for (let i = 0; i < count; i++) {
        embers.push({
          x: cx + (rand() - 0.5) * spreadX,
          y: cy + (rand() - 0.5) * 14,
          vx: (rand() - 0.5) * 0.24,
          vy: -(0.12 + rand() * 0.36),
          size: 5 + rand() * 9,
          life: 0,
          maxLife: 460 + rand() * 420,
          flickerPhase: rand() * Math.PI * 2,
          trail: [],
        });
      }
    };

    // One-shot trigger flags
    let slamTriggered = false;
    let crestWaveTriggered = false;
    let climaxWave1 = false;
    let climaxWave2 = false;
    let climaxWave3 = false;
    let lastEmitTick = -1;

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const render = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(4, now - prevTs));
      prevTs = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (elapsed >= durationMs) {
        return;
      }

      const globalFade =
        elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // ---------------------------------------------------------------------
      // Trigger phase events
      // ---------------------------------------------------------------------
      // Angle 1: Caster downward slam contact at ~100ms
      if (!slamTriggered && elapsed >= 100) {
        slamTriggered = true;
        emitDustBurst(originGround.x, originGround.y, 12, 64, 0.24, 0.85, 0.2);
        emitRockVolley(originGround.x, originGround.y, 8, 56, 0.72);
      }

      // Angle 2: Rolling horizontal shock-crests sweeping out across viewport
      if (!crestWaveTriggered && elapsed >= 220) {
        crestWaveTriggered = true;
        const dir = targetCenter.x >= originGround.x ? 1 : -1;
        shockCrests.push(
          {
            x: originGround.x,
            y: targetGroundY - 6,
            vx: dir * 0.92,
            radius: 130,
            width: 58,
            life: 0,
            maxLife: 620,
            alpha: 0.92,
          },
          {
            x: originGround.x - dir * 55,
            y: targetGroundY + 12,
            vx: dir * 0.76,
            radius: 110,
            width: 46,
            life: 0,
            maxLife: 680,
            alpha: 0.78,
          }
        );
      }

      // Angle 3: Three rhythmic seismic impact eruption pulses (360ms, 520ms, 690ms)
      if (!climaxWave1 && elapsed >= 360) {
        climaxWave1 = true;
        emitDustBurst(targetCenter.x, targetGroundY, 20, Math.max(180, target.width), 0.42, 1.18, 0.34);
        emitRockVolley(targetCenter.x, targetGroundY, 24, Math.max(170, target.width), 1.15);
        emitAmberGrit(targetCenter.x, targetGroundY, 18, Math.max(160, target.width));
      }
      if (!climaxWave2 && elapsed >= 520) {
        climaxWave2 = true;
        activeCards.forEach((rect, idx) => {
          const c = getBoxCenter(rect);
          const countMul = idx < 4 ? 1 : 0.65;
          emitDustBurst(c.x, rect.y + rect.height, Math.round(9 * countMul), rect.width * 0.9, 0.34, 0.95, 0.32);
          emitRockVolley(c.x, rect.y + rect.height, Math.round(10 * countMul), rect.width * 0.85, 0.96);
          emitAmberGrit(c.x, rect.y + rect.height, 8, rect.width * 0.8);
        });
      }
      if (!climaxWave3 && elapsed >= 690) {
        climaxWave3 = true;
        emitDustBurst(targetCenter.x, targetGroundY, 14, Math.max(220, target.width * 1.1), 0.3, 1.05, 0.25);
        emitRockVolley(targetCenter.x, targetGroundY, 14, Math.max(200, target.width), 0.88);
      }

      // Continuous chasm dust wisps during main quake window
      if (elapsed >= 220 && elapsed <= 820 && elapsed - lastEmitTick > 64) {
        lastEmitTick = elapsed;
        const pickCard = activeCards[Math.floor(rand() * activeCards.length)];
        const pc = getBoxCenter(pickCard);
        emitDustBurst(pc.x, pickCard.y + pickCard.height, 2, pickCard.width * 0.75, 0.16, 0.68, 0.28);
        emitAmberGrit(pc.x, pickCard.y + pickCard.height, 3, pickCard.width * 0.7);
      }

      // ---------------------------------------------------------------------
      // Camera Shake (Angle 1 rumble -> Angle 3 violent rhythmic quake)
      // ---------------------------------------------------------------------
      let shakeAmp = 0;
      if (elapsed >= 80 && elapsed < 360) {
        const p = (elapsed - 80) / 280;
        shakeAmp = 2.8 + p * 6.5;
      } else if (elapsed >= 360 && elapsed <= 860) {
        const p = (elapsed - 360) / 500;
        const rhythm = 0.78 + 0.32 * Math.abs(Math.sin(elapsed * 0.032));
        shakeAmp = (15.5 * (1 - p * 0.42)) * rhythm;
      } else if (elapsed > 860 && elapsed < 1260) {
        const p = (elapsed - 860) / 400;
        shakeAmp = 7.2 * Math.pow(1 - p, 1.8);
      }
      const shakeX =
        Math.sin(elapsed * 0.095) * shakeAmp +
        Math.cos(elapsed * 0.21) * shakeAmp * 0.35;
      const shakeY =
        Math.cos(elapsed * 0.115) * shakeAmp * 0.85 +
        Math.sin(elapsed * 0.24) * shakeAmp * 0.3;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // Subtle warm-ochre atmospheric tremor tint behind action (Light-UI friendly)
      const tintEnv =
        elapsed < 260
          ? clamp01(elapsed / 260)
          : elapsed > 940
            ? clamp01(1 - (elapsed - 940) / 460)
            : 1;
      if (tintEnv > 0.01) {
        ctx.fillStyle = `rgba(120, 74, 34, ${0.11 * tintEnv * globalFade})`;
        ctx.fillRect(-30, -30, width + 60, height + 60);
      }

      // ---------------------------------------------------------------------
      // LAYER 1 (OPAQUE source-over): Ground Slam Impact Ring at Origin
      // ---------------------------------------------------------------------
      if (elapsed <= 520) {
        const slamP = clamp01(elapsed / 480);
        const ringScale = 0.28 + easeOutCubic(slamP) * 1.65;
        const ringAlpha = (1 - easeInQuad(slamP)) * 0.92 * globalFade;
        const ringW = 190 * ringScale;
        const ringH = 66 * ringScale;
        ctx.save();
        ctx.globalAlpha = ringAlpha;
        ctx.drawImage(
          shockRingSprite,
          originGround.x - ringW * 0.5,
          originGround.y - ringH * 0.5,
          ringW,
          ringH
        );
        ctx.restore();

        // Crisp concentric dark tectonic shock-ellipse
        ctx.strokeStyle = `rgba(58, 38, 22, ${0.72 * (1 - slamP) * globalFade})`;
        ctx.lineWidth = Math.max(1.2, 4.5 * (1 - slamP));
        ctx.beginPath();
        ctx.ellipse(originGround.x, originGround.y, ringW * 0.44, ringH * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // ---------------------------------------------------------------------
      // LAYER 2 (OPAQUE source-over): Dark Seismic Chasms & Cracked Rims
      // ---------------------------------------------------------------------
      const crackPhaseP = clamp01((elapsed - 135) / 600);
      const crackFade =
        elapsed > 960 ? clamp01(1 - (elapsed - 960) / 480) : 1;
      const moltenPulse =
        elapsed >= 220 && elapsed <= 960
          ? 0.65 + 0.35 * Math.sin(elapsed * 0.024)
          : elapsed > 960
            ? clamp01(1 - (elapsed - 960) / 360) * 0.6
            : clamp01((elapsed - 140) / 140) * 0.5;

      for (const crack of cracks) {
        const localP = clamp01((crackPhaseP - crack.startDelay) / crack.growSpan);
        if (localP <= 0) continue;
        drawFissureLayers(
          ctx,
          crack.points,
          easeOutQuad(localP),
          crack.width,
          crackFade * globalFade,
          moltenPulse,
          'opaque'
        );
        for (const br of crack.branches) {
          const brP = clamp01((localP - br.triggerAt) / (1 - br.triggerAt + 0.001));
          if (brP > 0) {
            drawFissureLayers(
              ctx,
              br.points,
              easeOutQuad(brP),
              br.width,
              crackFade * globalFade,
              moltenPulse,
              'opaque'
            );
          }
        }
      }

      // ---------------------------------------------------------------------
      // LAYER 3 (OPAQUE source-over): Erupting Earth/Stone Spikes
      // ---------------------------------------------------------------------
      for (const spike of spikes) {
        const localT = elapsed - spike.delayMs;
        if (localT <= 0) continue;
        const riseMs = 105;
        let riseFactor = 0;
        if (localT < riseMs) {
          riseFactor = easeOutCubic(localT / riseMs);
        } else if (localT < riseMs + spike.holdMs) {
          riseFactor = 1;
        } else if (localT < riseMs + spike.holdMs + spike.retractMs) {
          riseFactor = 1 - easeInQuad((localT - riseMs - spike.holdMs) / spike.retractMs);
        } else {
          continue;
        }

        const drawH = spike.height * riseFactor;
        if (drawH < 4) continue;
        ctx.save();
        ctx.translate(spike.x, spike.y);
        ctx.rotate(spike.tilt);
        ctx.scale(spike.flipped ? -1 : 1, 1);
        ctx.globalAlpha = Math.min(1, riseFactor * 1.4) * globalFade;
        ctx.drawImage(
          earthSpikeSprite,
          -spike.width * 0.5,
          -drawH,
          spike.width,
          drawH
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 4 (OPAQUE source-over): Rolling Horizontal Shock-Crests
      // ---------------------------------------------------------------------
      for (let i = shockCrests.length - 1; i >= 0; i--) {
        const crest = shockCrests[i];
        crest.life += dt;
        if (crest.life >= crest.maxLife) {
          shockCrests.splice(i, 1);
          continue;
        }
        crest.x += crest.vx * dt;
        const cp = crest.life / crest.maxLife;
        const cAlpha = Math.sin(cp * Math.PI) * crest.alpha * globalFade;
        const cw = crest.width * (0.85 + cp * 0.9);
        const ch = crest.radius * (0.9 + cp * 0.55);

        ctx.save();
        ctx.globalAlpha = cAlpha * 0.86;
        ctx.translate(crest.x, crest.y);
        ctx.drawImage(dustSprite, -cw * 0.95, -ch * 0.72, cw * 1.9, ch * 1.1);
        ctx.restore();

        // Crisp leading earth-wave arc
        const dirSign = crest.vx >= 0 ? 1 : -1;
        ctx.strokeStyle = `rgba(68, 44, 26, ${0.78 * cAlpha})`;
        ctx.lineWidth = Math.max(1.8, 5.5 * (1 - cp * 0.5));
        ctx.beginPath();
        ctx.ellipse(
          crest.x + dirSign * cw * 0.16,
          crest.y - ch * 0.08,
          cw * 0.34,
          ch * 0.48,
          0,
          dirSign > 0 ? -Math.PI * 0.42 : Math.PI * 0.58,
          dirSign > 0 ? Math.PI * 0.42 : Math.PI * 1.42
        );
        ctx.stroke();
      }

      // ---------------------------------------------------------------------
      // LAYER 5 (OPAQUE source-over): Billowing Dust & Smoke Columns
      // ---------------------------------------------------------------------
      for (let i = dusts.length - 1; i >= 0; i--) {
        const d = dusts[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          dusts.splice(i, 1);
          continue;
        }
        d.vx *= Math.pow(d.drag, dt / 16.67);
        d.vy = d.vy * Math.pow(d.drag, dt / 16.67) + d.buoyancy * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.size += d.growRate * dt;
        d.rotation += d.rotSpeed * dt;

        const lp = d.life / d.maxLife;
        const alpha =
          lp < 0.18
            ? (lp / 0.18) * d.alpha
            : d.alpha * (1 - easeInQuad((lp - 0.18) / 0.82));

        ctx.save();
        ctx.globalAlpha = clamp01(alpha) * globalFade;
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rotation);
        const sprite = d.dark ? darkSmokeSprite : dustSprite;
        ctx.drawImage(sprite, -d.size * 0.5, -d.size * 0.5, d.size, d.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 6 (OPAQUE source-over): Ballistic Tumbling Rocks & Clods
      // ---------------------------------------------------------------------
      for (let i = rocks.length - 1; i >= 0; i--) {
        const rk = rocks[i];
        rk.life += dt;
        if (rk.life >= rk.maxLife) {
          rocks.splice(i, 1);
          continue;
        }

        // Record motion trail before step
        rk.trail.push({ x: rk.x, y: rk.y });
        if (rk.trail.length > 6) rk.trail.shift();

        rk.vy += rk.gravity * dt;
        rk.vx *= Math.pow(rk.drag, dt / 16.67);
        rk.x += rk.vx * dt;
        rk.y += rk.vy * dt;
        rk.rotation += rk.rotSpeed * dt;

        // Ground bounce physics with dust puff feedback
        if (rk.y >= rk.groundY && rk.vy > 0) {
          rk.y = rk.groundY;
          if (rk.bounces < rk.maxBounces) {
            rk.vy = -rk.vy * rk.restitution;
            rk.vx *= 0.72;
            rk.rotSpeed *= 0.78;
            rk.bounces++;
          } else {
            rk.vy = 0;
            rk.vx *= 0.84;
            rk.rotSpeed *= 0.8;
          }
        }

        const lp = rk.life / rk.maxLife;
        const rkAlpha =
          lp > 0.72 ? clamp01(1 - (lp - 0.72) / 0.28) : 1;

        // Subtle dusty motion streak behind flying rocks
        if (rk.trail.length >= 2 && Math.hypot(rk.vx, rk.vy) > 0.18) {
          ctx.strokeStyle = `rgba(138, 102, 68, ${0.28 * rkAlpha * globalFade})`;
          ctx.lineWidth = Math.max(1.5, rk.size * 0.24);
          ctx.lineCap = 'round';
          ctx.beginPath();
          rk.trail.forEach((pt, idx) =>
            idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)
          );
          ctx.stroke();
        }

        // Grounded contact shadow ellipse right beneath rock
        const heightAboveGround = Math.max(0, rk.groundY - rk.y);
        if (heightAboveGround < 90) {
          const shScale = 1 - heightAboveGround / 110;
          ctx.fillStyle = `rgba(38, 25, 16, ${0.28 * shScale * rkAlpha * globalFade})`;
          ctx.beginPath();
          ctx.ellipse(
            rk.x,
            rk.groundY + 2,
            rk.size * 0.42 * shScale,
            rk.size * 0.14 * shScale,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        ctx.save();
        ctx.globalAlpha = rkAlpha * globalFade;
        ctx.translate(rk.x, rk.y);
        ctx.rotate(rk.rotation);
        const sprite = rockSprites[rk.variant];
        ctx.drawImage(sprite, -rk.size * 0.5, -rk.size * 0.5, rk.size, rk.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 7 (ADDITIVE 'lighter'): Molten-Amber Chasm Energy & Grit Glows
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Glowing molten-amber fissure seams
      for (const crack of cracks) {
        const localP = clamp01((crackPhaseP - crack.startDelay) / crack.growSpan);
        if (localP <= 0) continue;
        drawFissureLayers(
          ctx,
          crack.points,
          easeOutQuad(localP),
          crack.width,
          crackFade * globalFade,
          crack.major ? moltenPulse : moltenPulse * 0.72,
          'glow'
        );
        for (const br of crack.branches) {
          const brP = clamp01((localP - br.triggerAt) / (1 - br.triggerAt + 0.001));
          if (brP > 0) {
            drawFissureLayers(
              ctx,
              br.points,
              easeOutQuad(brP),
              br.width,
              crackFade * globalFade,
              moltenPulse * 0.65,
              'glow'
            );
          }
        }
      }

      // Brief warm amber slam & climax flare blooms
      if (elapsed >= 90 && elapsed <= 290) {
        const p = (elapsed - 90) / 200;
        const flareSz = 120 + easeOutCubic(p) * 140;
        ctx.globalAlpha = (1 - p) * 0.72 * globalFade;
        ctx.drawImage(
          amberGlowSprite,
          originGround.x - flareSz * 0.5,
          originGround.y - flareSz * 0.5,
          flareSz,
          flareSz
        );
      }
      if (elapsed >= 340 && elapsed <= 760) {
        const p = (elapsed - 340) / 420;
        const flareSz = 220 + easeOutCubic(p) * 210;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.58 * globalFade;
        ctx.drawImage(
          amberGlowSprite,
          targetCenter.x - flareSz * 0.5,
          targetGroundY - flareSz * 0.42,
          flareSz,
          flareSz * 0.78
        );
      }

      // Floating amber seismic grit motes
      for (let i = embers.length - 1; i >= 0; i--) {
        const em = embers[i];
        em.life += dt;
        if (em.life >= em.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        em.trail.push({ x: em.x, y: em.y });
        if (em.trail.length > 4) em.trail.shift();

        em.x += em.vx * dt;
        em.y += em.vy * dt;
        em.vy += 0.00028 * dt;
        const lp = em.life / em.maxLife;
        const flick = 0.65 + 0.35 * Math.sin(elapsed * 0.04 + em.flickerPhase);
        const alpha = Math.sin(lp * Math.PI) * flick * globalFade;

        ctx.globalAlpha = clamp01(alpha) * 0.85;
        ctx.drawImage(
          amberGlowSprite,
          em.x - em.size * 0.5,
          em.y - em.size * 0.5,
          em.size,
          em.size
        );
      }

      ctx.restore(); // exit 'lighter'
      ctx.restore(); // exit camera shake

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};

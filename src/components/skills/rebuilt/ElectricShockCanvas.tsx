import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface FractalBolt {
  points: Point[];
  branches: Point[][];
  outerWidth: number;
  midWidth: number;
  coreWidth: number;
  tint: 'gold' | 'amber' | 'whiteGold';
  alphaMul: number;
}

interface StaticSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  tint: 'gold' | 'amber';
  trail: Point[];
}

interface StarMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  twinklePhase: number;
}

interface StaticNeedle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rotation: number;
  life: number;
  maxLife: number;
  length: number;
  thickness: number;
  trail: Point[];
}

interface SmokeWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  maxSize: number;
  alpha: number;
}

interface ChargeSpark {
  angle: number;
  startDist: number;
  dist: number;
  speed: number;
  tangentialVel: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  tint: 'gold' | 'amber';
  trail: Point[];
}

interface ImpactRing {
  cx: number;
  cy: number;
  startMs: number;
  life: number;
  maxLife: number;
  startRx: number;
  endRx: number;
  tiltRad: number;
  aspect: number;
  phase: number;
  active: boolean;
}

interface HitPop {
  x: number;
  y: number;
  startMs: number;
  duration: number;
  baseSize: number;
  rotation: number;
  tint: 'gold' | 'amber';
}

// ---------------------------------------------------------------------------
// 8 Baked Offscreen Procedural Sprites (Zero runtime blur filters)
// ---------------------------------------------------------------------------

function createCanvas(size: number, height = size): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  return [c, c.getContext('2d')];
}

function bakeGlowSprite(
  size: number,
  inner: string,
  mid: string,
  outer: string
): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.68, outer);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeContrastHaloSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(72, 42, 14, 0.52)');
  grad.addColorStop(0.38, 'rgba(54, 38, 84, 0.30)');
  grad.addColorStop(0.72, 'rgba(180, 96, 12, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeStarSparkSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  halo.addColorStop(0.26, 'rgba(255, 224, 72, 0.62)');
  halo.addColorStop(0.65, 'rgba(217, 119, 6, 0.18)');
  halo.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.075;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function bakeJaggedPopSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const spikes = 10;

  const drawPoly = (scaleOuter: number, scaleInner: number, fill: string, stroke?: string, lw = 0) => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5;
      const jitter = i % 2 === 0 ? 0.85 + Math.sin(i * 2.7) * 0.15 : 0.9 + Math.cos(i * 1.9) * 0.1;
      const r = (i % 2 === 0 ? cx * scaleOuter : cx * scaleInner) * jitter;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'miter';
      ctx.stroke();
    }
  };

  // Deep amber-bronze outer contrast rim for light UIs
  drawPoly(0.92, 0.34, 'rgba(245, 158, 11, 0.92)', 'rgba(92, 46, 10, 0.78)', 2.0);
  // Bright lemon-yellow mid burst
  drawPoly(0.72, 0.28, 'rgba(254, 240, 138, 0.96)');
  // Pure white-hot core
  drawPoly(0.42, 0.18, 'rgba(255, 255, 255, 1)');
  return c;
}

function bakeCheekNodeSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1)');
  grad.addColorStop(0.22, 'rgba(255, 224, 66, 0.92)');
  grad.addColorStop(0.55, 'rgba(239, 98, 42, 0.48)');
  grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeSmokeWispSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, r * 0.06, r, r, r);
  grad.addColorStop(0, 'rgba(100, 96, 128, 0.42)');
  grad.addColorStop(0.45, 'rgba(120, 113, 108, 0.22)');
  grad.addColorStop(0.78, 'rgba(148, 163, 184, 0.08)');
  grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeStaticNeedleSprite(width: number, height: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(width, height);
  if (!ctx) return c;
  const cy = height * 0.5;

  // Contrast amber-bronze sheath
  ctx.fillStyle = 'rgba(146, 64, 14, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(width * 0.35, 0.5);
  ctx.lineTo(width, cy);
  ctx.lineTo(width * 0.35, height - 0.5);
  ctx.closePath();
  ctx.fill();

  // Blazing yellow-white center dart
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(width * 0.08, cy);
  ctx.lineTo(width * 0.38, height * 0.24);
  ctx.lineTo(width * 0.92, cy);
  ctx.lineTo(width * 0.38, height * 0.76);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(width * 0.2, cy);
  ctx.lineTo(width * 0.42, height * 0.36);
  ctx.lineTo(width * 0.82, cy);
  ctx.lineTo(width * 0.42, height * 0.64);
  ctx.closePath();
  ctx.fill();
  return c;
}

// ---------------------------------------------------------------------------
// Fractal Jagged Lightning Generator + Dual-Pass Light-UI Contrast Renderer
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function generateFractalPoints(
  a: Point,
  b: Point,
  displacement: number,
  generations: number
): Point[] {
  let pts: Point[] = [a, b];
  let disp = displacement;
  for (let g = 0; g < generations; g++) {
    const next: Point[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offset = (Math.random() - 0.5) * 2 * disp;
      next.push({ x: mx + nx * offset, y: my + ny * offset }, p1);
    }
    pts = next;
    disp *= 0.56;
  }
  return pts;
}

function buildBranchingBolt(
  a: Point,
  b: Point,
  displacement: number,
  generations: number,
  branchCount: number,
  outerWidth: number,
  midWidth: number,
  coreWidth: number,
  tint: 'gold' | 'amber' | 'whiteGold',
  alphaMul = 1
): FractalBolt {
  const points = generateFractalPoints(a, b, displacement, generations);
  const branches: Point[][] = [];
  if (branchCount > 0 && points.length > 6) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const baseAngle = Math.atan2(dy, dx);
    const totalLen = Math.hypot(dx, dy) || 1;

    for (let i = 0; i < branchCount; i++) {
      const idxMin = Math.floor(points.length * 0.22);
      const idxMax = Math.floor(points.length * 0.78);
      const pick = idxMin + Math.floor(Math.random() * Math.max(1, idxMax - idxMin));
      const root = points[pick];
      const side = i % 2 === 0 ? 1 : -1;
      const spread = (0.38 + Math.random() * 0.52) * side;
      const branchLen = Math.min(82, Math.max(24, totalLen * (0.18 + Math.random() * 0.16)));
      const end: Point = {
        x: root.x + Math.cos(baseAngle + spread) * branchLen,
        y: root.y + Math.sin(baseAngle + spread) * branchLen,
      };
      branches.push(generateFractalPoints(root, end, branchLen * 0.22, 3));
    }
  }
  return { points, branches, outerWidth, midWidth, coreWidth, tint, alphaMul };
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  startIdx: number,
  endIdx: number,
  width: number
) {
  if (endIdx <= startIdx || pts.length < 2) return;
  ctx.lineWidth = Math.max(0.5, width);
  ctx.beginPath();
  ctx.moveTo(pts[startIdx].x, pts[startIdx].y);
  for (let i = startIdx + 1; i <= endIdx; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}

function strokeTaperedPolyline(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  width: number
) {
  const last = pts.length - 1;
  if (last < 1) return;
  const i1 = Math.max(1, Math.floor(last * 0.36));
  const i2 = Math.max(i1, Math.floor(last * 0.74));
  strokePolyline(ctx, pts, 0, i1, width);
  strokePolyline(ctx, pts, i1, i2, width * 0.74);
  strokePolyline(ctx, pts, i2, last, width * 0.44);
}

/**
 * Pass 1 (source-over): Deep amber-bronze / muted indigo outer contrast sheath
 * so yellow-gold lightning remains razor sharp over light UI backgrounds.
 */
function drawBoltContrastSheath(
  ctx: CanvasRenderingContext2D,
  bolt: FractalBolt,
  alpha: number
) {
  const a = alpha * bolt.alphaMul;
  if (a <= 0.01 || bolt.points.length < 2) return;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Deep bronze-indigo outer edge
  ctx.strokeStyle =
    bolt.tint === 'amber'
      ? `rgba(74, 34, 12, ${0.56 * a})`
      : `rgba(52, 34, 72, ${0.46 * a})`;
  strokeTaperedPolyline(ctx, bolt.points, bolt.outerWidth * 1.48);

  // Rich amber-orange rim inside sheath
  ctx.strokeStyle = `rgba(217, 119, 6, ${0.72 * a})`;
  strokeTaperedPolyline(ctx, bolt.points, bolt.outerWidth * 0.96);

  // Branch sheaths
  for (const br of bolt.branches) {
    ctx.strokeStyle = `rgba(74, 34, 12, ${0.44 * a})`;
    strokeTaperedPolyline(ctx, br, bolt.outerWidth * 0.85);
    ctx.strokeStyle = `rgba(217, 119, 6, ${0.58 * a})`;
    strokeTaperedPolyline(ctx, br, bolt.outerWidth * 0.54);
  }

  ctx.restore();
}

/**
 * Pass 2 (lighter): Blazing yellow-gold aura + hot white-yellow jagged core.
 */
function drawBoltLuminousCore(
  ctx: CanvasRenderingContext2D,
  bolt: FractalBolt,
  alpha: number
) {
  const a = alpha * bolt.alphaMul;
  if (a <= 0.01 || bolt.points.length < 2) return;

  const midStroke =
    bolt.tint === 'amber'
      ? `rgba(255, 198, 42, ${0.84 * a})`
      : `rgba(255, 238, 92, ${0.88 * a})`;
  const coreStroke =
    bolt.tint === 'whiteGold'
      ? `rgba(255, 255, 255, ${0.98 * a})`
      : `rgba(255, 253, 218, ${0.96 * a})`;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = midStroke;
  strokeTaperedPolyline(ctx, bolt.points, bolt.midWidth);
  ctx.strokeStyle = coreStroke;
  strokeTaperedPolyline(ctx, bolt.points, bolt.coreWidth);

  for (const br of bolt.branches) {
    ctx.strokeStyle = midStroke;
    strokeTaperedPolyline(ctx, br, bolt.midWidth * 0.58);
    ctx.strokeStyle = coreStroke;
    strokeTaperedPolyline(ctx, br, bolt.coreWidth * 0.62);
  }

  ctx.restore();
}

function drawTiltedStaticRing(
  ctx: CanvasRenderingContext2D,
  ring: ImpactRing,
  progress: number
) {
  const ease = 1 - Math.pow(1 - progress, 2.4);
  const rx = ring.startRx + (ring.endRx - ring.startRx) * ease;
  const ry = rx * ring.aspect;
  const alpha = Math.pow(1 - progress, 1.35);
  if (rx <= 2 || alpha <= 0.02) return;

  const segs = 28;
  const pts: Point[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const jag = i === segs ? 0 : Math.sin(i * 9.1 + ring.phase + rx * 0.14) * (2.6 + (1 - progress) * 2.4);
    pts.push({
      x: Math.cos(a) * (rx + jag),
      y: Math.sin(a) * (ry + jag * 0.55),
    });
  }

  ctx.save();
  ctx.translate(ring.cx, ring.cy);
  ctx.rotate(ring.tiltRad);
  ctx.lineJoin = 'round';

  // Contrast amber-bronze outline (source-over)
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.strokeStyle = `rgba(120, 53, 15, ${0.58 * alpha})`;
  ctx.lineWidth = 4.2 * (1 - progress * 0.45);
  ctx.stroke();

  // Luminous golden-white static rim (lighter)
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255, 226, 66, ${0.84 * alpha})`;
  ctx.lineWidth = 2.4 * (1 - progress * 0.4);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 255, 240, ${0.9 * alpha})`;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const ElectricShockCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1420,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Bake 8 procedural offscreen sprites
    const goldGlowSprite = bakeGlowSprite(
      64,
      'rgba(255, 255, 240, 0.98)',
      'rgba(255, 224, 48, 0.62)',
      'rgba(245, 158, 11, 0)'
    );
    const amberGlowSprite = bakeGlowSprite(
      64,
      'rgba(255, 248, 210, 0.94)',
      'rgba(245, 158, 11, 0.56)',
      'rgba(180, 83, 9, 0)'
    );
    const bronzeHaloSprite = bakeContrastHaloSprite(64);
    const starSparkSprite = bakeStarSparkSprite(48);
    const jaggedPopSprite = bakeJaggedPopSprite(64);
    const cheekNodeSprite = bakeCheekNodeSprite(48);
    const smokeWispSprite = bakeSmokeWispSprite(64);
    const staticNeedleSprite = bakeStaticNeedleSprite(40, 12);

    // Geometry: dual-cheek launch nodes facing target
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.48,
    };
    const dirX = targetCenter.x - origin.x;
    const dirY = targetCenter.y - origin.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;
    const nx = -uy;
    const ny = ux;

    const cheekA: Point = { x: origin.x + nx * 12, y: origin.y + ny * 12 };
    const cheekB: Point = { x: origin.x - nx * 12, y: origin.y - ny * 12 };
    const launchPt: Point = { x: origin.x + ux * 18, y: origin.y + uy * 18 };

    const activeCards: RectBox[] =
      cardRects.length > 0 ? cardRects.slice(0, 6) : [target];

    const anchors: Point[] = activeCards.map((r) => ({
      x: r.x + r.width * (0.28 + Math.random() * 0.44),
      y: r.y + r.height * (0.3 + Math.random() * 0.4),
    }));

    const primaryImpact = anchors[0];

    // Pre-seed stateful particles & timeline events
    const chargeSparks: ChargeSpark[] = Array.from({ length: 22 }, (_, i) => {
      const startDist = 30 + Math.random() * 44;
      const angle = (i / 22) * Math.PI * 2 + Math.random() * 0.25;
      return {
        angle,
        startDist,
        dist: startDist,
        speed: 0.9 + Math.random() * 0.65,
        tangentialVel: (i % 2 === 0 ? 1 : -1) * (0.008 + Math.random() * 0.01),
        size: 8 + Math.random() * 10,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.22,
        tint: i % 3 === 0 ? 'amber' : 'gold',
        trail: [],
      };
    });

    const staticSparks: StaticSpark[] = [];
    const starMotes: StarMote[] = [];
    const staticNeedles: StaticNeedle[] = [];
    const smokeWisps: SmokeWisp[] = [];

    const impactRings: ImpactRing[] = anchors.flatMap((pt, idx) => [
      {
        cx: pt.x,
        cy: pt.y,
        startMs: 310 + idx * 42,
        life: 0,
        maxLife: 430,
        startRx: 14,
        endRx: 58 + Math.random() * 24,
        tiltRad: (Math.random() - 0.5) * 0.48,
        aspect: 0.42 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
        active: false,
      },
      {
        cx: pt.x,
        cy: pt.y,
        startMs: 410 + idx * 45,
        life: 0,
        maxLife: 460,
        startRx: 10,
        endRx: 78 + Math.random() * 26,
        tiltRad: (Math.random() - 0.5) * 0.52,
        aspect: 0.38 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
        active: false,
      },
    ]);

    const hitPops: HitPop[] = anchors.map((pt, idx) => ({
      x: pt.x,
      y: pt.y,
      startMs: 280 + idx * 38,
      duration: 210,
      baseSize: 48 + Math.random() * 18,
      rotation: Math.random() * Math.PI * 2,
      tint: idx % 2 === 0 ? 'gold' : 'amber',
    }));

    const spawnCardBurst = (pt: Point, intensity: number) => {
      const sparkCount = Math.round(9 * intensity);
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (2.6 + Math.random() * 5.8) * intensity;
        staticSparks.push({
          x: pt.x + (Math.random() - 0.5) * 18,
          y: pt.y + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.9,
          drag: 0.935,
          gravity: 0.14,
          rotation: a,
          rotSpeed: (Math.random() - 0.5) * 0.35,
          life: 0,
          maxLife: 320 + Math.random() * 340,
          size: 7 + Math.random() * 10,
          tint: i % 3 === 0 ? 'amber' : 'gold',
          trail: [],
        });
      }

      const needleCount = Math.round(5 * intensity);
      for (let i = 0; i < needleCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (4.8 + Math.random() * 6.8) * intensity;
        staticNeedles.push({
          x: pt.x + Math.cos(a) * 6,
          y: pt.y + Math.sin(a) * 6,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.91,
          rotation: a,
          life: 0,
          maxLife: 210 + Math.random() * 170,
          length: 18 + Math.random() * 18,
          thickness: 5 + Math.random() * 3.5,
          trail: [],
        });
      }

      const moteCount = Math.round(4 * intensity);
      for (let i = 0; i < moteCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (1.2 + Math.random() * 3.2) * intensity;
        starMotes.push({
          x: pt.x + (Math.random() - 0.5) * 26,
          y: pt.y + (Math.random() - 0.5) * 20,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.4,
          drag: 0.95,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.24,
          life: 0,
          maxLife: 380 + Math.random() * 340,
          size: 13 + Math.random() * 13,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }

      const smokeCount = Math.round(2 * intensity);
      for (let i = 0; i < smokeCount; i++) {
        const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
        const speed = 0.5 + Math.random() * 1.1;
        const startSize = 18 + Math.random() * 14;
        smokeWisps.push({
          x: pt.x + (Math.random() - 0.5) * 22,
          y: pt.y + (Math.random() - 0.5) * 12,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.35,
          drag: 0.96,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          life: 0,
          maxLife: 460 + Math.random() * 300,
          size: startSize,
          maxSize: startSize * (1.8 + Math.random() * 0.6),
          alpha: 0.44 + Math.random() * 0.16,
        });
      }
    };

    let burst1Fired = false;
    let burst2Fired = false;
    let burst3Fired = false;
    let lastBoltBuildMs = -999;
    let cachedBolts: FractalBolt[] = [];

    const rebuildBolts = (elapsed: number) => {
      const bolts: FractalBolt[] = [];

      // Tight crackling corona arcs around Pikachu cheeks during charge
      if (elapsed < 340) {
        const count = elapsed < 160 ? 3 : 5;
        for (let c = 0; c < count; c++) {
          const base = c % 2 === 0 ? cheekA : cheekB;
          const ang = (c / count) * Math.PI * 2 + elapsed * 0.025 + Math.random() * 0.4;
          const reach = 18 + Math.random() * 20;
          const end: Point = {
            x: base.x + Math.cos(ang) * reach,
            y: base.y + Math.sin(ang) * reach,
          };
          bolts.push(
            buildBranchingBolt(
              base,
              end,
              6.5,
              2,
              0,
              2.6,
              1.6,
              0.9,
              c % 2 === 0 ? 'gold' : 'amber',
              0.9
            )
          );
        }
      }

      // Energetic jagged primary & multi-target Thunder Shock volleys (220 - 800ms)
      if (elapsed >= 220 && elapsed <= 800) {
        const mainFade = elapsed > 660 ? clamp01(1 - (elapsed - 660) / 140) : 1;
        const primaryBranches = elapsed >= 340 && elapsed <= 700 ? 3 : 2;

        // Primary dual-cheek snap into first card
        bolts.push(
          buildBranchingBolt(
            cheekA,
            anchors[0],
            Math.min(46, Math.max(18, dirLen * 0.14)),
            5,
            primaryBranches,
            5.0,
            3.1,
            1.45,
            'whiteGold',
            mainFade
          )
        );
        bolts.push(
          buildBranchingBolt(
            cheekB,
            anchors[0],
            Math.min(36, Math.max(14, dirLen * 0.11)),
            4,
            1,
            3.6,
            2.2,
            1.05,
            'gold',
            mainFade * 0.88
          )
        );

        // Agile secondary bolts jumping from launchPt or chaining between struck cards
        for (let i = 1; i < anchors.length; i++) {
          const fromOrigin = i % 2 === 1;
          const src = fromOrigin ? launchPt : anchors[i - 1];
          const dst = anchors[i];
          const segLen = Math.hypot(dst.x - src.x, dst.y - src.y) || 1;
          bolts.push(
            buildBranchingBolt(
              src,
              dst,
              Math.min(34, Math.max(12, segLen * 0.15)),
              4,
              fromOrigin ? 2 : 1,
              fromOrigin ? 4.2 : 3.2,
              fromOrigin ? 2.6 : 1.9,
              fromOrigin ? 1.2 : 0.9,
              i % 2 === 0 ? 'amber' : 'gold',
              mainFade * 0.92
            )
          );
        }

        // Brief radial static kick-bolts off primary impact during climax
        if (elapsed >= 340 && elapsed <= 680) {
          for (let k = 0; k < 3; k++) {
            const ang = (k / 3) * Math.PI * 2 + elapsed * 0.017 + Math.random() * 0.7;
            const len = 34 + Math.random() * 44;
            const end: Point = {
              x: primaryImpact.x + Math.cos(ang) * len,
              y: primaryImpact.y + Math.sin(ang) * len,
            };
            bolts.push(
              buildBranchingBolt(
                primaryImpact,
                end,
                11,
                3,
                1,
                2.8,
                1.7,
                0.85,
                k % 2 === 0 ? 'gold' : 'amber',
                mainFade * 0.86
              )
            );
          }
        }
      }

      // Lingering crisp static surface crackles on struck cards (320 - 1100ms)
      if (elapsed >= 320 && elapsed <= 1100) {
        const surfFade = elapsed > 820 ? clamp01(1 - (elapsed - 820) / 280) : 1;
        const cardLimit = Math.min(activeCards.length, 6);
        const perCard = elapsed <= 760 ? 2 : 1;
        for (let i = 0; i < cardLimit; i++) {
          const r = activeCards[i];
          for (let k = 0; k < perCard; k++) {
            const p0: Point = {
              x: r.x + r.width * (0.08 + Math.random() * 0.34),
              y: r.y + r.height * (0.16 + Math.random() * 0.68),
            };
            const p1: Point = {
              x: r.x + r.width * (0.58 + Math.random() * 0.36),
              y: r.y + r.height * (0.14 + Math.random() * 0.72),
            };
            bolts.push(
              buildBranchingBolt(
                p0,
                p1,
                8.5,
                3,
                0,
                2.5,
                1.5,
                0.75,
                (i + k) % 2 === 0 ? 'gold' : 'amber',
                surfFade * 0.88
              )
            );
          }
        }
      }

      cachedBolts = bolts;
    };

    const startTs = performance.now();
    let prevTs = startTs;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTs);
      const dt = Math.min(34, Math.max(1, now - prevTs));
      const frameScale = dt / 16.6667;
      prevTs = now;

      ctx.clearRect(0, 0, w, h);

      if (elapsed >= durationMs) {
        return;
      }

      // Trigger staggered impact particle bursts
      if (!burst1Fired && elapsed >= 275) {
        burst1Fired = true;
        anchors.forEach((pt, idx) => spawnCardBurst(pt, idx === 0 ? 1.15 : 0.85));
      }
      if (!burst2Fired && elapsed >= 430) {
        burst2Fired = true;
        anchors.forEach((pt, idx) => spawnCardBurst(pt, idx === 0 ? 1.0 : 0.78));
      }
      if (!burst3Fired && elapsed >= 610) {
        burst3Fired = true;
        anchors.slice(0, 3).forEach((pt) => spawnCardBurst(pt, 0.72));
      }

      // Rebuild jagged fractal bolts every ~54ms for snappy crackling motion
      if (elapsed - lastBoltBuildMs >= 54) {
        lastBoltBuildMs = elapsed;
        rebuildBolts(elapsed);
      }

      // Subtle micro hit-shake during climax (270 - 660ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 270 && elapsed <= 660) {
        const sp = 1 - (elapsed - 270) / 390;
        const mag = sp * sp * 3.6;
        shakeX = (Math.random() - 0.5) * 2 * mag;
        shakeY = (Math.random() - 0.5) * 2 * mag;
      }

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.translate(shakeX, shakeY);
      }

      // -------------------------------------------------------------------
      // 1. Ambient Micro Hit-Flash (Contrast Bronze Halo + Bright Gold Pop)
      // -------------------------------------------------------------------
      if (elapsed >= 250 && elapsed <= 580) {
        const p = clamp01((elapsed - 250) / 330);
        const flashAlpha = Math.sin(p * Math.PI) * Math.pow(1 - p, 0.65);

        // Subtle warm screen wash centered on primary impact
        const washR = Math.max(220, Math.min(w, h) * 0.68);
        const wash = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          0,
          primaryImpact.x,
          primaryImpact.y,
          washR
        );
        wash.addColorStop(0, `rgba(255, 224, 66, ${0.22 * flashAlpha})`);
        wash.addColorStop(0.45, `rgba(245, 158, 11, ${0.09 * flashAlpha})`);
        wash.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // 2. Smoke Wisps (source-over underneath lightning & sparks)
      // -------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = smokeWisps.length - 1; i >= 0; i--) {
        const s = smokeWisps[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokeWisps.splice(i, 1);
          continue;
        }
        const p = s.life / s.maxLife;
        const dragPow = Math.pow(s.drag, frameScale);
        s.vx *= dragPow;
        s.vy *= dragPow;
        s.x += s.vx * frameScale;
        s.y += s.vy * frameScale;
        s.rotation += s.rotSpeed * frameScale;
        const drawSize = s.size + (s.maxSize - s.size) * p;
        const alpha = Math.sin(p * Math.PI) * s.alpha;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        ctx.globalAlpha = alpha;
        ctx.drawImage(smokeWispSprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        ctx.restore();
      }
      ctx.restore();

      // -------------------------------------------------------------------
      // 3. Expanding Tilted Static Rings around each struck card
      // -------------------------------------------------------------------
      for (const ring of impactRings) {
        if (elapsed >= ring.startMs) {
          ring.active = true;
          ring.life = elapsed - ring.startMs;
          const p = ring.life / ring.maxLife;
          if (p >= 0 && p < 1) {
            drawTiltedStaticRing(ctx, ring, p);
          }
        }
      }

      // -------------------------------------------------------------------
      // 4. Caster Dual-Cheek Charge & Inward Static Sparks (0 - 330ms)
      // -------------------------------------------------------------------
      if (elapsed < 340) {
        const chargeP = clamp01(elapsed / 250);
        const fade = elapsed > 250 ? clamp01(1 - (elapsed - 250) / 90) : 1;

        // Contrast bronze halos (source-over)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.55 * fade;
        const haloS = 30 + chargeP * 20;
        ctx.drawImage(bronzeHaloSprite, origin.x - haloS * 0.5, origin.y - haloS * 0.5, haloS, haloS);
        ctx.restore();

        // Inward darting charge spark physics
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const cs of chargeSparks) {
          cs.angle += cs.tangentialVel * dt;
          cs.dist = Math.max(0, cs.startDist * (1 - chargeP * cs.speed));
          cs.rotation += cs.rotSpeed * frameScale;
          const cx = origin.x + Math.cos(cs.angle) * cs.dist;
          const cy = origin.y + Math.sin(cs.angle) * cs.dist;
          cs.trail.push({ x: cx, y: cy });
          if (cs.trail.length > 4) cs.trail.shift();

          if (cs.trail.length > 1) {
            ctx.strokeStyle =
              cs.tint === 'gold'
                ? `rgba(255, 224, 72, ${0.65 * fade})`
                : `rgba(245, 158, 11, ${0.58 * fade})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cs.trail[0].x, cs.trail[0].y);
            for (let t = 1; t < cs.trail.length; t++) {
              ctx.lineTo(cs.trail[t].x, cs.trail[t].y);
            }
            ctx.stroke();
          }

          ctx.globalAlpha = 0.9 * fade;
          const sp = cs.tint === 'gold' ? goldGlowSprite : amberGlowSprite;
          ctx.drawImage(sp, cx - cs.size * 0.5, cy - cs.size * 0.5, cs.size, cs.size);
        }

        // Dual cheek nodes pulsing with golden-red static
        const nodeS = 22 + Math.sin(elapsed * 0.045) * 3 + chargeP * 10;
        ctx.globalAlpha = 0.92 * fade;
        ctx.drawImage(cheekNodeSprite, cheekA.x - nodeS * 0.5, cheekA.y - nodeS * 0.5, nodeS, nodeS);
        ctx.drawImage(cheekNodeSprite, cheekB.x - nodeS * 0.5, cheekB.y - nodeS * 0.5, nodeS, nodeS);
        const launchS = 18 + chargeP * 22;
        ctx.drawImage(goldGlowSprite, launchPt.x - launchS * 0.5, launchPt.y - launchS * 0.5, launchS, launchS);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // 5. Jagged Fractal Lightning Bolts (2-Pass Light-UI Contrast Order)
      // -------------------------------------------------------------------
      const globalBoltAlpha = elapsed > 1020 ? clamp01(1 - (elapsed - 1020) / 140) : 1;
      // Pass 1: source-over deep amber-bronze / indigo sheaths
      for (const bolt of cachedBolts) {
        drawBoltContrastSheath(ctx, bolt, globalBoltAlpha);
      }
      // Pass 2: lighter blazing yellow-white jagged cores
      for (const bolt of cachedBolts) {
        drawBoltLuminousCore(ctx, bolt, globalBoltAlpha);
      }

      // -------------------------------------------------------------------
      // 6. Sharp Static Impact Pop Bursts (source-over comic pop + glow)
      // -------------------------------------------------------------------
      for (const pop of hitPops) {
        if (elapsed >= pop.startMs && elapsed <= pop.startMs + pop.duration) {
          const p = (elapsed - pop.startMs) / pop.duration;
          const scale = p < 0.25 ? 0.55 + (p / 0.25) * 0.65 : 1.2 - ((p - 0.25) / 0.75) * 0.45;
          const alpha = p < 0.2 ? 1 : 1 - Math.pow((p - 0.2) / 0.8, 1.4);
          const drawS = pop.baseSize * scale;

          ctx.save();
          ctx.translate(pop.x, pop.y);
          ctx.rotate(pop.rotation + p * 0.25);

          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.6 * alpha;
          ctx.drawImage(bronzeHaloSprite, -drawS * 0.72, -drawS * 0.72, drawS * 1.44, drawS * 1.44);

          ctx.globalAlpha = 0.96 * alpha;
          ctx.drawImage(jaggedPopSprite, -drawS * 0.5, -drawS * 0.5, drawS, drawS);

          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.85 * alpha;
          const glow = pop.tint === 'gold' ? goldGlowSprite : amberGlowSprite;
          ctx.drawImage(glow, -drawS * 0.68, -drawS * 0.68, drawS * 1.36, drawS * 1.36);
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // 7. Stateful Trailing Static Sparks (Physics + Trails)
      // -------------------------------------------------------------------
      for (let i = staticSparks.length - 1; i >= 0; i--) {
        const sp = staticSparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          staticSparks.splice(i, 1);
          continue;
        }
        const p = sp.life / sp.maxLife;
        const dragPow = Math.pow(sp.drag, frameScale);
        sp.vx *= dragPow;
        sp.vy = sp.vy * dragPow + sp.gravity * frameScale;
        sp.x += sp.vx * frameScale;
        sp.y += sp.vy * frameScale;
        sp.rotation += sp.rotSpeed * frameScale;
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 6) sp.trail.shift();

        const alpha = Math.pow(1 - p, 1.15);

        if (sp.trail.length > 1) {
          // Contrast amber trail stroke (source-over)
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(180, 83, 9, ${0.56 * alpha})`;
          ctx.lineWidth = Math.max(1.2, sp.size * 0.32 * (1 - p * 0.5));
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let t = 1; t < sp.trail.length; t++) {
            ctx.lineTo(sp.trail[t].x, sp.trail[t].y);
          }
          ctx.stroke();

          // Luminous yellow-white inner trail (lighter)
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle =
            sp.tint === 'gold'
              ? `rgba(255, 240, 120, ${0.86 * alpha})`
              : `rgba(255, 210, 80, ${0.82 * alpha})`;
          ctx.lineWidth = Math.max(0.7, sp.size * 0.16 * (1 - p * 0.5));
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        const drawS = sp.size * (1 - p * 0.35);
        const sprite = sp.tint === 'gold' ? goldGlowSprite : amberGlowSprite;
        ctx.drawImage(sprite, sp.x - drawS * 0.5, sp.y - drawS * 0.5, drawS, drawS);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // 8. High-Speed Static Needles (Rotated Sprites + Trails)
      // -------------------------------------------------------------------
      for (let i = staticNeedles.length - 1; i >= 0; i--) {
        const nd = staticNeedles[i];
        nd.life += dt;
        if (nd.life >= nd.maxLife) {
          staticNeedles.splice(i, 1);
          continue;
        }
        const p = nd.life / nd.maxLife;
        const dragPow = Math.pow(nd.drag, frameScale);
        nd.vx *= dragPow;
        nd.vy *= dragPow;
        nd.x += nd.vx * frameScale;
        nd.y += nd.vy * frameScale;
        nd.rotation = Math.atan2(nd.vy, nd.vx);
        nd.trail.push({ x: nd.x, y: nd.y });
        if (nd.trail.length > 4) nd.trail.shift();

        const alpha = 1 - Math.pow(p, 1.3);
        const drawL = nd.length * (1 - p * 0.25);
        const drawT = nd.thickness * (1 - p * 0.3);

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(nd.x, nd.y);
        ctx.rotate(nd.rotation);
        ctx.globalAlpha = alpha;
        ctx.drawImage(staticNeedleSprite, -drawL * 0.5, -drawT * 0.5, drawL, drawT);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // 9. Rotating 4-Point Electric Star Motes
      // -------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = starMotes.length - 1; i >= 0; i--) {
        const m = starMotes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          starMotes.splice(i, 1);
          continue;
        }
        const p = m.life / m.maxLife;
        const dragPow = Math.pow(m.drag, frameScale);
        m.vx *= dragPow;
        m.vy *= dragPow;
        m.x += m.vx * frameScale;
        m.y += m.vy * frameScale;
        m.rotation += m.rotSpeed * frameScale;
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.03 + m.twinklePhase);
        const alpha = (1 - Math.pow(p, 1.25)) * twinkle;
        const drawS = m.size * (0.8 + twinkle * 0.25) * (1 - p * 0.3);

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rotation);
        ctx.globalAlpha = alpha;
        ctx.drawImage(starSparkSprite, -drawS * 0.5, -drawS * 0.5, drawS, drawS);
        ctx.restore();
      }
      ctx.restore();

      ctx.restore(); // end shake transform

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, w, h);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

export default ElectricShockCanvas;

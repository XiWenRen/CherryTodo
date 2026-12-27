import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeEmber {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  heightOffset: number;
  crimson: boolean;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  gravity: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  crimson: boolean;
  trail: Point[];
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  width: number;
  drag: number;
  gravity: number;
  hot: boolean;
  trail: Point[];
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
  rotation: number;
  rotSpeed: number;
}

interface SparkleStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
}

interface TrailPlume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  crimson: boolean;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function getRectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function sampleCatmullRom(points: Point[], t: number): { pos: Point; tangent: Point } {
  if (points.length === 0) return { pos: { x: 0, y: 0 }, tangent: { x: 1, y: 0 } };
  if (points.length === 1) return { pos: { ...points[0] }, tangent: { x: 1, y: 0 } };

  const clampedT = clamp01(t);
  const segCount = points.length - 1;
  const scaled = clampedT * segCount;
  const segIdx = Math.min(segCount - 1, Math.floor(scaled));
  const u = scaled - segIdx;

  const p0 = points[Math.max(0, segIdx - 1)];
  const p1 = points[segIdx];
  const p2 = points[Math.min(points.length - 1, segIdx + 1)];
  const p3 = points[Math.min(points.length - 1, segIdx + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * u +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * u +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);

  const dx =
    0.5 *
    (-p0.x +
      p2.x +
      2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u +
      3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u2);
  const dy =
    0.5 *
    (-p0.y +
      p2.y +
      2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u +
      3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u2);

  const len = Math.hypot(dx, dy) || 1;
  return { pos: { x, y }, tangent: { x: dx / len, y: dy / len } };
}

// ---------------------------------------------------------------------------
// 8 Offscreen Procedural Sprites (Zero external deps, ZERO shadowBlur)
// ---------------------------------------------------------------------------
function createFireGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 252, 240, 1)');
  grad.addColorStop(0.22, 'rgba(253, 224, 71, 0.88)');
  grad.addColorStop(0.52, 'rgba(249, 115, 22, 0.52)');
  grad.addColorStop(0.82, 'rgba(220, 38, 38, 0.22)');
  grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrimsonGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(253, 224, 71, 0.90)');
  grad.addColorStop(0.32, 'rgba(234, 88, 12, 0.68)');
  grad.addColorStop(0.70, 'rgba(185, 28, 28, 0.34)');
  grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrimsonCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, inner);
    g.addColorStop(0.54, mid);
    g.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.50, size * 0.54, size * 0.46, 'rgba(185, 28, 28, 0.78)', 'rgba(127, 29, 29, 0.46)');
  drawLobe(size * 0.35, size * 0.44, size * 0.32, 'rgba(220, 38, 38, 0.56)', 'rgba(153, 27, 27, 0.30)');
  drawLobe(size * 0.65, size * 0.42, size * 0.30, 'rgba(185, 28, 28, 0.60)', 'rgba(127, 29, 29, 0.28)');
  drawLobe(size * 0.48, size * 0.30, size * 0.27, 'rgba(234, 88, 12, 0.46)', 'rgba(153, 27, 27, 0.22)');
  return c;
}

function createFlamePlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, c0: string, c1: string, c2: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, c0);
    g.addColorStop(0.45, c1);
    g.addColorStop(0.80, c2);
    g.addColorStop(1, 'rgba(185, 28, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.50, size * 0.54, size * 0.46, 'rgba(249, 115, 22, 0.90)', 'rgba(220, 38, 38, 0.68)', 'rgba(153, 27, 27, 0.24)');
  stampLobe(size * 0.34, size * 0.42, size * 0.30, 'rgba(251, 146, 60, 0.84)', 'rgba(234, 88, 12, 0.50)', 'rgba(185, 28, 28, 0.14)');
  stampLobe(size * 0.66, size * 0.40, size * 0.28, 'rgba(249, 115, 22, 0.80)', 'rgba(220, 38, 38, 0.46)', 'rgba(185, 28, 28, 0.10)');
  stampLobe(size * 0.49, size * 0.28, size * 0.24, 'rgba(253, 224, 71, 0.78)', 'rgba(249, 115, 22, 0.42)', 'rgba(220, 38, 38, 0.08)');
  stampLobe(size * 0.47, size * 0.56, size * 0.25, 'rgba(255, 251, 235, 0.95)', 'rgba(253, 224, 71, 0.76)', 'rgba(249, 115, 22, 0.22)');
  return c;
}

function createFlameLickSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const haloR = Math.max(1, width * 0.48);
  const haloGrad = ctx.createRadialGradient(width * 0.5, height * 0.72, 0, width * 0.5, height * 0.72, haloR);
  haloGrad.addColorStop(0, 'rgba(249, 115, 22, 0.52)');
  haloGrad.addColorStop(0.6, 'rgba(185, 28, 28, 0.24)');
  haloGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = haloGrad;
  ctx.fillRect(0, 0, width, height);

  const drawTongue = (scaleX: number, topY: number, baseY: number, tipOffsetX: number, stops: Array<[number, string]>) => {
    const cx = width * 0.5;
    const hw = width * 0.42 * scaleX;
    const midY = (topY + baseY) * 0.52;
    const tipX = cx + tipOffsetX;

    const grad = ctx.createLinearGradient(cx, baseY, tipX, topY);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(cx - hw * 1.15, baseY - (baseY - midY) * 0.28, cx - hw * 0.85, midY + 2, tipX, topY);
    ctx.bezierCurveTo(cx + hw * 0.55, midY - 3, cx + hw * 1.12, baseY - (baseY - midY) * 0.34, cx, baseY);
    ctx.closePath();
    ctx.fill();
  };

  drawTongue(1.0, height * 0.04, height * 0.94, width * 0.06, [
    [0, 'rgba(185, 28, 28, 0.88)'],
    [0.42, 'rgba(234, 88, 12, 0.82)'],
    [0.82, 'rgba(249, 115, 22, 0.52)'],
    [1, 'rgba(220, 38, 38, 0)'],
  ]);
  drawTongue(0.68, height * 0.14, height * 0.90, -width * 0.04, [
    [0, 'rgba(249, 115, 22, 0.95)'],
    [0.5, 'rgba(253, 224, 71, 0.88)'],
    [1, 'rgba(249, 115, 22, 0)'],
  ]);
  drawTongue(0.38, height * 0.28, height * 0.86, width * 0.02, [
    [0, 'rgba(255, 252, 240, 0.98)'],
    [0.58, 'rgba(254, 240, 138, 0.92)'],
    [1, 'rgba(253, 224, 71, 0)'],
  ]);

  return c;
}

function createSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, inner);
    g.addColorStop(0.56, mid);
    g.addColorStop(1, 'rgba(24, 16, 15, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.50, size * 0.52, size * 0.44, 'rgba(42, 28, 25, 0.82)', 'rgba(28, 19, 18, 0.44)');
  drawLobe(size * 0.36, size * 0.42, size * 0.30, 'rgba(62, 40, 34, 0.60)', 'rgba(34, 22, 20, 0.28)');
  drawLobe(size * 0.64, size * 0.44, size * 0.28, 'rgba(54, 34, 30, 0.56)', 'rgba(28, 18, 17, 0.24)');
  return c;
}

function createEmberStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = Math.max(1, size * 0.48);

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.62);
  glow.addColorStop(0, 'rgba(255, 252, 240, 0.96)');
  glow.addColorStop(0.35, 'rgba(253, 224, 71, 0.72)');
  glow.addColorStop(0.75, 'rgba(249, 115, 22, 0.24)');
  glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 252, 240, 0.96)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r * 0.92 : r * 0.16;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function createMachConeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Oriented pointing right (+X)
  const tipX = width * 0.94;
  const cy = height * 0.5;
  const tailX = width * 0.08;

  const outerGrad = ctx.createLinearGradient(tailX, cy, tipX, cy);
  outerGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
  outerGrad.addColorStop(0.38, 'rgba(249, 115, 22, 0.42)');
  outerGrad.addColorStop(0.78, 'rgba(253, 224, 71, 0.86)');
  outerGrad.addColorStop(1, 'rgba(255, 252, 240, 0.96)');

  ctx.strokeStyle = outerGrad;
  ctx.lineWidth = height * 0.12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(tailX, height * 0.12);
  ctx.quadraticCurveTo(width * 0.56, height * 0.30, tipX, cy);
  ctx.quadraticCurveTo(width * 0.56, height * 0.70, tailX, height * 0.88);
  ctx.stroke();

  const innerGrad = ctx.createLinearGradient(tailX + 20, cy, tipX, cy);
  innerGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
  innerGrad.addColorStop(0.55, 'rgba(254, 240, 138, 0.68)');
  innerGrad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');

  ctx.strokeStyle = innerGrad;
  ctx.lineWidth = height * 0.045;
  ctx.beginPath();
  ctx.moveTo(tailX + width * 0.18, height * 0.24);
  ctx.quadraticCurveTo(width * 0.64, height * 0.36, tipX - 2, cy);
  ctx.quadraticCurveTo(width * 0.64, height * 0.64, tailX + width * 0.18, height * 0.76);
  ctx.stroke();

  return c;
}

// ---------------------------------------------------------------------------
// Sprite Draw Helpers
// ---------------------------------------------------------------------------
function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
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
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(angle);
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.9, w, h);
  ctx.restore();
}

function drawTiltedShockRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  rx: number,
  ry: number,
  tilt: number,
  lineWidth: number,
  alpha: number,
  isHotGold: boolean
): void {
  if (alpha <= 0.01 || rx <= 1) return;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(tilt);

  // Dark crimson contrast ring first (source-over)
  ctx.strokeStyle = `rgba(153, 27, 27, ${clamp01(alpha * 0.62)})`;
  ctx.lineWidth = Math.max(1.5, lineWidth * 2.1);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Additive inner bright ring
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = isHotGold
    ? `rgba(254, 240, 138, ${clamp01(alpha * 0.94)})`
    : `rgba(249, 115, 22, ${clamp01(alpha * 0.85)})`;
  ctx.lineWidth = Math.max(1, lineWidth);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export const FlareBlitzCanvas: React.FC<SkillCanvasProps> = ({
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

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake all 8 procedural sprites once per cast
    const fireGlowSprite = createFireGlowSprite(128);
    const crimsonGlowSprite = createCrimsonGlowSprite(128);
    const crimsonCloudSprite = createCrimsonCloudSprite(128);
    const flamePlumeSprite = createFlamePlumeSprite(128);
    const flameLickSprite = createFlameLickSprite(88, 132);
    const smokeSprite = createSmokeSprite(128);
    const emberStarSprite = createEmberStarSprite(64);
    const machConeSprite = createMachConeSprite(160, 128);

    // Build high-speed curved trajectory: origin -> cardRects -> target
    const targetCenter = getRectCenter(target);
    const cardCenters = cardRects.map(getRectCenter);

    // Sort card anchors roughly by distance from origin so the comet sweeps through them
    const orderedCards = [...cardCenters].sort(
      (a, b) =>
        Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y)
    );

    const pathPoints: Point[] = [{ x: origin.x, y: origin.y }];
    for (const c of orderedCards) {
      if (Math.hypot(c.x - pathPoints[pathPoints.length - 1].x, c.y - pathPoints[pathPoints.length - 1].y) > 24) {
        pathPoints.push(c);
      }
    }
    if (pathPoints.length === 1) {
      // Dramatic low-arc swoop when no intermediate cardRects exist
      const midX = (origin.x + targetCenter.x) * 0.5;
      const midY = (origin.y + targetCenter.y) * 0.5 - 64;
      pathPoints.push({ x: midX, y: midY });
    }
    pathPoints.push(targetCenter);

    const chargeEmbers: ChargeEmber[] = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.4,
      startDist: 64 + Math.random() * 58,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 2.2),
      pullSpeed: 0.72 + Math.random() * 0.25,
      size: 16 + Math.random() * 18,
      heightOffset: (Math.random() - 0.5) * 38,
      crimson: i % 3 === 0,
    }));

    const anchors = cardCenters.length > 0 ? cardCenters : [targetCenter];
    const grazedCards = new Set<number>();

    // Real stateful physics pools
    const embers: EmberParticle[] = [];
    const sparks: SparkParticle[] = [];
    const smokes: SmokePuff[] = [];
    const stars: SparkleStar[] = [];
    const plumes: TrailPlume[] = [];

    let lastChargeSmokeTs = -100;
    let lastTrailEmitTs = -100;
    let impactTriggered = false;
    let recoilEchoTriggered = false;
    let postSmokeTriggered = false;

    const spawnEmberVolley = (center: Point, count: number, minSpd: number, maxSpd: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = minSpd + Math.random() * (maxSpd - minSpd);
        embers.push({
          x: center.x + (Math.random() - 0.5) * 34,
          y: center.y + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (1.2 + Math.random() * 2.0),
          life: 0,
          maxLife: 480 + Math.random() * 440,
          size: 10 + Math.random() * 14,
          drag: 0.962,
          gravity: -0.055 - Math.random() * 0.04,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.008 + Math.random() * 0.009,
          swirlAmp: 0.08 + Math.random() * 0.1,
          crimson: i % 3 === 0,
          trail: [],
        });
      }
    };

    const spawnSparkShower = (center: Point, count: number, speedScale: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (5.5 + Math.random() * 11.5) * speedScale;
        sparks.push({
          x: center.x + (Math.random() - 0.5) * 18,
          y: center.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.4,
          life: 0,
          maxLife: 260 + Math.random() * 340,
          width: 1.4 + Math.random() * 2.0,
          drag: 0.935,
          gravity: 0.18 + Math.random() * 0.14,
          hot: i % 2 === 0,
          trail: [],
        });
      }
    };

    const spawnStarBurst = (center: Point, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 5.8;
        stars.push({
          x: center.x + (Math.random() - 0.5) * 44,
          y: center.y + (Math.random() - 0.5) * 34,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.0,
          life: 0,
          maxLife: 420 + Math.random() * 440,
          size: 16 + Math.random() * 22,
          phase: Math.random() * Math.PI * 2,
          rotation: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.012,
        });
      }
    };

    const spawnSmokeBillow = (center: Point, count: number, spread: number) => {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.4;
        const spd = 0.6 + Math.random() * 2.2;
        smokes.push({
          x: center.x + (Math.random() - 0.5) * spread,
          y: center.y + (Math.random() - 0.5) * (spread * 0.6),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.75,
          life: 0,
          maxLife: 580 + Math.random() * 520,
          size: 56 + Math.random() * 58,
          alpha: 0.34 + Math.random() * 0.24,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.0022,
        });
      }
    };

    const triggerImpact = () => {
      spawnEmberVolley(targetCenter, 58, 3.2, 10.5);
      spawnSparkShower(targetCenter, 42, 1.05);
      spawnStarBurst(targetCenter, 22);
      spawnSmokeBillow(targetCenter, 16, Math.max(90, target.width * 0.7));

      for (const a of anchors) {
        if (Math.hypot(a.x - targetCenter.x, a.y - targetCenter.y) > 40) {
          spawnEmberVolley(a, 10, 2.0, 5.8);
          spawnSparkShower(a, 8, 0.72);
        }
      }
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(40, Math.max(1, now - prevTime));
      prevTime = now;
      const step = dt / 16;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Compute dynamic recoil camera shake (strongest on impact 360-780ms + subtle echo)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 360 && elapsed <= 840) {
        const p = (elapsed - 360) / 480;
        const amp = 15 * Math.pow(1 - p, 1.85);
        shakeX = Math.sin(elapsed * 0.145) * amp + Math.cos(elapsed * 0.23) * (amp * 0.4);
        shakeY = Math.cos(elapsed * 0.175) * amp - Math.sin(elapsed * 0.11) * (amp * 0.35);
      } else if (elapsed >= 220 && elapsed < 360) {
        // High-speed rumble during rocket dash
        const amp = 3.2 * ((elapsed - 220) / 140);
        shakeX = Math.sin(elapsed * 0.19) * amp;
        shakeY = Math.cos(elapsed * 0.21) * amp;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // LIGHT UI Contrast Layer: Rich dark fiery dim (source-over)
      // ---------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 220) {
        dimAlpha = 0.20 * easeOutCubic(elapsed / 220);
      } else if (elapsed < 860) {
        dimAlpha = 0.20 + 0.24 * Math.sin(clamp01((elapsed - 220) / 640) * Math.PI);
      } else if (elapsed < 1260) {
        dimAlpha = 0.20 * (1 - (elapsed - 860) / 400);
      }
      if (dimAlpha > 0.004) {
        ctx.fillStyle = `rgba(26, 8, 6, ${dimAlpha.toFixed(3)})`;
        ctx.fillRect(-32, -32, w + 64, h + 64);
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster Blaze Cloak & Ignition Charge (0 - 340ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 340) {
        const chargeP = clamp01(elapsed / 240);
        const fadeOut = elapsed > 240 ? Math.max(0, 1 - (elapsed - 240) / 100) : 1;

        if (elapsed - lastChargeSmokeTs > 36 && elapsed < 260) {
          lastChargeSmokeTs = elapsed;
          smokes.push({
            x: origin.x + (Math.random() - 0.5) * 44,
            y: origin.y + 18 + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -1.6 - Math.random() * 1.4,
            life: 0,
            maxLife: 440 + Math.random() * 240,
            size: 40 + Math.random() * 28,
            alpha: 0.34,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.003,
          });
        }

        // Source-over crimson blaze aura backing for crisp light-UI silhouette
        const cloakSz = 92 + chargeP * 76;
        stampRotated(ctx, crimsonCloudSprite, origin.x, origin.y, cloakSz * 1.15, cloakSz * 1.15, elapsed * 0.004, 0.72 * fadeOut);
        stampRotated(ctx, flamePlumeSprite, origin.x, origin.y - 6, cloakSz * 0.92, cloakSz * 1.04, Math.sin(elapsed * 0.024) * 0.28, 0.85 * fadeOut);

        // Rising cloak flame tongues wrapping tightly around origin
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 7; i++) {
          const spread = (i - 3) * 0.28;
          const wobble = Math.sin(elapsed * 0.036 + i * 1.9) * 0.16;
          const lickH = (50 + chargeP * 58) * (i === 3 ? 1.25 : 0.82 + (i % 2) * 0.14);
          const ox = origin.x + (i - 3) * 11 * (0.6 + 0.4 * chargeP);
          const oy = origin.y + 16;
          stampFlameLick(ctx, flameLickSprite, ox, oy, lickH * 0.56, lickH, spread + wobble, (0.58 + chargeP * 0.42) * fadeOut);
        }

        // Bright core & swirling heat sparks
        const coreSz = 42 + chargeP * 44;
        ctx.globalAlpha = 0.92 * fadeOut;
        ctx.drawImage(fireGlowSprite, origin.x - coreSz * 0.5, origin.y - coreSz * 0.5, coreSz, coreSz);

        for (const orb of chargeEmbers) {
          const dist = Math.max(8, orb.startDist * (1 - chargeP * orb.pullSpeed));
          const ang = orb.angle + chargeP * orb.swirlSpeed;
          const ex = origin.x + Math.cos(ang) * dist;
          const ey = origin.y + Math.sin(ang) * dist * 0.68 + orb.heightOffset * (1 - chargeP * 0.6);
          const sz = orb.size * (0.55 + 0.45 * chargeP);
          ctx.globalAlpha = 0.9 * fadeOut;
          ctx.drawImage(orb.crimson ? crimsonGlowSprite : fireGlowSprite, ex - sz * 0.5, ey - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Draw Persistent Comet Wake Plumes (source-over first!)
      // ---------------------------------------------------------------------
      for (let i = plumes.length - 1; i >= 0; i--) {
        const pl = plumes[i];
        pl.life += dt;
        if (pl.life >= pl.maxLife) {
          plumes.splice(i, 1);
          continue;
        }
        pl.x += pl.vx * step;
        pl.y += pl.vy * step;
        pl.vy -= 0.045 * step;
        pl.vx *= 0.96;
        pl.rotation += pl.rotSpeed * dt;

        const p = pl.life / pl.maxLife;
        const alpha = (1 - p) * (p < 0.15 ? p / 0.15 : 1);
        const sz = pl.size * (0.85 + p * 0.85);
        stampRotated(
          ctx,
          pl.crimson ? crimsonCloudSprite : flamePlumeSprite,
          pl.x,
          pl.y,
          sz,
          sz,
          pl.rotation,
          alpha * (pl.crimson ? 0.68 : 0.80)
        );
      }

      // ---------------------------------------------------------------------
      // Angle 2: High-Speed Blazing Comet / Phoenix Charge (220 - 540ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 220 && elapsed <= 540) {
        const travelP = clamp01((elapsed - 220) / 170);
        const easedP = easeInOutQuad(travelP);
        const cometFade = elapsed > 400 ? Math.max(0, 1 - (elapsed - 400) / 140) : 1;

        const { pos: head, tangent } = sampleCatmullRom(pathPoints, easedP);
        const moveAngle = Math.atan2(tangent.y, tangent.x);

        // Emit roaring billowing wake plumes & lateral slipstream sparks
        if (elapsed - lastTrailEmitTs >= 14 && elapsed <= 430) {
          lastTrailEmitTs = elapsed;
          plumes.push({
            x: head.x - tangent.x * 16 + (Math.random() - 0.5) * 18,
            y: head.y - tangent.y * 16 + (Math.random() - 0.5) * 18,
            vx: -tangent.x * (0.6 + Math.random() * 1.2) + (Math.random() - 0.5) * 1.1,
            vy: -tangent.y * (0.6 + Math.random() * 1.2) - 0.5,
            life: 0,
            maxLife: 340 + Math.random() * 200,
            size: 62 + Math.random() * 34,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.004,
            crimson: true,
          });
          plumes.push({
            x: head.x - tangent.x * 8 + (Math.random() - 0.5) * 10,
            y: head.y - tangent.y * 8 + (Math.random() - 0.5) * 10,
            vx: -tangent.x * 0.9,
            vy: -tangent.y * 0.9 - 0.35,
            life: 0,
            maxLife: 260 + Math.random() * 150,
            size: 46 + Math.random() * 24,
            rotation: moveAngle + (Math.random() - 0.5) * 0.6,
            rotSpeed: (Math.random() - 0.5) * 0.006,
            crimson: false,
          });

          // Charcoal slipstream smoke
          if (Math.random() < 0.65) {
            smokes.push({
              x: head.x - tangent.x * 26 + (Math.random() - 0.5) * 24,
              y: head.y - tangent.y * 26 + (Math.random() - 0.5) * 24,
              vx: -tangent.x * 0.4 + (Math.random() - 0.5) * 0.8,
              vy: -0.9 - Math.random() * 0.8,
              life: 0,
              maxLife: 480 + Math.random() * 260,
              size: 48 + Math.random() * 36,
              alpha: 0.36,
              rotation: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.0025,
            });
          }

          // Slipstream sparks fanning backward
          const normalX = -tangent.y;
          const normalY = tangent.x;
          for (let s = 0; s < 2; s++) {
            const side = s === 0 ? 1 : -1;
            sparks.push({
              x: head.x - tangent.x * 12 + normalX * side * 12,
              y: head.y - tangent.y * 12 + normalY * side * 12,
              vx: -tangent.x * (3.5 + Math.random() * 4) + normalX * side * (2.2 + Math.random() * 2.5),
              vy: -tangent.y * (3.5 + Math.random() * 4) + normalY * side * (2.2 + Math.random() * 2.5),
              life: 0,
              maxLife: 190 + Math.random() * 140,
              width: 1.6 + Math.random() * 1.4,
              drag: 0.94,
              gravity: 0.08,
              hot: true,
              trail: [],
            });
          }
        }

        // Graze bursts on intermediate cardRects anchors
        for (let ci = 0; ci < cardCenters.length; ci++) {
          if (grazedCards.has(ci)) continue;
          if (Math.hypot(head.x - cardCenters[ci].x, head.y - cardCenters[ci].y) < 92) {
            grazedCards.add(ci);
            spawnSparkShower(cardCenters[ci], 10, 0.78);
            spawnEmberVolley(cardCenters[ci], 8, 2.2, 5.2);
          }
        }

        // Source-over dark crimson spearhead backing
        const headSz = 104 + Math.sin(elapsed * 0.065) * 10;
        stampRotated(ctx, crimsonCloudSprite, head.x, head.y, headSz * 1.12, headSz * 0.92, moveAngle, 0.78 * cometFade);

        // Additive blazing comet head + gold supersonic Mach shock cones
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(ctx, flamePlumeSprite, head.x - tangent.x * 14, head.y - tangent.y * 14, headSz * 1.08, headSz * 0.88, moveAngle, 0.92 * cometFade);

        // Twin staggered Mach cones bracketing the rocket spearhead
        stampRotated(ctx, machConeSprite, head.x + tangent.x * 14, head.y + tangent.y * 14, 152, 118, moveAngle, 0.95 * cometFade);
        stampRotated(ctx, machConeSprite, head.x - tangent.x * 26, head.y - tangent.y * 26, 178, 138, moveAngle, 0.62 * cometFade);

        // Streaming phoenix flame wings flanking the comet body
        for (const side of [-1, 1]) {
          stampFlameLick(
            ctx,
            flameLickSprite,
            head.x - tangent.x * 6,
            head.y - tangent.y * 6,
            42,
            88 + Math.sin(elapsed * 0.05 + side) * 12,
            moveAngle - Math.PI * 0.5 + side * 0.52,
            0.84 * cometFade
          );
        }

        ctx.globalAlpha = cometFade;
        ctx.drawImage(fireGlowSprite, head.x - headSz * 0.48, head.y - headSz * 0.48, headSz * 0.96, headSz * 0.96);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3: Massive Target Impact Dome & Climax (360 - 1180ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 360) {
        if (!impactTriggered) {
          impactTriggered = true;
          triggerImpact();
        }
        // Subtle Flare Blitz self-recoil ember echo at origin
        if (elapsed >= 520 && !recoilEchoTriggered) {
          recoilEchoTriggered = true;
          spawnEmberVolley(origin, 14, 1.8, 4.6);
          spawnSmokeBillow(origin, 6, 48);
        }
        if (elapsed >= 660 && !postSmokeTriggered) {
          postSmokeTriggered = true;
          spawnSmokeBillow(targetCenter, 12, Math.max(110, target.width * 0.9));
        }

        const impElapsed = elapsed - 360;

        // 3a. Incandescent radial stage flash (360 - 700ms)
        if (impElapsed <= 340) {
          const fp = impElapsed / 340;
          const flashAlpha = Math.sin(fp * Math.PI) * 0.34;
          const flashR = Math.max(200, Math.max(target.width, target.height) * 1.15);
          const fGrad = ctx.createRadialGradient(
            targetCenter.x,
            targetCenter.y,
            0,
            targetCenter.x,
            targetCenter.y,
            flashR
          );
          fGrad.addColorStop(0, `rgba(255, 252, 240, ${flashAlpha * 0.95})`);
          fGrad.addColorStop(0.28, `rgba(253, 224, 71, ${flashAlpha * 0.78})`);
          fGrad.addColorStop(0.62, `rgba(249, 115, 22, ${flashAlpha * 0.48})`);
          fGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = fGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // 3b. Explosive fireball dome (360 - 940ms)
        if (impElapsed <= 580) {
          const dp = impElapsed / 580;
          const grow = easeOutCubic(Math.min(1, dp * 1.8));
          const fade = dp > 0.38 ? Math.max(0, 1 - (dp - 0.38) / 0.62) : 1;
          const baseRad = Math.max(120, Math.min(260, Math.max(target.width, target.height) * 0.72));
          const domeSz = baseRad * (0.45 + 0.95 * grow);

          // Source-over dark crimson & fiery orange mass for strong light-UI contrast
          stampRotated(ctx, crimsonCloudSprite, targetCenter.x, targetCenter.y, domeSz * 1.28, domeSz * 1.12, impElapsed * 0.002, fade * 0.84);
          stampRotated(ctx, flamePlumeSprite, targetCenter.x, targetCenter.y - 8, domeSz * 1.06, domeSz * 0.98, -impElapsed * 0.003, fade * 0.92);

          // Additive core & radial fire tongues blasting out of the dome
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const lickCount = 10;
          for (let i = 0; i < lickCount; i++) {
            const ang = (i / lickCount) * Math.PI * 2 + impElapsed * 0.0022;
            const lh = domeSz * (0.46 + 0.16 * Math.sin(impElapsed * 0.03 + i * 1.7));
            stampFlameLick(
              ctx,
              flameLickSprite,
              targetCenter.x + Math.cos(ang) * domeSz * 0.18,
              targetCenter.y + Math.sin(ang) * domeSz * 0.18,
              lh * 0.56,
              lh,
              ang + Math.PI * 0.5,
              fade * 0.82
            );
          }

          ctx.globalAlpha = fade * 0.95;
          const coreSz = domeSz * 0.68;
          ctx.drawImage(fireGlowSprite, targetCenter.x - coreSz * 0.5, targetCenter.y - coreSz * 0.5, coreSz, coreSz);
          ctx.restore();
        }

        // 3c. Tilted elliptical shockwave rings (staggered gold & fiery orange)
        const maxRingR = Math.max(170, Math.max(target.width, target.height) * 0.95);
        if (impElapsed <= 440) {
          const rp = easeOutCubic(impElapsed / 440);
          drawTiltedShockRing(ctx, targetCenter, 28 + rp * maxRingR, 12 + rp * (maxRingR * 0.36), -0.18, 7 * (1 - rp) + 1.5, (1 - rp) * 0.92, true);
        }
        if (impElapsed >= 70 && impElapsed <= 560) {
          const rp2 = easeOutCubic((impElapsed - 70) / 490);
          drawTiltedShockRing(ctx, targetCenter, 22 + rp2 * (maxRingR * 1.24), 10 + rp2 * (maxRingR * 0.42), 0.14, 5.5 * (1 - rp2) + 1.2, (1 - rp2) * 0.78, false);
        }
        if (impElapsed >= 150 && impElapsed <= 640) {
          const rp3 = easeOutCubic((impElapsed - 150) / 490);
          drawTiltedShockRing(ctx, targetCenter, 18 + rp3 * (maxRingR * 0.88), 18 + rp3 * (maxRingR * 0.88), 0, 4 * (1 - rp3) + 1, (1 - rp3) * 0.58, true);
        }

        // 3d. Recoil flare ring at origin (signature self-recoil nod)
        if (elapsed >= 520 && elapsed <= 840) {
          const recP = easeOutCubic((elapsed - 520) / 320);
          drawTiltedShockRing(ctx, origin, 14 + recP * 68, 8 + recP * 30, -0.08, 3.2 * (1 - recP) + 0.8, (1 - recP) * 0.56, false);
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Billowing Charcoal Ash Smoke (source-over)
      // ---------------------------------------------------------------------
      for (let i = smokes.length - 1; i >= 0; i--) {
        const sm = smokes[i];
        sm.life += dt;
        if (sm.life >= sm.maxLife) {
          smokes.splice(i, 1);
          continue;
        }
        sm.x += sm.vx * step;
        sm.y += sm.vy * step;
        sm.vx *= 0.98;
        sm.vy *= 0.985;
        sm.rotation += sm.rotSpeed * dt;

        const p = sm.life / sm.maxLife;
        const alpha = Math.sin(p * Math.PI) * sm.alpha;
        const sz = sm.size * (0.82 + p * 0.92);
        stampRotated(ctx, smokeSprite, sm.x, sm.y, sz, sz, sm.rotation, alpha);
      }

      // ---------------------------------------------------------------------
      // Stateful Additive Particles: Embers, High-Speed Sparks & Stars
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // Embers with curved heat trails
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 7) e.trail.shift();

        e.vy += e.gravity * step;
        e.vx += Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp * step;
        e.vx *= e.drag;
        e.vy *= e.drag;
        e.x += e.vx * step;
        e.y += e.vy * step;

        const alpha = 1 - e.life / e.maxLife;
        if (e.trail.length >= 2) {
          ctx.strokeStyle = e.crimson
            ? `rgba(249, 115, 22, ${clamp01(alpha * 0.85)})`
            : `rgba(253, 224, 71, ${clamp01(alpha * 0.92)})`;
          ctx.lineWidth = Math.max(0.7, 2.1 * alpha);
          ctx.beginPath();
          ctx.moveTo(e.trail[0].x, e.trail[0].y);
          for (let j = 1; j < e.trail.length; j++) {
            ctx.lineTo(e.trail[j].x, e.trail[j].y);
          }
          ctx.lineTo(e.x, e.y);
          ctx.stroke();
        }

        const sz = e.size * (0.48 + 0.52 * alpha);
        ctx.globalAlpha = clamp01(alpha);
        ctx.drawImage(e.crimson ? crimsonGlowSprite : fireGlowSprite, e.x - sz * 0.5, e.y - sz * 0.5, sz, sz);
      }

      // High-velocity impact & slipstream sparks with ballistic trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 5) sp.trail.shift();

        sp.vy += sp.gravity * step;
        sp.vx *= sp.drag;
        sp.vy *= sp.drag;
        sp.x += sp.vx * step;
        sp.y += sp.vy * step;

        const alpha = 1 - sp.life / sp.maxLife;
        if (sp.trail.length >= 2) {
          ctx.strokeStyle = sp.hot
            ? `rgba(255, 250, 220, ${clamp01(alpha * 0.95)})`
            : `rgba(249, 115, 22, ${clamp01(alpha * 0.88)})`;
          ctx.lineWidth = Math.max(0.8, sp.width * alpha);
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let j = 1; j < sp.trail.length; j++) {
            ctx.lineTo(sp.trail[j].x, sp.trail[j].y);
          }
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }
      }

      // Flickering 4-point incandescent fire-stars
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.vy -= 0.028 * step;
        st.vx *= 0.965;
        st.vy *= 0.965;
        st.x += st.vx * step;
        st.y += st.vy * step;
        st.rotation += st.rotSpeed * dt;

        const lifeP = st.life / st.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.028 + st.phase);
        const alpha = Math.sin(lifeP * Math.PI) * twinkle;
        const sz = st.size * (0.72 + 0.36 * twinkle);
        stampRotated(ctx, emberStarSprite, st.x, st.y, sz, sz, st.rotation, alpha);
      }

      ctx.restore();
      ctx.restore(); // undo camera shake

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
      aria-hidden="true"
    />
  );
};

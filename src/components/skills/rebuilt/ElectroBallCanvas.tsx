import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface TaperedBolt {
  points: Point[];
  baseWidth: number;
  coreWidth: number;
  tint: 'gold' | 'amber' | 'violet';
  alphaMul: number;
}

interface ChargeOrb {
  angle: number;
  startDist: number;
  spiralSpeed: number;
  inwardRate: number;
  size: number;
  tint: 'gold' | 'amber';
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  tint: 'gold' | 'amber' | 'white';
  trail: Point[];
}

interface StarParticle {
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
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  growRate: number;
  alpha: number;
  rot: number;
  rotSpeed: number;
}

interface Afterimage {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  rot: number;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

function easeOutQuad(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u;
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function getTargetCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

function generateFractalBolt(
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
    disp *= 0.54;
  }
  return pts;
}

function strokePolylineChunk(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  startIdx: number,
  endIdx: number,
  width: number
) {
  if (endIdx <= startIdx) return;
  ctx.lineWidth = Math.max(0.4, width);
  ctx.beginPath();
  ctx.moveTo(points[startIdx].x, points[startIdx].y);
  for (let i = startIdx + 1; i <= endIdx; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Light-UI Dual-Layer Tapered Lightning Renderer (Contrast Sheath + Core)
// ---------------------------------------------------------------------------
function drawTaperedBolt(
  ctx: CanvasRenderingContext2D,
  bolt: TaperedBolt,
  globalAlpha: number
) {
  const { points, baseWidth, coreWidth, tint, alphaMul } = bolt;
  if (points.length < 2) return;
  const a = globalAlpha * alphaMul;
  if (a <= 0.01) return;

  const last = points.length - 1;
  const idx1 = Math.max(1, Math.floor(last * 0.34));
  const idx2 = Math.max(idx1, Math.floor(last * 0.7));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pass 1: Deep burnt-orange / indigo sheath in source-over for light UI contrast
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle =
    tint === 'violet'
      ? `rgba(49, 46, 129, ${0.42 * a})`
      : tint === 'amber'
        ? `rgba(180, 83, 9, ${0.5 * a})`
        : `rgba(146, 64, 14, ${0.46 * a})`;
  strokePolylineChunk(ctx, points, 0, idx1, baseWidth * 1.55);
  strokePolylineChunk(ctx, points, idx1, idx2, baseWidth * 1.15);
  strokePolylineChunk(ctx, points, idx2, last, baseWidth * 0.68);

  // Pass 2: Blazing additive electric arc core
  ctx.globalCompositeOperation = 'lighter';
  const outerColor =
    tint === 'gold'
      ? `rgba(255, 204, 0, ${0.52 * a})`
      : tint === 'amber'
        ? `rgba(255, 148, 0, ${0.5 * a})`
        : `rgba(129, 140, 248, ${0.48 * a})`;
  const midColor =
    tint === 'gold'
      ? `rgba(255, 242, 118, ${0.86 * a})`
      : tint === 'amber'
        ? `rgba(255, 224, 92, ${0.82 * a})`
        : `rgba(224, 231, 255, ${0.82 * a})`;
  const coreColor = `rgba(255, 255, 250, ${0.98 * a})`;

  const passes: Array<{ color: string; width: number }> = [
    { color: outerColor, width: baseWidth * 1.02 },
    { color: midColor, width: baseWidth * 0.56 },
    { color: coreColor, width: coreWidth },
  ];

  for (const pass of passes) {
    ctx.strokeStyle = pass.color;
    strokePolylineChunk(ctx, points, 0, idx1, pass.width);
    strokePolylineChunk(ctx, points, idx1, idx2, pass.width * 0.72);
    strokePolylineChunk(ctx, points, idx2, last, pass.width * 0.44);
  }

  ctx.restore();
}

function drawJaggedShockwaveRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number,
  tint: 'gold' | 'amber',
  phase: number
) {
  if (radius <= 2 || alpha <= 0.01) return;
  const segments = 36;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const jitter =
      i === segments
        ? 0
        : Math.sin(i * 6.7 + phase * 3.1) * 4.2 + Math.cos(i * 11.3 - phase * 2.4) * 2.6;
    const r = radius + jitter;
    const x = center.x + Math.cos(a) * r;
    const y = center.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  // Light UI dark amber outer pressure rim
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = `rgba(146, 64, 14, ${0.42 * alpha})`;
  ctx.lineWidth = 7.2;
  ctx.stroke();

  // Additive electric ring
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle =
    tint === 'gold'
      ? `rgba(255, 214, 48, ${0.72 * alpha})`
      : `rgba(251, 146, 60, ${0.68 * alpha})`;
  ctx.lineWidth = 4.0;
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 255, 235, ${0.92 * alpha})`;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (8 baked sprites — zero canvas blur filters)
// ---------------------------------------------------------------------------
function createRadialSprite(
  size: number,
  stops: Array<[number, string]>
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createElectricOrbSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  // Deep amber-indigo rim halo for crisp separation on light UI
  const outerHalo = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
  outerHalo.addColorStop(0, 'rgba(255, 255, 255, 1)');
  outerHalo.addColorStop(0.24, 'rgba(254, 240, 138, 0.96)');
  outerHalo.addColorStop(0.48, 'rgba(250, 204, 21, 0.88)');
  outerHalo.addColorStop(0.7, 'rgba(217, 119, 6, 0.56)');
  outerHalo.addColorStop(0.86, 'rgba(120, 53, 15, 0.22)');
  outerHalo.addColorStop(1, 'rgba(49, 46, 129, 0)');
  ctx.fillStyle = outerHalo;
  ctx.fillRect(0, 0, size, size);

  // Swirling plasma ribs inside the orb
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(255, 255, 240, 0.82)' : 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = size * 0.022;
    ctx.beginPath();
    ctx.arc(r * 0.14, 0, r * 0.42, -0.9, 1.1);
    ctx.stroke();
    ctx.restore();
  }

  // Dense core diamond highlight
  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.34);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  coreGrad.addColorStop(0.55, 'rgba(254, 249, 195, 0.92)');
  coreGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return c;
}

function createStarSparkSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  halo.addColorStop(0.28, 'rgba(254, 240, 138, 0.62)');
  halo.addColorStop(0.65, 'rgba(217, 119, 6, 0.18)');
  halo.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.09;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function createOzoneSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(71, 85, 105, 0.48)');
  grad.addColorStop(0.42, 'rgba(55, 48, 163, 0.24)');
  grad.addColorStop(0.76, 'rgba(100, 116, 139, 0.1)');
  grad.addColorStop(1, 'rgba(100, 116, 139, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createShockRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, r * 0.56, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.55, 'rgba(250, 204, 21, 0)');
  grad.addColorStop(0.72, 'rgba(255, 244, 163, 0.88)');
  grad.addColorStop(0.84, 'rgba(217, 119, 6, 0.58)');
  grad.addColorStop(0.94, 'rgba(120, 53, 15, 0.24)');
  grad.addColorStop(1, 'rgba(49, 46, 129, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const ElectroBallCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1440,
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
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // -----------------------------------------------------------------------
    // Bake 8 procedural offscreen sprites
    // -----------------------------------------------------------------------
    const indigoAuraSprite = createRadialSprite(160, [
      [0, 'rgba(49, 46, 129, 0.48)'],
      [0.42, 'rgba(67, 56, 202, 0.28)'],
      [0.72, 'rgba(146, 64, 14, 0.14)'],
      [1, 'rgba(49, 46, 129, 0)'],
    ]);
    const amberSheathSprite = createRadialSprite(128, [
      [0, 'rgba(245, 158, 11, 0.85)'],
      [0.35, 'rgba(217, 119, 6, 0.52)'],
      [0.7, 'rgba(146, 64, 14, 0.2)'],
      [1, 'rgba(146, 64, 14, 0)'],
    ]);
    const goldGlowSprite = createRadialSprite(128, [
      [0, 'rgba(255, 252, 205, 0.96)'],
      [0.28, 'rgba(250, 204, 21, 0.72)'],
      [0.65, 'rgba(245, 158, 11, 0.22)'],
      [1, 'rgba(245, 158, 11, 0)'],
    ]);
    const whiteCoreSprite = createRadialSprite(96, [
      [0, 'rgba(255, 255, 255, 1)'],
      [0.35, 'rgba(254, 249, 195, 0.88)'],
      [0.75, 'rgba(253, 224, 71, 0.22)'],
      [1, 'rgba(253, 224, 71, 0)'],
    ]);
    const electricOrbSprite = createElectricOrbSprite(160);
    const starSparkSprite = createStarSparkSprite(64);
    const ozoneSmokeSprite = createOzoneSmokeSprite(96);
    const shockRingSprite = createShockRingSprite(192);

    // -----------------------------------------------------------------------
    // Trajectory & Timing
    // -----------------------------------------------------------------------
    const impact = getTargetCenter(target);
    const chargeEndMs = 240;
    const flightStartMs = 215;
    const impactMs = 415;

    const dx = impact.x - origin.x;
    const dy = impact.y - origin.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Curved whip arc perpendicular loft
    const nx = -dy / dist;
    const ny = dx / dist;
    const arcLift = Math.min(180, Math.max(70, dist * 0.26));
    const liftSign = ny < 0 ? 1 : -1;
    const ctrlPt: Point = {
      x: (origin.x + impact.x) * 0.5 + nx * arcLift * liftSign,
      y: Math.min(h * 0.82, Math.max(48, (origin.y + impact.y) * 0.5 + ny * arcLift * liftSign - 38)),
    };

    const cardAnchors = cardRects.slice(0, 8).map(getTargetCenter);

    // -----------------------------------------------------------------------
    // Stateful Particle Physics Arrays
    // -----------------------------------------------------------------------
    const chargeOrbs: ChargeOrb[] = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + Math.random() * 0.4,
      startDist: 56 + Math.random() * 78,
      spiralSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.008 + Math.random() * 0.009),
      inwardRate: 0.92 + Math.random() * 0.35,
      size: 10 + Math.random() * 14,
      tint: i % 3 === 0 ? 'amber' : 'gold',
    }));

    const sparks: SparkParticle[] = [];
    const stars: StarParticle[] = [];
    const smokes: SmokePuff[] = [];
    const afterimages: Afterimage[] = [];

    let cachedBolts: TaperedBolt[] = [];
    let lastBoltRefresh = -999;
    let impactTriggered = false;
    let lastAfterimageTs = 0;

    const spawnSpark = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      maxLife: number,
      size: number,
      tint: 'gold' | 'amber' | 'white',
      drag = 0.94,
      gravity = 0.14
    ) => {
      sparks.push({
        x,
        y,
        vx,
        vy,
        drag,
        gravity,
        life: 0,
        maxLife,
        size,
        tint,
        trail: [{ x, y }],
      });
    };

    const spawnImpactBurst = () => {
      // 46 high-velocity spark streaks
      for (let i = 0; i < 46; i++) {
        const ang = (i / 46) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const speed = 4.2 + Math.random() * 14.5;
        spawnSpark(
          impact.x + (Math.random() - 0.5) * 18,
          impact.y + (Math.random() - 0.5) * 18,
          Math.cos(ang) * speed,
          Math.sin(ang) * speed - 1.2,
          280 + Math.random() * 480,
          2.2 + Math.random() * 2.8,
          i % 4 === 0 ? 'white' : i % 2 === 0 ? 'gold' : 'amber',
          0.935,
          0.16
        );
      }

      // 20 crisp 4-point anime star sparkles
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 2.4 + Math.random() * 8.2;
        stars.push({
          x: impact.x,
          y: impact.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          drag: 0.92,
          life: 0,
          maxLife: 320 + Math.random() * 420,
          size: 16 + Math.random() * 24,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // 14 rising ozone smoke puffs
      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 1.1 + Math.random() * 3.8;
        smokes.push({
          x: impact.x + (Math.random() - 0.5) * 28,
          y: impact.y + (Math.random() - 0.5) * 22,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.85,
          drag: 0.945,
          life: 0,
          maxLife: 540 + Math.random() * 460,
          size: 38 + Math.random() * 46,
          growRate: 0.08 + Math.random() * 0.09,
          alpha: 0.45 + Math.random() * 0.25,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.025,
        });
      }
    };

    const refreshImpactBolts = (elapsed: number) => {
      const bolts: TaperedBolt[] = [];
      const postT = clamp01((elapsed - impactMs) / (durationMs - impactMs));
      const energy = 1 - postT * 0.72;

      // 1. Primary radial detonation bolts shooting outward
      const radialCount = elapsed < 760 ? 10 : 6;
      for (let i = 0; i < radialCount; i++) {
        const ang = (i / radialCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const reach = (85 + Math.random() * 145) * (0.75 + postT * 0.45);
        const endPt: Point = {
          x: impact.x + Math.cos(ang) * reach,
          y: impact.y + Math.sin(ang) * reach,
        };
        bolts.push({
          points: generateFractalBolt(impact, endPt, 24, 4),
          baseWidth: 3.4 * energy + 1.0,
          coreWidth: 1.15 * energy + 0.4,
          tint: i % 3 === 0 ? 'amber' : 'gold',
          alphaMul: 0.92,
        });
      }

      // 2. Forked chain lightning leaping across cardRects
      for (let i = 0; i < cardAnchors.length; i++) {
        const anchor = cardAnchors[i];
        const source = i === 0 ? impact : Math.random() > 0.38 ? impact : cardAnchors[i - 1];
        const segDist = Math.hypot(anchor.x - source.x, anchor.y - source.y);
        if (segDist < 12) continue;
        bolts.push({
          points: generateFractalBolt(
            source,
            anchor,
            Math.min(34, Math.max(12, segDist * 0.14)),
            4
          ),
          baseWidth: 3.2,
          coreWidth: 1.05,
          tint: i % 2 === 0 ? 'gold' : 'amber',
          alphaMul: 0.95,
        });

        // Card-surface crackling arcs
        const r = cardRects[i];
        if (r && elapsed < 1080) {
          for (let k = 0; k < 2; k++) {
            const p0: Point = {
              x: r.x + r.width * (0.08 + Math.random() * 0.32),
              y: r.y + r.height * (0.16 + Math.random() * 0.68),
            };
            const p1: Point = {
              x: r.x + r.width * (0.58 + Math.random() * 0.34),
              y: r.y + r.height * (0.14 + Math.random() * 0.72),
            };
            bolts.push({
              points: generateFractalBolt(p0, p1, 10, 3),
              baseWidth: 2.3,
              coreWidth: 0.75,
              tint: (i + k) % 2 === 0 ? 'amber' : 'gold',
              alphaMul: 0.85,
            });
          }
        }
      }

      // 3. Outer violet-gold high-voltage arcs for dramatic climax framing
      if (elapsed < 760) {
        for (let v = 0; v < 4; v++) {
          const ang = (v / 4) * Math.PI * 2 + elapsed * 0.01;
          const p0: Point = {
            x: impact.x + Math.cos(ang) * 28,
            y: impact.y + Math.sin(ang) * 28,
          };
          const p1: Point = {
            x: impact.x + Math.cos(ang + 0.25) * (150 + Math.random() * 110),
            y: impact.y + Math.sin(ang + 0.25) * (120 + Math.random() * 90),
          };
          bolts.push({
            points: generateFractalBolt(p0, p1, 22, 4),
            baseWidth: 2.6,
            coreWidth: 0.85,
            tint: 'violet',
            alphaMul: 0.72,
          });
        }
      }

      cachedBolts = bolts;
    };

    const drawSpinningElectroBall = (
      x: number,
      y: number,
      radius: number,
      angle: number,
      alpha: number,
      crackleStrength: number
    ) => {
      if (radius <= 1 || alpha <= 0.01) return;

      // 1. Light-UI contrast backing (source-over deep indigo + burnt amber)
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.7 * alpha;
      const auraSize = radius * 3.8;
      ctx.drawImage(
        indigoAuraSprite,
        x - auraSize * 0.5,
        y - auraSize * 0.5,
        auraSize,
        auraSize
      );
      const sheathSize = radius * 2.95;
      ctx.globalAlpha = 0.65 * alpha;
      ctx.drawImage(
        amberSheathSprite,
        x - sheathSize * 0.5,
        y - sheathSize * 0.5,
        sheathSize,
        sheathSize
      );

      // 2. Spinning pre-baked Electro Ball body
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.96 * alpha;
      const orbSize = radius * 2.35;
      ctx.drawImage(
        electricOrbSprite,
        -orbSize * 0.5,
        -orbSize * 0.5,
        orbSize,
        orbSize
      );

      // 3. Orbiting tilted plasma rings
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.rotate(i * 1.15 - angle * 1.65);
        ctx.scale(1, 0.42);
        ctx.strokeStyle =
          i === 0
            ? `rgba(254, 240, 138, ${0.82 * alpha})`
            : `rgba(251, 191, 36, ${0.72 * alpha})`;
        ctx.lineWidth = Math.max(1.2, radius * 0.14);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. White-hot incandescent center
      const coreSize = radius * 1.45;
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        whiteCoreSprite,
        -coreSize * 0.5,
        -coreSize * 0.5,
        coreSize,
        coreSize
      );
      ctx.restore();

      // 5. Orbiting fractal lightning arcs wrapping the sphere
      if (crackleStrength > 0.05) {
        const arcCount = 4;
        for (let i = 0; i < arcCount; i++) {
          const a0 = angle * 1.4 + (i / arcCount) * Math.PI * 2;
          const a1 = a0 + 0.95 + Math.random() * 0.55;
          const r0 = radius * (0.9 + Math.random() * 0.35);
          const r1 = radius * (1.1 + Math.random() * 0.48);
          const p0: Point = { x: x + Math.cos(a0) * r0, y: y + Math.sin(a0) * r0 };
          const p1: Point = { x: x + Math.cos(a1) * r1, y: y + Math.sin(a1) * r1 };
          drawTaperedBolt(
            ctx,
            {
              points: generateFractalBolt(p0, p1, radius * 0.36, 3),
              baseWidth: 2.3 * crackleStrength + 0.8,
              coreWidth: 0.75 * crackleStrength + 0.3,
              tint: i % 2 === 0 ? 'gold' : 'amber',
              alphaMul: alpha * crackleStrength,
            },
            1
          );
        }
      }
    };

    const startTs = performance.now();
    let prevTs = startTs;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTs);
      const dt = Math.min(34, Math.max(1, now - prevTs));
      const dtScale = dt / 16.6667;
      prevTs = now;

      ctx.clearRect(0, 0, w, h);

      // Camera shake during impact climax (415ms - 740ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= impactMs && elapsed < impactMs + 320) {
        const sp = 1 - (elapsed - impactMs) / 320;
        const mag = 11.5 * sp * sp;
        shakeX = (Math.random() - 0.5) * 2 * mag;
        shakeY = (Math.random() - 0.5) * 2 * mag;
      }

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.translate(shakeX, shakeY);
      }

      // ---------------------------------------------------------------------
      // Phase 1: Caster / Tail Electric Orb Charge (0 - 240ms)
      // ---------------------------------------------------------------------
      if (elapsed < chargeEndMs + 40) {
        const cp = clamp01(elapsed / chargeEndMs);
        const eased = easeOutCubic(cp);
        const fadeOut = elapsed > chargeEndMs ? clamp01(1 - (elapsed - chargeEndMs) / 40) : 1;

        // Swell + brief anticipation squash just before launch
        const squash = cp > 0.82 ? 1 + Math.sin(((cp - 0.82) / 0.18) * Math.PI) * 0.22 : 1;
        const chargeRadius = (10 + eased * 28) * squash;

        // Inward spiraling energy orbs
        ctx.save();
        for (const orb of chargeOrbs) {
          const distNow = Math.max(4, orb.startDist * (1 - cp * orb.inwardRate));
          const angNow = orb.angle + elapsed * orb.spiralSpeed;
          const ox = origin.x + Math.cos(angNow) * distNow;
          const oy = origin.y + Math.sin(angNow) * distNow;
          const sz = orb.size * (0.65 + (1 - cp) * 0.55);

          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.42 * fadeOut;
          ctx.drawImage(amberSheathSprite, ox - sz * 0.7, oy - sz * 0.7, sz * 1.4, sz * 1.4);

          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.9 * fadeOut;
          ctx.drawImage(
            orb.tint === 'gold' ? goldGlowSprite : amberSheathSprite,
            ox - sz * 0.5,
            oy - sz * 0.5,
            sz,
            sz
          );
        }
        ctx.restore();

        drawSpinningElectroBall(
          origin.x,
          origin.y,
          chargeRadius,
          elapsed * 0.016,
          fadeOut,
          0.45 + cp * 0.6
        );
      }

      // ---------------------------------------------------------------------
      // Phase 2: Whip-Fast Curved Trajectory & Slipstream (215 - 415ms)
      // ---------------------------------------------------------------------
      if (elapsed >= flightStartMs && elapsed <= impactMs + 24) {
        const fpRaw = clamp01((elapsed - flightStartMs) / (impactMs - flightStartMs));
        const fp = easeInCubic(fpRaw * 0.35) * 0.2 + fpRaw * 0.8;
        const pos = evalQuadBezier(origin, ctrlPt, impact, Math.min(1, fp));

        // Spawn decaying afterimage sphere along flight curve
        if (elapsed - lastAfterimageTs >= 18) {
          lastAfterimageTs = elapsed;
          afterimages.push({
            x: pos.x,
            y: pos.y,
            radius: 30 + fpRaw * 8,
            life: 0,
            maxLife: 190,
            rot: elapsed * 0.02,
          });
        }

        // Emit trailing tangential sparks during flight
        if (elapsed <= impactMs) {
          const prevPos = evalQuadBezier(origin, ctrlPt, impact, Math.max(0, fp - 0.04));
          const vxBack = (prevPos.x - pos.x) * 0.45;
          const vyBack = (prevPos.y - pos.y) * 0.45;
          for (let s = 0; s < 3; s++) {
            spawnSpark(
              pos.x + (Math.random() - 0.5) * 18,
              pos.y + (Math.random() - 0.5) * 18,
              vxBack + (Math.random() - 0.5) * 5.2,
              vyBack + (Math.random() - 0.5) * 5.2,
              180 + Math.random() * 210,
              1.9 + Math.random() * 2.1,
              s === 0 ? 'white' : 'gold',
              0.92,
              0.08
            );
          }
        }

        // Curved slipstream wake ribbon (contrast source-over + additive core)
        const ribbonSteps = 18;
        const tailStart = Math.max(0, fp - 0.62);
        const ribbonPts: Point[] = [];
        for (let i = 0; i <= ribbonSteps; i++) {
          const t = tailStart + ((fp - tailStart) * i) / ribbonSteps;
          ribbonPts.push(evalQuadBezier(origin, ctrlPt, impact, Math.min(1, t)));
        }

        if (ribbonPts.length > 1) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = `rgba(146, 64, 14, ${0.38 * (1 - fpRaw * 0.2)})`;
          strokePolylineChunk(ctx, ribbonPts, 0, ribbonPts.length - 1, 22);
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.58})`;
          strokePolylineChunk(ctx, ribbonPts, 0, ribbonPts.length - 1, 12);
          ctx.strokeStyle = `rgba(255, 255, 232, ${0.9})`;
          strokePolylineChunk(
            ctx,
            ribbonPts,
            Math.floor(ribbonPts.length * 0.35),
            ribbonPts.length - 1,
            4.5
          );
          ctx.restore();

          // Forked amber plasma bolts trailing behind the moving orb
          const trailBoltStart = ribbonPts[Math.max(0, ribbonPts.length - 10)];
          const trailBoltEnd = ribbonPts[ribbonPts.length - 1];
          drawTaperedBolt(
            ctx,
            {
              points: generateFractalBolt(trailBoltStart, trailBoltEnd, 18, 4),
              baseWidth: 3.1,
              coreWidth: 1.0,
              tint: 'amber',
              alphaMul: 0.92,
            },
            1
          );
        }

        // Active flying Electro Ball head
        if (elapsed <= impactMs + 10) {
          drawSpinningElectroBall(
            pos.x,
            pos.y,
            34 + fpRaw * 7,
            elapsed * 0.028,
            1,
            1.0
          );
        }
      }

      // Render fading afterimage spheres
      for (let i = afterimages.length - 1; i >= 0; i--) {
        const img = afterimages[i];
        img.life += dt;
        if (img.life >= img.maxLife) {
          afterimages.splice(i, 1);
          continue;
        }
        const a = 1 - img.life / img.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.24 * a;
        const sz = img.radius * (1.8 + (1 - a) * 0.5);
        ctx.drawImage(amberSheathSprite, img.x - sz * 0.5, img.y - sz * 0.5, sz, sz);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.38 * a;
        ctx.drawImage(goldGlowSprite, img.x - sz * 0.42, img.y - sz * 0.42, sz * 0.84, sz * 0.84);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Target Impact / Climax Detonation (415 - 1440ms)
      // ---------------------------------------------------------------------
      if (elapsed >= impactMs) {
        if (!impactTriggered) {
          impactTriggered = true;
          spawnImpactBurst();
        }

        const impElapsed = elapsed - impactMs;
        const impFade = clamp01(1 - impElapsed / (durationMs - impactMs));

        // 3a. Ambient hit-flash vignette (415 - 635ms)
        if (impElapsed < 220) {
          const fp = impElapsed / 220;
          const ambAlpha = Math.sin(fp * Math.PI) * 0.24;
          const ambR = Math.max(220, Math.max(w, h) * 0.85);
          const ambGrad = ctx.createRadialGradient(
            impact.x,
            impact.y,
            0,
            impact.x,
            impact.y,
            ambR
          );
          ambGrad.addColorStop(0, `rgba(255, 245, 160, ${ambAlpha * 1.4})`);
          ambGrad.addColorStop(0.32, `rgba(250, 204, 21, ${ambAlpha * 0.85})`);
          ambGrad.addColorStop(0.7, `rgba(49, 46, 129, ${ambAlpha * 0.42})`);
          ambGrad.addColorStop(1, 'rgba(49, 46, 129, 0)');
          ctx.fillStyle = ambGrad;
          ctx.fillRect(0, 0, w, h);
        }

        // 3b. Contrast backing halo behind impact core (light UI)
        if (impElapsed < 620) {
          const coreP = impElapsed / 620;
          const coreFade = Math.pow(1 - coreP, 1.35);
          const backSize = 180 + easeOutCubic(coreP) * 190;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.56 * coreFade;
          ctx.drawImage(
            indigoAuraSprite,
            impact.x - backSize * 0.5,
            impact.y - backSize * 0.5,
            backSize,
            backSize
          );
          ctx.globalCompositeOperation = 'lighter';
          const flashSize = 160 + easeOutQuad(coreP) * 140;
          ctx.globalAlpha = 0.92 * coreFade;
          ctx.drawImage(
            goldGlowSprite,
            impact.x - flashSize * 0.5,
            impact.y - flashSize * 0.5,
            flashSize,
            flashSize
          );
          if (impElapsed < 190) {
            const wc = 1 - impElapsed / 190;
            const wSize = 120 + (1 - wc) * 130;
            ctx.globalAlpha = wc;
            ctx.drawImage(
              whiteCoreSprite,
              impact.x - wSize * 0.5,
              impact.y - wSize * 0.5,
              wSize,
              wSize
            );
          }
          ctx.restore();
        }

        // 3c. Expanding shockwave rings (sprite + jagged fractal rings)
        if (impElapsed < 520) {
          const rp = easeOutCubic(impElapsed / 520);
          const ra = 1 - impElapsed / 520;
          const ringSize = 90 + rp * 340;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.72 * ra;
          ctx.drawImage(
            shockRingSprite,
            impact.x - ringSize * 0.5,
            impact.y - ringSize * 0.5,
            ringSize,
            ringSize
          );
          ctx.restore();

          drawJaggedShockwaveRing(
            ctx,
            impact,
            28 + rp * 168,
            ra * 0.92,
            'gold',
            elapsed * 0.014
          );
          if (impElapsed > 70) {
            const rp2 = easeOutCubic((impElapsed - 70) / 450);
            const ra2 = clamp01(1 - (impElapsed - 70) / 450);
            drawJaggedShockwaveRing(
              ctx,
              impact,
              22 + rp2 * 132,
              ra2 * 0.85,
              'amber',
              -elapsed * 0.018
            );
          }
        }

        // 3d. Rising ozone smoke puffs (behind additive lightning)
        for (let i = smokes.length - 1; i >= 0; i--) {
          const puff = smokes[i];
          puff.life += dt;
          if (puff.life >= puff.maxLife) {
            smokes.splice(i, 1);
            continue;
          }
          puff.vx *= Math.pow(puff.drag, dtScale);
          puff.vy *= Math.pow(puff.drag, dtScale);
          puff.x += puff.vx * dtScale;
          puff.y += puff.vy * dtScale;
          puff.size += puff.growRate * dt;
          puff.rot += puff.rotSpeed * dtScale;

          const p = puff.life / puff.maxLife;
          const a = Math.sin(p * Math.PI) * puff.alpha * impFade;
          ctx.save();
          ctx.translate(puff.x, puff.y);
          ctx.rotate(puff.rot);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = a;
          ctx.drawImage(
            ozoneSmokeSprite,
            -puff.size * 0.5,
            -puff.size * 0.5,
            puff.size,
            puff.size
          );
          ctx.restore();
        }

        // 3e. Cached forked chain lightning (refreshed ~every 48ms for anime flicker)
        if (elapsed - lastBoltRefresh >= 48) {
          lastBoltRefresh = elapsed;
          refreshImpactBolts(elapsed);
        }
        for (const bolt of cachedBolts) {
          drawTaperedBolt(ctx, bolt, impFade);
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Spark Streaks (active during flight + impact)
      // ---------------------------------------------------------------------
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(sp.drag, dtScale);
        sp.vy = sp.vy * Math.pow(sp.drag, dtScale) + sp.gravity * dtScale;
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 6) sp.trail.shift();

        const a = 1 - sp.life / sp.maxLife;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Contrast sheath behind bright spark
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = `rgba(146, 64, 14, ${0.46 * a})`;
        ctx.lineWidth = sp.size * 1.9;
        strokePolylineChunk(ctx, sp.trail, 0, sp.trail.length - 1, sp.size * 1.9);

        // Bright additive core streak
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle =
          sp.tint === 'white'
            ? `rgba(255, 255, 250, ${0.98 * a})`
            : sp.tint === 'gold'
              ? `rgba(254, 240, 138, ${0.95 * a})`
              : `rgba(251, 146, 60, ${0.9 * a})`;
        strokePolylineChunk(ctx, sp.trail, 0, sp.trail.length - 1, sp.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful 4-Point Anime Star Sparkles
      // ---------------------------------------------------------------------
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.vx *= Math.pow(st.drag, dtScale);
        st.vy *= Math.pow(st.drag, dtScale);
        st.x += st.vx * dtScale;
        st.y += st.vy * dtScale;
        st.rot += st.rotSpeed * dtScale;

        const p = st.life / st.maxLife;
        const twinkle = 0.72 + Math.sin(elapsed * 0.03 + st.phase) * 0.28;
        const a = Math.pow(1 - p, 1.2) * twinkle;
        const sz = st.size * (0.65 + (1 - p) * 0.55);

        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.rotate(st.rot);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        ctx.drawImage(starSparkSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      ctx.restore();

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, w, h);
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

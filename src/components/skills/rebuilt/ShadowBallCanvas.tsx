import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeWisp {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  dark: boolean;
  phase: number;
}

interface InkSplatterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  trail: Point[];
  isCore: boolean;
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
  rotation: number;
  rotSpeed: number;
  alpha: number;
  trail: Point[];
}

interface SpectralEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  rotation: number;
  rotSpeed: number;
  magenta: boolean;
  trail: Point[];
}

interface AfterimageNode {
  x: number;
  y: number;
  radius: number;
  angle: number;
  life: number;
  maxLife: number;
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

function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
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

function buildFractalBolt(
  a: Point,
  b: Point,
  jitter: number,
  segments: number,
  seed: number
): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const env = Math.sin(t * Math.PI);
    const wave =
      Math.sin(t * 17.3 + seed * 3.17) * 0.55 +
      Math.cos(t * 31.7 - seed * 2.13) * 0.45;
    const offset = wave * jitter * env;
    pts.push({
      x: a.x + dx * t + nx * offset,
      y: a.y + dy * t + ny * offset,
    });
  }
  return pts;
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  color: string,
  width: number,
  alpha = 1
) {
  if (pts.length < 2 || alpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWarpedRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  amp: number,
  lobes: number,
  phase: number,
  steps = 48
) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const warp =
      1 +
      Math.sin(a * lobes + phase) * amp +
      Math.cos(a * (lobes + 3) - phase * 1.4) * (amp * 0.35);
    const x = cx + Math.cos(a) * rx * warp;
    const y = cy + Math.sin(a) * ry * warp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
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
  if (alpha <= 0.004 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 7 Procedural Offscreen Sprites (Light-UI High Contrast, Pure Canvas 2D)
// ---------------------------------------------------------------------------

/** 1. Pitch-black opaque void orb with deep indigo/violet inner shell */
function createObsidianCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;

  // Outer opaque dark violet halo for strong edge readability on light backgrounds
  const outer = ctx.createRadialGradient(r, r, r * 0.32, r, r, r);
  outer.addColorStop(0, 'rgba(9, 4, 18, 1)');
  outer.addColorStop(0.56, 'rgba(20, 8, 42, 0.98)');
  outer.addColorStop(0.76, 'rgba(67, 20, 122, 0.86)');
  outer.addColorStop(0.90, 'rgba(109, 40, 217, 0.42)');
  outer.addColorStop(1, 'rgba(76, 29, 149, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Inner abyssal ink core
  const coreR = Math.max(1, r * 0.62);
  const core = ctx.createRadialGradient(r * 0.92, r * 0.88, 0, r, r, coreR);
  core.addColorStop(0, 'rgba(2, 1, 6, 1)');
  core.addColorStop(0.72, 'rgba(11, 4, 24, 1)');
  core.addColorStop(0.93, 'rgba(46, 16, 101, 0.96)');
  core.addColorStop(1, 'rgba(126, 34, 206, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(r, r, coreR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle crescent rim highlight (glossy liquid shadow feel from Let's Go)
  ctx.save();
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
  ctx.lineWidth = Math.max(2, size * 0.032);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(r, r, r * 0.56, -Math.PI * 0.78, -Math.PI * 0.24);
  ctx.stroke();
  ctx.restore();

  return c;
}

/** 2. Rotating swirling violet-indigo energy shell */
function createVoidShellSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;

  ctx.translate(r, r);
  const arms = 4;
  for (let i = 0; i < arms; i++) {
    const baseA = (i / arms) * Math.PI * 2;
    ctx.save();
    ctx.rotate(baseA);

    // Opaque deep-purple curved ribbon
    const g = ctx.createLinearGradient(r * 0.2, -r * 0.4, r * 0.78, r * 0.5);
    g.addColorStop(0, 'rgba(30, 10, 60, 0)');
    g.addColorStop(0.28, 'rgba(59, 7, 100, 0.90)');
    g.addColorStop(0.62, 'rgba(126, 34, 206, 0.85)');
    g.addColorStop(0.85, 'rgba(192, 132, 252, 0.72)');
    g.addColorStop(1, 'rgba(192, 132, 252, 0)');

    ctx.strokeStyle = g;
    ctx.lineWidth = size * (i % 2 === 0 ? 0.085 : 0.058);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r * (i % 2 === 0 ? 0.72 : 0.58), -0.45, 1.15);
    ctx.stroke();

    // Inner bright magenta whip edge
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.65)';
    ctx.lineWidth = size * 0.022;
    ctx.beginPath();
    ctx.arc(0, 0, r * (i % 2 === 0 ? 0.74 : 0.6), -0.1, 0.82);
    ctx.stroke();

    ctx.restore();
  }
  return c;
}

/** 3. Billowing dark violet-charcoal smoke puff */
function createDarkSmokeSprite(size: number): HTMLCanvasElement {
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
    mid: string
  ) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, inner);
    g.addColorStop(0.54, mid);
    g.addColorStop(1, 'rgba(23, 10, 40, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.50, size * 0.54, size * 0.45, 'rgba(18, 7, 34, 0.90)', 'rgba(46, 16, 101, 0.62)');
  stampLobe(size * 0.34, size * 0.44, size * 0.30, 'rgba(30, 12, 58, 0.82)', 'rgba(76, 29, 149, 0.44)');
  stampLobe(size * 0.66, size * 0.42, size * 0.28, 'rgba(24, 9, 46, 0.84)', 'rgba(88, 28, 135, 0.42)');
  stampLobe(size * 0.49, size * 0.30, size * 0.26, 'rgba(59, 7, 100, 0.70)', 'rgba(107, 33, 168, 0.28)');
  return c;
}

/** 4. Organic dark ink splatter & shadow tentacle blob */
function createInkSplatterSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;

  // Main jagged dark ink body
  ctx.save();
  ctx.translate(r, r);
  const spikes = 9;
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const wobble = Math.sin(i * 2.7 + 0.8) * 0.16;
    const rad = r * (isOuter ? 0.66 + wobble : 0.34 + wobble * 0.5);
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r * 0.85);
  grad.addColorStop(0, 'rgba(6, 2, 14, 1)');
  grad.addColorStop(0.58, 'rgba(28, 9, 54, 0.96)');
  grad.addColorStop(0.88, 'rgba(88, 28, 135, 0.78)');
  grad.addColorStop(1, 'rgba(107, 33, 168, 0)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Satellite droplets
  const drops = [
    { a: 0.4, d: 0.78, s: 0.09 },
    { a: 1.9, d: 0.82, s: 0.075 },
    { a: 3.3, d: 0.76, s: 0.1 },
    { a: 4.8, d: 0.8, s: 0.07 },
  ];
  for (const d of drops) {
    ctx.beginPath();
    ctx.arc(Math.cos(d.a) * r * d.d, Math.sin(d.a) * r * d.d, r * d.s, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 7, 42, 0.92)';
    ctx.fill();
  }
  ctx.restore();
  return c;
}

/** 5. Electric violet radial glow (for 'lighter' pass) */
function createVioletGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(245, 208, 254, 0.95)');
  grad.addColorStop(0.22, 'rgba(192, 132, 252, 0.80)');
  grad.addColorStop(0.52, 'rgba(126, 34, 206, 0.44)');
  grad.addColorStop(0.82, 'rgba(76, 29, 149, 0.16)');
  grad.addColorStop(1, 'rgba(59, 7, 100, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 6. Bright magenta-white starburst spark */
function createMagentaSparkSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;

  // Soft outer halo
  const halo = ctx.createRadialGradient(r, r, 0, r, r, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.22, 'rgba(240, 171, 252, 0.86)');
  halo.addColorStop(0.55, 'rgba(217, 70, 239, 0.36)');
  halo.addColorStop(1, 'rgba(162, 28, 175, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // 4-point sharp diamond flare
  ctx.save();
  ctx.translate(r, r);
  ctx.fillStyle = 'rgba(255, 245, 255, 0.95)';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.92);
  ctx.quadraticCurveTo(r * 0.08, -r * 0.08, r * 0.92, 0);
  ctx.quadraticCurveTo(r * 0.08, r * 0.08, 0, r * 0.92);
  ctx.quadraticCurveTo(-r * 0.08, r * 0.08, -r * 0.92, 0);
  ctx.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return c;
}

/** 7. Drifting ghostly ember wisp (Chandelure / Gengar spectral flame) */
function createSpectralEmberSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = width * 0.5;
  const baseY = height * 0.82;
  const topY = height * 0.08;

  const grad = ctx.createLinearGradient(cx, baseY, cx, topY);
  grad.addColorStop(0, 'rgba(24, 9, 46, 0.96)');
  grad.addColorStop(0.32, 'rgba(107, 33, 168, 0.92)');
  grad.addColorStop(0.68, 'rgba(192, 132, 252, 0.86)');
  grad.addColorStop(1, 'rgba(250, 232, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.bezierCurveTo(
    cx - width * 0.44,
    height * 0.62,
    cx - width * 0.28,
    height * 0.34,
    cx + width * 0.06,
    topY
  );
  ctx.bezierCurveTo(
    cx + width * 0.28,
    height * 0.34,
    cx + width * 0.44,
    height * 0.62,
    cx,
    baseY
  );
  ctx.closePath();
  ctx.fill();

  // Bright inner ghost-flame core
  const inner = ctx.createRadialGradient(cx, height * 0.62, 0, cx, height * 0.62, width * 0.24);
  inner.addColorStop(0, 'rgba(253, 244, 255, 0.95)');
  inner.addColorStop(0.55, 'rgba(232, 121, 249, 0.72)');
  inner.addColorStop(1, 'rgba(147, 51, 234, 0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(cx, height * 0.62, width * 0.24, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const ShadowBallCanvas: React.FC<SkillCanvasProps> = ({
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-render offscreen sprites
    const obsidianCoreSprite = createObsidianCoreSprite(160);
    const voidShellSprite = createVoidShellSprite(192);
    const darkSmokeSprite = createDarkSmokeSprite(144);
    const inkSplatterSprite = createInkSplatterSprite(112);
    const violetGlowSprite = createVioletGlowSprite(160);
    const magentaSparkSprite = createMagentaSparkSprite(96);
    const spectralEmberSprite = createSpectralEmberSprite(64, 96);

    // Anchor geometry
    const primaryImpact = getTargetCenter(target);
    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;

    const muzzle: Point = {
      x: origin.x + ux * 16,
      y: origin.y + uy * 16,
    };

    // Slight eerie arcing curve for the trajectory
    const arcDir = dy >= 0 ? -1 : 1;
    const arcOffset = Math.min(82, Math.max(28, dist * 0.14)) * arcDir;
    const curveCtrl: Point = {
      x: (muzzle.x + primaryImpact.x) * 0.5 + px * arcOffset,
      y: (muzzle.y + primaryImpact.y) * 0.5 + py * arcOffset,
    };

    // Secondary card anchors near target for splash tendrils
    const secondaryAnchors: Point[] = cardRects
      .map((r) => getTargetCenter(r))
      .filter((pt) => Math.hypot(pt.x - primaryImpact.x, pt.y - primaryImpact.y) > 24)
      .sort(
        (a, b) =>
          Math.hypot(a.x - primaryImpact.x, a.y - primaryImpact.y) -
          Math.hypot(b.x - primaryImpact.x, b.y - primaryImpact.y)
      )
      .slice(0, 4);

    // Phase 1 charge wisps
    const chargeWisps: ChargeWisp[] = Array.from({ length: 30 }, (_, i) => ({
      angle: (i / 30) * Math.PI * 2 + Math.random() * 0.35,
      startDist: 56 + Math.random() * 76,
      swirlSpeed: (2.6 + Math.random() * 2.4) * (i % 2 === 0 ? 1 : -1),
      pullSpeed: 0.72 + Math.random() * 0.38,
      size: 16 + Math.random() * 22,
      dark: i % 3 !== 0,
      phase: Math.random() * Math.PI * 2,
    }));

    // Stateful particle physics pools
    const afterimages: AfterimageNode[] = [];
    const inkSplatters: InkSplatterParticle[] = [];
    const smokePuffs: SmokePuff[] = [];
    const spectralEmbers: SpectralEmber[] = [];

    let lastTrailTs = -999;
    let lastSmokeTs = -999;
    let impactSpawned = false;
    let secondarySpawned = false;
    let lastFrameTs = performance.now();
    const startTs = lastFrameTs;
    let rafId = 0;

    // Keyframe timings (impact climax centered around 360 - 740ms)
    const chargeEnd = 330;
    const launchStart = 300;
    const travelDur = 165;
    const impactTime = launchStart + travelDur; // 465ms

    const spawnImpactBurst = () => {
      // 36 opaque dark ink splatter wisps radiating violently
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = 2.6 + Math.random() * 7.8;
        inkSplatters.push({
          x: primaryImpact.x + Math.cos(ang) * 8,
          y: primaryImpact.y + Math.sin(ang) * 8,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          drag: 0.91 + Math.random() * 0.04,
          gravity: 0.04 + Math.random() * 0.05,
          life: 0,
          maxLife: 440 + Math.random() * 380,
          size: 18 + Math.random() * 32,
          rotation: ang + Math.random() * 0.6,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          trail: [],
          isCore: i % 3 === 0,
        });
      }

      // 20 billowing dark violet smoke clouds
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.8 + Math.random() * 3.6;
        smokePuffs.push({
          x: primaryImpact.x + Math.cos(ang) * 10,
          y: primaryImpact.y + Math.sin(ang) * 10,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.55,
          drag: 0.94,
          life: 0,
          maxLife: 620 + Math.random() * 440,
          size: 38 + Math.random() * 42,
          growRate: 0.09 + Math.random() * 0.09,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.03,
          alpha: 0.72 + Math.random() * 0.22,
          trail: [],
        });
      }

      // 28 drifting spectral embers
      for (let i = 0; i < 28; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 5.2;
        spectralEmbers.push({
          x: primaryImpact.x + Math.cos(ang) * 6,
          y: primaryImpact.y + Math.sin(ang) * 6,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 1.2,
          life: 0,
          maxLife: 680 + Math.random() * 520,
          size: 16 + Math.random() * 20,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.008 + Math.random() * 0.008,
          swirlAmp: 0.08 + Math.random() * 0.12,
          rotation: (Math.random() - 0.5) * 0.5,
          rotSpeed: (Math.random() - 0.5) * 0.06,
          magenta: i % 2 === 0,
          trail: [],
        });
      }
    };

    const spawnSecondarySplash = () => {
      for (const anchor of secondaryAnchors) {
        for (let k = 0; k < 4; k++) {
          const ang = Math.random() * Math.PI * 2;
          const speed = 1.2 + Math.random() * 2.8;
          inkSplatters.push({
            x: anchor.x,
            y: anchor.y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            drag: 0.92,
            gravity: 0.03,
            life: 0,
            maxLife: 360 + Math.random() * 240,
            size: 12 + Math.random() * 14,
            rotation: ang,
            rotSpeed: (Math.random() - 0.5) * 0.1,
            trail: [],
            isCore: k === 0,
          });
        }
      }
    };

    const renderFrame = (now: number) => {
      const elapsed = now - startTs;
      const dtMs = Math.min(48, Math.max(8, now - lastFrameTs));
      const dtScale = dtMs / 16.67;
      lastFrameTs = now;

      ctx.clearRect(0, 0, width, height);

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      // ---------------------------------------------------------------------
      // Camera Shake (peaks on impact climax 450 - 760ms)
      // ---------------------------------------------------------------------
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= impactTime - 15 && elapsed <= impactTime + 320) {
        const sp = clamp01((elapsed - (impactTime - 15)) / 335);
        const amp = (1 - sp) * (1 - sp) * 10.5;
        shakeX = Math.sin(elapsed * 0.095) * amp;
        shakeY = Math.cos(elapsed * 0.12) * amp * 0.85;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Angle 1 Backdrop: Eerie Dim (Subtle radial indigo vignette for light UI)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(elapsed / 180);
      const dimOut = elapsed > durationMs - 420 ? clamp01((durationMs - elapsed) / 420) : 1;
      const dimPeak =
        elapsed >= impactTime - 40 && elapsed <= impactTime + 220
          ? 0.28
          : 0.18;
      const dimAlpha = dimPeak * dimIn * dimOut;
      if (dimAlpha > 0.005) {
        const vig = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          Math.min(width, height) * 0.12,
          primaryImpact.x,
          primaryImpact.y,
          Math.max(width, height) * 0.78
        );
        vig.addColorStop(0, `rgba(24, 9, 46, ${dimAlpha * 0.35})`);
        vig.addColorStop(0.58, `rgba(18, 7, 36, ${dimAlpha * 0.72})`);
        vig.addColorStop(1, `rgba(9, 3, 20, ${dimAlpha * 1.15})`);
        ctx.fillStyle = vig;
        ctx.fillRect(-24, -24, width + 48, height + 48);
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge (0 - 330ms)
      // ---------------------------------------------------------------------
      if (elapsed <= chargeEnd + 60) {
        const chargeP = clamp01(elapsed / chargeEnd);
        const eased = easeOutCubic(chargeP);
        const fadeOut = elapsed > chargeEnd - 40 ? clamp01(1 - (elapsed - (chargeEnd - 40)) / 100) : 1;
        const recoil = chargeP > 0.78 ? Math.sin(((chargeP - 0.78) / 0.22) * Math.PI) * 5 : 0;
        const orbX = muzzle.x - ux * recoil;
        const orbY = muzzle.y - uy * recoil;
        const orbRadius = 14 + eased * 30 + Math.sin(elapsed * 0.055) * 2.5;

        // Layer A (source-over): Dark smoke intake clouds
        for (const w of chargeWisps) {
          const distNow = Math.max(2, w.startDist * (1 - Math.pow(chargeP, 1.35) * w.pullSpeed));
          const ang = w.angle + chargeP * w.swirlSpeed;
          const wx = orbX + Math.cos(ang) * distNow;
          const wy = orbY + Math.sin(ang) * distNow;
          const sz = w.size * (0.55 + 0.55 * (1 - chargeP * 0.3));
          if (w.dark) {
            stampRotated(ctx, darkSmokeSprite, wx, wy, sz, sz, ang + elapsed * 0.008, 0.78 * fadeOut);
          }
        }

        // Layer B (source-over): Opaque pitch-black sphere & rotating dark shells
        stampRotated(
          ctx,
          obsidianCoreSprite,
          orbX,
          orbY,
          orbRadius * 2.4,
          orbRadius * 2.4,
          elapsed * 0.006,
          0.98 * fadeOut
        );
        stampRotated(
          ctx,
          voidShellSprite,
          orbX,
          orbY,
          orbRadius * 2.95,
          orbRadius * 2.95,
          elapsed * 0.015,
          0.92 * fadeOut
        );
        stampRotated(
          ctx,
          voidShellSprite,
          orbX,
          orbY,
          orbRadius * 2.4,
          orbRadius * 2.4,
          -elapsed * 0.022 + 1.1,
          0.82 * fadeOut
        );

        // Layer C ('lighter'): Electric violet crackles & magenta spark wisps
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          violetGlowSprite,
          orbX,
          orbY,
          orbRadius * 3.1,
          orbRadius * 3.1,
          0,
          (0.32 + eased * 0.42) * fadeOut
        );

        for (const w of chargeWisps) {
          if (w.dark) continue;
          const distNow = Math.max(4, w.startDist * (1 - Math.pow(chargeP, 1.35) * w.pullSpeed));
          const ang = w.angle + chargeP * w.swirlSpeed;
          const wx = orbX + Math.cos(ang) * distNow;
          const wy = orbY + Math.sin(ang) * distNow;
          const sz = w.size * 0.85;
          stampRotated(ctx, violetGlowSprite, wx, wy, sz, sz, 0, 0.8 * fadeOut);
        }

        // Snapping fractal violet lightning arcs converging onto the orb
        const boltCount = 3 + Math.floor(eased * 3);
        for (let b = 0; b < boltCount; b++) {
          const seed = Math.floor(elapsed / 38) * 7.3 + b * 4.1;
          const a0 = (b / boltCount) * Math.PI * 2 + elapsed * 0.013;
          const rOut = orbRadius * (1.8 + 0.65 * Math.abs(Math.sin(seed)));
          const p0: Point = {
            x: orbX + Math.cos(a0) * rOut,
            y: orbY + Math.sin(a0) * rOut,
          };
          const p1: Point = {
            x: orbX + Math.cos(a0 + 0.9) * orbRadius * 0.85,
            y: orbY + Math.sin(a0 + 0.9) * orbRadius * 0.85,
          };
          const pts = buildFractalBolt(p0, p1, 12, 7, seed);
          strokePolyline(ctx, pts, '#c084fc', 3.6, 0.72 * fadeOut);
          strokePolyline(ctx, pts, '#fdf4ff', 1.4, 0.88 * fadeOut);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Trajectory / Camera Pan (300 - 465ms)
      // ---------------------------------------------------------------------
      if (elapsed >= launchStart && elapsed <= impactTime + 20) {
        const travelP = clamp01((elapsed - launchStart) / travelDur);
        const easedP = 0.2 * easeInCubic(travelP) + 0.8 * travelP;
        const head = evalQuadBezier(muzzle, curveCtrl, primaryImpact, easedP);
        const prev = evalQuadBezier(muzzle, curveCtrl, primaryImpact, Math.max(0, easedP - 0.04));
        const velAngle = Math.atan2(head.y - prev.y, head.x - prev.x);

        // Record opaque afterimages & wispy smoke puffs along curved flight path
        if (elapsed - lastTrailTs >= 14 && travelP < 0.99) {
          lastTrailTs = elapsed;
          afterimages.push({
            x: head.x,
            y: head.y,
            radius: 26 + Math.sin(elapsed * 0.05) * 4,
            angle: velAngle,
            life: 0,
            maxLife: 240,
          });
        }
        if (elapsed - lastSmokeTs >= 18 && travelP < 0.99) {
          lastSmokeTs = elapsed;
          for (let k = 0; k < 2; k++) {
            smokePuffs.push({
              x: head.x + (Math.random() - 0.5) * 20,
              y: head.y + (Math.random() - 0.5) * 20,
              vx: -Math.cos(velAngle) * (0.4 + Math.random() * 1.1) + (Math.random() - 0.5) * 1.4,
              vy: -Math.sin(velAngle) * (0.4 + Math.random() * 1.1) + (Math.random() - 0.5) * 1.4,
              drag: 0.93,
              life: 0,
              maxLife: 340 + Math.random() * 240,
              size: 28 + Math.random() * 24,
              growRate: 0.07,
              rotation: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.05,
              alpha: 0.78,
              trail: [],
            });
          }
        }

        // Heavy wobbling void sphere head (source-over first)
        const wobbleX = 1.16 + Math.sin(elapsed * 0.08) * 0.08;
        const wobbleY = 0.88 - Math.sin(elapsed * 0.08) * 0.07;
        const headR = 36 + travelP * 10;

        // Opaque dark core
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(velAngle);
        ctx.scale(wobbleX, wobbleY);
        ctx.drawImage(obsidianCoreSprite, -headR * 1.2, -headR * 1.2, headR * 2.4, headR * 2.4);
        ctx.restore();

        // Swirling violet-indigo outer shell
        stampRotated(
          ctx,
          voidShellSprite,
          head.x,
          head.y,
          headR * 3.05,
          headR * 3.05,
          elapsed * 0.025,
          0.95
        );

        // Lighter pass: electric violet slipstream corona & snapping trailing bolts
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(ctx, violetGlowSprite, head.x, head.y, headR * 3.2, headR * 3.2, 0, 0.56);
        const tailBase = evalQuadBezier(muzzle, curveCtrl, primaryImpact, Math.max(0, easedP - 0.36));
        for (let b = 0; b < 3; b++) {
          const seed = Math.floor(elapsed / 28) * 11.7 + b * 3.9;
          const pts = buildFractalBolt(tailBase, head, 18 + b * 4, 8, seed);
          strokePolyline(ctx, pts, b === 0 ? '#e879f9' : '#a855f7', b === 0 ? 3.2 : 2.2, 0.84);
          strokePolyline(ctx, pts, '#fdf4ff', 1.2, 0.9);
        }
        ctx.restore();
      }

      // Render decaying opaque dark afterimages
      for (let i = afterimages.length - 1; i >= 0; i--) {
        const node = afterimages[i];
        node.life += dtMs;
        if (node.life >= node.maxLife) {
          afterimages.splice(i, 1);
          continue;
        }
        const t = node.life / node.maxLife;
        const a = (1 - t) * 0.64;
        const sz = node.radius * (2.25 - t * 0.45);
        stampRotated(ctx, obsidianCoreSprite, node.x, node.y, sz, sz, node.angle, a);
        stampRotated(ctx, voidShellSprite, node.x, node.y, sz * 1.18, sz * 1.18, node.angle + t * 1.2, a * 0.72);
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact / Climax (465 - 1440ms)
      // ---------------------------------------------------------------------
      if (elapsed >= impactTime) {
        if (!impactSpawned) {
          impactSpawned = true;
          spawnImpactBurst();
        }
        if (!secondarySpawned && elapsed >= impactTime + 70) {
          secondarySpawned = true;
          spawnSecondarySplash();
        }

        const impElapsed = elapsed - impactTime;
        const domeP = clamp01(impElapsed / 380);
        const domeEase = easeOutCubic(domeP);
        const domeAlpha = impElapsed < 380 ? (1 - domeP) * 0.88 : 0;

        // 1. Dark-purple shockwave dome & opaque void ring (source-over for light UI)
        if (domeAlpha > 0.01) {
          const rx = 28 + domeEase * 155;
          const ry = 24 + domeEase * 138;

          // Deep plum filled dome pulse
          const domeGrad = ctx.createRadialGradient(
            primaryImpact.x,
            primaryImpact.y,
            rx * 0.15,
            primaryImpact.x,
            primaryImpact.y,
            rx
          );
          domeGrad.addColorStop(0, `rgba(12, 4, 24, ${domeAlpha * 0.72})`);
          domeGrad.addColorStop(0.58, `rgba(59, 7, 100, ${domeAlpha * 0.56})`);
          domeGrad.addColorStop(0.86, `rgba(126, 34, 206, ${domeAlpha * 0.42})`);
          domeGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
          ctx.fillStyle = domeGrad;
          drawWarpedRing(ctx, primaryImpact.x, primaryImpact.y, rx, ry, 0.09, 7, impElapsed * 0.012);
          ctx.fill();

          // Opaque dark shockwave rim
          ctx.save();
          ctx.globalAlpha = domeAlpha * 0.92;
          ctx.strokeStyle = '#1e0b36';
          ctx.lineWidth = Math.max(2, 16 * (1 - domeP));
          drawWarpedRing(ctx, primaryImpact.x, primaryImpact.y, rx * 0.96, ry * 0.96, 0.08, 6, -impElapsed * 0.014);
          ctx.stroke();

          ctx.strokeStyle = '#9333ea';
          ctx.lineWidth = Math.max(1.5, 8 * (1 - domeP));
          drawWarpedRing(ctx, primaryImpact.x, primaryImpact.y, rx * 1.02, ry * 1.02, 0.07, 8, impElapsed * 0.018);
          ctx.stroke();
          ctx.restore();
        }

        // 2. Impact void core + bright magenta rim burst
        if (impElapsed < 290) {
          const flashP = clamp01(impElapsed / 290);
          const coreAlpha = 1 - flashP;
          const coreSz = 92 + easeOutCubic(flashP) * 90;
          stampRotated(
            ctx,
            obsidianCoreSprite,
            primaryImpact.x,
            primaryImpact.y,
            coreSz,
            coreSz,
            impElapsed * 0.01,
            coreAlpha * 0.92
          );

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampRotated(
            ctx,
            violetGlowSprite,
            primaryImpact.x,
            primaryImpact.y,
            coreSz * 1.9,
            coreSz * 1.9,
            0,
            coreAlpha * 0.9
          );
          stampRotated(
            ctx,
            magentaSparkSprite,
            primaryImpact.x,
            primaryImpact.y,
            coreSz * 1.75,
            coreSz * 1.75,
            impElapsed * 0.008,
            Math.pow(1 - flashP, 1.6)
          );
          ctx.restore();
        }

        // 3. Exploding fractal violet-magenta bolts & secondary card tendrils
        if (impElapsed < 320) {
          const boltAlpha = 1 - clamp01(impElapsed / 320);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let b = 0; b < 6; b++) {
            const ang = (b / 6) * Math.PI * 2 + 0.35;
            const len = 76 + easeOutCubic(impElapsed / 220) * 92;
            const end: Point = {
              x: primaryImpact.x + Math.cos(ang) * len,
              y: primaryImpact.y + Math.sin(ang) * len,
            };
            const seed = Math.floor(impElapsed / 32) * 5.7 + b * 2.9;
            const pts = buildFractalBolt(primaryImpact, end, 18, 8, seed);
            strokePolyline(ctx, pts, '#d946ef', 4.0, boltAlpha * 0.85);
            strokePolyline(ctx, pts, '#fdf4ff', 1.6, boltAlpha * 0.92);
          }

          // Secondary card splash bolts
          for (let s = 0; s < secondaryAnchors.length; s++) {
            const seed = Math.floor(impElapsed / 36) * 8.1 + s * 3.3;
            const pts = buildFractalBolt(primaryImpact, secondaryAnchors[s], 16, 7, seed);
            strokePolyline(ctx, pts, '#a855f7', 3.0, boltAlpha * 0.72);
            strokePolyline(ctx, pts, '#f5d0fe', 1.2, boltAlpha * 0.82);
          }
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Pass 1: Billowing Dark Smoke Puffs (source-over)
      // ---------------------------------------------------------------------
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.life += dtMs;
        if (s.life >= s.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const dragF = Math.pow(s.drag, dtScale);
        s.vx *= dragF;
        s.vy *= dragF;
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.rotation += s.rotSpeed * dtScale;
        s.size += s.growRate * dtMs;

        const p = s.life / s.maxLife;
        const alpha = s.alpha * Math.sin(clamp01(p * 3.2) * Math.PI * 0.5) * (1 - p);
        stampRotated(ctx, darkSmokeSprite, s.x, s.y, s.size, s.size, s.rotation, alpha);
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Pass 2: Dark Ink Splatter Wisps (source-over)
      // ---------------------------------------------------------------------
      for (let i = inkSplatters.length - 1; i >= 0; i--) {
        const k = inkSplatters[i];
        k.life += dtMs;
        if (k.life >= k.maxLife) {
          inkSplatters.splice(i, 1);
          continue;
        }
        const dragF = Math.pow(k.drag, dtScale);
        k.vx *= dragF;
        k.vy = k.vy * dragF + k.gravity * dtScale;
        k.x += k.vx * dtScale;
        k.y += k.vy * dtScale;
        k.rotation += k.rotSpeed * dtScale;

        k.trail.push({ x: k.x, y: k.y });
        if (k.trail.length > 7) k.trail.shift();

        const p = k.life / k.maxLife;
        const alpha = (1 - Math.pow(p, 1.35)) * 0.94;

        // Opaque ink trail
        if (k.trail.length >= 2) {
          strokePolyline(
            ctx,
            k.trail,
            k.isCore ? '#0f051f' : '#3b0764',
            Math.max(1.5, k.size * 0.24 * (1 - p)),
            alpha * 0.72
          );
        }

        const sz = k.size * (0.72 + (1 - p) * 0.45);
        stampRotated(ctx, inkSplatterSprite, k.x, k.y, sz, sz, k.rotation, alpha);
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Pass 3: Drifting Spectral Embers
      // ---------------------------------------------------------------------
      for (let i = spectralEmbers.length - 1; i >= 0; i--) {
        const e = spectralEmbers[i];
        e.life += dtMs;
        if (e.life >= e.maxLife) {
          spectralEmbers.splice(i, 1);
          continue;
        }
        e.vx *= Math.pow(0.955, dtScale);
        e.vy = e.vy * Math.pow(0.96, dtScale) - 0.045 * dtScale;
        const swirl = Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp;
        e.x += (e.vx + swirl * 4) * dtScale;
        e.y += e.vy * dtScale;
        e.rotation += e.rotSpeed * dtScale;

        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 6) e.trail.shift();

        const p = e.life / e.maxLife;
        const alpha = Math.sin(clamp01(p * 4) * Math.PI * 0.5) * (1 - Math.pow(p, 1.2));

        // Opaque dark violet wisp base first for light-UI readability
        stampRotated(
          ctx,
          spectralEmberSprite,
          e.x,
          e.y,
          e.size * 0.85,
          e.size * 1.25,
          e.rotation,
          alpha * 0.92
        );

        // Bright magenta/lavender highlight tip
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (e.trail.length >= 2) {
          strokePolyline(
            ctx,
            e.trail,
            e.magenta ? '#e879f9' : '#c084fc',
            Math.max(1, 3.2 * (1 - p)),
            alpha * 0.6
          );
        }
        stampRotated(
          ctx,
          e.magenta ? magentaSparkSprite : violetGlowSprite,
          e.x,
          e.y,
          e.size * 0.95,
          e.size * 0.95,
          e.rotation * 2,
          alpha * 0.65
        );
        ctx.restore();
      }

      ctx.restore(); // end camera shake
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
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

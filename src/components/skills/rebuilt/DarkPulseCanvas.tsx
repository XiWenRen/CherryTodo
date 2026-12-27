import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

// ---------------------------------------------------------------------------
// Dark Pulse (恶之波动 / Aku no Hadō) — Rebuilt AAA Canvas 2D VFX
//
// 3-Angle Official Game & Anime Reference Synthesis:
// 1. Caster / Charge (0-240ms):
//    Sinister indigo-black vignette dim; obsidian-black shadow tendrils with
//    electric-violet rims spiral inward and implode into the caster core.
// 2. Trajectory / Field Surge (180-780ms):
//    Iconic expanding concentric dark-purple rings with bold opaque pitch-black
//    inner bands framed by pulsing electric-violet & crimson-magenta aura edges
//    surging across the entire field, paired with anime-style forward torus rings.
// 3. Target Impact / Climax (360-1460ms, peak ~360-760ms):
//    Dark shock rings engulf every cardRect, jagged obsidian-purple tendrils
//    erupt outward, billowing deep-indigo smoke clouds, scattering shadow wisps
//    with trails, and damped camera rumble.
//
// LIGHT-UI Contrast Rule:
//    Every major ring/tendril/cloud draws opaque `source-over` obsidian-black
//    (`#0A0216`) + deep indigo smoke FIRST, then layers `'lighter'` electric-
//    violet / crimson-magenta rim arcs on top.
// Zero `ctx.shadowBlur` anywhere in the render loop.
// ---------------------------------------------------------------------------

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
  magenta: boolean;
  obsidian: boolean;
  rotOffset: number;
}

interface FieldPulseRing {
  cx: number;
  cy: number;
  spawnMs: number;
  lifeMs: number;
  startRadius: number;
  endRadius: number;
  bandWidth: number;
  lobes: number;
  warpAmp: number;
  phase: number;
  rotSpeed: number;
  magentaBias: number;
  aspectX: number;
  aspectY: number;
}

interface TorusPulseRing {
  spawnMs: number;
  travelMs: number;
  tOffset: number;
  baseRadius: number;
  endRadius: number;
  bandWidth: number;
  phase: number;
  lobes: number;
}

interface ImpactShockRing {
  cx: number;
  cy: number;
  spawnMs: number;
  lifeMs: number;
  startRx: number;
  startRy: number;
  endRx: number;
  endRy: number;
  bandWidth: number;
  phase: number;
  lobes: number;
  warpAmp: number;
  magenta: boolean;
}

interface ShadowWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'obsidian' | 'violet' | 'magenta';
  trail: Point[];
}

interface IndigoSmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  growRate: number;
  alpha: number;
}

interface DarkShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  length: number;
  width: number;
  magenta: boolean;
  trail: Point[];
}

interface CardTendril {
  cx: number;
  cy: number;
  spawnMs: number;
  lifeMs: number;
  points: Point[];
  baseWidth: number;
  magenta: boolean;
}

// ---------------------------------------------------------------------------
// Utility Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function rectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function buildJaggedTendril(
  start: Point,
  end: Point,
  segments: number,
  jitter: number,
  curveBias: number
): Point[] {
  const pts: Point[] = [];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const arc = envelope * curveBias;
    const jag =
      i === 0 || i === segments
        ? 0
        : (Math.sin(i * 2.9 + curveBias * 0.1) * 0.55 + (Math.random() - 0.5) * 1.1) *
          jitter *
          envelope;
    pts.push({
      x: start.x + dx * t + nx * (arc + jag),
      y: start.y + dy * t + ny * (arc + jag),
    });
  }
  return pts;
}

function tracePolyline(ctx: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}

function traceWarpedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  warpAmp: number,
  lobes: number,
  phase: number,
  steps = 56
) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const w = 1 + Math.sin(a * lobes + phase) * warpAmp + Math.cos(a * (lobes + 2) - phase * 1.3) * (warpAmp * 0.42);
    const x = cx + Math.cos(a) * rx * w;
    const y = cy + Math.sin(a) * ry * w;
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
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 6 Procedural Offscreen Sprite Pre-renderers (ZERO ctx.shadowBlur)
// ---------------------------------------------------------------------------

/** 1. Dense opaque obsidian-black core with deep indigo silhouette edge. */
function createObsidianCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.04, r, r, r);
  g.addColorStop(0, 'rgba(6, 1, 14, 0.98)');
  g.addColorStop(0.42, 'rgba(10, 2, 22, 0.94)');
  g.addColorStop(0.68, 'rgba(30, 8, 60, 0.62)');
  g.addColorStop(0.86, 'rgba(88, 28, 135, 0.22)');
  g.addColorStop(1, 'rgba(10, 2, 22, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 2. Multi-lobe billowing deep-indigo/obsidian shadow smoke cloud. */
function createIndigoSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string,
    c2: string
  ) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.48, c1);
    g.addColorStop(0.82, c2);
    g.addColorStop(1, 'rgba(10, 2, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  lobe(
    size * 0.5,
    size * 0.54,
    size * 0.44,
    'rgba(10, 2, 22, 0.86)',
    'rgba(28, 8, 56, 0.62)',
    'rgba(59, 7, 100, 0.20)'
  );
  lobe(
    size * 0.34,
    size * 0.42,
    size * 0.29,
    'rgba(16, 4, 34, 0.82)',
    'rgba(46, 16, 101, 0.48)',
    'rgba(88, 28, 135, 0.14)'
  );
  lobe(
    size * 0.66,
    size * 0.40,
    size * 0.28,
    'rgba(12, 3, 28, 0.80)',
    'rgba(59, 7, 100, 0.44)',
    'rgba(107, 33, 168, 0.12)'
  );
  lobe(
    size * 0.49,
    size * 0.28,
    size * 0.24,
    'rgba(30, 10, 60, 0.72)',
    'rgba(88, 28, 135, 0.36)',
    'rgba(126, 34, 206, 0.08)'
  );

  return c;
}

/** 3. Soft electric-violet additive orb for aura highlights. */
function createVioletGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(250, 232, 255, 0.96)');
  g.addColorStop(0.22, 'rgba(216, 180, 254, 0.82)');
  g.addColorStop(0.52, 'rgba(168, 85, 247, 0.46)');
  g.addColorStop(0.82, 'rgba(107, 33, 168, 0.18)');
  g.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 4. Intense crimson-magenta aura flare for pulse crests and impacts. */
function createMagentaFlareSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 241, 242, 0.96)');
  g.addColorStop(0.20, 'rgba(244, 114, 182, 0.84)');
  g.addColorStop(0.50, 'rgba(219, 39, 119, 0.48)');
  g.addColorStop(0.80, 'rgba(134, 25, 143, 0.18)');
  g.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 5. Sculpted obsidian shadow tendril with luminous violet/magenta rim spine. */
function createShadowTendrilSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const baseY = height * 0.90;
  const tipY = height * 0.08;
  const hw = width * 0.34;

  // Outer violet aura silhouette
  const auraGrad = ctx.createLinearGradient(cx, baseY, cx, tipY);
  auraGrad.addColorStop(0, 'rgba(168, 85, 247, 0.08)');
  auraGrad.addColorStop(0.45, 'rgba(168, 85, 247, 0.56)');
  auraGrad.addColorStop(0.82, 'rgba(232, 121, 249, 0.72)');
  auraGrad.addColorStop(1, 'rgba(244, 114, 182, 0.10)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.moveTo(cx, baseY + 6);
  ctx.bezierCurveTo(cx - hw * 1.45, height * 0.68, cx - hw * 0.95, height * 0.34, cx + hw * 0.18, tipY);
  ctx.bezierCurveTo(cx + hw * 1.12, height * 0.36, cx + hw * 1.42, height * 0.68, cx, baseY + 6);
  ctx.closePath();
  ctx.fill();

  // Opaque pitch-black obsidian body core
  const coreGrad = ctx.createLinearGradient(cx, baseY, cx, tipY + 6);
  coreGrad.addColorStop(0, 'rgba(10, 2, 22, 0.94)');
  coreGrad.addColorStop(0.55, 'rgba(15, 3, 32, 0.98)');
  coreGrad.addColorStop(0.88, 'rgba(59, 7, 100, 0.85)');
  coreGrad.addColorStop(1, 'rgba(192, 132, 252, 0.35)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.bezierCurveTo(cx - hw * 0.92, height * 0.66, cx - hw * 0.58, height * 0.36, cx + hw * 0.14, tipY + 8);
  ctx.bezierCurveTo(cx + hw * 0.72, height * 0.38, cx + hw * 0.88, height * 0.66, cx, baseY);
  ctx.closePath();
  ctx.fill();

  // Razor-thin electric-violet spine highlight
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.82)';
  ctx.lineWidth = Math.max(1.2, width * 0.032);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 6);
  ctx.quadraticCurveTo(cx - hw * 0.16, height * 0.48, cx + hw * 0.12, tipY + 12);
  ctx.stroke();

  return c;
}

/** 6. Pre-baked volumetric concentric dark-indigo & violet aura ring stamp. */
function createPulseRingStampSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.48, r, r, r);
  g.addColorStop(0, 'rgba(10, 2, 22, 0)');
  g.addColorStop(0.28, 'rgba(88, 28, 135, 0.22)');
  g.addColorStop(0.42, 'rgba(10, 2, 22, 0.92)');
  g.addColorStop(0.58, 'rgba(10, 2, 22, 0.94)');
  g.addColorStop(0.70, 'rgba(126, 34, 206, 0.62)');
  g.addColorStop(0.80, 'rgba(219, 39, 119, 0.42)');
  g.addColorStop(0.92, 'rgba(168, 85, 247, 0.16)');
  g.addColorStop(1, 'rgba(10, 2, 22, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const DarkPulseCanvas: React.FC<SkillCanvasProps> = ({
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
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 6 procedural offscreen sprites (zero shadowBlur)
    const obsidianCoreSprite = createObsidianCoreSprite(160);
    const indigoSmokeSprite = createIndigoSmokeSprite(168);
    const violetGlowSprite = createVioletGlowSprite(128);
    const magentaFlareSprite = createMagentaFlareSprite(128);
    const shadowTendrilSprite = createShadowTendrilSprite(72, 168);
    const pulseRingStampSprite = createPulseRingStampSprite(256);

    // Compute targets
    const impactedCards: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const primaryImpact = rectCenter(target);
    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const aimDist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / aimDist;
    const uy = dy / aimDist;
    const aimAngle = Math.atan2(dy, dx);
    const maxViewportSpan = Math.hypot(viewW, viewH) * 1.15;

    // -----------------------------------------------------------------------
    // Initialize Stateful Collections
    // -----------------------------------------------------------------------

    // Angle 1: Inward-imploding shadow tendrils & wisps
    const chargeWisps: ChargeWisp[] = [];
    for (let i = 0; i < 30; i++) {
      chargeWisps.push({
        angle: (i / 30) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
        startDist: 75 + Math.random() * 145,
        swirlSpeed: (1.8 + Math.random() * 2.2) * (i % 2 === 0 ? 1 : -1),
        pullSpeed: 0.78 + Math.random() * 0.32,
        size: 16 + Math.random() * 24,
        magenta: i % 4 === 0,
        obsidian: i % 3 === 0,
        rotOffset: (Math.random() - 0.5) * 0.6,
      });
    }

    // Angle 2: Iconic expanding concentric field pulse rings (Dark Pulse signature)
    const fieldRings: FieldPulseRing[] = [];
    const ringCount = 6;
    for (let i = 0; i < ringCount; i++) {
      fieldRings.push({
        cx: origin.x,
        cy: origin.y,
        spawnMs: 170 + i * 74,
        lifeMs: 560 + i * 45,
        startRadius: 22 + i * 8,
        endRadius: Math.max(maxViewportSpan * (0.62 + i * 0.08), aimDist * 1.45),
        bandWidth: 26 + (i % 2 === 0 ? 10 : 4),
        lobes: 7 + (i % 3) * 2,
        warpAmp: 0.028 + (i % 2) * 0.014,
        phase: i * 1.17,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * 0.0028,
        magentaBias: i % 2 === 0 ? 0.45 : 0.85,
        aspectX: 1.0,
        aspectY: 0.94 + (i % 3) * 0.04,
      });
    }

    // Angle 2B: Anime-style forward stream of dark torus rings bridging caster -> target
    const torusRings: TorusPulseRing[] = [];
    for (let i = 0; i < 8; i++) {
      torusRings.push({
        spawnMs: 175 + i * 42,
        travelMs: 250 + (i % 2) * 28,
        tOffset: i * 0.02,
        baseRadius: 18 + (i % 3) * 6,
        endRadius: 56 + (i % 3) * 14,
        bandWidth: 11 + (i % 2) * 4,
        phase: i * 0.9,
        lobes: 6 + (i % 2) * 2,
      });
    }

    // Angle 3: Per-card shock rings & jagged obsidian-purple tendrils
    const impactRings: ImpactShockRing[] = [];
    const cardTendrils: CardTendril[] = [];
    impactedCards.forEach((card, idx) => {
      const c = rectCenter(card);
      const baseDelay = 345 + Math.min(idx * 42, 160);
      const baseRx = Math.max(28, card.width * 0.34);
      const baseRy = Math.max(24, card.height * 0.38);

      for (let r = 0; r < 3; r++) {
        impactRings.push({
          cx: c.x,
          cy: c.y,
          spawnMs: baseDelay + r * 68,
          lifeMs: 420 + r * 95,
          startRx: baseRx * (0.45 + r * 0.2),
          startRy: baseRy * (0.45 + r * 0.2),
          endRx: baseRx * (2.25 + r * 0.78),
          endRy: baseRy * (2.15 + r * 0.75),
          bandWidth: 18 - r * 3.5,
          phase: idx * 1.3 + r * 0.85,
          lobes: 8 + r * 2,
          warpAmp: 0.055 + r * 0.018,
          magenta: r === 1,
        });
      }

      const tendrilCount = idx === 0 ? 10 : 7;
      for (let t = 0; t < tendrilCount; t++) {
        const ang = (t / tendrilCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const innerR = Math.min(baseRx, baseRy) * 0.42;
        const outerR = Math.max(card.width, card.height) * (0.72 + Math.random() * 0.52);
        const startPt = {
          x: c.x + Math.cos(ang) * innerR,
          y: c.y + Math.sin(ang) * innerR,
        };
        const endPt = {
          x: c.x + Math.cos(ang) * outerR,
          y: c.y + Math.sin(ang) * outerR,
        };
        cardTendrils.push({
          cx: c.x,
          cy: c.y,
          spawnMs: baseDelay + Math.random() * 90,
          lifeMs: 280 + Math.random() * 190,
          points: buildJaggedTendril(
            startPt,
            endPt,
            9,
            18 + Math.random() * 14,
            (Math.random() - 0.5) * 36
          ),
          baseWidth: 5.5 + Math.random() * 4.5,
          magenta: t % 3 === 0,
        });
      }
    });

    // Stateful physics particle arrays
    const wisps: ShadowWisp[] = [];
    const smokePuffs: IndigoSmokePuff[] = [];
    const shards: DarkShard[] = [];

    let impactBurstTriggered = false;
    let secondaryBurstTriggered = false;
    let lastTrailTs = 0;
    let lastTimestamp = performance.now();
    const startTime = lastTimestamp;
    let rafId = 0;
    let disposed = false;

    const spawnCardBurst = (card: RectBox, heavy: boolean) => {
      const c = rectCenter(card);
      const smokeCount = heavy ? 12 : 7;
      for (let i = 0; i < smokeCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * (heavy ? 4.4 : 3.0);
        smokePuffs.push({
          x: c.x + (Math.random() - 0.5) * card.width * 0.55,
          y: c.y + (Math.random() - 0.5) * card.height * 0.55,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.6,
          drag: 0.925,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          life: 0,
          maxLife: 460 + Math.random() * 340,
          size: (heavy ? 44 : 34) + Math.random() * 34,
          growRate: 0.095 + Math.random() * 0.06,
          alpha: 0.62 + Math.random() * 0.24,
        });
      }

      const wispCount = heavy ? 18 : 11;
      for (let i = 0; i < wispCount; i++) {
        const ang = (i / wispCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = (heavy ? 3.2 : 2.2) + Math.random() * (heavy ? 6.6 : 4.4);
        const roll = i % 3;
        wisps.push({
          x: c.x + Math.cos(ang) * 14,
          y: c.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: 0.942,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.011 + Math.random() * 0.008,
          swirlAmp: 0.14 + Math.random() * 0.18,
          rot: ang,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          life: 0,
          maxLife: 440 + Math.random() * 360,
          size: 14 + Math.random() * 18,
          kind: roll === 0 ? 'obsidian' : roll === 1 ? 'violet' : 'magenta',
          trail: [],
        });
      }

      const shardCount = heavy ? 14 : 8;
      for (let i = 0; i < shardCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (heavy ? 5.2 : 3.8) + Math.random() * 7.8;
        shards.push({
          x: c.x,
          y: c.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: 0.935,
          rot: ang,
          rotSpeed: (Math.random() - 0.5) * 0.18,
          life: 0,
          maxLife: 340 + Math.random() * 290,
          length: 14 + Math.random() * 20,
          width: 4.5 + Math.random() * 4.5,
          magenta: i % 3 === 0,
          trail: [],
        });
      }
    };

    // -----------------------------------------------------------------------
    // Main Render Loop
    // -----------------------------------------------------------------------
    const tick = (now: number) => {
      if (disposed) return;
      const elapsed = now - startTime;
      const dt = Math.min(34, Math.max(8, now - lastTimestamp));
      lastTimestamp = now;
      const step = dt / 16.667;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, viewW, viewH);
        return;
      }

      ctx.clearRect(0, 0, viewW, viewH);

      // Camera rumble during wave launch & climax (~330-740ms)
      let shakeMag = 0;
      if (elapsed >= 180 && elapsed < 360) {
        shakeMag = Math.sin(((elapsed - 180) / 180) * Math.PI) * 3.8;
      } else if (elapsed >= 340 && elapsed <= 760) {
        const sp = 1 - (elapsed - 340) / 420;
        shakeMag = Math.pow(Math.max(0, sp), 1.4) * 9.5;
      }
      const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
      const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Backdrop: Sinister indigo-black vignette dim (keeps center readable)
      // ---------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 220) {
        dimAlpha = easeOutQuad(elapsed / 220) * 0.48;
      } else if (elapsed < 760) {
        dimAlpha = 0.48 + Math.sin(((elapsed - 220) / 540) * Math.PI) * 0.14;
      } else {
        dimAlpha = Math.max(0, 0.48 * (1 - easeOutQuad((elapsed - 760) / (durationMs - 760))));
      }
      if (dimAlpha > 0.01) {
        const outerR = Math.hypot(viewW, viewH) * 0.68;
        const vg = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          outerR * 0.12,
          primaryImpact.x,
          primaryImpact.y,
          outerR
        );
        vg.addColorStop(0, `rgba(18, 4, 38, ${dimAlpha * 0.38})`);
        vg.addColorStop(0.55, `rgba(10, 2, 24, ${dimAlpha * 0.72})`);
        vg.addColorStop(1, `rgba(4, 1, 12, ${dimAlpha * 0.98})`);
        ctx.fillStyle = vg;
        ctx.fillRect(-30, -30, viewW + 60, viewH + 60);
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster Charge & Imploding Obsidian Tendrils (0 - 300ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 300) {
        const cp = clamp01(elapsed / 210);
        const fade = elapsed > 215 ? clamp01(1 - (elapsed - 215) / 85) : 1;

        // Opaque obsidian core swelling into singularity
        const coreSz = (52 + easeOutCubic(cp) * 76) * (0.85 + 0.15 * Math.sin(elapsed * 0.05));
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = (0.72 + cp * 0.28) * fade;
        ctx.drawImage(
          indigoSmokeSprite,
          origin.x - coreSz * 0.92,
          origin.y - coreSz * 0.92,
          coreSz * 1.84,
          coreSz * 1.84
        );
        ctx.drawImage(
          obsidianCoreSprite,
          origin.x - coreSz * 0.56,
          origin.y - coreSz * 0.56,
          coreSz * 1.12,
          coreSz * 1.12
        );

        // Imploding sculpted shadow tendrils pointing inward toward caster
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + cp * 1.9 + elapsed * 0.008;
          const dist = (1 - cp * 0.62) * (62 + (i % 2) * 18);
          const tx = origin.x + Math.cos(ang) * dist;
          const ty = origin.y + Math.sin(ang) * dist;
          stampRotated(
            ctx,
            shadowTendrilSprite,
            tx,
            ty,
            34 + cp * 14,
            78 + cp * 24,
            ang + Math.PI * 0.5 + 0.35,
            (0.65 + cp * 0.3) * fade
          );
        }

        // Inward spiraling charge wisps (mix of obsidian & additive violet/magenta)
        for (const w of chargeWisps) {
          const dist = Math.max(4, w.startDist * (1 - cp * w.pullSpeed));
          const ang = w.angle + cp * w.swirlSpeed;
          const wx = origin.x + Math.cos(ang) * dist;
          const wy = origin.y + Math.sin(ang) * dist;
          const sz = w.size * (0.55 + 0.45 * cp);
          if (w.obsidian) {
            ctx.globalCompositeOperation = 'source-over';
            stampRotated(ctx, obsidianCoreSprite, wx, wy, sz * 1.15, sz * 1.15, ang, 0.85 * fade);
          } else {
            ctx.globalCompositeOperation = 'lighter';
            const sp = w.magenta ? magentaFlareSprite : violetGlowSprite;
            stampRotated(ctx, sp, wx, wy, sz, sz, ang + w.rotOffset, 0.78 * fade);
          }
        }

        // Crisp pulsing violet aura halo around the charging singularity
        ctx.globalCompositeOperation = 'lighter';
        const haloSz = 42 + cp * 68;
        ctx.globalAlpha = (0.35 + cp * 0.55) * fade;
        ctx.drawImage(
          violetGlowSprite,
          origin.x - haloSz * 0.5,
          origin.y - haloSz * 0.5,
          haloSz,
          haloSz
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Expanding Concentric Dark Pulse Field Rings (170 - 980ms)
      // ---------------------------------------------------------------------
      for (const ring of fieldRings) {
        if (elapsed < ring.spawnMs || elapsed > ring.spawnMs + ring.lifeMs) continue;
        const p = clamp01((elapsed - ring.spawnMs) / ring.lifeMs);
        const eased = easeOutCubic(p);
        const fade = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.35);
        const rad = ring.startRadius + (ring.endRadius - ring.startRadius) * eased;
        const rx = rad * ring.aspectX;
        const ry = rad * ring.aspectY;
        const bw = ring.bandWidth * (1 - p * 0.42);
        const phase = ring.phase + elapsed * ring.rotSpeed;

        ctx.save();
        // Volumetric pre-baked dark-indigo ring stamp for soft ominous aura depth
        ctx.globalCompositeOperation = 'source-over';
        const stampSz = rad * 2.28;
        ctx.globalAlpha = 0.48 * fade;
        ctx.drawImage(
          pulseRingStampSprite,
          ring.cx - stampSz * 0.5,
          ring.cy - stampSz * 0.5,
          stampSz,
          stampSz
        );

        // Pass 1 (LIGHT-UI CONTRAST): Deep indigo outer shadow band + opaque obsidian core band
        traceWarpedEllipse(ctx, ring.cx, ring.cy, rx, ry, ring.warpAmp, ring.lobes, phase, 64);
        ctx.strokeStyle = `rgba(30, 8, 60, ${0.58 * fade})`;
        ctx.lineWidth = bw * 1.65;
        ctx.stroke();

        ctx.strokeStyle = `rgba(10, 2, 22, ${0.95 * fade})`;
        ctx.lineWidth = bw;
        ctx.stroke();

        // Pass 2 (Additive energy): Pulsing electric-violet & crimson-magenta leading/trailing rim arcs
        ctx.globalCompositeOperation = 'lighter';
        const outerRx = rx + bw * 0.48;
        const outerRy = ry + bw * 0.48;
        traceWarpedEllipse(
          ctx,
          ring.cx,
          ring.cy,
          outerRx,
          outerRy,
          ring.warpAmp * 1.15,
          ring.lobes,
          phase + 0.25,
          64
        );
        ctx.strokeStyle =
          ring.magentaBias > 0.6
            ? `rgba(219, 39, 119, ${0.72 * fade})`
            : `rgba(168, 85, 247, ${0.78 * fade})`;
        ctx.lineWidth = Math.max(2.2, bw * 0.24);
        ctx.stroke();

        const innerRx = Math.max(4, rx - bw * 0.44);
        const innerRy = Math.max(4, ry - bw * 0.44);
        traceWarpedEllipse(
          ctx,
          ring.cx,
          ring.cy,
          innerRx,
          innerRy,
          ring.warpAmp * 0.9,
          ring.lobes,
          phase - 0.3,
          64
        );
        ctx.strokeStyle =
          ring.magentaBias > 0.6
            ? `rgba(192, 132, 252, ${0.65 * fade})`
            : `rgba(244, 114, 182, ${0.62 * fade})`;
        ctx.lineWidth = Math.max(1.8, bw * 0.16);
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2B: Anime-Style Forward Torus Rings & Smoke Corridor (175 - 660ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 175 && elapsed <= 620 && elapsed - lastTrailTs > 22) {
        lastTrailTs = elapsed;
        const tSample = clamp01((elapsed - 175) / 280);
        const bx = origin.x + dx * tSample + (Math.random() - 0.5) * 32;
        const by = origin.y + dy * tSample + (Math.random() - 0.5) * 32;
        wisps.push({
          x: bx,
          y: by,
          vx: ux * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.2,
          vy: uy * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.2,
          drag: 0.94,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.014,
          swirlAmp: 0.16,
          rot: aimAngle,
          rotSpeed: (Math.random() - 0.5) * 0.08,
          life: 0,
          maxLife: 320 + Math.random() * 240,
          size: 12 + Math.random() * 14,
          kind: Math.random() < 0.45 ? 'obsidian' : Math.random() < 0.7 ? 'violet' : 'magenta',
          trail: [],
        });
      }

      for (const tr of torusRings) {
        if (elapsed < tr.spawnMs || elapsed > tr.spawnMs + tr.travelMs) continue;
        const p = clamp01((elapsed - tr.spawnMs) / tr.travelMs);
        const eased = easeInOutCubic(p);
        const fade = p < 0.12 ? p / 0.12 : clamp01(1 - (p - 0.72) / 0.28);
        const cx = origin.x + dx * Math.min(1, eased + tr.tOffset);
        const cy = origin.y + dy * Math.min(1, eased + tr.tOffset);
        const r = tr.baseRadius + (tr.endRadius - tr.baseRadius) * eased;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(aimAngle);

        // Dark torus ring tilted perpendicular to trajectory
        ctx.globalCompositeOperation = 'source-over';
        traceWarpedEllipse(ctx, 0, 0, r * 0.36, r, 0.05, tr.lobes, tr.phase + elapsed * 0.01, 40);
        ctx.strokeStyle = `rgba(10, 2, 22, ${0.92 * fade})`;
        ctx.lineWidth = tr.bandWidth;
        ctx.stroke();

        // Electric violet & magenta rim highlight
        ctx.globalCompositeOperation = 'lighter';
        traceWarpedEllipse(
          ctx,
          0,
          0,
          r * 0.38,
          r * 1.04,
          0.06,
          tr.lobes,
          tr.phase + elapsed * 0.012 + 0.4,
          40
        );
        ctx.strokeStyle = `rgba(192, 132, 252, ${0.78 * fade})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Trigger Impact Bursts (Primary ~345ms, Secondary Climax Pulse ~495ms)
      // ---------------------------------------------------------------------
      if (!impactBurstTriggered && elapsed >= 345) {
        impactBurstTriggered = true;
        impactedCards.forEach((card, idx) => spawnCardBurst(card, idx === 0));
      }
      if (!secondaryBurstTriggered && elapsed >= 495) {
        secondaryBurstTriggered = true;
        impactedCards.forEach((card, idx) => spawnCardBurst(card, idx === 0));
      }

      // ---------------------------------------------------------------------
      // Angle 3A: Impact Flash & Dark Aura Core on Climax (~345 - 640ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 340 && elapsed <= 680) {
        const fp = clamp01((elapsed - 340) / 340);
        const fAlpha = Math.sin(fp * Math.PI);
        impactedCards.forEach((card, idx) => {
          const c = rectCenter(card);
          const sz = (idx === 0 ? 150 : 108) * (0.7 + 0.55 * easeOutCubic(fp));
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.52 * fAlpha;
          ctx.drawImage(obsidianCoreSprite, c.x - sz * 0.48, c.y - sz * 0.48, sz * 0.96, sz * 0.96);

          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (idx === 0 ? 0.78 : 0.55) * fAlpha;
          ctx.drawImage(magentaFlareSprite, c.x - sz * 0.44, c.y - sz * 0.44, sz * 0.88, sz * 0.88);
          ctx.drawImage(violetGlowSprite, c.x - sz * 0.32, c.y - sz * 0.32, sz * 0.64, sz * 0.64);
          ctx.restore();
        });
      }

      // ---------------------------------------------------------------------
      // Angle 3B: Per-Card Dark Shock Rings
      // ---------------------------------------------------------------------
      for (const ir of impactRings) {
        if (elapsed < ir.spawnMs || elapsed > ir.spawnMs + ir.lifeMs) continue;
        const p = clamp01((elapsed - ir.spawnMs) / ir.lifeMs);
        const e = easeOutCubic(p);
        const fade = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.3);
        const rx = ir.startRx + (ir.endRx - ir.startRx) * e;
        const ry = ir.startRy + (ir.endRy - ir.startRy) * e;
        const lw = Math.max(2, ir.bandWidth * (1 - p * 0.55));
        const ph = ir.phase + elapsed * 0.008;

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        traceWarpedEllipse(ctx, ir.cx, ir.cy, rx, ry, ir.warpAmp, ir.lobes, ph, 52);
        ctx.strokeStyle = `rgba(10, 2, 22, ${0.94 * fade})`;
        ctx.lineWidth = lw;
        ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';
        traceWarpedEllipse(
          ctx,
          ir.cx,
          ir.cy,
          rx + lw * 0.42,
          ry + lw * 0.42,
          ir.warpAmp * 1.1,
          ir.lobes,
          ph + 0.35,
          52
        );
        ctx.strokeStyle = ir.magenta
          ? `rgba(236, 72, 153, ${0.84 * fade})`
          : `rgba(168, 85, 247, ${0.86 * fade})`;
        ctx.lineWidth = Math.max(1.8, lw * 0.24);
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3C: Jagged Obsidian-Purple Tendrils Around Each cardRect
      // ---------------------------------------------------------------------
      for (const td of cardTendrils) {
        if (elapsed < td.spawnMs || elapsed > td.spawnMs + td.lifeMs) continue;
        const p = clamp01((elapsed - td.spawnMs) / td.lifeMs);
        const fade = p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.25);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Opaque obsidian outer & core pass for strong light-UI readability
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = `rgba(10, 2, 22, ${0.96 * fade})`;
        ctx.lineWidth = td.baseWidth * (1 - p * 0.45);
        tracePolyline(ctx, td.points);

        // Luminous electric-violet / magenta crackle edge
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = td.magenta
          ? `rgba(244, 114, 182, ${0.86 * fade})`
          : `rgba(192, 132, 252, ${0.88 * fade})`;
        ctx.lineWidth = Math.max(1.2, td.baseWidth * 0.34 * (1 - p * 0.4));
        tracePolyline(ctx, td.points);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Render Indigo Smoke Clouds (`source-over`)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(s.drag, step);
        s.vx *= dragPow;
        s.vy *= dragPow;
        s.x += s.vx * step;
        s.y += s.vy * step;
        s.rot += s.rotSpeed * step;
        s.size += s.growRate * dt;

        const p = s.life / s.maxLife;
        const alpha = s.alpha * (p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.35));
        stampRotated(ctx, indigoSmokeSprite, s.x, s.y, s.size, s.size, s.rot, alpha);
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Update & Render Scattering Shadow Wisps with Motion Trails
      // ---------------------------------------------------------------------
      for (let i = wisps.length - 1; i >= 0; i--) {
        const w = wisps[i];
        w.life += dt;
        if (w.life >= w.maxLife) {
          wisps.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(w.drag, step);
        w.vx *= dragPow;
        w.vy *= dragPow;
        const swirl = Math.sin(w.life * w.swirlFreq + w.swirlPhase) * w.swirlAmp;
        w.vx += -w.vy * swirl * 0.08 * step;
        w.vy += w.vx * swirl * 0.08 * step;
        w.x += w.vx * step;
        w.y += w.vy * step;
        w.rot += w.rotSpeed * step;

        w.trail.push({ x: w.x, y: w.y });
        if (w.trail.length > 7) w.trail.shift();

        const p = w.life / w.maxLife;
        const fade = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);

        ctx.save();
        if (w.kind === 'obsidian') {
          ctx.globalCompositeOperation = 'source-over';
          if (w.trail.length >= 2) {
            ctx.strokeStyle = `rgba(10, 2, 22, ${0.68 * fade})`;
            ctx.lineWidth = Math.max(1.8, w.size * 0.24 * (1 - p * 0.5));
            ctx.lineCap = 'round';
            tracePolyline(ctx, w.trail);
          }
          stampRotated(
            ctx,
            obsidianCoreSprite,
            w.x,
            w.y,
            w.size * (1.1 - p * 0.35),
            w.size * (1.1 - p * 0.35),
            w.rot,
            0.9 * fade
          );
        } else {
          ctx.globalCompositeOperation = 'lighter';
          if (w.trail.length >= 2) {
            ctx.strokeStyle =
              w.kind === 'magenta'
                ? `rgba(236, 72, 153, ${0.58 * fade})`
                : `rgba(168, 85, 247, ${0.62 * fade})`;
            ctx.lineWidth = Math.max(1.4, w.size * 0.18 * (1 - p * 0.5));
            ctx.lineCap = 'round';
            tracePolyline(ctx, w.trail);
          }
          const sprite = w.kind === 'magenta' ? magentaFlareSprite : violetGlowSprite;
          stampRotated(
            ctx,
            sprite,
            w.x,
            w.y,
            w.size * (1 - p * 0.3),
            w.size * (1 - p * 0.3),
            w.rot,
            0.86 * fade
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Render Sharp Dark Shards
      // ---------------------------------------------------------------------
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.life += dt;
        if (sh.life >= sh.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(sh.drag, step);
        sh.vx *= dragPow;
        sh.vy *= dragPow;
        sh.x += sh.vx * step;
        sh.y += sh.vy * step;
        sh.rot += sh.rotSpeed * step;

        sh.trail.push({ x: sh.x, y: sh.y });
        if (sh.trail.length > 5) sh.trail.shift();

        const p = sh.life / sh.maxLife;
        const fade = clamp01(1 - Math.pow(p, 1.35));
        const hl = sh.length * 0.5 * (1 - p * 0.25);
        const hw = sh.width * 0.5 * (1 - p * 0.3);

        ctx.save();
        if (sh.trail.length >= 2) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = sh.magenta
            ? `rgba(244, 114, 182, ${0.46 * fade})`
            : `rgba(192, 132, 252, ${0.48 * fade})`;
          ctx.lineWidth = Math.max(1, hw * 0.9);
          ctx.lineCap = 'round';
          tracePolyline(ctx, sh.trail);
        }

        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(10, 2, 22, ${0.95 * fade})`;
        ctx.beginPath();
        ctx.moveTo(hl, 0);
        ctx.lineTo(0, -hw);
        ctx.lineTo(-hl * 0.72, 0);
        ctx.lineTo(0, hw);
        ctx.closePath();
        ctx.fill();

        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = sh.magenta
          ? `rgba(244, 114, 182, ${0.88 * fade})`
          : `rgba(216, 180, 254, ${0.90 * fade})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // undo camera shake
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, viewW, viewH);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

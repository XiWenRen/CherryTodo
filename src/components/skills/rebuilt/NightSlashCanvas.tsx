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
  phase: number;
  isCrimson: boolean;
}

interface SlashEvent {
  cx: number;
  cy: number;
  angle: number;
  length: number;
  curvature: number;
  thickness: number;
  startMs: number;
  cutMs: number;
  holdMs: number;
  fadeMs: number;
  isPrimary: boolean;
  isCrimsonLead: boolean;
  hasSplit: boolean;
  spawnedFx: boolean;
  flipCurve: number;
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
  rot: number;
  rotSpeed: number;
  color: 'crimson' | 'violet' | 'white';
  trail: Point[];
}

interface InkPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  growRate: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  splatter: boolean;
}

interface InkDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  trail: Point[];
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  vr: number;
  drag: number;
  life: number;
  maxLife: number;
  width: number;
  rot: number;
  aspectY: number;
  crimson: boolean;
}

interface SpeedStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  width: number;
  life: number;
  maxLife: number;
  crimson: boolean;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (8 bespoke sprites, ZERO ctx.shadowBlur)
// ---------------------------------------------------------------------------

function createObsidianSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string,
    c2: string
  ) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(0.84, c2);
    g.addColorStop(1, 'rgba(10, 2, 20, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(
    size * 0.5,
    size * 0.52,
    size * 0.44,
    'rgba(10, 2, 20, 0.94)',
    'rgba(24, 6, 44, 0.78)',
    'rgba(59, 7, 100, 0.28)'
  );
  drawLobe(
    size * 0.34,
    size * 0.42,
    size * 0.28,
    'rgba(12, 3, 24, 0.88)',
    'rgba(46, 16, 101, 0.54)',
    'rgba(88, 28, 135, 0.14)'
  );
  drawLobe(
    size * 0.66,
    size * 0.44,
    size * 0.27,
    'rgba(10, 2, 20, 0.86)',
    'rgba(76, 5, 25, 0.42)',
    'rgba(10, 2, 20, 0.12)'
  );
  drawLobe(
    size * 0.48,
    size * 0.3,
    size * 0.24,
    'rgba(18, 4, 34, 0.80)',
    'rgba(59, 7, 100, 0.42)',
    'rgba(10, 2, 20, 0.08)'
  );

  return c;
}

function createInkSplatterSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const spikes = 14;

  // Jagged opaque sumi-e ink burst silhouette
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const jitter = 0.72 + Math.sin(i * 3.7) * 0.24 + Math.cos(i * 5.3) * 0.14;
    const r = size * (isOuter ? 0.38 : 0.18) * jitter;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const g = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.46);
  g.addColorStop(0, 'rgba(10, 2, 20, 0.96)');
  g.addColorStop(0.62, 'rgba(30, 8, 52, 0.86)');
  g.addColorStop(0.9, 'rgba(126, 34, 206, 0.38)');
  g.addColorStop(1, 'rgba(10, 2, 20, 0)');
  ctx.fillStyle = g;
  ctx.fill();

  // Sharp peripheral ink droplets
  for (let d = 0; d < 8; d++) {
    const a = d * 0.785 + 0.31;
    const dist = size * (0.34 + (d % 3) * 0.06);
    const rx = cx + Math.cos(a) * dist;
    const ry = cy + Math.sin(a) * dist;
    const rad = size * (0.025 + (d % 2) * 0.018);
    ctx.fillStyle = d % 3 === 0 ? 'rgba(159, 18, 57, 0.85)' : 'rgba(10, 2, 20, 0.92)';
    ctx.beginPath();
    ctx.ellipse(rx, ry, rad * 1.45, rad * 0.82, a, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createVioletFlareSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(250, 232, 255, 0.96)');
  grad.addColorStop(0.22, 'rgba(192, 132, 252, 0.82)');
  grad.addColorStop(0.5, 'rgba(168, 85, 247, 0.46)');
  grad.addColorStop(0.78, 'rgba(88, 28, 135, 0.18)');
  grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrimsonFlareSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 241, 242, 0.98)');
  grad.addColorStop(0.24, 'rgba(244, 63, 94, 0.84)');
  grad.addColorStop(0.54, 'rgba(190, 18, 60, 0.46)');
  grad.addColorStop(0.82, 'rgba(136, 19, 55, 0.18)');
  grad.addColorStop(1, 'rgba(136, 19, 55, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createGlintStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft crimson-violet backdrop glow
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.34);
  halo.addColorStop(0, 'rgba(255, 241, 242, 0.9)');
  halo.addColorStop(0.32, 'rgba(244, 63, 94, 0.62)');
  halo.addColorStop(0.68, 'rgba(168, 85, 247, 0.28)');
  halo.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Razor 4-point blade glint spikes
  const drawSpike = (ang: number, len: number, thick: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thick, len, 0);
    ctx.quadraticCurveTo(0, thick, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpike(0, size * 0.48, size * 0.052, 'rgba(244, 63, 94, 0.85)');
  drawSpike(Math.PI * 0.5, size * 0.38, size * 0.044, 'rgba(168, 85, 247, 0.88)');
  drawSpike(0, size * 0.42, size * 0.022, 'rgba(255, 255, 255, 0.98)');
  drawSpike(Math.PI * 0.5, size * 0.32, size * 0.02, 'rgba(255, 241, 242, 0.96)');
  drawSpike(Math.PI * 0.25, size * 0.22, size * 0.018, 'rgba(232, 121, 249, 0.82)');
  drawSpike(-Math.PI * 0.25, size * 0.22, size * 0.018, 'rgba(251, 113, 133, 0.82)');

  return c;
}

function createCrescentBladeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const halfL = width * 0.46;

  // Build crescent blade ribbon: outer leading arc + inner trailing arc
  const traceCrescent = (bulgeOuter: number, bulgeInner: number, scaleL = 1) => {
    const l = halfL * scaleL;
    ctx.beginPath();
    ctx.moveTo(cx - l, cy + height * 0.08);
    ctx.quadraticCurveTo(cx, cy - height * bulgeOuter, cx + l, cy + height * 0.08);
    ctx.quadraticCurveTo(cx, cy - height * bulgeInner, cx - l, cy + height * 0.08);
    ctx.closePath();
  };

  // Layer 1: Wide violet-crimson outer aura rim
  traceCrescent(0.46, 0.14, 1.0);
  const auraGrad = ctx.createLinearGradient(cx - halfL, cy, cx + halfL, cy);
  auraGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
  auraGrad.addColorStop(0.28, 'rgba(168, 85, 247, 0.72)');
  auraGrad.addColorStop(0.55, 'rgba(244, 63, 94, 0.90)');
  auraGrad.addColorStop(0.84, 'rgba(168, 85, 247, 0.70)');
  auraGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = auraGrad;
  ctx.fill();

  // Layer 2: Bold opaque obsidian-black blade core body (LIGHT UI contrast)
  traceCrescent(0.39, 0.21, 0.94);
  const coreGrad = ctx.createLinearGradient(cx - halfL, cy, cx + halfL, cy);
  coreGrad.addColorStop(0, 'rgba(10, 2, 20, 0.2)');
  coreGrad.addColorStop(0.18, 'rgba(10, 2, 20, 0.98)');
  coreGrad.addColorStop(0.5, 'rgba(10, 2, 20, 1)');
  coreGrad.addColorStop(0.82, 'rgba(10, 2, 20, 0.98)');
  coreGrad.addColorStop(1, 'rgba(10, 2, 20, 0.2)');
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Layer 3: Crisp razor leading edge highlight
  traceCrescent(0.42, 0.37, 0.88);
  const edgeGrad = ctx.createLinearGradient(cx - halfL, cy, cx + halfL, cy);
  edgeGrad.addColorStop(0, 'rgba(255, 241, 242, 0)');
  edgeGrad.addColorStop(0.3, 'rgba(244, 63, 94, 0.88)');
  edgeGrad.addColorStop(0.5, 'rgba(255, 241, 242, 0.98)');
  edgeGrad.addColorStop(0.7, 'rgba(232, 121, 249, 0.88)');
  edgeGrad.addColorStop(1, 'rgba(255, 241, 242, 0)');
  ctx.fillStyle = edgeGrad;
  ctx.fill();

  return c;
}

function createSlashScarSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const halfL = width * 0.48;

  const needle = (len: number, halfH: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - len, cy);
    ctx.quadraticCurveTo(cx, cy - halfH, cx + len, cy);
    ctx.quadraticCurveTo(cx, cy + halfH, cx - len, cy);
    ctx.closePath();
  };

  // Wide crimson-violet energy sheath
  const g1 = ctx.createLinearGradient(cx - halfL, cy, cx + halfL, cy);
  g1.addColorStop(0, 'rgba(168, 85, 247, 0)');
  g1.addColorStop(0.3, 'rgba(168, 85, 247, 0.65)');
  g1.addColorStop(0.5, 'rgba(244, 63, 94, 0.95)');
  g1.addColorStop(0.7, 'rgba(168, 85, 247, 0.65)');
  g1.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = g1;
  needle(halfL, height * 0.44);
  ctx.fill();

  // Sharp incandescent inner needle
  const g2 = ctx.createLinearGradient(cx - halfL * 0.86, cy, cx + halfL * 0.86, cy);
  g2.addColorStop(0, 'rgba(255, 241, 242, 0)');
  g2.addColorStop(0.42, 'rgba(255, 241, 242, 0.95)');
  g2.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  g2.addColorStop(0.58, 'rgba(255, 241, 242, 0.95)');
  g2.addColorStop(1, 'rgba(255, 241, 242, 0)');
  ctx.fillStyle = g2;
  needle(halfL * 0.86, height * 0.14);
  ctx.fill();

  return c;
}

function createSparkDiamondSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.48);
  ctx.lineTo(cx + size * 0.18, cy);
  ctx.lineTo(cx, cy + size * 0.48);
  ctx.lineTo(cx - size * 0.18, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 241, 242, 0.98)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.3);
  ctx.lineTo(cx + size * 0.09, cy);
  ctx.lineTo(cx, cy + size * 0.3);
  ctx.lineTo(cx - size * 0.09, cy);
  ctx.closePath();
  ctx.fill();

  return c;
}

// ---------------------------------------------------------------------------
// Math & Drawing Helpers (Zero shadowBlur, LIGHT-UI safe layering)
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function getTargetCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  alpha: number
) {
  if (alpha <= 0.005 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

/**
 * Draws a razor-sharp crescent slash stroke in strict LIGHT-UI contrast order:
 * 1) `source-over` bold opaque obsidian-black core (`#0A0214`) & deep violet-crimson body
 * 2) `lighter` blazing `#A855F7` & `#F43F5E` edge flares + crisp `#FFF1F2` leading edge
 */
function drawNightCrescentSlash(
  ctx: CanvasRenderingContext2D,
  slash: SlashEvent,
  headT: number,
  tailT: number,
  alpha: number
) {
  if (alpha <= 0.005 || headT <= tailT + 0.01) return;

  const halfL = slash.length * 0.5;
  const curve = slash.curvature * slash.flipCurve;
  const segments = 20;

  // Parametric quadratic bezier in local slash coordinates (x along blade)
  const evalLocal = (t: number) => {
    const x = -halfL + t * slash.length;
    const y = Math.sin(t * Math.PI) * curve;
    const dx = slash.length;
    const dy = Math.cos(t * Math.PI) * Math.PI * curve;
    const len = Math.hypot(dx, dy) || 1;
    // Normal pointing outward from curve apex
    return { x, y, nx: -dy / len, ny: dx / len };
  };

  const buildRibbon = (thickScale: number, normalShift: number) => {
    const topPts: Point[] = [];
    const botPts: Point[] = [];
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      const t = tailT + (headT - tailT) * f;
      const p = evalLocal(t);
      // Taper smoothly at both tips, thickest slightly ahead of center
      const taper = Math.sin(Math.pow(f, 0.85) * Math.PI);
      const halfW = slash.thickness * thickScale * taper;
      const ox = p.nx * normalShift;
      const oy = p.ny * normalShift;
      topPts.push({ x: p.x + p.nx * halfW + ox, y: p.y + p.ny * halfW + oy });
      botPts.push({ x: p.x - p.nx * halfW + ox, y: p.y - p.ny * halfW + oy });
    }
    ctx.beginPath();
    ctx.moveTo(topPts[0].x, topPts[0].y);
    for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
    for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(slash.cx, slash.cy);
  ctx.rotate(slash.angle);

  // --- PASS 1: source-over bold dark body & opaque obsidian core ---
  ctx.globalCompositeOperation = 'source-over';

  // Wide deep-violet/wine shadow blade sheath
  ctx.globalAlpha = 0.72 * alpha;
  ctx.fillStyle = slash.isCrimsonLead ? '#4C0519' : '#2E1065';
  buildRibbon(1.42, 0);
  ctx.fill();

  // Bold opaque obsidian-black core stroke (#0A0214) — pops violently on light UI
  ctx.globalAlpha = 0.98 * alpha;
  ctx.fillStyle = '#0A0214';
  buildRibbon(0.96, 0);
  ctx.fill();

  // Thin crisp dark-violet outline along trailing wake
  ctx.globalAlpha = 0.85 * alpha;
  ctx.fillStyle = slash.isCrimsonLead ? '#9F1239' : '#6B21A8';
  buildRibbon(0.45, -slash.thickness * 0.56 * slash.flipCurve);
  ctx.fill();

  // --- PASS 2: lighter neon crimson & violet edge flares ---
  ctx.globalCompositeOperation = 'lighter';

  // Violet flare envelope
  const violetGrad = ctx.createLinearGradient(-halfL, 0, halfL, 0);
  violetGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
  violetGrad.addColorStop(0.25, 'rgba(168, 85, 247, 0.78)');
  violetGrad.addColorStop(0.58, 'rgba(244, 63, 94, 0.88)');
  violetGrad.addColorStop(0.88, 'rgba(168, 85, 247, 0.72)');
  violetGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.globalAlpha = 0.82 * alpha;
  ctx.fillStyle = violetGrad;
  buildRibbon(0.62, slash.thickness * 0.58 * slash.flipCurve);
  ctx.fill();

  // Opposite razor crimson-magenta counter edge
  const crimsonGrad = ctx.createLinearGradient(-halfL, 0, halfL, 0);
  crimsonGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
  crimsonGrad.addColorStop(0.3, 'rgba(244, 63, 94, 0.88)');
  crimsonGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.86)');
  crimsonGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.globalAlpha = 0.76 * alpha;
  ctx.fillStyle = crimsonGrad;
  buildRibbon(0.36, -slash.thickness * 0.62 * slash.flipCurve);
  ctx.fill();

  // Blazing white-rose leading cutting edge
  ctx.globalAlpha = 0.96 * alpha;
  ctx.fillStyle = '#FFF1F2';
  buildRibbon(0.18, slash.thickness * 0.68 * slash.flipCurve);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const NightSlashCanvas: React.FC<SkillCanvasProps> = ({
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

    // Pre-bake 8 offscreen procedural sprites (zero shadowBlur during RAF)
    const obsidianSmokeSprite = createObsidianSmokeSprite(128);
    const inkSplatterSprite = createInkSplatterSprite(128);
    const violetFlareSprite = createVioletFlareSprite(128);
    const crimsonFlareSprite = createCrimsonFlareSprite(128);
    const glintStarSprite = createGlintStarSprite(128);
    const crescentBladeSprite = createCrescentBladeSprite(260, 110);
    const slashScarSprite = createSlashScarSprite(280, 38);
    const sparkDiamondSprite = createSparkDiamondSprite(48);

    const primaryImpact = getTargetCenter(target);
    const targetSpan = Math.max(115, Math.min(260, Math.hypot(target.width, target.height) * 0.72));
    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const aimAngle = Math.atan2(dy, dx);
    const aimDist = Math.max(80, Math.hypot(dx, dy));
    const ux = dx / aimDist;
    const uy = dy / aimDist;

    // Angle 1: Swirling shadow wisps around caster origin
    const chargeWisps: ChargeWisp[] = [];
    for (let i = 0; i < 22; i++) {
      chargeWisps.push({
        angle: (i / 22) * Math.PI * 2 + Math.random() * 0.25,
        startDist: 38 + Math.random() * 58,
        swirlSpeed: (i % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 1.8),
        pullSpeed: 0.78 + Math.random() * 0.22,
        size: 20 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2,
        isCrimson: i % 4 === 0,
      });
    }

    // Angle 2 & 3: Staggered volley of crescent claw slashes across target & cardRects
    const slashEvents: SlashEvent[] = [];

    // Rapid pre-volley claw slashes sweeping diagonally into target
    slashEvents.push(
      {
        cx: primaryImpact.x - targetSpan * 0.28,
        cy: primaryImpact.y - targetSpan * 0.14,
        angle: -0.68,
        length: targetSpan * 1.85,
        curvature: 36,
        thickness: 15,
        startMs: 280,
        cutMs: 85,
        holdMs: 210,
        fadeMs: 260,
        isPrimary: false,
        isCrimsonLead: false,
        hasSplit: false,
        spawnedFx: false,
        flipCurve: 1,
      },
      {
        cx: primaryImpact.x + targetSpan * 0.22,
        cy: primaryImpact.y + targetSpan * 0.08,
        angle: 0.56,
        length: targetSpan * 1.92,
        curvature: 42,
        thickness: 16,
        startMs: 335,
        cutMs: 82,
        holdMs: 230,
        fadeMs: 280,
        isPrimary: false,
        isCrimsonLead: true,
        hasSplit: false,
        spawnedFx: false,
        flipCurve: -1,
      },
      // Main Climax X-Cross Anime Slash #1 (primary heavy obsidian-crimson arc)
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        angle: -0.58,
        length: targetSpan * 2.45,
        curvature: 44,
        thickness: 25,
        startMs: 395,
        cutMs: 90,
        holdMs: 340,
        fadeMs: 420,
        isPrimary: true,
        isCrimsonLead: true,
        hasSplit: false,
        spawnedFx: false,
        flipCurve: 1,
      },
      // Main Climax X-Cross Anime Slash #2 (crossing rival cut)
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        angle: 0.62,
        length: targetSpan * 2.52,
        curvature: 46,
        thickness: 24,
        startMs: 465,
        cutMs: 90,
        holdMs: 330,
        fadeMs: 430,
        isPrimary: true,
        isCrimsonLead: false,
        hasSplit: false,
        spawnedFx: false,
        flipCurve: -1,
      },
      // Follow-through horizontal finisher razor crescent
      {
        cx: primaryImpact.x + targetSpan * 0.04,
        cy: primaryImpact.y - targetSpan * 0.02,
        angle: -0.09,
        length: targetSpan * 2.68,
        curvature: 28,
        thickness: 19,
        startMs: 565,
        cutMs: 85,
        holdMs: 280,
        fadeMs: 380,
        isPrimary: true,
        isCrimsonLead: true,
        hasSplit: false,
        spawnedFx: false,
        flipCurve: 1,
      }
    );

    // Secondary slashes across every cardRect so the whole target cluster gets torn through
    const uniqueCards = cardRects.slice(0, 8);
    uniqueCards.forEach((card, idx) => {
      const cCenter = getTargetCenter(card);
      const distToMain = Math.hypot(cCenter.x - primaryImpact.x, cCenter.y - primaryImpact.y);
      if (distToMain < 18 && uniqueCards.length > 1) return;
      const cardSpan = Math.max(84, Math.min(180, Math.hypot(card.width, card.height) * 0.72));
      const baseAngle = idx % 2 === 0 ? -0.62 + (idx % 3) * 0.08 : 0.58 - (idx % 3) * 0.07;
      slashEvents.push({
        cx: cCenter.x,
        cy: cCenter.y,
        angle: baseAngle,
        length: cardSpan * 1.55,
        curvature: 24,
        thickness: 12,
        startMs: 350 + idx * 38,
        cutMs: 75,
        holdMs: 210,
        fadeMs: 270,
        isPrimary: false,
        isCrimsonLead: idx % 2 === 1,
        hasSplit: false,
        spawnedFx: false,
        flipCurve: idx % 2 === 0 ? 1 : -1,
      });
    });

    // Stateful physics arrays
    const sparks: SparkParticle[] = [];
    const inkPuffs: InkPuff[] = [];
    const inkDrops: InkDrop[] = [];
    const shockRings: ShockRing[] = [];
    const speedStreaks: SpeedStreak[] = [];

    let shakeMag = 0;
    let flashAlpha = 0;
    let spawnedDash = false;
    let spawnedClimaxRing = false;

    const spawnSlashBurst = (s: SlashEvent) => {
      const count = s.isPrimary ? 24 : 9;
      const dirX = Math.cos(s.angle);
      const dirY = Math.sin(s.angle);
      const normX = -dirY;
      const normY = dirX;

      // High-velocity crimson / violet spark shower along cut direction
      for (let i = 0; i < count; i++) {
        const along = (Math.random() - 0.5) * s.length * 0.65;
        const speed = (s.isPrimary ? 3.8 : 2.4) + Math.random() * (s.isPrimary ? 8.2 : 4.2);
        const spread = (Math.random() - 0.5) * 0.9;
        const vAng = (i % 2 === 0 ? s.angle : s.angle + Math.PI) + spread;
        const color: SparkParticle['color'] =
          i % 5 === 0 ? 'white' : i % 2 === 0 ? 'crimson' : 'violet';

        sparks.push({
          x: s.cx + dirX * along,
          y: s.cy + dirY * along,
          vx: Math.cos(vAng) * speed,
          vy: Math.sin(vAng) * speed,
          drag: 0.92 + Math.random() * 0.03,
          gravity: 0.14 + Math.random() * 0.08,
          life: 0,
          maxLife: 280 + Math.random() * 340,
          size: (s.isPrimary ? 10 : 7) + Math.random() * 10,
          rot: vAng + Math.PI * 0.5,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          color,
          trail: [],
        });
      }

      // Billowing dark obsidian smoke & sumi-e ink splatter wisps
      const puffCount = s.isPrimary ? 10 : 4;
      for (let i = 0; i < puffCount; i++) {
        const along = (Math.random() - 0.5) * s.length * 0.55;
        const side = (Math.random() - 0.5) * 18;
        inkPuffs.push({
          x: s.cx + dirX * along + normX * side,
          y: s.cy + dirY * along + normY * side,
          vx: dirX * ((Math.random() - 0.5) * 2.2) + normX * side * 0.05,
          vy: dirY * ((Math.random() - 0.5) * 2.2) - (0.6 + Math.random() * 1.4),
          drag: 0.94,
          life: 0,
          maxLife: 460 + Math.random() * 340,
          size: (s.isPrimary ? 46 : 30) + Math.random() * 34,
          growRate: s.isPrimary ? 0.08 : 0.05,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.025,
          alpha: s.isPrimary ? 0.88 : 0.68,
          splatter: i % 3 === 0,
        });
      }

      // Flying obsidian ink droplets
      const dropCount = s.isPrimary ? 14 : 5;
      for (let i = 0; i < dropCount; i++) {
        const along = (Math.random() - 0.5) * s.length * 0.5;
        const speed = 2.6 + Math.random() * (s.isPrimary ? 6.8 : 3.8);
        const vAng = s.angle + (Math.random() - 0.5) * 1.35 + (i % 2 === 0 ? 0 : Math.PI);
        inkDrops.push({
          x: s.cx + dirX * along,
          y: s.cy + dirY * along,
          vx: Math.cos(vAng) * speed,
          vy: Math.sin(vAng) * speed - 0.6,
          drag: 0.93,
          gravity: 0.22,
          life: 0,
          maxLife: 340 + Math.random() * 300,
          size: (s.isPrimary ? 4.5 : 3.2) + Math.random() * 4.5,
          rot: vAng,
          trail: [],
        });
      }

      // Expanding dark-crimson shock ring on primary cuts
      if (s.isPrimary) {
        shockRings.push({
          x: s.cx,
          y: s.cy,
          r: 18,
          vr: 11.5,
          drag: 0.91,
          life: 0,
          maxLife: 430,
          width: 12,
          rot: s.angle,
          aspectY: 0.56,
          crimson: s.isCrimsonLead,
        });
        shakeMag = Math.max(shakeMag, 12);
        flashAlpha = Math.max(flashAlpha, 0.34);
      } else {
        shakeMag = Math.max(shakeMag, 4.5);
      }
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(34, Math.max(1, now - prevTime));
      const dtFactor = dt / 16.67;
      prevTime = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const endFade =
        elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Damped camera shake decay
      shakeMag *= Math.pow(0.84, dtFactor);
      const sx = shakeMag > 0.25 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const sy = shakeMag > 0.25 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(sx, sy);

      // -------------------------------------------------------------------
      // Backdrop: Sinister indigo-black dim (source-over for crisp light UI)
      // -------------------------------------------------------------------
      const dimIn = clamp01(elapsed / 180);
      const dimPeak =
        elapsed > 360 && elapsed < 760
          ? 0.26 + Math.sin(clamp01((elapsed - 360) / 400) * Math.PI) * 0.16
          : 0.24;
      const dimAlpha = dimIn * dimPeak * endFade;
      if (dimAlpha > 0.005) {
        const bgGrad = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          targetSpan * 0.2,
          primaryImpact.x,
          primaryImpact.y,
          Math.max(width, height) * 0.78
        );
        bgGrad.addColorStop(0, `rgba(18, 4, 34, ${dimAlpha * 0.55})`);
        bgGrad.addColorStop(0.55, `rgba(10, 2, 20, ${dimAlpha * 0.92})`);
        bgGrad.addColorStop(1, `rgba(5, 1, 12, ${dimAlpha * 1.12})`);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-30, -30, width + 60, height + 60);
      }

      // -------------------------------------------------------------------
      // Angle 1: Caster Charge / Blade Glint & Shadow Wisp Coil (0 - 340ms)
      // -------------------------------------------------------------------
      if (elapsed <= 340) {
        const chargeP = clamp01(elapsed / 250);
        const chargeFade = elapsed > 235 ? clamp01(1 - (elapsed - 235) / 105) : 1;

        // Opaque obsidian vortex disc behind caster
        stampRotated(
          ctx,
          obsidianSmokeSprite,
          origin.x,
          origin.y,
          76 + chargeP * 48,
          76 + chargeP * 48,
          elapsed * 0.006,
          0.74 * chargeFade
        );

        // Contracting shadow-crimson ring around origin
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.8 * chargeFade;
        ctx.strokeStyle = '#0A0214';
        ctx.lineWidth = 6.5 * (1 - chargeP * 0.35);
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 18 + (1 - easeOutCubic(chargeP)) * 56, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#A855F7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 18 + (1 - easeOutCubic(chargeP)) * 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Swirling shadow wisps pulling inward
        for (const w of chargeWisps) {
          const dist = w.startDist * (1 - easeInOutQuad(chargeP) * w.pullSpeed);
          const ang = w.angle + chargeP * w.swirlSpeed;
          const wx = origin.x + Math.cos(ang) * dist;
          const wy = origin.y + Math.sin(ang) * dist;
          stampRotated(
            ctx,
            obsidianSmokeSprite,
            wx,
            wy,
            w.size * (0.7 + 0.3 * (1 - chargeP)),
            w.size * (0.7 + 0.3 * (1 - chargeP)),
            ang + w.phase,
            0.72 * chargeFade
          );
          if (w.isCrimson) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            stampRotated(
              ctx,
              crimsonFlareSprite,
              wx,
              wy,
              w.size * 0.65,
              w.size * 0.65,
              ang,
              0.7 * chargeFade
            );
            ctx.restore();
          }
        }

        // Sharp double anime blade glint flashes near origin
        const glint1 =
          elapsed >= 60 && elapsed <= 185
            ? Math.sin(clamp01((elapsed - 60) / 125) * Math.PI)
            : 0;
        const glint2 =
          elapsed >= 170 && elapsed <= 285
            ? Math.sin(clamp01((elapsed - 170) / 115) * Math.PI)
            : 0;
        const glintPeak = Math.max(glint1, glint2 * 1.15);
        if (glintPeak > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const gSz = 54 + glintPeak * 76;
          stampRotated(
            ctx,
            glintStarSprite,
            origin.x + ux * 16,
            origin.y + uy * 16,
            gSz,
            gSz,
            aimAngle * 0.25 - 0.18,
            0.96 * glintPeak
          );
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // Angle 1→2 Bridge: Lunge Afterimage Dash Streaks (210 - 440ms)
      // -------------------------------------------------------------------
      if (!spawnedDash && elapsed >= 210) {
        spawnedDash = true;
        for (let i = 0; i < 12; i++) {
          const offset = (i - 5.5) * 18;
          const nx = -uy;
          const ny = ux;
          speedStreaks.push({
            x: origin.x + nx * offset + ux * (Math.random() * 40),
            y: origin.y + ny * offset + uy * (Math.random() * 40),
            vx: ux * (22 + Math.random() * 14),
            vy: uy * (22 + Math.random() * 14),
            length: 80 + Math.random() * 90,
            width: 3 + Math.random() * 5,
            life: 0,
            maxLife: 190 + Math.random() * 120,
            crimson: i % 2 === 0,
          });
        }
      }

      // Update & draw lunge dash streaks
      for (let i = speedStreaks.length - 1; i >= 0; i--) {
        const st = speedStreaks[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          speedStreaks.splice(i, 1);
          continue;
        }
        st.x += st.vx * dtFactor;
        st.y += st.vy * dtFactor;
        const p = st.life / st.maxLife;
        const alpha = (1 - p) * endFade;
        const mag = Math.hypot(st.vx, st.vy) || 1;
        const tx = st.x - (st.vx / mag) * st.length;
        const ty = st.y - (st.vy / mag) * st.length;

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.85 * alpha;
        ctx.strokeStyle = '#0A0214';
        ctx.lineWidth = st.width * 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(st.x, st.y);
        ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.82 * alpha;
        ctx.strokeStyle = st.crimson ? '#F43F5E' : '#A855F7';
        ctx.lineWidth = st.width * 0.85;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(st.x, st.y);
        ctx.stroke();
        ctx.restore();
      }

      // Sweeping dark crescent blade projectile racing from origin to target
      if (elapsed >= 230 && elapsed <= 450) {
        const t = clamp01((elapsed - 230) / 185);
        const eased = easeOutCubic(t);
        const px = origin.x + (primaryImpact.x - origin.x) * eased;
        const py = origin.y + (primaryImpact.y - origin.y) * eased;
        const fade = t > 0.72 ? clamp01(1 - (t - 0.72) / 0.28) : 1;

        stampRotated(
          ctx,
          crescentBladeSprite,
          px,
          py,
          140 + eased * 75,
          68 + eased * 32,
          aimAngle + Math.PI * 0.5,
          0.95 * fade
        );
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          violetFlareSprite,
          px,
          py,
          96 + eased * 44,
          96 + eased * 44,
          aimAngle,
          0.55 * fade
        );
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Angle 3: Trigger primary climax shockwave burst around 450ms
      // -------------------------------------------------------------------
      if (!spawnedClimaxRing && elapsed >= 455) {
        spawnedClimaxRing = true;
        shockRings.push(
          {
            x: primaryImpact.x,
            y: primaryImpact.y,
            r: 22,
            vr: 16.5,
            drag: 0.90,
            life: 0,
            maxLife: 540,
            width: 18,
            rot: -0.18,
            aspectY: 0.62,
            crimson: true,
          },
          {
            x: primaryImpact.x,
            y: primaryImpact.y,
            r: 14,
            vr: 12.2,
            drag: 0.915,
            life: 0,
            maxLife: 590,
            width: 11,
            rot: 0.22,
            aspectY: 0.78,
            crimson: false,
          }
        );
        shakeMag = Math.max(shakeMag, 14.5);
        flashAlpha = Math.max(flashAlpha, 0.42);
      }

      // -------------------------------------------------------------------
      // Update & Draw Ink Puffs (UNDER slashes for dark smoky depth)
      // -------------------------------------------------------------------
      for (let i = inkPuffs.length - 1; i >= 0; i--) {
        const pf = inkPuffs[i];
        pf.life += dt;
        if (pf.life >= pf.maxLife) {
          inkPuffs.splice(i, 1);
          continue;
        }
        pf.x += pf.vx * dtFactor;
        pf.y += pf.vy * dtFactor;
        pf.vx *= Math.pow(pf.drag, dtFactor);
        pf.vy *= Math.pow(pf.drag, dtFactor);
        pf.rot += pf.rotSpeed * dtFactor;
        pf.size += pf.growRate * dt;

        const p = pf.life / pf.maxLife;
        const alpha = pf.alpha * Math.sin(clamp01(p * 3.5) * Math.PI * 0.5) * (1 - p) * endFade;
        stampRotated(
          ctx,
          pf.splatter ? inkSplatterSprite : obsidianSmokeSprite,
          pf.x,
          pf.y,
          pf.size,
          pf.size,
          pf.rot,
          alpha
        );
      }

      // -------------------------------------------------------------------
      // Update & Draw Expanding Dark-Crimson Shock Rings
      // -------------------------------------------------------------------
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const ring = shockRings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          shockRings.splice(i, 1);
          continue;
        }
        ring.r += ring.vr * dtFactor;
        ring.vr *= Math.pow(ring.drag, dtFactor);
        const p = ring.life / ring.maxLife;
        const alpha = (1 - p) * (1 - p * 0.4) * endFade;

        ctx.save();
        ctx.translate(ring.x, ring.y);
        ctx.rotate(ring.rot);
        ctx.scale(1, ring.aspectY);

        // Pass 1: bold opaque obsidian shockwave rim
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.88 * alpha;
        ctx.strokeStyle = '#0A0214';
        ctx.lineWidth = Math.max(2, ring.width * (1 - p * 0.65));
        ctx.beginPath();
        ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
        ctx.stroke();

        // Pass 2: neon crimson/violet flare rim
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.9 * alpha;
        ctx.strokeStyle = ring.crimson ? '#F43F5E' : '#A855F7';
        ctx.lineWidth = Math.max(1.2, ring.width * 0.42 * (1 - p * 0.6));
        ctx.beginPath();
        ctx.arc(0, 0, ring.r + 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Angle 2 & 3: Crescent Claw Slash Volley & X-Cross Anime Scars
      // -------------------------------------------------------------------
      for (const s of slashEvents) {
        const localT = elapsed - s.startMs;
        if (localT < 0) continue;

        const total = s.cutMs + s.holdMs + s.fadeMs;
        if (localT > total) continue;

        if (!s.spawnedFx && localT >= s.cutMs * 0.42) {
          s.spawnedFx = true;
          spawnSlashBurst(s);
        }

        const cutP = clamp01(localT / s.cutMs);
        const holdEnd = s.cutMs + s.holdMs;
        const fadeP = localT > holdEnd ? clamp01((localT - holdEnd) / s.fadeMs) : 0;

        const headT = easeOutCubic(cutP);
        const tailT = fadeP > 0 ? Math.pow(fadeP, 1.35) * 0.88 : 0;
        const alpha = (fadeP > 0 ? 1 - fadeP * 0.92 : 1) * endFade;

        // Slight dramatic quiver during X-cross scar hold
        const jitter =
          s.isPrimary && localT >= s.cutMs && localT < holdEnd
            ? Math.sin(elapsed * 0.14 + s.angle * 5) * 1.6
            : 0;
        const renderSlash = jitter !== 0 ? { ...s, cy: s.cy + jitter } : s;

        drawNightCrescentSlash(ctx, renderSlash, headT, tailT, alpha);

        // Razor scar core flash overlay for crisp anime cutting highlight
        if (localT < holdEnd + s.fadeMs * 0.55) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const scarAlpha =
            (s.isPrimary ? 0.9 : 0.65) *
            (localT < s.cutMs ? cutP : clamp01(1 - (localT - s.cutMs) / (s.holdMs + s.fadeMs * 0.55))) *
            endFade;
          stampRotated(
            ctx,
            slashScarSprite,
            renderSlash.cx,
            renderSlash.cy,
            s.length * (0.85 + 0.15 * headT),
            s.thickness * 1.65,
            s.angle,
            scarAlpha
          );
          ctx.restore();
        }
      }

      // Climax X-cross center diamond glint burst (410 - 760ms)
      if (elapsed >= 405 && elapsed <= 790) {
        const gp = clamp01((elapsed - 405) / 385);
        const gAlpha = Math.sin(gp * Math.PI) * endFade;
        const gSz = (targetSpan * 0.9 + Math.sin(gp * Math.PI) * targetSpan * 0.95);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          crimsonFlareSprite,
          primaryImpact.x,
          primaryImpact.y,
          gSz * 1.15,
          gSz * 1.15,
          0,
          0.52 * gAlpha
        );
        stampRotated(
          ctx,
          glintStarSprite,
          primaryImpact.x,
          primaryImpact.y,
          gSz * 1.05,
          gSz * 1.05,
          gp * 0.35,
          0.95 * gAlpha
        );
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Update & Draw Flying Obsidian Ink Droplets
      // -------------------------------------------------------------------
      for (let i = inkDrops.length - 1; i >= 0; i--) {
        const d = inkDrops[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          inkDrops.splice(i, 1);
          continue;
        }
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 5) d.trail.shift();

        d.x += d.vx * dtFactor;
        d.y += d.vy * dtFactor;
        d.vx *= Math.pow(d.drag, dtFactor);
        d.vy = d.vy * Math.pow(d.drag, dtFactor) + d.gravity * dtFactor;
        d.rot = Math.atan2(d.vy, d.vx);

        const p = d.life / d.maxLife;
        const alpha = (1 - p) * endFade;

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        if (d.trail.length > 1) {
          ctx.globalAlpha = 0.6 * alpha;
          ctx.strokeStyle = '#0A0214';
          ctx.lineWidth = d.size * 0.72 * (1 - p * 0.5);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          for (let k = 1; k < d.trail.length; k++) ctx.lineTo(d.trail[k].x, d.trail[k].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.96 * alpha;
        ctx.fillStyle = '#0A0214';
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, d.size * 1.45, d.size * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Update & Draw Violet / Crimson Spark Showers (with trails)
      // -------------------------------------------------------------------
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 6) sp.trail.shift();

        sp.x += sp.vx * dtFactor;
        sp.y += sp.vy * dtFactor;
        sp.vx *= Math.pow(sp.drag, dtFactor);
        sp.vy = sp.vy * Math.pow(sp.drag, dtFactor) + sp.gravity * dtFactor;
        sp.rot += sp.rotSpeed * dtFactor;

        const p = sp.life / sp.maxLife;
        const alpha = (1 - p) * endFade;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (sp.trail.length > 1) {
          ctx.globalAlpha = 0.72 * alpha;
          ctx.strokeStyle =
            sp.color === 'white'
              ? '#FFF1F2'
              : sp.color === 'crimson'
                ? '#F43F5E'
                : '#A855F7';
          ctx.lineWidth = Math.max(1.2, sp.size * 0.24 * (1 - p * 0.5));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let k = 1; k < sp.trail.length; k++) ctx.lineTo(sp.trail[k].x, sp.trail[k].y);
          ctx.stroke();
        }
        const sprite =
          sp.color === 'crimson'
            ? sparkDiamondSprite
            : sp.color === 'violet'
              ? violetFlareSprite
              : glintStarSprite;
        const sz = sp.size * (1 - p * 0.45);
        stampRotated(ctx, sprite, sp.x, sp.y, sz, sz * (sp.color === 'crimson' ? 1.5 : 1), sp.rot, alpha);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Crisp Hit-Flash Overlay (decays rapidly after each primary cut)
      // -------------------------------------------------------------------
      if (flashAlpha > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fGrad = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          10,
          primaryImpact.x,
          primaryImpact.y,
          targetSpan * 2.4
        );
        fGrad.addColorStop(0, `rgba(255, 241, 242, ${flashAlpha * 0.9})`);
        fGrad.addColorStop(0.35, `rgba(244, 63, 94, ${flashAlpha * 0.55})`);
        fGrad.addColorStop(0.7, `rgba(168, 85, 247, ${flashAlpha * 0.25})`);
        fGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(-30, -30, width + 60, height + 60);
        ctx.restore();
        flashAlpha *= Math.pow(0.76, dtFactor);
      }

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
    />
  );
};

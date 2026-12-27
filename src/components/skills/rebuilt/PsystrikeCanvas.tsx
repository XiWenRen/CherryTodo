import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeOrb {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullPower: number;
  size: number;
  violet: boolean;
  orbitTilt: number;
  phase: number;
}

interface CrystalShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  tumblePhase: number;
  tumbleSpeed: number;
  size: number;
  life: number;
  maxLife: number;
  variant: 0 | 1;
  alpha: number;
  trail: Point[];
  bright: boolean;
}

interface PsiEmber {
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
  violet: boolean;
  trail: Point[];
}

interface SparkGlint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
}

interface DistortionPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
}

interface ShockRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  startR: number;
  endR: number;
  tiltAngle: number;
  aspectY: number;
  warpAmp: number;
  warpLobes: number;
  phase: number;
  lineWidth: number;
  bright: boolean;
}

interface CardImpactState {
  cx: number;
  cy: number;
  rect: RectBox;
  delayMs: number;
  triggered: boolean;
  domeSize: number;
  angle: number;
}

// ---------------------------------------------------------------------------
// Deterministic-friendly math helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

function easeOutExpo(t: number): number {
  const c = clamp01(t);
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function getTargetCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

function buildFractalArc(from: Point, to: Point, segments: number, jitter: number, seed: number): Point[] {
  const pts: Point[] = [from];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI);
    const wave = Math.sin(t * 17.3 + seed * 6.7) * 0.65 + Math.cos(t * 31.1 - seed * 4.3) * 0.35;
    const off = wave * jitter * envelope;
    pts.push({
      x: from.x + dx * t + nx * off,
      y: from.y + dy * t + ny * off,
    });
  }
  pts.push(to);
  return pts;
}

function drawPolyline(ctx: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}

function drawWarpedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  warpAmp: number,
  lobes: number,
  phase: number,
  steps = 48
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1 + Math.sin(a * lobes + phase) * warpAmp;
    const x = Math.cos(a) * rx * wobble;
    const y = Math.sin(a) * ry * wobble;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function stampSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rot: number,
  alpha: number
) {
  if (alpha <= 0.005 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.translate(cx, cy);
  if (rot !== 0) ctx.rotate(rot);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Procedural Offscreen Sprite Bakers (7 custom sprites, zero blur APIs)
// ---------------------------------------------------------------------------

/** 1. Luminous magenta-pink-white psychic core flare */
function createPsiGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 250, 255, 1.0)');
  g.addColorStop(0.18, 'rgba(249, 168, 255, 0.94)');
  g.addColorStop(0.42, 'rgba(232, 121, 249, 0.68)');
  g.addColorStop(0.7, 'rgba(168, 85, 247, 0.28)');
  g.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 2. Deep indigo-violet outer telekinetic pressure aura */
function createVioletAuraSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(217, 70, 239, 0.88)');
  g.addColorStop(0.32, 'rgba(147, 51, 234, 0.66)');
  g.addColorStop(0.65, 'rgba(88, 28, 135, 0.36)');
  g.addColorStop(1, 'rgba(30, 12, 62, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 3. Pre-baked deep plum-indigo nebula puff for light-UI dark backing */
function createPsiNebulaSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(28, 10, 52, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.5, size * 0.52, size * 0.45, 'rgba(76, 29, 149, 0.72)', 'rgba(46, 16, 101, 0.38)');
  stampLobe(size * 0.34, size * 0.42, size * 0.31, 'rgba(112, 26, 117, 0.54)', 'rgba(59, 7, 100, 0.24)');
  stampLobe(size * 0.66, size * 0.44, size * 0.29, 'rgba(134, 25, 143, 0.48)', 'rgba(46, 16, 101, 0.20)');
  stampLobe(size * 0.49, size * 0.31, size * 0.26, 'rgba(88, 28, 135, 0.46)', 'rgba(28, 10, 52, 0.16)');
  return c;
}

/** 4. Concentric harmonic warped psi-ring sprite */
function createWarpedPsiRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const baseR = size * 0.39;

  // Wide deep-violet contrast halo
  ctx.lineWidth = size * 0.085;
  ctx.strokeStyle = 'rgba(76, 29, 149, 0.62)';
  drawWarpedEllipse(ctx, cx, cy, baseR, baseR, 0, 0.055, 6, 0.2, 64);

  // Vibrant magenta middle ring
  ctx.lineWidth = size * 0.042;
  ctx.strokeStyle = 'rgba(217, 70, 239, 0.90)';
  drawWarpedEllipse(ctx, cx, cy, baseR, baseR, 0, 0.055, 6, 0.2, 64);

  // Inner harmonic satellite ring
  ctx.lineWidth = size * 0.018;
  ctx.strokeStyle = 'rgba(240, 171, 252, 0.85)';
  drawWarpedEllipse(ctx, cx, cy, baseR * 0.84, baseR * 0.84, 0, 0.04, 8, 1.3, 64);

  // Razor pink-white energy rim
  ctx.lineWidth = size * 0.012;
  ctx.strokeStyle = 'rgba(255, 250, 255, 0.98)';
  drawWarpedEllipse(ctx, cx, cy, baseR * 1.005, baseR * 1.005, 0, 0.055, 6, 0.2, 64);
  return c;
}

/** 5. Faceted opaque violet-magenta crystal shard (2 sharp silhouettes) */
function createCrystalShardSprite(size: number, variant: 0 | 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const verts: Point[] =
    variant === 0
      ? [
          { x: cx, y: size * 0.06 },
          { x: size * 0.72, y: size * 0.36 },
          { x: size * 0.61, y: size * 0.84 },
          { x: cx, y: size * 0.95 },
          { x: size * 0.36, y: size * 0.76 },
          { x: size * 0.29, y: size * 0.38 },
        ]
      : [
          { x: size * 0.52, y: size * 0.08 },
          { x: size * 0.82, y: size * 0.48 },
          { x: size * 0.56, y: size * 0.92 },
          { x: size * 0.24, y: size * 0.66 },
          { x: size * 0.19, y: size * 0.32 },
        ];

  const tracePoly = (pts: Point[]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };

  // Dark plum outer bevel for high visibility over light UI
  tracePoly(verts);
  const bodyGrad = ctx.createLinearGradient(0, 0, size, size);
  bodyGrad.addColorStop(0, '#581c87');
  bodyGrad.addColorStop(0.38, '#a21caf');
  bodyGrad.addColorStop(0.75, '#6b21a8');
  bodyGrad.addColorStop(1, '#2e1065');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Upper bright facet
  const ridgePt: Point = variant === 0 ? { x: cx * 0.96, y: cy * 0.92 } : { x: size * 0.48, y: size * 0.46 };
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[1].x, verts[1].y);
  ctx.lineTo(ridgePt.x, ridgePt.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(240, 171, 252, 0.85)';
  ctx.fill();

  // Left lit facet
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(ridgePt.x, ridgePt.y);
  ctx.lineTo(verts[verts.length - 1].x, verts[verts.length - 1].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(217, 70, 239, 0.72)';
  ctx.fill();

  // Specular center-edge highlight facet
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[1].x, verts[1].y);
  ctx.lineTo(cx + size * 0.04, cy * 0.78);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 250, 255, 0.9)';
  ctx.fill();

  // Crisp plum-indigo outline + inner crease lines
  tracePoly(verts);
  ctx.lineWidth = Math.max(1.5, size * 0.032);
  ctx.strokeStyle = 'rgba(46, 16, 101, 0.96)';
  ctx.stroke();

  ctx.lineWidth = Math.max(1, size * 0.018);
  ctx.strokeStyle = 'rgba(255, 240, 255, 0.9)';
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(ridgePt.x, ridgePt.y);
  ctx.lineTo(verts[2].x, verts[2].y);
  ctx.stroke();

  return c;
}

/** 6. Crystallized violet shatter dome shell with fracture web */
function createShockDomeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.44;

  // Translucent deep violet shell (darker rim for light-UI contrast)
  const shellGrad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  shellGrad.addColorStop(0, 'rgba(255, 245, 255, 0.34)');
  shellGrad.addColorStop(0.55, 'rgba(168, 85, 247, 0.28)');
  shellGrad.addColorStop(0.84, 'rgba(112, 26, 117, 0.72)');
  shellGrad.addColorStop(0.95, 'rgba(232, 121, 249, 0.92)');
  shellGrad.addColorStop(1, 'rgba(59, 7, 100, 0)');
  ctx.fillStyle = shellGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer geodesic polygon rim
  ctx.strokeStyle = 'rgba(59, 7, 100, 0.9)';
  ctx.lineWidth = Math.max(2, size * 0.018);
  ctx.beginPath();
  const sides = 12;
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2 + 0.12;
    const rr = r * (0.93 + (i % 2 === 0 ? 0.03 : -0.02));
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Radial shatter fractures
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.clip();

  const spokes = 11;
  for (let i = 0; i < spokes; i++) {
    const ang = (i / spokes) * Math.PI * 2 + Math.sin(i * 3.1) * 0.16;
    const endPt = {
      x: cx + Math.cos(ang) * r * 0.98,
      y: cy + Math.sin(ang) * r * 0.98,
    };
    const pts = buildFractalArc({ x: cx, y: cy }, endPt, 6, size * 0.038, i * 1.9);
    ctx.strokeStyle = 'rgba(46, 16, 101, 0.72)';
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    drawPolyline(ctx, pts);
    ctx.strokeStyle = 'rgba(255, 244, 255, 0.94)';
    ctx.lineWidth = Math.max(0.8, size * 0.007);
    drawPolyline(ctx, pts);
  }

  // Concentric spiderweb crack rings
  for (const ringMul of [0.34, 0.62, 0.84]) {
    ctx.strokeStyle = 'rgba(240, 171, 252, 0.65)';
    ctx.lineWidth = Math.max(0.9, size * 0.008);
    drawWarpedEllipse(ctx, cx, cy, r * ringMul, r * ringMul, 0, 0.06, 7, ringMul * 5.2, 24);
  }

  ctx.restore();
  return c;
}

/** 7. Crisp 4-point telekinetic starburst glint */
function createPsiStarburstSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outer = size * 0.48;
  const inner = size * 0.085;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.32);
  halo.addColorStop(0, 'rgba(255, 250, 255, 0.95)');
  halo.addColorStop(0.42, 'rgba(232, 121, 249, 0.65)');
  halo.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 252, 255, 0.98)';
  ctx.beginPath();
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

// ---------------------------------------------------------------------------
// PsystrikeCanvas (psychic_psystrike — 精神击破)
// ---------------------------------------------------------------------------

export const PsystrikeCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1460,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 7 procedural offscreen sprites
    const psiGlowSprite = createPsiGlowSprite(128);
    const violetAuraSprite = createVioletAuraSprite(160);
    const psiNebulaSprite = createPsiNebulaSprite(160);
    const warpedRingSprite = createWarpedPsiRingSprite(192);
    const shardSpriteA = createCrystalShardSprite(72, 0);
    const shardSpriteB = createCrystalShardSprite(72, 1);
    const shockDomeSprite = createShockDomeSprite(256);
    const starburstSprite = createPsiStarburstSprite(96);

    const shardSprites: [HTMLCanvasElement, HTMLCanvasElement] = [shardSpriteA, shardSpriteB];

    // Resolve hit targets
    const safeTargets = cardRects.length > 0 ? cardRects : [target];
    const primaryRect = target || safeTargets[0];
    const primaryCenter = getTargetCenter(primaryRect);

    const dxAll = primaryCenter.x - origin.x;
    const dyAll = primaryCenter.y - origin.y;
    const distAll = Math.max(1, Math.hypot(dxAll, dyAll));
    const ux = dxAll / distAll;
    const uy = dyAll / distAll;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(dyAll, dxAll);

    // Compression point floats slightly ahead of caster origin
    const muzzlePt: Point = {
      x: origin.x + ux * 28,
      y: origin.y + uy * 28,
    };

    // Build cascading impact states for every target cardRect
    const impactStates: CardImpactState[] = safeTargets.slice(0, 6).map((rect, idx) => {
      const c = getTargetCenter(rect);
      const isPrimary = Math.hypot(c.x - primaryCenter.x, c.y - primaryCenter.y) < 12;
      const dist = Math.hypot(c.x - primaryCenter.x, c.y - primaryCenter.y);
      const delayMs = isPrimary ? 380 : Math.min(540, 415 + idx * 34 + dist * 0.14);
      const baseSize = Math.max(rect.width, rect.height);
      return {
        cx: c.x,
        cy: c.y,
        rect,
        delayMs,
        triggered: false,
        domeSize: isPrimary ? Math.max(240, baseSize * 1.48) : Math.max(168, baseSize * 1.18),
        angle: Math.atan2(c.y - muzzlePt.y, c.x - muzzlePt.x),
      };
    });

    // Angle 1: 28 orbiting & compressing psychic orbs
    const chargeOrbs: ChargeOrb[] = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
      startDist: 62 + Math.random() * 98,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (4.2 + Math.random() * 4.4),
      pullPower: 0.92 + Math.random() * 0.12,
      size: 14 + Math.random() * 18,
      violet: i % 3 === 0,
      orbitTilt: 0.58 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
    }));

    // Stateful physics arrays
    const shards: CrystalShard[] = [];
    const embers: PsiEmber[] = [];
    const glints: SparkGlint[] = [];
    const puffs: DistortionPuff[] = [];
    const rings: ShockRing[] = [];

    const spawnBurstAtCard = (state: CardImpactState, isPrimary: boolean) => {
      const shardCount = isPrimary ? 34 : 16;
      const emberCount = isPrimary ? 24 : 10;
      const puffCount = isPrimary ? 7 : 4;
      const glintCount = isPrimary ? 16 : 8;

      // Dark plum-indigo distortion puffs (painted source-over for light UI contrast)
      for (let i = 0; i < puffCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * (isPrimary ? 5.2 : 3.4);
        puffs.push({
          x: state.cx + (Math.random() - 0.5) * 24,
          y: state.cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0,
          maxLife: 480 + Math.random() * 340,
          size: (isPrimary ? 96 : 68) + Math.random() * 46,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          alpha: isPrimary ? 0.62 : 0.44,
        });
      }

      // Faceted opaque crystal shard explosion
      for (let i = 0; i < shardCount; i++) {
        const a = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const spd = (isPrimary ? 5.2 : 3.6) + Math.random() * (isPrimary ? 11.4 : 7.8);
        const startOff = 6 + Math.random() * 18;
        shards.push({
          x: state.cx + Math.cos(a) * startOff,
          y: state.cy + Math.sin(a) * startOff,
          vx: Math.cos(a) * spd + Math.cos(state.angle) * (1.2 + Math.random() * 2.2),
          vy: Math.sin(a) * spd - (0.6 + Math.random() * 1.4),
          rot: a + Math.PI * 0.5,
          rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (0.09 + Math.random() * 0.24),
          tumblePhase: Math.random() * Math.PI * 2,
          tumbleSpeed: 0.012 + Math.random() * 0.018,
          size: (isPrimary ? 16 : 12) + Math.random() * (isPrimary ? 24 : 16),
          life: 0,
          maxLife: 540 + Math.random() * 420,
          variant: i % 2 === 0 ? 0 : 1,
          alpha: 0.96,
          trail: [],
          bright: i % 3 === 0,
        });
      }

      // Swirling psychic embers with trails
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.4 + Math.random() * (isPrimary ? 8.6 : 5.8);
        embers.push({
          x: state.cx + (Math.random() - 0.5) * 16,
          y: state.cy + (Math.random() - 0.5) * 16,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.6,
          life: 0,
          maxLife: 460 + Math.random() * 440,
          size: 8 + Math.random() * 14,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.012 + Math.random() * 0.014,
          swirlAmp: 0.14 + Math.random() * 0.2,
          violet: i % 2 === 0,
          trail: [],
        });
      }

      // Crisp 4-point telekinetic glints
      for (let i = 0; i < glintCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 5.2;
        glints.push({
          x: state.cx + (Math.random() - 0.5) * state.rect.width * 0.65,
          y: state.cy + (Math.random() - 0.5) * state.rect.height * 0.65,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 1.1,
          life: 0,
          maxLife: 380 + Math.random() * 420,
          size: 14 + Math.random() * 20,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Expanding warped shock rings
      rings.push({
        x: state.cx,
        y: state.cy,
        life: 0,
        maxLife: isPrimary ? 620 : 460,
        startR: 18,
        endR: isPrimary ? 290 : 185,
        tiltAngle: state.angle,
        aspectY: 0.88,
        warpAmp: 0.075,
        warpLobes: 6,
        phase: Math.random() * Math.PI * 2,
        lineWidth: isPrimary ? 9 : 6,
        bright: true,
      });

      if (isPrimary) {
        rings.push({
          x: state.cx,
          y: state.cy,
          life: 0,
          maxLife: 780,
          startR: 26,
          endR: 410,
          tiltAngle: state.angle + 0.35,
          aspectY: 0.56,
          warpAmp: 0.095,
          warpLobes: 8,
          phase: 1.4,
          lineWidth: 5.5,
          bright: false,
        });
        rings.push({
          x: state.cx,
          y: state.cy,
          life: 0,
          maxLife: 880,
          startR: 12,
          endR: 350,
          tiltAngle: state.angle - 0.42,
          aspectY: 0.94,
          warpAmp: 0.055,
          warpLobes: 10,
          phase: 2.7,
          lineWidth: 3.5,
          bright: true,
        });
      }
    };

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;
    let lastTrailSpawnTs = 0;
    let lastRingSpawnTs = 0;
    let lastLanceShardTs = 0;

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(4, now - prevTs));
      const dtScale = dt / 16.667;
      prevTs = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Compute camera shake (peaks on primary shatter impact ~380-560ms)
      let shakeAmp = 0;
      for (const st of impactStates) {
        if (elapsed >= st.delayMs && elapsed < st.delayMs + 340) {
          const sp = (elapsed - st.delayMs) / 340;
          const isP = Math.hypot(st.cx - primaryCenter.x, st.cy - primaryCenter.y) < 12;
          shakeAmp = Math.max(shakeAmp, (isP ? 14.5 : 6.5) * Math.pow(1 - sp, 1.8));
        }
      }
      const shakeX = shakeAmp > 0.1 ? (Math.sin(elapsed * 0.11) + Math.cos(elapsed * 0.27)) * shakeAmp * 0.55 : 0;
      const shakeY = shakeAmp > 0.1 ? (Math.cos(elapsed * 0.14) - Math.sin(elapsed * 0.23)) * shakeAmp * 0.55 : 0;

      // ---------------------------------------------------------------------
      // Backdrop Dim (LIGHT UI contrast: deep indigo/plum source-over)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(elapsed / 200);
      const dimOut = elapsed > 1060 ? 1 - easeInCubic((elapsed - 1060) / (durationMs - 1060)) : 1;
      const dimBoost = elapsed >= 340 && elapsed <= 580 ? 0.12 * Math.sin(((elapsed - 340) / 240) * Math.PI) : 0;
      const dimAlpha = clamp01(dimIn * dimOut * (0.50 + dimBoost));

      if (dimAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(19, 8, 42, ${dimAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);

        // Focused deep plum vignette centered slightly toward target
        const vg = ctx.createRadialGradient(
          primaryCenter.x,
          primaryCenter.y,
          Math.min(width, height) * 0.08,
          primaryCenter.x,
          primaryCenter.y,
          Math.max(width, height) * 0.85
        );
        vg.addColorStop(0, `rgba(76, 29, 149, ${(dimAlpha * 0.22).toFixed(3)})`);
        vg.addColorStop(0.55, `rgba(46, 16, 101, ${(dimAlpha * 0.36).toFixed(3)})`);
        vg.addColorStop(1, `rgba(15, 6, 34, ${(dimAlpha * 0.68).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Trigger staggered card shatter impacts
      // ---------------------------------------------------------------------
      for (let i = 0; i < impactStates.length; i++) {
        const st = impactStates[i];
        if (!st.triggered && elapsed >= st.delayMs) {
          st.triggered = true;
          const isPrimary = Math.hypot(st.cx - primaryCenter.x, st.cy - primaryCenter.y) < 12;
          spawnBurstAtCard(st, isPrimary);
        }
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge (0 - 390ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 410) {
        const chargeP = clamp01(elapsed / 320);
        const easedCharge = easeOutCubic(chargeP);
        const chargeFade = elapsed > 315 ? clamp01(1 - (elapsed - 315) / 95) : 1;

        // Dark plum backing aura around caster for crisp light-UI silhouette
        stampSprite(
          ctx,
          psiNebulaSprite,
          muzzlePt.x,
          muzzlePt.y,
          96 + easedCharge * 110,
          96 + easedCharge * 110,
          elapsed * 0.008,
          0.72 * chargeFade
        );

        // Warped telekinetic pressure rings around origin
        ctx.save();
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const cycle = ((elapsed * 0.0032 + rIdx * 0.33) % 1);
          const rx = (28 + cycle * 118) * (1 - chargeP * 0.25);
          const ry = rx * (0.42 + rIdx * 0.14);
          const rAlpha = Math.sin(cycle * Math.PI) * 0.78 * chargeFade;
          ctx.strokeStyle = `rgba(76, 29, 149, ${(rAlpha * 0.75).toFixed(3)})`;
          ctx.lineWidth = 5.2;
          drawWarpedEllipse(ctx, origin.x, origin.y, rx, ry, aimAngle + rIdx * 0.45, 0.08, 6, elapsed * 0.015 + rIdx);
          ctx.strokeStyle = `rgba(232, 121, 249, ${rAlpha.toFixed(3)})`;
          ctx.lineWidth = 2.2;
          drawWarpedEllipse(ctx, origin.x, origin.y, rx, ry, aimAngle + rIdx * 0.45, 0.08, 6, elapsed * 0.015 + rIdx);
        }
        ctx.restore();

        // Pre-baked rotating warped ring collapsing toward muzzle
        const collapseScale = 1.45 - easedCharge * 0.92;
        stampSprite(
          ctx,
          warpedRingSprite,
          muzzlePt.x,
          muzzlePt.y,
          140 * collapseScale,
          140 * collapseScale,
          -elapsed * 0.012,
          0.82 * chargeFade * (0.35 + 0.65 * easedCharge)
        );

        // 28 orbiting luminous magenta-violet psychic orbs compressing inward
        for (const orb of chargeOrbs) {
          const pull = Math.pow(chargeP, 1.45) * orb.pullPower;
          const dist = Math.max(2, orb.startDist * (1 - pull));
          const ang = orb.angle + elapsed * 0.001 * orb.swirlSpeed;
          const localX = Math.cos(ang) * dist;
          const localY = Math.sin(ang) * dist * orb.orbitTilt;
          const ox = muzzlePt.x + localX * Math.cos(aimAngle) - localY * Math.sin(aimAngle);
          const oy = muzzlePt.y + localX * Math.sin(aimAngle) + localY * Math.cos(aimAngle);

          // Connecting telekinetic arc on peak compression
          if (chargeP > 0.45 && orb.violet) {
            const arcPts = buildFractalArc(
              { x: ox, y: oy },
              muzzlePt,
              5,
              10 * (1 - chargeP * 0.5),
              elapsed * 0.02 + orb.phase
            );
            ctx.strokeStyle = `rgba(217, 70, 239, ${(0.55 * chargeFade).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            drawPolyline(ctx, arcPts);
          }

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampSprite(
            ctx,
            orb.violet ? violetAuraSprite : psiGlowSprite,
            ox,
            oy,
            orb.size * (0.7 + 0.55 * chargeP),
            orb.size * (0.7 + 0.55 * chargeP),
            0,
            0.9 * chargeFade
          );
          ctx.restore();
        }

        // Compressed singularity core
        const coreSz = 38 + easedCharge * 74;
        stampSprite(ctx, violetAuraSprite, muzzlePt.x, muzzlePt.y, coreSz * 1.45, coreSz * 1.45, 0, 0.9 * chargeFade);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampSprite(ctx, psiGlowSprite, muzzlePt.x, muzzlePt.y, coreSz, coreSz, 0, 0.98 * chargeFade);
        stampSprite(ctx, starburstSprite, muzzlePt.x, muzzlePt.y, coreSz * 1.1, coreSz * 1.1, elapsed * 0.014, 0.88 * chargeFade);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Trajectory / Shock-Lance Blast (285 - 595ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 285 && elapsed <= 595) {
        const travelP = clamp01((elapsed - 285) / 115);
        const easedTravel = easeOutExpo(travelP);
        const beamFade = elapsed > 455 ? clamp01(1 - (elapsed - 455) / 140) : 1;

        const headPt: Point = {
          x: muzzlePt.x + dxAll * easedTravel,
          y: muzzlePt.y + dyAll * easedTravel,
        };

        // Emit concentric warping corridor rings & high-speed lance shards
        if (elapsed - lastRingSpawnTs > 32 && elapsed < 445) {
          lastRingSpawnTs = elapsed;
          const rt = Math.max(0.12, easedTravel * 0.88);
          rings.push({
            x: muzzlePt.x + dxAll * rt,
            y: muzzlePt.y + dyAll * rt,
            life: 0,
            maxLife: 340,
            startR: 26,
            endR: 132,
            tiltAngle: aimAngle,
            aspectY: 0.42,
            warpAmp: 0.065,
            warpLobes: 6,
            phase: elapsed * 0.02,
            lineWidth: 5.5,
            bright: true,
          });
        }

        if (elapsed - lastLanceShardTs > 18 && elapsed < 460) {
          lastLanceShardTs = elapsed;
          for (let s = 0; s < 2; s++) {
            const bt = Math.max(0.1, Math.min(1, easedTravel * (0.3 + Math.random() * 0.65)));
            const side = s === 0 ? 1 : -1;
            const off = (12 + Math.random() * 20) * side;
            shards.push({
              x: muzzlePt.x + dxAll * bt + px * off,
              y: muzzlePt.y + dyAll * bt + py * off,
              vx: ux * (4 + Math.random() * 5) + px * side * (2.5 + Math.random() * 3.5),
              vy: uy * (4 + Math.random() * 5) + py * side * (2.5 + Math.random() * 3.5),
              rot: aimAngle + Math.PI * 0.5 + side * 0.4,
              rotSpeed: side * (0.14 + Math.random() * 0.16),
              tumblePhase: Math.random() * Math.PI * 2,
              tumbleSpeed: 0.015,
              size: 11 + Math.random() * 12,
              life: 0,
              maxLife: 340 + Math.random() * 200,
              variant: s === 0 ? 0 : 1,
              alpha: 0.9,
              trail: [],
              bright: true,
            });
          }
        }

        if (elapsed - lastTrailSpawnTs > 20 && elapsed < 480) {
          lastTrailSpawnTs = elapsed;
          for (let k = 0; k < 2; k++) {
            const bt = Math.max(0.05, Math.min(1, easedTravel * (0.2 + Math.random() * 0.8)));
            embers.push({
              x: muzzlePt.x + dxAll * bt + (Math.random() - 0.5) * 34,
              y: muzzlePt.y + dyAll * bt + (Math.random() - 0.5) * 34,
              vx: ux * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 3.2,
              vy: uy * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 3.2,
              life: 0,
              maxLife: 360 + Math.random() * 260,
              size: 10 + Math.random() * 12,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.014,
              swirlAmp: 0.14,
              violet: k === 0,
              trail: [],
            });
          }
        }

        // Source-over dark plum-indigo shock sleeve for light-UI readability
        const drawShockLance = (from: Point, to: Point, widthScale: number, alpha: number) => {
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const lnx = -dy / len;
          const lny = dx / len;
          const baseW = 24 * widthScale;
          const headW = 46 * widthScale;

          // Deep indigo/plum tapered sleeve
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          const sleeveGrad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
          sleeveGrad.addColorStop(0, `rgba(59, 7, 100, ${(0.88 * alpha).toFixed(3)})`);
          sleeveGrad.addColorStop(0.55, `rgba(112, 26, 117, ${(0.94 * alpha).toFixed(3)})`);
          sleeveGrad.addColorStop(1, `rgba(168, 85, 247, ${(0.98 * alpha).toFixed(3)})`);
          ctx.fillStyle = sleeveGrad;
          ctx.beginPath();
          ctx.moveTo(from.x + lnx * baseW * 0.45, from.y + lny * baseW * 0.45);
          ctx.lineTo(to.x + lnx * headW * 0.65, to.y + lny * headW * 0.65);
          ctx.lineTo(to.x + (dx / len) * 28 * widthScale, to.y + (dy / len) * 28 * widthScale);
          ctx.lineTo(to.x - lnx * headW * 0.65, to.y - lny * headW * 0.65);
          ctx.lineTo(from.x - lnx * baseW * 0.45, from.y - lny * baseW * 0.45);
          ctx.closePath();
          ctx.fill();

          // Luminous magenta inner lance
          const magGrad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
          magGrad.addColorStop(0, `rgba(192, 38, 211, ${(0.8 * alpha).toFixed(3)})`);
          magGrad.addColorStop(0.6, `rgba(232, 121, 249, ${(0.95 * alpha).toFixed(3)})`);
          magGrad.addColorStop(1, `rgba(255, 240, 255, ${(1.0 * alpha).toFixed(3)})`);
          ctx.fillStyle = magGrad;
          ctx.beginPath();
          ctx.moveTo(from.x + lnx * baseW * 0.25, from.y + lny * baseW * 0.25);
          ctx.lineTo(to.x + lnx * headW * 0.34, to.y + lny * headW * 0.34);
          ctx.lineTo(to.x + (dx / len) * 20 * widthScale, to.y + (dy / len) * 20 * widthScale);
          ctx.lineTo(to.x - lnx * headW * 0.34, to.y - lny * headW * 0.34);
          ctx.lineTo(from.x - lnx * baseW * 0.25, from.y - lny * baseW * 0.25);
          ctx.closePath();
          ctx.fill();

          // Incandescent pink-white core beam ('lighter')
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(255, 250, 255, ${(0.98 * alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(from.x + lnx * baseW * 0.1, from.y + lny * baseW * 0.1);
          ctx.lineTo(to.x + lnx * headW * 0.14, to.y + lny * headW * 0.14);
          ctx.lineTo(to.x + (dx / len) * 14 * widthScale, to.y + (dy / len) * 14 * widthScale);
          ctx.lineTo(to.x - lnx * headW * 0.14, to.y - lny * headW * 0.14);
          ctx.lineTo(from.x - lnx * baseW * 0.1, from.y - lny * baseW * 0.1);
          ctx.closePath();
          ctx.fill();

          // Jagged helical psychic distortion arcs along the lance
          for (let h = 0; h < 2; h++) {
            const pts: Point[] = [];
            const steps = 16;
            const sign = h === 0 ? 1 : -1;
            for (let i = 0; i <= steps; i++) {
              const t = i / steps;
              const env = Math.sin(t * Math.PI);
              const wave = Math.sin(t * 14 - elapsed * 0.045 + h * Math.PI) * 26 * widthScale * env * sign;
              const jag = Math.cos(i * 4.7 + elapsed * 0.08) * 6 * env;
              pts.push({
                x: from.x + dx * t + lnx * (wave + jag),
                y: from.y + dy * t + lny * (wave + jag),
              });
            }
            ctx.strokeStyle = `rgba(240, 171, 252, ${(0.82 * alpha).toFixed(3)})`;
            ctx.lineWidth = 3.2 * widthScale;
            drawPolyline(ctx, pts);
            ctx.strokeStyle = `rgba(255, 255, 255, ${(0.96 * alpha).toFixed(3)})`;
            ctx.lineWidth = 1.2 * widthScale;
            drawPolyline(ctx, pts);
          }

          // Piercing lance tip flare
          stampSprite(ctx, psiGlowSprite, to.x, to.y, 118 * widthScale, 118 * widthScale, 0, 0.96 * alpha);
          stampSprite(
            ctx,
            starburstSprite,
            to.x,
            to.y,
            138 * widthScale,
            138 * widthScale,
            aimAngle + elapsed * 0.015,
            0.9 * alpha
          );
          ctx.restore();
        };

        // Main colossal shock-lance
        drawShockLance(muzzlePt, headPt, 1.15, beamFade);

        // Two flanking converging psychic shock-lances for extra spectacle
        const flankSpan = Math.min(92, Math.max(46, distAll * 0.22));
        for (const side of [-1, 1]) {
          const midPt: Point = {
            x: muzzlePt.x + dxAll * 0.32 + px * flankSpan * side,
            y: muzzlePt.y + dyAll * 0.32 + py * flankSpan * side,
          };
          const flankStart: Point = {
            x: muzzlePt.x + px * flankSpan * 0.45 * side,
            y: muzzlePt.y + py * flankSpan * 0.45 * side,
          };
          const flankHead: Point = {
            x: midPt.x + (headPt.x - midPt.x) * clamp01(easedTravel * 1.05),
            y: midPt.y + (headPt.y - midPt.y) * clamp01(easedTravel * 1.05),
          };
          drawShockLance(flankStart, flankHead, 0.42, beamFade * 0.8);
        }
      }

      // ---------------------------------------------------------------------
      // Update & draw dark plum distortion puffs (source-over backing layer)
      // ---------------------------------------------------------------------
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.vx *= Math.pow(0.94, dtScale);
        p.vy *= Math.pow(0.94, dtScale);
        p.rot += p.rotSpeed * dtScale;
        const lp = p.life / p.maxLife;
        const sz = p.size * (0.7 + lp * 0.95);
        const a = p.alpha * (1 - easeInCubic(lp));
        stampSprite(ctx, psiNebulaSprite, p.x, p.y, sz, sz, p.rot, a);
      }

      // ---------------------------------------------------------------------
      // Angle 3: Crystallized Violet Shatter Domes over every cardRect
      // ---------------------------------------------------------------------
      for (const st of impactStates) {
        if (!st.triggered) continue;
        const localElapsed = elapsed - st.delayMs;
        if (localElapsed > 760) continue;

        const isPrimary = Math.hypot(st.cx - primaryCenter.x, st.cy - primaryCenter.y) < 12;
        const dp = clamp01(localElapsed / 520);
        const easeD = easeOutExpo(dp);
        const domeAlpha = localElapsed < 140 ? 1 : clamp01(1 - (localElapsed - 140) / 620);
        const domeSz = st.domeSize * (0.28 + easeD * 1.15);

        // Opaque-rimmed violet shatter dome first (source-over)
        stampSprite(
          ctx,
          shockDomeSprite,
          st.cx,
          st.cy,
          domeSz,
          domeSz,
          st.angle + localElapsed * 0.0012,
          domeAlpha * (isPrimary ? 0.96 : 0.84)
        );

        // Warped pre-baked psychic shock ring expanding outward
        stampSprite(
          ctx,
          warpedRingSprite,
          st.cx,
          st.cy,
          domeSz * 1.24,
          domeSz * 1.24,
          -localElapsed * 0.0025 + st.angle,
          domeAlpha * (isPrimary ? 0.86 : 0.68)
        );

        // Incandescent magenta-white detonation core ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const flashSz = domeSz * (0.72 + (1 - dp) * 0.25);
        stampSprite(ctx, psiGlowSprite, st.cx, st.cy, flashSz, flashSz, 0, Math.pow(domeAlpha, 1.3));
        if (localElapsed < 280) {
          const starA = clamp01(1 - localElapsed / 280);
          stampSprite(
            ctx,
            starburstSprite,
            st.cx,
            st.cy,
            domeSz * 1.15,
            domeSz * 1.15,
            localElapsed * 0.006,
            starA
          );
        }
        ctx.restore();

        // Sharp fracture lightning arcs radiating out of the shattering dome
        if (localElapsed < 360) {
          const arcFade = clamp01(1 - localElapsed / 360);
          const arcCount = isPrimary ? 6 : 3;
          for (let aIdx = 0; aIdx < arcCount; aIdx++) {
            const ang = (aIdx / arcCount) * Math.PI * 2 + st.angle + Math.floor(localElapsed / 55) * 0.35;
            const rLen = domeSz * 0.62;
            const pts = buildFractalArc(
              { x: st.cx, y: st.cy },
              { x: st.cx + Math.cos(ang) * rLen, y: st.cy + Math.sin(ang) * rLen },
              6,
              18,
              aIdx * 2.3 + Math.floor(localElapsed / 50)
            );
            ctx.strokeStyle = `rgba(192, 38, 211, ${(0.85 * arcFade).toFixed(3)})`;
            ctx.lineWidth = 4;
            drawPolyline(ctx, pts);
            ctx.strokeStyle = `rgba(255, 250, 255, ${(0.95 * arcFade).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            drawPolyline(ctx, pts);
          }
        }
      }

      // ---------------------------------------------------------------------
      // Update & draw expanding warped ShockRings
      // ---------------------------------------------------------------------
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          rings.splice(i, 1);
          continue;
        }
        const rp = ring.life / ring.maxLife;
        const easeR = easeOutCubic(rp);
        const radius = ring.startR + (ring.endR - ring.startR) * easeR;
        const a = Math.pow(1 - rp, 1.35);

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = `rgba(76, 29, 149, ${(0.75 * a).toFixed(3)})`;
        ctx.lineWidth = ring.lineWidth * (1.2 - rp * 0.5);
        drawWarpedEllipse(
          ctx,
          ring.x,
          ring.y,
          radius,
          radius * ring.aspectY,
          ring.tiltAngle,
          ring.warpAmp,
          ring.warpLobes,
          ring.phase + rp * 2.4
        );

        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = ring.bright
          ? `rgba(240, 171, 252, ${(0.92 * a).toFixed(3)})`
          : `rgba(192, 38, 211, ${(0.8 * a).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, ring.lineWidth * 0.52 * (1 - rp * 0.45));
        drawWarpedEllipse(
          ctx,
          ring.x,
          ring.y,
          radius,
          radius * ring.aspectY,
          ring.tiltAngle,
          ring.warpAmp,
          ring.warpLobes,
          ring.phase + rp * 2.4
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & draw Opaque Faceted Crystal Shards (source-over first!)
      // ---------------------------------------------------------------------
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.vx *= Math.pow(0.956, dtScale);
        s.vy *= Math.pow(0.956, dtScale);
        s.vy += 0.14 * dtScale; // slight gravity for weighty physical scatter
        s.rot += s.rotSpeed * dtScale;
        s.tumblePhase += s.tumbleSpeed * dt;

        const lp = s.life / s.maxLife;
        const a = s.alpha * (lp < 0.72 ? 1 : 1 - (lp - 0.72) / 0.28);
        const tumbleX = 0.42 + 0.58 * Math.abs(Math.cos(s.tumblePhase));

        // Motion ribbon trail
        if (s.trail.length >= 2) {
          ctx.strokeStyle = `rgba(192, 38, 211, ${(0.42 * a).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, s.size * 0.16);
          drawPolyline(ctx, s.trail);
        }

        // Opaque crystal shard sprite
        stampSprite(
          ctx,
          shardSprites[s.variant],
          s.x,
          s.y,
          s.size * tumbleX,
          s.size,
          s.rot,
          a
        );

        // Specular pink-white additive glint on bright shards
        if (s.bright && a > 0.25) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampSprite(ctx, psiGlowSprite, s.x, s.y, s.size * 0.9, s.size * 0.9, 0, a * 0.52);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Update & draw PsiEmbers with swirling trails ('lighter')
      // ---------------------------------------------------------------------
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

        e.x += (e.vx + Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp * 6) * dtScale;
        e.y += (e.vy + Math.cos(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp * 4) * dtScale;
        e.vx *= Math.pow(0.96, dtScale);
        e.vy *= Math.pow(0.96, dtScale);

        const lp = e.life / e.maxLife;
        const a = Math.pow(1 - lp, 1.35);

        if (e.trail.length >= 2) {
          ctx.strokeStyle = e.violet
            ? `rgba(168, 85, 247, ${(0.55 * a).toFixed(3)})`
            : `rgba(240, 171, 252, ${(0.65 * a).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, e.size * 0.18 * (1 - lp * 0.5));
          drawPolyline(ctx, e.trail);
        }

        const sz = e.size * (0.65 + (1 - lp) * 0.55);
        stampSprite(ctx, e.violet ? violetAuraSprite : psiGlowSprite, e.x, e.y, sz * 1.4, sz * 1.4, 0, a * 0.92);
      }

      // ---------------------------------------------------------------------
      // Update & draw 4-point Telekinetic Spark Glints
      // ---------------------------------------------------------------------
      for (let i = glints.length - 1; i >= 0; i--) {
        const g = glints[i];
        g.life += dt;
        if (g.life >= g.maxLife) {
          glints.splice(i, 1);
          continue;
        }
        g.x += g.vx * dtScale;
        g.y += g.vy * dtScale;
        g.vx *= Math.pow(0.95, dtScale);
        g.vy *= Math.pow(0.95, dtScale);
        g.rot += g.rotSpeed * dtScale;

        const lp = g.life / g.maxLife;
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.04 + g.phase);
        const a = Math.pow(1 - lp, 1.2) * twinkle;
        const sz = g.size * (0.7 + (1 - lp) * 0.5);
        stampSprite(ctx, starburstSprite, g.x, g.y, sz, sz, g.rot, a);
      }
      ctx.restore();

      ctx.restore(); // undo camera shake

      // ---------------------------------------------------------------------
      // Impact Climax Full-Viewport Magenta-White Flash (375 - 565ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 375 && elapsed <= 565) {
        const fp = (elapsed - 375) / 190;
        const flashAlpha = fp < 0.22 ? fp / 0.22 : Math.pow(1 - (fp - 0.22) / 0.78, 1.8);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(
          primaryCenter.x,
          primaryCenter.y,
          10,
          primaryCenter.x,
          primaryCenter.y,
          Math.max(width, height) * 0.9
        );
        fg.addColorStop(0, `rgba(255, 245, 255, ${(0.52 * flashAlpha).toFixed(3)})`);
        fg.addColorStop(0.35, `rgba(232, 121, 249, ${(0.34 * flashAlpha).toFixed(3)})`);
        fg.addColorStop(1, `rgba(126, 34, 206, ${(0.14 * flashAlpha).toFixed(3)})`);
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [origin.x, origin.y, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

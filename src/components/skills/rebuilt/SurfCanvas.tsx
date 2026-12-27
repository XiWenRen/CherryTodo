import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface SwirlTendril {
  baseAngle: number;
  radiusStart: number;
  radiusEnd: number;
  spinSpeed: number;
  liftMax: number;
  width: number;
  phase: number;
}

interface PlumeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  grow: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  alpha: number;
  isCrest: boolean;
}

interface DropletParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface BubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  wobbleAmp: number;
  wobbleFreq: number;
  wobblePhase: number;
  size: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface GlintParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  life: number;
  maxLife: number;
}

interface MistParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  grow: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface RippleRing {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rxMax: number;
  life: number;
  maxLife: number;
  alpha: number;
  lineWidth: number;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuad(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

function rectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function getCardAnchors(target: RectBox, cardRects: RectBox[]): Point[] {
  if (cardRects.length > 0) {
    return cardRects.map((r) => rectCenter(r));
  }
  const cx = target.x + target.width * 0.5;
  const cy = target.y + target.height * 0.5;
  return [
    { x: cx, y: cy },
    { x: target.x + target.width * 0.24, y: cy },
    { x: target.x + target.width * 0.76, y: cy },
  ];
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Bakers (7 sprites, zero blur filter overhead)
// ---------------------------------------------------------------------------
function createOceanGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.22, 'rgba(186, 230, 253, 0.78)');
  grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.42)');
  grad.addColorStop(0.8, 'rgba(2, 132, 199, 0.14)');
  grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createDropletSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const rx = size * 0.3;

  // Soft ocean halo behind droplet
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(14, 165, 233, 0.48)');
  halo.addColorStop(1, 'rgba(3, 105, 161, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Teardrop oriented toward +X for velocity alignment
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.4, cy);
  ctx.quadraticCurveTo(cx - rx * 0.25, cy - rx * 1.02, cx + rx * 0.52, cy - rx * 0.88);
  ctx.arc(cx + rx * 0.38, cy, rx * 0.88, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.quadraticCurveTo(cx - rx * 0.25, cy + rx * 1.02, cx - rx * 1.4, cy);
  ctx.closePath();

  const body = ctx.createRadialGradient(
    cx + rx * 0.22,
    cy - rx * 0.24,
    1,
    cx,
    cy,
    rx * 1.38
  );
  body.addColorStop(0, '#BAE6FD');
  body.addColorStop(0.38, '#0EA5E9');
  body.addColorStop(0.76, '#0369A1');
  body.addColorStop(1, '#082F49');
  ctx.fillStyle = body;
  ctx.fill();

  // Sharp white specular crescent
  ctx.beginPath();
  ctx.ellipse(
    cx + rx * 0.4,
    cy - rx * 0.34,
    rx * 0.42,
    rx * 0.17,
    -Math.PI * 0.2,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  return c;
}

function createFoamPlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Under-shadow lobes in slate-cerulean so white foam reads sharply on light UI
  const underLobes = [
    { dx: 0, dy: size * 0.08, r: size * 0.38 },
    { dx: -size * 0.15, dy: size * 0.1, r: size * 0.26 },
    { dx: size * 0.16, dy: size * 0.09, r: size * 0.25 },
  ];
  for (const l of underLobes) {
    const grad = ctx.createRadialGradient(cx + l.dx, cy + l.dy, 0, cx + l.dx, cy + l.dy, l.r);
    grad.addColorStop(0, 'rgba(3, 105, 161, 0.46)');
    grad.addColorStop(0.55, 'rgba(14, 165, 233, 0.28)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + l.dx, cy + l.dy, l.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Frothy bright seafoam lobes
  const foamLobes = [
    { dx: 0, dy: -size * 0.02, r: size * 0.34 },
    { dx: -size * 0.16, dy: -size * 0.05, r: size * 0.24 },
    { dx: size * 0.16, dy: -size * 0.04, r: size * 0.23 },
    { dx: -size * 0.08, dy: size * 0.06, r: size * 0.2 },
    { dx: size * 0.09, dy: size * 0.05, r: size * 0.21 },
  ];
  for (const l of foamLobes) {
    const grad = ctx.createRadialGradient(
      cx + l.dx - l.r * 0.15,
      cy + l.dy - l.r * 0.2,
      0,
      cx + l.dx,
      cy + l.dy,
      l.r
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.52, 'rgba(224, 242, 254, 0.78)');
    grad.addColorStop(0.82, 'rgba(125, 211, 252, 0.36)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + l.dx, cy + l.dy, l.r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createCrestSpraySprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const ox = size * 0.22;
  const oy = size * 0.62;

  // Curling spray fingers pointing right-up
  const fingers = [
    { ang: -0.45, len: size * 0.62, w: size * 0.13 },
    { ang: -0.18, len: size * 0.68, w: size * 0.16 },
    { ang: 0.12, len: size * 0.56, w: size * 0.12 },
    { ang: -0.78, len: size * 0.44, w: size * 0.1 },
  ];

  for (const f of fingers) {
    const ex = ox + Math.cos(f.ang) * f.len;
    const ey = oy + Math.sin(f.ang) * f.len;
    const grad = ctx.createLinearGradient(ox, oy, ex, ey);
    grad.addColorStop(0, 'rgba(2, 132, 199, 0.68)');
    grad.addColorStop(0.45, 'rgba(186, 230, 253, 0.92)');
    grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = f.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(
      ox + Math.cos(f.ang - 0.18) * f.len * 0.55,
      oy + Math.sin(f.ang - 0.18) * f.len * 0.55,
      ex,
      ey
    );
    ctx.stroke();

    // Detached spray beads at tip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(ex + Math.cos(f.ang) * size * 0.06, ey + Math.sin(f.ang) * size * 0.06, f.w * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createBubbleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.36;

  // Translucent aqua interior with deep rim contrast
  const body = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.3, r * 0.05, cx, cy, r);
  body.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
  body.addColorStop(0.58, 'rgba(125, 211, 252, 0.22)');
  body.addColorStop(0.84, 'rgba(14, 165, 233, 0.56)');
  body.addColorStop(1, 'rgba(3, 105, 161, 0.82)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer rim
  ctx.strokeStyle = 'rgba(7, 89, 133, 0.72)';
  ctx.lineWidth = Math.max(1.2, size * 0.032);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Iridescent cyan-teal lower bounce arc
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.82)';
  ctx.lineWidth = Math.max(1.4, size * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, Math.PI * 0.12, Math.PI * 0.72);
  ctx.stroke();

  // Subtle violet-pink iridescent shimmer sliver on opposite side
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)';
  ctx.lineWidth = Math.max(1.0, size * 0.03);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.8, Math.PI * 1.15, Math.PI * 1.48);
  ctx.stroke();

  // Sharp white specular window highlight
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.28, r * 0.15, -Math.PI * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - r * 0.52, cy - r * 0.1, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createSeaGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.26, 'rgba(125, 211, 252, 0.65)');
  halo.addColorStop(0.6, 'rgba(14, 165, 233, 0.18)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.08;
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

function createSeaMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, r * 0.05, r, r, r);
  grad.addColorStop(0, 'rgba(224, 242, 254, 0.52)');
  grad.addColorStop(0.45, 'rgba(125, 211, 252, 0.28)');
  grad.addColorStop(0.78, 'rgba(14, 165, 233, 0.1)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const SurfCanvas: React.FC<SkillCanvasProps> = ({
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
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Bake 7 custom offscreen procedural sprites
    const oceanGlowSprite = createOceanGlowSprite(128);
    const dropletSprite = createDropletSprite(64);
    const foamPlumeSprite = createFoamPlumeSprite(128);
    const crestSpraySprite = createCrestSpraySprite(96);
    const bubbleSprite = createBubbleSprite(64);
    const seaGlintSprite = createSeaGlintSprite(64);
    const seaMistSprite = createSeaMistSprite(128);

    // Compute bounding sweep envelope spanning target and every cardRect
    const allRects = cardRects.length > 0 ? [target, ...cardRects] : [target];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of allRects) {
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.width);
      maxY = Math.max(maxY, r.y + r.height);
    }
    const targetCenter = rectCenter(target);
    const anchors = getCardAnchors(target, cardRects);

    // Sweep direction: left-to-right unless origin sits clearly right of target center
    const sweepDir = origin.x > targetCenter.x + 40 ? -1 : 1;
    const bandPadY = 48;
    const bandTop = Math.max(0, Math.min(minY, origin.y - 60) - bandPadY);
    const bandBottom = Math.min(viewH, Math.max(maxY, origin.y + 40) + bandPadY);
    const bandHeight = Math.max(190, bandBottom - bandTop);
    const bandCenterY = bandTop + bandHeight * 0.5;

    const waveStartX = sweepDir > 0 ? Math.min(origin.x - 90, minX - 160) : Math.max(origin.x + 90, maxX + 160);
    const waveEndX = sweepDir > 0 ? Math.max(maxX + 180, targetCenter.x + 280) : Math.min(minX - 180, targetCenter.x - 280);
    const waveSpan = Math.abs(waveEndX - waveStartX);
    const waveWidth = Math.max(210, Math.min(340, waveSpan * 0.42));

    // Pre-seed Angle 1 swirl tendrils rising from origin
    const tendrils: SwirlTendril[] = [];
    for (let i = 0; i < 9; i++) {
      tendrils.push({
        baseAngle: (i / 9) * Math.PI * 2,
        radiusStart: 54 + (i % 3) * 18,
        radiusEnd: 14 + (i % 2) * 10,
        spinSpeed: 0.008 + (i % 3) * 0.0022,
        liftMax: 68 + (i % 4) * 16,
        width: 4.5 + (i % 3) * 1.8,
        phase: i * 0.72,
      });
    }

    // Stateful physics arrays
    const plumes: PlumeParticle[] = [];
    const droplets: DropletParticle[] = [];
    const bubbles: BubbleParticle[] = [];
    const glints: GlintParticle[] = [];
    const mists: MistParticle[] = [];
    const ripples: RippleRing[] = [];
    const triggeredAnchors = new Set<number>();

    const spawnFoamBurst = (x: number, y: number, count: number, spreadY: number, isCrest: boolean) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.random() - 0.5) * 1.35 + (sweepDir > 0 ? -0.32 : Math.PI + 0.32);
        const speed = (2.1 + Math.random() * 4.4) * (isCrest ? 1.15 : 0.9);
        plumes.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * spreadY,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - (1.8 + Math.random() * 2.8),
          drag: 0.94 + Math.random() * 0.025,
          gravity: 0.08 + Math.random() * 0.06,
          size: isCrest ? 44 + Math.random() * 38 : 34 + Math.random() * 32,
          grow: 0.72 + Math.random() * 0.55,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.045,
          life: 0,
          maxLife: 420 + Math.random() * 380,
          alpha: isCrest ? 0.9 : 0.78,
          isCrest,
        });
      }
    };

    const spawnDroplets = (x: number, y: number, count: number, speedScale = 1) => {
      for (let i = 0; i < count; i++) {
        const baseAng = sweepDir > 0 ? -0.78 : -Math.PI + 0.78;
        const ang = baseAng + (Math.random() - 0.5) * 1.45;
        const spd = (4.2 + Math.random() * 7.8) * speedScale;
        droplets.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 44,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.4,
          drag: 0.986,
          gravity: 0.34 + Math.random() * 0.14,
          size: 13 + Math.random() * 14,
          life: 0,
          maxLife: 440 + Math.random() * 440,
          trail: [],
        });
      }
    };

    const spawnBubbles = (x: number, y: number, count: number, spreadX: number, spreadY: number) => {
      for (let i = 0; i < count; i++) {
        bubbles.push({
          x: x + (Math.random() - 0.5) * spreadX,
          y: y + (Math.random() - 0.5) * spreadY,
          vx: sweepDir * (0.3 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.9,
          vy: -(0.9 + Math.random() * 1.9),
          drag: 0.975,
          buoyancy: 0.032 + Math.random() * 0.025,
          wobbleAmp: 1.1 + Math.random() * 1.6,
          wobbleFreq: 0.008 + Math.random() * 0.008,
          wobblePhase: Math.random() * Math.PI * 2,
          size: 11 + Math.random() * 18,
          life: 0,
          maxLife: 560 + Math.random() * 520,
          alpha: 0.72 + Math.random() * 0.25,
        });
      }
    };

    const spawnGlints = (x: number, y: number, count: number, spreadX: number, spreadY: number) => {
      for (let i = 0; i < count; i++) {
        glints.push({
          x: x + (Math.random() - 0.5) * spreadX,
          y: y + (Math.random() - 0.5) * spreadY,
          vx: sweepDir * (0.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.8,
          vy: -(0.2 + Math.random() * 0.9),
          drag: 0.96,
          size: 16 + Math.random() * 20,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.005,
          phase: Math.random() * Math.PI * 2,
          life: 0,
          maxLife: 380 + Math.random() * 440,
        });
      }
    };

    const spawnMist = (x: number, y: number, count: number, spreadY: number) => {
      for (let i = 0; i < count; i++) {
        mists.push({
          x: x + (Math.random() - 0.5) * 40,
          y: y + (Math.random() - 0.5) * spreadY,
          vx: sweepDir * (1.2 + Math.random() * 2.2),
          vy: -(0.6 + Math.random() * 1.2),
          drag: 0.955,
          size: 76 + Math.random() * 68,
          grow: 0.85 + Math.random() * 0.55,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.008,
          life: 0,
          maxLife: 560 + Math.random() * 460,
          alpha: 0.42 + Math.random() * 0.24,
        });
      }
    };

    const spawnRippleSet = (x: number, y: number, baseRx: number, rings: number) => {
      for (let i = 0; i < rings; i++) {
        ripples.push({
          x,
          y,
          rx: 14 + i * 10,
          ry: (14 + i * 10) * 0.36,
          rxMax: baseRx + i * 42,
          life: -i * 70,
          maxLife: 580 + i * 95,
          alpha: 0.85 - i * 0.14,
          lineWidth: 3.4 - i * 0.65,
        });
      }
    };

    // Initial Angle 1 charge crown burst
    let chargeCrownSpawned = false;
    let climaxSpawned = false;
    let crestEmitAcc = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    let rafId = 0;

    // -----------------------------------------------------------------------
    // Wave Body Helper (drawn source-over first for strong Light-UI contrast)
    // -----------------------------------------------------------------------
    const drawLayeredWaveBody = (frontX: number, waveAlpha: number, elapsed: number) => {
      const steps = 22;
      const tailX = frontX - sweepDir * waveWidth;
      const midFrontX = frontX - sweepDir * (waveWidth * 0.24);
      const midTailX = frontX - sweepDir * (waveWidth * 0.82);

      // Helper to compute rolling face edge X at normalized vertical t in [0..1]
      const faceX = (t: number, xBase: number, amp: number, freq: number, speed: number): number => {
        const belly = Math.sin(t * Math.PI);
        const roll = Math.sin(t * Math.PI * freq + elapsed * speed) * amp;
        const crestCurl = Math.pow(1 - t, 2.2) * 26;
        return xBase + sweepDir * (belly * 34 + roll + crestCurl);
      };

      // 1. Deep navy-teal ocean body (source-over)
      ctx.save();
      ctx.globalAlpha = waveAlpha * 0.86;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = lerp(bandTop, bandBottom, t);
        const x = faceX(t, frontX, 16, 4.2, -0.012);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const y = lerp(bandTop, bandBottom, t);
        const x = tailX - sweepDir * (Math.sin(t * Math.PI * 3.0 + elapsed * 0.008) * 18 + Math.sin(t * Math.PI) * 22);
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      const deepGrad = ctx.createLinearGradient(tailX, bandCenterY, frontX + sweepDir * 30, bandCenterY);
      deepGrad.addColorStop(0, 'rgba(8, 47, 73, 0)');
      deepGrad.addColorStop(0.28, 'rgba(8, 47, 73, 0.72)');
      deepGrad.addColorStop(0.62, 'rgba(12, 74, 110, 0.86)');
      deepGrad.addColorStop(0.86, 'rgba(3, 105, 161, 0.92)');
      deepGrad.addColorStop(1, 'rgba(2, 132, 199, 0.95)');
      ctx.fillStyle = deepGrad;
      ctx.fill();
      ctx.restore();

      // 2. Internal flowing caustic & current ribbons inside wave body (source-over)
      ctx.save();
      ctx.globalAlpha = waveAlpha * 0.62;
      for (let r = 0; r < 6; r++) {
        const offsetFrac = 0.16 + r * 0.125;
        ctx.strokeStyle = r % 2 === 0 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(186, 230, 253, 0.64)';
        ctx.lineWidth = r % 2 === 0 ? 5.5 : 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const y = lerp(bandTop + 12, bandBottom - 12, t);
          const xAnchor = lerp(tailX, frontX, offsetFrac);
          const x = xAnchor + sweepDir * Math.sin(t * Math.PI * 3.8 - elapsed * 0.014 + r * 1.1) * 20;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 3. Translucent cerulean mid-wave crest layer (source-over)
      ctx.save();
      ctx.globalAlpha = waveAlpha * 0.82;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = lerp(bandTop - 8, bandBottom + 6, t);
        const x = faceX(t, frontX + sweepDir * 8, 18, 5.2, -0.016);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const y = lerp(bandTop - 8, bandBottom + 6, t);
        const x = lerp(midTailX, midFrontX, 0.5) - sweepDir * Math.sin(t * Math.PI * 2.5 + elapsed * 0.01) * 14;
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      const midGrad = ctx.createLinearGradient(midTailX, bandCenterY, frontX + sweepDir * 36, bandCenterY);
      midGrad.addColorStop(0, 'rgba(2, 132, 199, 0)');
      midGrad.addColorStop(0.35, 'rgba(14, 165, 233, 0.58)');
      midGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.78)');
      midGrad.addColorStop(1, 'rgba(186, 230, 253, 0.94)');
      ctx.fillStyle = midGrad;
      ctx.fill();
      ctx.restore();

      // 4. Deep teal edge-shadow directly under the curling lip (light-UI separation)
      ctx.save();
      ctx.globalAlpha = waveAlpha * 0.72;
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = lerp(bandTop - 10, bandBottom + 6, t);
        const x = faceX(t, frontX + sweepDir * 14, 18, 5.2, -0.016);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 5. Crisp frothy white curling crest ribbon (source-over)
      ctx.globalAlpha = waveAlpha * 0.96;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 18;
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 9.5;
      ctx.stroke();

      // 6. Overlapping curling foam plumes & spray tufts along the crest lip
      const crestCount = 9;
      for (let c = 0; c < crestCount; c++) {
        const t = (c + 0.35) / crestCount;
        const y = lerp(bandTop, bandBottom, t);
        const x = faceX(t, frontX + sweepDir * 14, 18, 5.2, -0.016);
        const pulse = 0.88 + 0.16 * Math.sin(elapsed * 0.018 + c * 1.3);
        const pSz = (52 + (c % 3) * 14) * pulse;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(elapsed * 0.008 + c) * 0.25);
        ctx.globalAlpha = waveAlpha * 0.92;
        ctx.drawImage(foamPlumeSprite, -pSz * 0.5, -pSz * 0.5, pSz, pSz);
        ctx.restore();

        // Forward curling spray crown feather
        const sSz = (48 + (c % 2) * 18) * pulse;
        ctx.save();
        ctx.translate(x + sweepDir * 12, y - 6);
        if (sweepDir < 0) ctx.scale(-1, 1);
        ctx.rotate(-0.2 + Math.sin(elapsed * 0.015 + c * 0.9) * 0.22);
        ctx.globalAlpha = waveAlpha * 0.88;
        ctx.drawImage(crestSpraySprite, -sSz * 0.25, -sSz * 0.55, sSz, sSz);
        ctx.restore();
      }
      ctx.restore();

      // 7. Additive sunlit specular shimmer ONLY along the painted crest edge
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let g = 0; g < 6; g++) {
        const t = (g + 0.5) / 6;
        const y = lerp(bandTop + 14, bandBottom - 14, t);
        const x = faceX(t, frontX + sweepDir * 10, 18, 5.2, -0.016);
        const sz = 46 + 14 * Math.sin(elapsed * 0.02 + g * 1.5);
        ctx.globalAlpha = waveAlpha * 0.52;
        ctx.drawImage(oceanGlowSprite, x - sz * 0.5, y - sz * 0.5, sz, sz);
      }
      ctx.restore();
    };

    // -----------------------------------------------------------------------
    // Render Loop
    // -----------------------------------------------------------------------
    const renderFrame = (now: number) => {
      const dt = Math.min(34, Math.max(1, now - lastTime));
      lastTime = now;
      const elapsed = now - startTime;

      ctx.clearRect(0, 0, viewW, viewH);

      // Subtle camera sway/shake during wave impact climax (380 - 720ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 360 && elapsed <= 740) {
        const sp = (elapsed - 360) / 380;
        const amp = Math.sin(sp * Math.PI) * 5.2 * (1 - sp * 0.45);
        shakeX = Math.sin(elapsed * 0.068) * amp;
        shakeY = Math.cos(elapsed * 0.081) * amp * 0.65;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge Swell & Swirling Water Crown (0 - 420ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 440) {
        const p = clamp01(elapsed / 440);
        const fade = p < 0.72 ? easeOutCubic(p / 0.25) : 1 - easeOutQuad((p - 0.72) / 0.28);

        // Deep cerulean ocean pool beneath origin (source-over)
        ctx.save();
        const poolRx = 42 + easeOutCubic(p) * 68;
        const poolRy = poolRx * 0.34;
        const poolGrad = ctx.createRadialGradient(origin.x, origin.y + 18, 4, origin.x, origin.y + 18, poolRx);
        poolGrad.addColorStop(0, `rgba(8, 47, 73, ${0.72 * fade})`);
        poolGrad.addColorStop(0.5, `rgba(2, 132, 199, ${0.58 * fade})`);
        poolGrad.addColorStop(0.82, `rgba(56, 189, 248, ${0.32 * fade})`);
        poolGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.ellipse(origin.x, origin.y + 18, poolRx, poolRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Swirling water tendrils rising upward around origin
        for (const td of tendrils) {
          const ang = td.baseAngle + elapsed * td.spinSpeed * sweepDir;
          const rNow = lerp(td.radiusStart, td.radiusEnd, easeInOutCubic(p));
          const lift = easeOutCubic(p) * td.liftMax;
          const x0 = origin.x + Math.cos(ang) * rNow;
          const y0 = origin.y + 20 + Math.sin(ang) * rNow * 0.32;
          const x1 = origin.x + Math.cos(ang + 0.9 * sweepDir) * (rNow * 0.65);
          const y1 = origin.y + 16 - lift * 0.55 + Math.sin(ang + 0.9) * rNow * 0.2;
          const x2 = origin.x + Math.cos(ang + 1.6 * sweepDir) * (rNow * 0.4);
          const y2 = origin.y + 12 - lift;

          ctx.strokeStyle = `rgba(3, 105, 161, ${0.72 * fade})`;
          ctx.lineWidth = td.width + 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(x1, y1, x2, y2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(224, 242, 254, ${0.88 * fade})`;
          ctx.lineWidth = Math.max(1.4, td.width * 0.45);
          ctx.stroke();
        }
        ctx.restore();

        // Trigger initial splash crown at origin
        if (!chargeCrownSpawned && elapsed >= 65) {
          chargeCrownSpawned = true;
          spawnFoamBurst(origin.x, origin.y + 6, 8, 22, true);
          spawnDroplets(origin.x, origin.y, 18, 0.72);
          spawnRippleSet(origin.x, origin.y + 18, 128, 2);
        }

        // Specular glint on rising swell
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gSz = 62 + Math.sin(p * Math.PI) * 34;
        ctx.globalAlpha = fade * 0.62;
        ctx.drawImage(oceanGlowSprite, origin.x - gSz * 0.5, origin.y - gSz * 0.42, gSz, gSz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Monumental Layered Rolling Tidal Wave Sweep (170 - 1060ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 170 && elapsed <= 1060) {
        const waveP = clamp01((elapsed - 170) / 890);
        const travelP = easeInOutCubic(waveP);
        const frontX = lerp(waveStartX, waveEndX, travelP);

        const waveAlpha =
          waveP < 0.14
            ? easeOutCubic(waveP / 0.14)
            : waveP > 0.74
              ? 1 - easeOutQuad((waveP - 0.74) / 0.26)
              : 1;

        // Trailing wet flood sheet behind wave crest across target band (source-over)
        const floodStart = sweepDir > 0 ? Math.max(0, frontX - waveWidth * 1.65) : Math.min(viewW, frontX + waveWidth * 1.65);
        const floodLeft = Math.min(floodStart, frontX);
        const floodW = Math.abs(frontX - floodStart);
        if (floodW > 12) {
          ctx.save();
          const floodGrad = ctx.createLinearGradient(floodStart, bandCenterY, frontX, bandCenterY);
          floodGrad.addColorStop(0, 'rgba(3, 105, 161, 0)');
          floodGrad.addColorStop(0.45, `rgba(14, 165, 233, ${0.2 * waveAlpha})`);
          floodGrad.addColorStop(1, `rgba(12, 74, 110, ${0.34 * waveAlpha})`);
          ctx.fillStyle = floodGrad;
          ctx.fillRect(floodLeft, bandTop + 14, floodW, bandHeight - 28);
          ctx.restore();
        }

        // Paint layered rolling tidal wave body (deep teal -> cerulean -> frothy crest)
        drawLayeredWaveBody(frontX, waveAlpha, elapsed);

        // Emit continuous crest foam plumes, droplets & mist while crest sweeps
        crestEmitAcc += dt;
        if (crestEmitAcc >= 38 && waveP >= 0.1 && waveP <= 0.82) {
          crestEmitAcc = 0;
          const ry = lerp(bandTop + 18, bandBottom - 18, Math.random());
          spawnFoamBurst(frontX, ry, 2, 34, true);
          spawnDroplets(frontX, ry, 3, 0.92);
          if (Math.random() < 0.65) {
            spawnBubbles(frontX - sweepDir * 24, ry, 2, 42, 48);
          }
          if (Math.random() < 0.55) {
            spawnGlints(frontX - sweepDir * 16, ry, 2, 48, 56);
          }
        }

        // Trigger per-card impact splashes as the wave front crosses each anchor
        for (let i = 0; i < anchors.length; i++) {
          if (triggeredAnchors.has(i)) continue;
          const a = anchors[i];
          const crossed = sweepDir > 0 ? frontX >= a.x - 16 : frontX <= a.x + 16;
          if (crossed) {
            triggeredAnchors.add(i);
            spawnFoamBurst(a.x, a.y, 7, 36, false);
            spawnDroplets(a.x, a.y, 16, 1.08);
            spawnBubbles(a.x, a.y, 6, 72, 64);
            spawnGlints(a.x, a.y, 5, 86, 68);
            spawnMist(a.x, a.y, 3, 54);
            spawnRippleSet(a.x, a.y + 10, 140, 3);
          }
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact Climax Flash & Ocean Bloom (380 - 800ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 380 && !climaxSpawned) {
        climaxSpawned = true;
        spawnFoamBurst(targetCenter.x, targetCenter.y, 12, 64, true);
        spawnDroplets(targetCenter.x, targetCenter.y, 26, 1.24);
        spawnBubbles(targetCenter.x, targetCenter.y, 12, 160, 110);
        spawnGlints(targetCenter.x, targetCenter.y, 10, 180, 115);
        spawnMist(targetCenter.x, targetCenter.y, 6, 90);
        spawnRippleSet(targetCenter.x, targetCenter.y + 12, 195, 3);
      }

      if (elapsed >= 380 && elapsed <= 760) {
        const bp = (elapsed - 380) / 380;
        const flashAlpha = Math.sin(bp * Math.PI) * 0.16;
        const bloomR = Math.max(150, Math.max(target.width, target.height) * 0.78);
        const bloom = ctx.createRadialGradient(
          targetCenter.x,
          targetCenter.y,
          10,
          targetCenter.x,
          targetCenter.y,
          bloomR
        );
        bloom.addColorStop(0, `rgba(224, 242, 254, ${flashAlpha * 1.2})`);
        bloom.addColorStop(0.5, `rgba(14, 165, 233, ${flashAlpha * 0.65})`);
        bloom.addColorStop(1, 'rgba(3, 105, 161, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Updates & Rendering
      // ---------------------------------------------------------------------

      // 1. Concentric Water Ripple Ellipses (deep teal rim + white inner highlight)
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.life += dt;
        if (r.life < 0) continue;
        if (r.life >= r.maxLife) {
          ripples.splice(i, 1);
          continue;
        }
        const p = r.life / r.maxLife;
        const easeP = easeOutCubic(p);
        r.rx = lerp(16, r.rxMax, easeP);
        r.ry = r.rx * 0.34;
        const alpha = (1 - p) * r.alpha;

        ctx.save();
        // Outer deep cerulean contrast ring (source-over)
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = r.lineWidth + 2.2;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp bright inner water-crest ring
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = Math.max(1.1, r.lineWidth * 0.65);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.rx * 0.96, r.ry * 0.96, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Billowing Sea Mist Puffs (behind foam & droplets)
      for (let i = mists.length - 1; i >= 0; i--) {
        const m = mists[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          mists.splice(i, 1);
          continue;
        }
        const step = dt / 16;
        m.vx *= Math.pow(m.drag, step);
        m.vy *= Math.pow(m.drag, step);
        m.x += m.vx * step;
        m.y += m.vy * step;
        m.rot += m.rotSpeed * step;

        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * m.alpha;
        const sz = m.size * (0.85 + p * m.grow);

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(seaMistSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 3. Foamy Splash Plumes (source-over for crisp light-UI contrast)
      for (let i = plumes.length - 1; i >= 0; i--) {
        const pl = plumes[i];
        pl.life += dt;
        if (pl.life >= pl.maxLife) {
          plumes.splice(i, 1);
          continue;
        }
        const step = dt / 16;
        pl.vx *= Math.pow(pl.drag, step);
        pl.vy = pl.vy * Math.pow(pl.drag, step) + pl.gravity * step;
        pl.x += pl.vx * step;
        pl.y += pl.vy * step;
        pl.rot += pl.rotSpeed * step;

        const p = pl.life / pl.maxLife;
        const alpha = (p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8) * pl.alpha;
        const sz = pl.size * (0.78 + p * pl.grow);

        ctx.save();
        ctx.translate(pl.x, pl.y);
        ctx.rotate(pl.rot);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(foamPlumeSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 4. Velocity-Aligned Ballistic Water Droplets with Trails under Gravity
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          droplets.splice(i, 1);
          continue;
        }
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 5) d.trail.shift();

        const step = dt / 16;
        d.vx *= Math.pow(d.drag, step);
        d.vy = d.vy * Math.pow(d.drag, step) + d.gravity * step;
        d.x += d.vx * step;
        d.y += d.vy * step;

        const p = d.life / d.maxLife;
        const alpha = Math.max(0, 1 - p * p);

        if (d.trail.length >= 2) {
          ctx.save();
          ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.58})`;
          ctx.lineWidth = Math.max(0.8, 2.6 * alpha);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          for (let j = 1; j < d.trail.length; j++) {
            ctx.lineTo(d.trail[j].x, d.trail[j].y);
          }
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
          ctx.restore();
        }

        const ang = Math.atan2(d.vy, d.vx);
        const sz = d.size * (0.65 + 0.35 * alpha);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha * 0.96;
        ctx.drawImage(dropletSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 5. Rising Iridescent Ocean Bubbles
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bubbles.splice(i, 1);
          continue;
        }
        const step = dt / 16;
        b.vx *= Math.pow(b.drag, step);
        b.vy = (b.vy - b.buoyancy * step) * Math.pow(b.drag, step);
        const wobble = Math.sin(elapsed * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp;
        b.x += (b.vx + wobble * 0.35) * step;
        b.y += b.vy * step;

        const p = b.life / b.maxLife;
        const popScale = p > 0.88 ? 1 + (p - 0.88) * 1.9 : 0.72 + easeOutCubic(Math.min(1, p * 4)) * 0.28;
        const alpha = (p > 0.85 ? (1 - p) / 0.15 : Math.min(1, p * 4)) * b.alpha;
        const sz = b.size * popScale;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(bubbleSprite, b.x - sz * 0.5, b.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 6. Sunlit 4-Point Sea Glints ('lighter' layered on top of wet scene)
      if (glints.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = glints.length - 1; i >= 0; i--) {
          const g = glints[i];
          g.life += dt;
          if (g.life >= g.maxLife) {
            glints.splice(i, 1);
            continue;
          }
          const step = dt / 16;
          g.vx *= Math.pow(g.drag, step);
          g.vy *= Math.pow(g.drag, step);
          g.x += g.vx * step;
          g.y += g.vy * step;
          g.rot += g.rotSpeed * dt;

          const p = g.life / g.maxLife;
          const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.024 + g.phase);
          const alpha = Math.sin(p * Math.PI) * twinkle;
          const sz = g.size * (0.7 + 0.35 * twinkle);

          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.rot);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(seaGlintSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore(); // end camera shake

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, viewW, viewH);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, viewW, viewH);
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

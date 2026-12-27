import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface CondenseDroplet {
  angle: number;
  dist: number;
  spinSpeed: number;
  pullSpeed: number;
  size: number;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface SplashPlume {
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

interface BallisticDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  rot: number;
  trail: Point[];
}

interface IridescentBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  wobbleSpeed: number;
  rot: number;
  rotSpeed: number;
}

interface FoamCrest {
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

interface WaterGlint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rotSpeed: number;
}

interface SeaMistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
}

interface ExpandingRipple {
  cx: number;
  cy: number;
  startMs: number;
  duration: number;
  startR: number;
  endR: number;
  lobes: number;
  amp: number;
  phase: number;
  lineWidth: number;
  isPrimary: boolean;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function getCardAnchors(target: RectBox, cardRects: RectBox[]): Point[] {
  const list: Point[] = [];
  if (cardRects && cardRects.length > 0) {
    for (const r of cardRects) {
      list.push({ x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 });
    }
  } else {
    list.push({ x: target.x + target.width * 0.5, y: target.y + target.height * 0.5 });
  }
  return list;
}

function drawUndulatingRing(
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
    const wave = 1 + Math.sin(a * lobes + phase) * amp + Math.cos(a * (lobes + 2) - phase * 1.3) * (amp * 0.35);
    const x = cx + Math.cos(a) * rx * wave;
    const y = cy + Math.sin(a) * ry * wave;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawRibbonWave(
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  ux: number,
  uy: number,
  px: number,
  py: number,
  progress: number,
  amp: number,
  cycles: number,
  phase: number,
  width: number,
  alpha: number
) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const steps = 28;
  const maxT = clamp01(progress);
  if (maxT <= 0.02) return;

  // Build path once
  const buildPath = () => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = (i / steps) * maxT;
      const env = Math.sin(f * Math.PI);
      const offset = Math.sin(f * Math.PI * 2 * cycles - phase) * amp * (0.35 + 0.65 * env);
      const x = start.x + dx * f + px * offset + ux * Math.sin(f * 5 - phase * 0.4) * 2.5;
      const y = start.y + dy * f + py * offset + uy * Math.sin(f * 5 - phase * 0.4) * 2.5;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Light UI Contrast Pass 1: Deep sapphire base ribbon (source-over)
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  buildPath();
  ctx.strokeStyle = `rgba(3, 105, 161, ${0.58 * alpha})`;
  ctx.lineWidth = width * 1.45;
  ctx.stroke();

  buildPath();
  ctx.strokeStyle = `rgba(14, 165, 233, ${0.78 * alpha})`;
  ctx.lineWidth = width * 0.92;
  ctx.stroke();
  ctx.restore();

  // Pass 2: Crisp bright aqua-white foam crest (lighter)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  buildPath();
  ctx.strokeStyle = `rgba(224, 242, 254, ${0.88 * alpha})`;
  ctx.lineWidth = Math.max(1.2, width * 0.36);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8 Custom Offscreen Procedural Sprites (ZERO shadowBlur)
// ---------------------------------------------------------------------------

// 1. Deep cerulean-to-white radial pulse glow
function createPulseGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  g.addColorStop(0.2, 'rgba(186, 230, 253, 0.88)');
  g.addColorStop(0.46, 'rgba(2, 132, 199, 0.56)');
  g.addColorStop(0.76, 'rgba(30, 64, 175, 0.22)');
  g.addColorStop(1, 'rgba(30, 58, 138, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// 2. Water Pulse Orb core sphere with internal concentric sonar rings & sapphire rim
function createWaterOrbCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;

  // Outer cerulean halo for light UI readability
  const halo = ctx.createRadialGradient(cx, cy, r * 0.65, cx, cy, size * 0.5);
  halo.addColorStop(0, 'rgba(3, 105, 161, 0.45)');
  halo.addColorStop(0.55, 'rgba(14, 165, 233, 0.26)');
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Translucent layered orb fill
  const body = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.08, cx, cy, r);
  body.addColorStop(0, 'rgba(240, 249, 255, 0.96)');
  body.addColorStop(0.32, 'rgba(56, 189, 248, 0.88)');
  body.addColorStop(0.72, 'rgba(2, 132, 199, 0.92)');
  body.addColorStop(1, 'rgba(30, 58, 138, 0.96)');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  // Internal concentric sonar rings inside the orb
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
  ctx.lineWidth = Math.max(1.2, size * 0.02);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.68, r * 0.3, -0.35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = Math.max(1, size * 0.015);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.42, r * 0.18, -0.35, 0, Math.PI * 2);
  ctx.stroke();

  // Deep sapphire rim outline for crisp contrast against white cards
  ctx.strokeStyle = 'rgba(12, 74, 110, 0.72)';
  ctx.lineWidth = Math.max(1.5, size * 0.024);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp specular crescent highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.32, r * 0.14, -Math.PI * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Secondary bottom-right bounce light
  ctx.fillStyle = 'rgba(186, 230, 253, 0.6)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.32, cy + r * 0.36, r * 0.2, r * 0.08, -Math.PI * 0.24, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

// 3. Multi-lobed splash plume with rich sapphire/cerulean underside (high contrast on light UI)
function createDeepSplashPlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.52;
  const lobes = [
    { dx: 0, dy: size * 0.04, r: size * 0.4 },
    { dx: -size * 0.16, dy: -size * 0.04, r: size * 0.27 },
    { dx: size * 0.16, dy: -size * 0.05, r: size * 0.26 },
    { dx: -size * 0.08, dy: size * 0.14, r: size * 0.25 },
    { dx: size * 0.1, dy: size * 0.13, r: size * 0.25 },
  ];

  // Sapphire base layer
  for (const lobe of lobes) {
    const r = Math.max(1, lobe.r);
    const g = ctx.createRadialGradient(cx + lobe.dx, cy + lobe.dy + r * 0.12, 0, cx + lobe.dx, cy + lobe.dy, r);
    g.addColorStop(0, 'rgba(2, 132, 199, 0.72)');
    g.addColorStop(0.6, 'rgba(3, 105, 161, 0.42)');
    g.addColorStop(1, 'rgba(30, 58, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + lobe.dx, cy + lobe.dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit foam upper highlight
  for (const lobe of lobes) {
    const r = Math.max(1, lobe.r * 0.72);
    const g = ctx.createRadialGradient(cx + lobe.dx, cy + lobe.dy - r * 0.22, 0, cx + lobe.dx, cy + lobe.dy - r * 0.1, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    g.addColorStop(0.55, 'rgba(186, 230, 253, 0.45)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + lobe.dx, cy + lobe.dy - r * 0.1, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

// 4. Iridescent floating bubble with deep sapphire outer rim + pastel thin-film sheen
function createIridescentBubbleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.36;

  // Soft aqua outer fill
  const fill = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
  fill.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  fill.addColorStop(0.6, 'rgba(186, 230, 253, 0.22)');
  fill.addColorStop(0.86, 'rgba(165, 180, 252, 0.38)');
  fill.addColorStop(1, 'rgba(3, 105, 161, 0.62)');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();

  // Thin-film iridescent inner arc (magenta-cyan-teal)
  ctx.save();
  ctx.lineWidth = Math.max(1.5, size * 0.04);
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, -Math.PI * 0.2, Math.PI * 0.52);
  ctx.stroke();
  ctx.restore();

  // Crisp deep cerulean/sapphire outer rim so bubble pops on white cards
  ctx.strokeStyle = 'rgba(7, 89, 133, 0.78)';
  ctx.lineWidth = Math.max(1.2, size * 0.032);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Bright window reflections
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.36, cy - r * 0.38, r * 0.28, r * 0.14, -Math.PI * 0.26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
  ctx.beginPath();
  ctx.arc(cx + r * 0.34, cy + r * 0.34, r * 0.1, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

// 5. Velocity-aligned teardrop water droplet (+X facing)
function createDropletSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const rx = size * 0.26;

  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.45, cy);
  ctx.quadraticCurveTo(cx - rx * 0.25, cy - rx * 1.05, cx + rx * 0.45, cy - rx * 0.9);
  ctx.arc(cx + rx * 0.35, cy, rx * 0.9, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.quadraticCurveTo(cx - rx * 0.25, cy + rx * 1.05, cx - rx * 1.45, cy);
  ctx.closePath();

  const body = ctx.createRadialGradient(cx + rx * 0.25, cy - rx * 0.25, 1, cx, cy, Math.max(1, rx * 1.4));
  body.addColorStop(0, '#7DD3FC');
  body.addColorStop(0.5, '#0284C7');
  body.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = body;
  ctx.fill();

  // Sharp white specular crescent
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.38, cy - rx * 0.35, rx * 0.42, rx * 0.18, -Math.PI * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  return c;
}

// 6. Sea-foam crest cluster sprite
function createFoamPuffSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const dots = [
    { x: 0, y: 0, r: size * 0.2 },
    { x: -size * 0.16, y: size * 0.04, r: size * 0.14 },
    { x: size * 0.17, y: -size * 0.02, r: size * 0.15 },
    { x: -size * 0.06, y: -size * 0.14, r: size * 0.12 },
    { x: size * 0.08, y: size * 0.14, r: size * 0.11 },
  ];

  // Subtle cerulean rim beneath foam bubbles so white foam stays legible on light UI
  for (const d of dots) {
    ctx.beginPath();
    ctx.arc(cx + d.x, cy + d.y + size * 0.02, d.r * 1.12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 132, 199, 0.38)';
    ctx.fill();
  }
  for (const d of dots) {
    ctx.beginPath();
    ctx.arc(cx + d.x, cy + d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.92)';
    ctx.fill();
  }
  return c;
}

// 7. 4-point sunlit water glint
function createWaterGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = Math.max(1, cx);

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.28, 'rgba(125, 211, 252, 0.68)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.46;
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

// 8. Soft azure sea mist puff
function createSeaMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  g.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
  g.addColorStop(0.5, 'rgba(56, 189, 248, 0.24)');
  g.addColorStop(1, 'rgba(3, 105, 161, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const WaterPulseCanvas: React.FC<SkillCanvasProps> = ({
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
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 8 offscreen procedural sprites once (zero shadowBlur inside RAF)
    const pulseGlowSprite = createPulseGlowSprite(128);
    const waterOrbCoreSprite = createWaterOrbCoreSprite(128);
    const splashPlumeSprite = createDeepSplashPlumeSprite(128);
    const bubbleSprite = createIridescentBubbleSprite(96);
    const dropletSprite = createDropletSprite(64);
    const foamSprite = createFoamPuffSprite(96);
    const glintSprite = createWaterGlintSprite(64);
    const seaMistSprite = createSeaMistSprite(128);

    const anchors = getCardAnchors(target, cardRects);
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };
    const primaryImpact = anchors[0] || targetCenter;

    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    const mainAngle = Math.atan2(dy, dx);

    // Stateful particle physics collections
    const condenseDroplets: CondenseDroplet[] = [];
    for (let i = 0; i < 20; i++) {
      condenseDroplets.push({
        angle: (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
        dist: 52 + Math.random() * 64,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.045 + Math.random() * 0.03),
        pullSpeed: 1.85 + Math.random() * 1.4,
        size: 11 + Math.random() * 9,
        life: 0,
        maxLife: 240 + Math.random() * 120,
        trail: [],
      });
    }

    const splashPlumes: SplashPlume[] = [];
    const droplets: BallisticDroplet[] = [];
    const bubbles: IridescentBubble[] = [];
    const foamParticles: FoamCrest[] = [];
    const glints: WaterGlint[] = [];
    const mists: SeaMistPuff[] = [];
    const pulseRipples: ExpandingRipple[] = [];

    const spawnFoamAlongTrajectory = (count: number) => {
      for (let i = 0; i < count; i++) {
        const f = 0.1 + Math.random() * 0.85;
        const spread = (Math.random() - 0.5) * 44;
        foamParticles.push({
          x: origin.x + dx * f + px * spread,
          y: origin.y + dy * f + py * spread,
          vx: ux * (1.2 + Math.random() * 2.2) + px * (Math.random() - 0.5) * 1.4,
          vy: uy * (1.2 + Math.random() * 2.2) + py * (Math.random() - 0.5) * 1.4 - 0.3,
          life: 0,
          maxLife: 340 + Math.random() * 280,
          size: 18 + Math.random() * 22,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.05,
          alpha: 0.72 + Math.random() * 0.24,
        });
      }
    };

    const spawnImpactClimax = () => {
      // Resonating concentric ripple rings on every card anchor
      anchors.forEach((anchor, idx) => {
        const isPrimary = idx === 0;
        const baseDelay = 360 + idx * 42;
        const scale = isPrimary ? 1 : 0.76;
        pulseRipples.push(
          {
            cx: anchor.x,
            cy: anchor.y,
            startMs: baseDelay,
            duration: 540,
            startR: 16 * scale,
            endR: 168 * scale,
            lobes: 7,
            amp: 0.065,
            phase: idx * 0.9,
            lineWidth: 6.2 * scale,
            isPrimary,
          },
          {
            cx: anchor.x,
            cy: anchor.y,
            startMs: baseDelay + 95,
            duration: 580,
            startR: 12 * scale,
            endR: 148 * scale,
            lobes: 6,
            amp: 0.05,
            phase: idx * 1.4 + 0.8,
            lineWidth: 4.5 * scale,
            isPrimary,
          },
          {
            cx: anchor.x,
            cy: anchor.y,
            startMs: baseDelay + 195,
            duration: 620,
            startR: 10 * scale,
            endR: 126 * scale,
            lobes: 8,
            amp: 0.04,
            phase: idx * 0.6 + 2.1,
            lineWidth: 3.1 * scale,
            isPrimary,
          }
        );

        // Splash plumes per card anchor
        const plumeCount = isPrimary ? 10 : 5;
        for (let i = 0; i < plumeCount; i++) {
          const a = (i / plumeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const spd = (isPrimary ? 2.4 : 1.7) + Math.random() * 2.8;
          splashPlumes.push({
            x: anchor.x + Math.cos(a) * 14,
            y: anchor.y + Math.sin(a) * 14,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 0.9,
            life: 0,
            maxLife: 460 + Math.random() * 260,
            size: (isPrimary ? 54 : 38) + Math.random() * 28,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.06,
            alpha: 0.82 + Math.random() * 0.16,
          });
        }

        // Ballistic water droplets with 5-frame trails
        const dropCount = isPrimary ? 28 : 14;
        for (let i = 0; i < dropCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 2.6 + Math.random() * 6.2;
          droplets.push({
            x: anchor.x + Math.cos(a) * 8,
            y: anchor.y + Math.sin(a) * 8,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 2.2 - Math.random() * 1.8,
            life: 0,
            maxLife: 460 + Math.random() * 440,
            size: 10 + Math.random() * 11,
            gravity: 0.18 + Math.random() * 0.08,
            rot: a,
            trail: [],
          });
        }

        // Floating iridescent bubbles drifting upward with sinusoidal sway
        const bubbleCount = isPrimary ? 18 : 9;
        for (let i = 0; i < bubbleCount; i++) {
          const spreadR = 14 + Math.random() * 52;
          const a = Math.random() * Math.PI * 2;
          bubbles.push({
            x: anchor.x + Math.cos(a) * spreadR,
            y: anchor.y + Math.sin(a) * spreadR * 0.7,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -(1.1 + Math.random() * 2.1),
            life: 0,
            maxLife: 680 + Math.random() * 420,
            size: 16 + Math.random() * 22,
            swayAmp: 0.45 + Math.random() * 0.9,
            swayFreq: 0.006 + Math.random() * 0.006,
            phase: Math.random() * Math.PI * 2,
            wobbleSpeed: 0.01 + Math.random() * 0.009,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.025,
          });
        }

        // Sunlit 4-point water glints
        const glintCount = isPrimary ? 14 : 7;
        for (let i = 0; i < glintCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 0.7 + Math.random() * 2.4;
          glints.push({
            x: anchor.x + Math.cos(a) * (10 + Math.random() * 46),
            y: anchor.y + Math.sin(a) * (10 + Math.random() * 42),
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 0.85,
            life: 0,
            maxLife: 520 + Math.random() * 420,
            size: 18 + Math.random() * 20,
            phase: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.004,
          });
        }

        // Foam crests around card impact perimeter
        const foamCount = isPrimary ? 12 : 6;
        for (let i = 0; i < foamCount; i++) {
          const a = (i / foamCount) * Math.PI * 2 + Math.random() * 0.35;
          const spd = 1.6 + Math.random() * 2.6;
          foamParticles.push({
            x: anchor.x + Math.cos(a) * 16,
            y: anchor.y + Math.sin(a) * 16,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 0.4,
            life: 0,
            maxLife: 460 + Math.random() * 280,
            size: 20 + Math.random() * 20,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.04,
            alpha: 0.75 + Math.random() * 0.2,
          });
        }
      });
    };

    const spawnAftermathMist = () => {
      for (const anchor of anchors) {
        const count = 4;
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          mists.push({
            x: anchor.x + Math.cos(a) * (14 + Math.random() * 38),
            y: anchor.y + Math.sin(a) * (10 + Math.random() * 26),
            vx: (Math.random() - 0.5) * 0.7,
            vy: -(0.45 + Math.random() * 0.75),
            life: 0,
            maxLife: 560 + Math.random() * 260,
            size: 62 + Math.random() * 44,
            alpha: 0.46 + Math.random() * 0.22,
          });
        }
      }
    };

    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
    let trajFoamSpawned = false;
    let impactSpawned = false;
    let mistSpawned = false;

    const renderFrame = (now: number) => {
      if (!startTime) {
        startTime = now;
        lastTime = now;
      }
      const elapsed = now - startTime;
      const dt = Math.min(40, Math.max(4, now - lastTime));
      lastTime = now;
      const dtFactor = dt / 16;

      ctx.clearRect(0, 0, w, h);

      // -------------------------------------------------------------------
      // ANGLE 1: Caster Charge — Luminous Sphere & Orbiting Liquid Rings (0 - 340ms)
      // -------------------------------------------------------------------
      if (elapsed < 400) {
        const chargeP = clamp01(elapsed / 260);
        const fadeOut = elapsed > 280 ? 1 - clamp01((elapsed - 280) / 120) : 1;
        const chargeAlpha = Math.sin(clamp01(elapsed / 300) * Math.PI * 0.5) * fadeOut;
        const swell = easeOutCubic(chargeP);
        const pulseBeat = 1 + Math.sin(elapsed * 0.04) * 0.08;
        const orbSize = (28 + swell * 46) * pulseBeat;

        // Pass 1 (source-over): Deep sapphire backdrop anchor halo for light UI contrast
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const baseHaloR = orbSize * 1.15;
        const baseGrad = ctx.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, baseHaloR);
        baseGrad.addColorStop(0, `rgba(3, 105, 161, ${0.42 * chargeAlpha})`);
        baseGrad.addColorStop(0.55, `rgba(14, 165, 233, ${0.22 * chargeAlpha})`);
        baseGrad.addColorStop(1, 'rgba(30, 58, 138, 0)');
        ctx.fillStyle = baseGrad;
        ctx.fillRect(origin.x - baseHaloR, origin.y - baseHaloR, baseHaloR * 2, baseHaloR * 2);

        // Orbiting liquid ripple rings around caster orb (back half)
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const tilt = -0.35 + rIdx * 0.58;
          const ringRx = orbSize * (0.68 + rIdx * 0.24);
          const ringRy = ringRx * 0.34;
          const rot = elapsed * (0.0045 + rIdx * 0.0012) * (rIdx % 2 === 0 ? 1 : -1) + tilt;

          ctx.save();
          ctx.translate(origin.x, origin.y);
          ctx.rotate(rot);
          ctx.strokeStyle = `rgba(3, 105, 161, ${0.65 * chargeAlpha})`;
          ctx.lineWidth = 3.6 - rIdx * 0.6;
          drawUndulatingRing(ctx, 0, 0, ringRx, ringRy, 0.055, 6, elapsed * 0.014 + rIdx * 2, 36);
          ctx.restore();
        }

        // Core water pulse orb sprite
        ctx.globalAlpha = chargeAlpha * 0.96;
        ctx.drawImage(
          waterOrbCoreSprite,
          origin.x - orbSize * 0.5,
          origin.y - orbSize * 0.5,
          orbSize,
          orbSize
        );
        ctx.restore();

        // Pass 2 (lighter): Crisp white-cyan sheen & orbiting highlights
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = chargeAlpha * 0.72;
        const glowSz = orbSize * 1.35;
        ctx.drawImage(pulseGlowSprite, origin.x - glowSz * 0.5, origin.y - glowSz * 0.5, glowSz, glowSz);

        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const tilt = -0.35 + rIdx * 0.58;
          const ringRx = orbSize * (0.68 + rIdx * 0.24);
          const ringRy = ringRx * 0.34;
          const rot = elapsed * (0.0045 + rIdx * 0.0012) * (rIdx % 2 === 0 ? 1 : -1) + tilt;
          ctx.save();
          ctx.translate(origin.x, origin.y);
          ctx.rotate(rot);
          ctx.strokeStyle = `rgba(224, 242, 254, ${0.82 * chargeAlpha})`;
          ctx.lineWidth = 1.5;
          drawUndulatingRing(ctx, 0, 0, ringRx, ringRy, 0.045, 6, elapsed * 0.014 + rIdx * 2, 32);
          ctx.restore();
        }
        ctx.restore();
      }

      // Condensing droplets spiraling into the caster orb
      if (condenseDroplets.length > 0 && elapsed < 360) {
        for (let i = condenseDroplets.length - 1; i >= 0; i--) {
          const cd = condenseDroplets[i];
          cd.life += dt;
          if (cd.life >= cd.maxLife || cd.dist < 8) {
            condenseDroplets.splice(i, 1);
            continue;
          }
          cd.angle += cd.spinSpeed * dtFactor;
          cd.dist = Math.max(4, cd.dist - cd.pullSpeed * dtFactor);
          const cx = origin.x + Math.cos(cd.angle) * cd.dist;
          const cy = origin.y + Math.sin(cd.angle) * cd.dist;
          cd.trail.push({ x: cx, y: cy });
          if (cd.trail.length > 4) cd.trail.shift();

          const lp = cd.life / cd.maxLife;
          const a = Math.sin(lp * Math.PI) * 0.9;

          if (cd.trail.length >= 2) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(14, 165, 233, ${a * 0.55})`;
            ctx.lineWidth = 2.0;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cd.trail[0].x, cd.trail[0].y);
            for (let j = 1; j < cd.trail.length; j++) ctx.lineTo(cd.trail[j].x, cd.trail[j].y);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(cd.angle + Math.PI * 0.72);
          ctx.globalAlpha = a;
          ctx.drawImage(dropletSprite, -cd.size * 0.5, -cd.size * 0.5, cd.size, cd.size);
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // ANGLE 2: Trajectory — Concentric Undulating Pulse Rings & Ribbon Waves (160 - 700ms)
      // -------------------------------------------------------------------
      if (elapsed >= 220 && !trajFoamSpawned) {
        trajFoamSpawned = true;
        spawnFoamAlongTrajectory(14);
      }

      if (elapsed >= 160 && elapsed <= 700) {
        const travelP = easeInOutCubic((elapsed - 160) / 240);
        const fadeP = elapsed > 460 ? 1 - clamp01((elapsed - 460) / 240) : 1;
        const beamAlpha = clamp01(fadeP);

        // Twin curving aqua harmonic ribbon waves from origin to primaryImpact
        drawRibbonWave(
          ctx,
          origin,
          primaryImpact,
          ux,
          uy,
          px,
          py,
          travelP,
          20,
          2.2,
          elapsed * 0.022,
          8.5,
          beamAlpha
        );
        drawRibbonWave(
          ctx,
          origin,
          primaryImpact,
          ux,
          uy,
          px,
          py,
          travelP,
          -18,
          2.4,
          elapsed * 0.024 + 1.9,
          6.8,
          beamAlpha * 0.88
        );

        // 5 concentrated concentric undulating liquid-blue pulse rings surging along trajectory
        const ringCount = 5;
        for (let m = 0; m < ringCount; m++) {
          const offsetP = (elapsed - 160 - m * 52) / 300;
          if (offsetP <= 0 || offsetP >= 1.15) continue;
          const clampedP = clamp01(offsetP);
          const rx = origin.x + dx * clampedP;
          const ry = origin.y + dy * clampedP;
          const radY = 24 + clampedP * 54;
          const radX = radY * 0.34;
          const rAlpha = Math.sin(clamp01(offsetP / 1.1) * Math.PI) * beamAlpha;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(mainAngle);

          // Pass 1 (source-over): Deep sapphire outer ring + cerulean body
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = `rgba(3, 105, 161, ${0.72 * rAlpha})`;
          ctx.lineWidth = 7.2 * (1 - clampedP * 0.25);
          drawUndulatingRing(ctx, 0, 0, radX, radY, 0.075, 6, elapsed * 0.02 + m * 1.1, 40);

          ctx.strokeStyle = `rgba(56, 189, 248, ${0.86 * rAlpha})`;
          ctx.lineWidth = 3.8 * (1 - clampedP * 0.22);
          drawUndulatingRing(ctx, 0, 0, radX * 0.96, radY * 0.96, 0.07, 6, elapsed * 0.02 + m * 1.1, 40);

          // Pass 2 (lighter): Crisp white glistening crest highlight
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.92 * rAlpha})`;
          ctx.lineWidth = 1.6;
          drawUndulatingRing(ctx, 0, 0, radX * 0.93, radY * 0.93, 0.055, 6, elapsed * 0.02 + m * 1.1, 36);
          ctx.restore();
        }

        // Traveling Water Pulse orb core at the wave front
        if (travelP < 1.0 && elapsed <= 410) {
          const headX = origin.x + dx * travelP;
          const headY = origin.y + dy * travelP;
          const headSize = 54 + 12 * Math.sin(elapsed * 0.04);

          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.96;
          ctx.drawImage(waterOrbCoreSprite, headX - headSize * 0.5, headY - headSize * 0.5, headSize, headSize);
          ctx.restore();

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.72;
          const gs = headSize * 1.45;
          ctx.drawImage(pulseGlowSprite, headX - gs * 0.5, headY - gs * 0.5, gs, gs);
          ctx.restore();
        }

        // Secondary aqua ribbon arcs rippling from primaryImpact to other cards
        if (elapsed >= 340 && anchors.length > 1) {
          const secP = easeOutCubic((elapsed - 340) / 140);
          for (let i = 1; i < anchors.length; i++) {
            const dst = anchors[i];
            const sdx = dst.x - primaryImpact.x;
            const sdy = dst.y - primaryImpact.y;
            const slen = Math.hypot(sdx, sdy) || 1;
            drawRibbonWave(
              ctx,
              primaryImpact,
              dst,
              sdx / slen,
              sdy / slen,
              -sdy / slen,
              sdx / slen,
              secP,
              14,
              1.6,
              elapsed * 0.02 + i * 1.2,
              5.4,
              beamAlpha * 0.85
            );
          }
        }
      }

      // -------------------------------------------------------------------
      // ANGLE 3: Target Impact / Climax — Shock Ripples, Plumes & Iridescent Bubbles (360 - 1440ms)
      // -------------------------------------------------------------------
      if (elapsed >= 360 && !impactSpawned) {
        impactSpawned = true;
        spawnImpactClimax();
      }
      if (elapsed >= 700 && !mistSpawned) {
        mistSpawned = true;
        spawnAftermathMist();
      }

      // Soft cool cerulean impact ambient flash (360 - 620ms)
      if (elapsed >= 360 && elapsed <= 620) {
        const ambP = (elapsed - 360) / 260;
        const ambAlpha = Math.sin(ambP * Math.PI) * 0.14;
        const ambR = Math.max(150, Math.max(target.width, target.height) * 0.82);
        const ambGrad = ctx.createRadialGradient(targetCenter.x, targetCenter.y, 0, targetCenter.x, targetCenter.y, ambR);
        ambGrad.addColorStop(0, `rgba(186, 230, 253, ${ambAlpha})`);
        ambGrad.addColorStop(0.45, `rgba(14, 165, 233, ${ambAlpha * 0.7})`);
        ambGrad.addColorStop(1, 'rgba(3, 105, 161, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = ambGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // Core impact bloom flash on anchors (360 - 580ms)
      if (elapsed >= 360 && elapsed <= 580) {
        const fp = (elapsed - 360) / 220;
        const fa = Math.sin(fp * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fa * 0.82;
        const rMain = 112 * (0.45 + fp * 0.75);
        ctx.drawImage(pulseGlowSprite, primaryImpact.x - rMain, primaryImpact.y - rMain, rMain * 2, rMain * 2);
        for (let i = 1; i < anchors.length; i++) {
          const rSub = rMain * 0.6;
          ctx.drawImage(pulseGlowSprite, anchors[i].x - rSub, anchors[i].y - rSub, rSub * 2, rSub * 2);
        }
        ctx.restore();
      }

      // Concentric undulating aqua shock ripples across every card (Light UI contrast layered)
      if (pulseRipples.length > 0) {
        for (let i = pulseRipples.length - 1; i >= 0; i--) {
          const rp = pulseRipples[i];
          const localElapsed = elapsed - rp.startMs;
          if (localElapsed < 0) continue;
          if (localElapsed >= rp.duration) {
            pulseRipples.splice(i, 1);
            continue;
          }
          const p = localElapsed / rp.duration;
          const easeP = easeOutCubic(p);
          const radX = rp.startR + (rp.endR - rp.startR) * easeP;
          const radY = radX * 0.72;
          const alpha = (1 - p) * (rp.isPrimary ? 0.92 : 0.76);
          const phase = rp.phase + localElapsed * 0.008;

          // Pass 1 (source-over): Deep sapphire outer ripple ring & cerulean fill ring
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = `rgba(3, 105, 161, ${0.72 * alpha})`;
          ctx.lineWidth = rp.lineWidth * (1.25 - p * 0.55);
          drawUndulatingRing(ctx, rp.cx, rp.cy, radX, radY, rp.amp, rp.lobes, phase, 52);

          ctx.strokeStyle = `rgba(14, 165, 233, ${0.84 * alpha})`;
          ctx.lineWidth = Math.max(1.2, rp.lineWidth * 0.65 * (1.1 - p * 0.45));
          drawUndulatingRing(ctx, rp.cx, rp.cy, radX * 0.965, radY * 0.965, rp.amp * 0.9, rp.lobes, phase, 52);
          ctx.restore();

          // Pass 2 (lighter): Crisp white caustic specular crest
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(224, 242, 254, ${0.9 * alpha})`;
          ctx.lineWidth = Math.max(1, rp.lineWidth * 0.28);
          drawUndulatingRing(ctx, rp.cx, rp.cy, radX * 0.94, radY * 0.94, rp.amp * 0.7, rp.lobes, phase + 0.2, 48);
          ctx.restore();
        }
      }

      // Billowing deep-shaded splash plumes (source-over for crisp light UI readability)
      if (splashPlumes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = splashPlumes.length - 1; i >= 0; i--) {
          const pl = splashPlumes[i];
          pl.life += dt;
          if (pl.life >= pl.maxLife) {
            splashPlumes.splice(i, 1);
            continue;
          }
          pl.vx *= 0.94;
          pl.vy = pl.vy * 0.94 + 0.045 * dtFactor;
          pl.x += pl.vx * dtFactor;
          pl.y += pl.vy * dtFactor;
          pl.rot += pl.rotSpeed * dtFactor;

          const lp = pl.life / pl.maxLife;
          const alpha = Math.sin(lp * Math.PI) * pl.alpha;
          const sz = pl.size * (0.6 + lp * 0.8);

          ctx.save();
          ctx.translate(pl.x, pl.y);
          ctx.rotate(pl.rot);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(splashPlumeSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // Sea-foam crest particles
      if (foamParticles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = foamParticles.length - 1; i >= 0; i--) {
          const fm = foamParticles[i];
          fm.life += dt;
          if (fm.life >= fm.maxLife) {
            foamParticles.splice(i, 1);
            continue;
          }
          fm.vx *= 0.95;
          fm.vy = fm.vy * 0.95 + 0.02 * dtFactor;
          fm.x += fm.vx * dtFactor;
          fm.y += fm.vy * dtFactor;
          fm.rot += fm.rotSpeed * dtFactor;

          const lp = fm.life / fm.maxLife;
          const alpha = Math.sin(lp * Math.PI) * fm.alpha;
          const sz = fm.size * (0.72 + lp * 0.55);

          ctx.save();
          ctx.translate(fm.x, fm.y);
          ctx.rotate(fm.rot);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(foamSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // Ballistic water droplets with 5-frame trails
      if (droplets.length > 0) {
        ctx.lineCap = 'round';
        for (let i = droplets.length - 1; i >= 0; i--) {
          const d = droplets[i];
          d.life += dt;
          if (d.life >= d.maxLife) {
            droplets.splice(i, 1);
            continue;
          }
          d.trail.push({ x: d.x, y: d.y });
          if (d.trail.length > 5) d.trail.shift();

          d.vy += d.gravity * dtFactor;
          d.vx *= 0.985;
          d.vy *= 0.985;
          d.x += d.vx * dtFactor;
          d.y += d.vy * dtFactor;
          d.rot = Math.atan2(d.vy, d.vx);

          const alpha = 1 - d.life / d.maxLife;
          if (d.trail.length >= 2) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(2, 132, 199, ${alpha * 0.58})`;
            ctx.lineWidth = Math.max(0.8, 2.0 * alpha);
            ctx.beginPath();
            ctx.moveTo(d.trail[0].x, d.trail[0].y);
            for (let j = 1; j < d.trail.length; j++) ctx.lineTo(d.trail[j].x, d.trail[j].y);
            ctx.lineTo(d.x, d.y);
            ctx.stroke();
            ctx.restore();
          }

          const sz = d.size * (0.65 + 0.35 * alpha);
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.globalAlpha = Math.max(0, alpha * 0.96);
          ctx.drawImage(dropletSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }

      // Floating iridescent bubbles drifting upward with sinusoidal sway & wobble
      if (bubbles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.life += dt;
          if (b.life >= b.maxLife) {
            bubbles.splice(i, 1);
            continue;
          }
          const sway = Math.sin(elapsed * b.swayFreq + b.phase) * b.swayAmp;
          b.x += (b.vx + sway) * dtFactor;
          b.y += b.vy * dtFactor;
          b.vx *= 0.985;
          b.vy *= 0.992;
          b.rot += b.rotSpeed * dtFactor;

          const lp = b.life / b.maxLife;
          const alpha = lp < 0.15 ? lp / 0.15 : 1 - Math.max(0, (lp - 0.6) / 0.4);
          const wobbleX = 1 + Math.sin(elapsed * b.wobbleSpeed + b.phase) * 0.08;
          const wobbleY = 1 - Math.sin(elapsed * b.wobbleSpeed + b.phase) * 0.08;
          const sz = b.size * (0.72 + lp * 0.45);

          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          ctx.scale(wobbleX, wobbleY);
          ctx.globalAlpha = Math.max(0, alpha * 0.94);
          ctx.drawImage(bubbleSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // Rising soft azure sea mist puffs
      if (mists.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = mists.length - 1; i >= 0; i--) {
          const sm = mists[i];
          sm.life += dt;
          if (sm.life >= sm.maxLife) {
            mists.splice(i, 1);
            continue;
          }
          sm.x += sm.vx * dtFactor;
          sm.y += sm.vy * dtFactor;
          const lp = sm.life / sm.maxLife;
          const alpha = Math.sin(lp * Math.PI) * sm.alpha;
          const sz = sm.size * (0.8 + lp * 0.72);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(seaMistSprite, sm.x - sz * 0.5, sm.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // Twinkling 4-point sunlit water glints (lighter specular layer)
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
          g.x += g.vx * dtFactor;
          g.y += g.vy * dtFactor;
          g.vx *= 0.97;
          g.vy *= 0.97;

          const lr = g.life / g.maxLife;
          const twinkle = 0.52 + 0.48 * Math.sin(elapsed * 0.026 + g.phase);
          const alpha = Math.sin(lr * Math.PI) * twinkle;
          const sz = g.size * (0.72 + 0.38 * twinkle);

          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.life * g.rotSpeed);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(glintSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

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

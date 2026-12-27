import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeSparkle {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  phase: number;
  tint: 'violet' | 'cyan' | 'pearl';
}

interface StarMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  orbitCx?: number;
  orbitCy?: number;
  orbitAngle: number;
  orbitSpeed: number;
  orbitRx: number;
  orbitRy: number;
  orbitWeight: number;
  tint: 'magenta' | 'cyan' | 'pearl';
  trail: Point[];
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  flutterPhase: number;
  flutterFreq: number;
  flutterAmp: number;
  spriteIdx: number;
  trail: Point[];
}

interface WaveWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  swirlPhase: number;
  swirlAmp: number;
  tint: 'violet' | 'cyan' | 'magenta';
  trail: Point[];
}

interface RingBurst {
  cx: number;
  cy: number;
  startRx: number;
  endRx: number;
  aspect: number;
  birth: number;
  life: number;
  lobes: number;
  amp: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  lineWidth: number;
  style: 'rainbow' | 'magenta' | 'cyan';
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (10 baked sprites — ZERO shadowBlur)
// ---------------------------------------------------------------------------

function createPlumAuraSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(76, 29, 149, 0.72)');   // deep indigo-violet
  g.addColorStop(0.32, 'rgba(88, 28, 135, 0.56)'); // rich plum
  g.addColorStop(0.65, 'rgba(49, 20, 92, 0.28)');  // dark plum-indigo
  g.addColorStop(1, 'rgba(30, 12, 62, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createVioletHaloSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(245, 208, 254, 0.94)'); // soft orchid-pink
  g.addColorStop(0.24, 'rgba(217, 70, 239, 0.78)'); // vivid magenta
  g.addColorStop(0.56, 'rgba(139, 92, 246, 0.44)'); // saturated violet
  g.addColorStop(0.82, 'rgba(76, 29, 149, 0.16)');
  g.addColorStop(1, 'rgba(76, 29, 149, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCyanPsiGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(224, 242, 254, 0.95)'); // ice-pearl
  g.addColorStop(0.26, 'rgba(34, 211, 238, 0.76)'); // psychic cyan
  g.addColorStop(0.58, 'rgba(99, 102, 241, 0.40)'); // indigo-iris
  g.addColorStop(0.85, 'rgba(67, 56, 202, 0.14)');
  g.addColorStop(1, 'rgba(67, 56, 202, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createPearlCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.2, 'rgba(253, 242, 248, 0.92)');
  g.addColorStop(0.48, 'rgba(232, 121, 249, 0.48)');
  g.addColorStop(0.78, 'rgba(129, 140, 248, 0.16)');
  g.addColorStop(1, 'rgba(129, 140, 248, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createWarpedRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const baseR = size * 0.34;
  const steps = 96;

  const traceWarped = (rad: number, lobes: number, amp: number, phase: number) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const w = 1 + Math.sin(a * lobes + phase) * amp;
      const x = cx + Math.cos(a) * rad * w;
      const y = cy + Math.sin(a) * rad * w;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Outer deep plum-violet band for Light UI contrast
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(76, 29, 149, 0.58)';
  ctx.lineWidth = size * 0.088;
  traceWarped(baseR, 5, 0.045, 0.3);
  ctx.stroke();

  // Saturated magenta-violet main band
  ctx.strokeStyle = 'rgba(192, 38, 211, 0.72)';
  ctx.lineWidth = size * 0.056;
  traceWarped(baseR * 0.99, 5, 0.048, 0.3);
  ctx.stroke();

  // Chromatic cyan-indigo phase-shifted ring
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.62)';
  ctx.lineWidth = size * 0.026;
  traceWarped(baseR * 1.07, 6, 0.052, 1.45);
  ctx.stroke();

  // Soft orchid-pink inner harmonic ring
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.74)';
  ctx.lineWidth = size * 0.022;
  traceWarped(baseR * 0.90, 4, 0.038, -0.6);
  ctx.stroke();

  // Pearl highlight rim
  ctx.strokeStyle = 'rgba(255, 245, 255, 0.88)';
  ctx.lineWidth = size * 0.012;
  traceWarped(baseR * 0.99, 5, 0.048, 0.3);
  ctx.stroke();

  return c;
}

function createStarMoteSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.46;

  // Soft halo behind star
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  halo.addColorStop(0.28, 'rgba(232, 121, 249, 0.68)');
  halo.addColorStop(0.65, 'rgba(99, 102, 241, 0.24)');
  halo.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point star
  const outer = size * 0.42;
  const inner = size * 0.11;
  ctx.fillStyle = 'rgba(255, 247, 255, 0.96)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  return c;
}

function createConfettiShardSprite(
  size: number,
  edgeColor: string,
  midColor: string,
  coreColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft aura
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, midColor);
  halo.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Faceted diamond crystal shard
  const h = size * 0.36;
  const w = size * 0.22;
  const g = ctx.createLinearGradient(cx - w, cy - h, cx + w, cy + h);
  g.addColorStop(0, coreColor);
  g.addColorStop(0.5, midColor);
  g.addColorStop(1, edgeColor);

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);
  ctx.lineTo(cx + w, cy);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx - w, cy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.stroke();

  return c;
}

function createPsiSpiralSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.lineCap = 'round';

  // Two interlocking hypnotic spirals (classic Confusion motif)
  for (let arm = 0; arm < 2; arm++) {
    const baseAngle = arm * Math.PI;
    ctx.beginPath();
    const turns = 1.95;
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = baseAngle + t * turns * Math.PI * 2;
      const r = t * size * 0.42;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = arm === 0 ? 'rgba(192, 38, 211, 0.65)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = size * 0.038;
    ctx.stroke();

    ctx.strokeStyle = arm === 0 ? 'rgba(253, 242, 248, 0.72)' : 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = size * 0.014;
    ctx.stroke();
  }

  return c;
}

// ---------------------------------------------------------------------------
// Helpers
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
  if (alpha <= 0.005 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function traceWarpedEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lobes: number,
  amp: number,
  phase: number,
  rot: number,
  steps = 64
) {
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const warp = 1 + Math.sin(a * lobes + phase) * amp;
    const lx = Math.cos(a) * rx * warp;
    const ly = Math.sin(a) * ry * warp;
    const x = cx + lx * cosR - ly * sinR;
    const y = cy + lx * sinR + ly * cosR;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTaperedTrail(
  ctx: CanvasRenderingContext2D,
  trail: Point[],
  color: string,
  maxWidth: number,
  alpha: number
) {
  if (trail.length < 2 || alpha <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length;
    ctx.globalAlpha = alpha * t * t * 0.72;
    ctx.lineWidth = Math.max(0.6, maxWidth * t);
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const ConfusionCanvas: React.FC<SkillCanvasProps> = ({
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

    // Pre-bake 10 offscreen procedural sprites (zero shadowBlur in render loop)
    const plumAuraSprite = createPlumAuraSprite(160);
    const violetHaloSprite = createVioletHaloSprite(128);
    const cyanPsiGlowSprite = createCyanPsiGlowSprite(128);
    const pearlCoreSprite = createPearlCoreSprite(96);
    const warpedRingSprite = createWarpedRingSprite(256);
    const starMoteSprite = createStarMoteSprite(64);
    const psiSpiralSprite = createPsiSpiralSprite(192);
    const confettiSprites = [
      createConfettiShardSprite(48, 'rgba(134, 25, 143, 0.95)', 'rgba(217, 70, 239, 0.92)', 'rgba(253, 242, 248, 1)'),
      createConfettiShardSprite(48, 'rgba(14, 116, 144, 0.95)', 'rgba(34, 211, 238, 0.92)', 'rgba(224, 242, 254, 1)'),
      createConfettiShardSprite(48, 'rgba(91, 33, 182, 0.95)', 'rgba(167, 139, 250, 0.92)', 'rgba(245, 243, 255, 1)'),
    ];

    const targets: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const primaryImpact: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    const cardCenters: Point[] = targets.map((r) => ({
      x: r.x + r.width * 0.5,
      y: r.y + r.height * 0.5,
    }));

    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const distTotal = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / distTotal;
    const uy = dy / distTotal;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(dy, dx);

    // -----------------------------------------------------------------------
    // Stateful Particle Pools & Initial Seeding
    // -----------------------------------------------------------------------
    const chargeSparkles: ChargeSparkle[] = [];
    for (let i = 0; i < 26; i++) {
      chargeSparkles.push({
        angle: (i / 26) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
        startDist: 44 + Math.random() * 88,
        swirlSpeed: (1.6 + Math.random() * 1.9) * (i % 2 === 0 ? 1 : -1),
        pullSpeed: 0.72 + Math.random() * 0.34,
        size: 12 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        tint: i % 3 === 0 ? 'cyan' : i % 3 === 1 ? 'violet' : 'pearl',
      });
    }

    const starMotes: StarMote[] = [];
    const confetti: ConfettiParticle[] = [];
    const waveWisps: WaveWisp[] = [];
    const ringBursts: RingBurst[] = [];

    let impactBurstSpawned = false;
    let secondaryBurstSpawned = false;
    let lastWispSpawn = -999;

    const spawnWaveRing = (
      cx: number,
      cy: number,
      startRx: number,
      endRx: number,
      aspect: number,
      birth: number,
      life: number,
      style: RingBurst['style'],
      lineWidth = 4.5,
      lobes = 5
    ) => {
      ringBursts.push({
        cx,
        cy,
        startRx,
        endRx,
        aspect,
        birth,
        life,
        lobes,
        amp: 0.045 + Math.random() * 0.035,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.6,
        lineWidth,
        style,
      });
    };

    const spawnImpactClimax = (now: number) => {
      // Spawn concentric warped rings across every affected card
      targets.forEach((rect, idx) => {
        const cx = rect.x + rect.width * 0.5;
        const cy = rect.y + rect.height * 0.5;
        const baseR = Math.max(rect.width, rect.height) * 0.42;

        spawnWaveRing(cx, cy, baseR * 0.35, baseR * 1.75, 0.78, now + idx * 24, 560, 'rainbow', 5.8, 5);
        spawnWaveRing(cx, cy, baseR * 0.25, baseR * 1.38, 0.86, now + 95 + idx * 24, 540, 'magenta', 4.2, 6);
        spawnWaveRing(cx, cy, baseR * 0.45, baseR * 1.98, 0.72, now + 170 + idx * 24, 620, 'cyan', 3.4, 4);

        // Orbiting psychic star motes per card
        const orbitCount = Math.max(4, Math.min(8, Math.round(18 / targets.length)));
        for (let m = 0; m < orbitCount; m++) {
          const ang = (m / orbitCount) * Math.PI * 2 + Math.random() * 0.4;
          const rx = rect.width * (0.48 + Math.random() * 0.24);
          const ry = rect.height * (0.46 + Math.random() * 0.22);
          starMotes.push({
            x: cx + Math.cos(ang) * rx * 0.35,
            y: cy + Math.sin(ang) * ry * 0.35,
            vx: Math.cos(ang) * (1.2 + Math.random() * 1.6),
            vy: Math.sin(ang) * (1.2 + Math.random() * 1.6),
            life: 0,
            maxLife: 760 + Math.random() * 280,
            size: 16 + Math.random() * 14,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.08,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.012 + Math.random() * 0.008,
            swirlAmp: 0.08,
            orbitCx: cx,
            orbitCy: cy,
            orbitAngle: ang,
            orbitSpeed: (0.0052 + Math.random() * 0.0032) * (m % 2 === 0 ? 1 : -1),
            orbitRx: rx,
            orbitRy: ry,
            orbitWeight: 0.85,
            tint: m % 3 === 0 ? 'cyan' : m % 3 === 1 ? 'magenta' : 'pearl',
            trail: [],
          });
        }

        // Bursting drifting sparkle confetti per card
        const confettiCount = Math.max(8, Math.min(18, Math.round(42 / targets.length)));
        for (let c = 0; c < confettiCount; c++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.6 + Math.random() * 3.8;
          confetti.push({
            x: cx + (Math.random() - 0.5) * rect.width * 0.55,
            y: cy + (Math.random() - 0.5) * rect.height * 0.5,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - (0.6 + Math.random() * 1.1),
            life: 0,
            maxLife: 680 + Math.random() * 380,
            size: 11 + Math.random() * 13,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.14,
            flutterPhase: Math.random() * Math.PI * 2,
            flutterFreq: 0.01 + Math.random() * 0.008,
            flutterAmp: 0.45 + Math.random() * 0.55,
            spriteIdx: c % confettiSprites.length,
            trail: [],
          });
        }
      });
    };

    const spawnSecondaryEcho = (now: number) => {
      targets.forEach((rect, idx) => {
        const cx = rect.x + rect.width * 0.5;
        const cy = rect.y + rect.height * 0.5;
        const baseR = Math.max(rect.width, rect.height) * 0.36;
        spawnWaveRing(cx, cy, baseR * 0.3, baseR * 1.55, 0.82, now + idx * 18, 520, 'rainbow', 4.0, 6);

        for (let k = 0; k < 5; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 0.9 + Math.random() * 2.1;
          starMotes.push({
            x: cx + Math.cos(ang) * 18,
            y: cy + Math.sin(ang) * 14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.5,
            life: 0,
            maxLife: 540 + Math.random() * 260,
            size: 12 + Math.random() * 12,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.11,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.014,
            swirlAmp: 0.12,
            orbitAngle: ang,
            orbitSpeed: 0,
            orbitRx: 0,
            orbitRy: 0,
            orbitWeight: 0,
            tint: k % 2 === 0 ? 'pearl' : 'cyan',
            trail: [],
          });
        }
      });
    };

    let rafId = 0;
    let startTime: number | null = null;
    let prevTime = 0;

    const frame = (ts: number) => {
      if (startTime === null) {
        startTime = ts;
        prevTime = ts;
      }
      const elapsed = ts - startTime;
      const dtMs = Math.min(34, Math.max(8, ts - prevTime));
      const dtScale = dtMs / 16.67;
      prevTime = ts;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (elapsed >= durationMs) {
        return;
      }

      const globalFadeOut = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Subtle hypnotic telekinetic camera sway (NOT a harsh physical shake)
      let swayX = 0;
      let swayY = 0;
      if (elapsed >= 340 && elapsed <= 840) {
        const env = Math.sin(clamp01((elapsed - 340) / 500) * Math.PI);
        swayX = Math.sin(elapsed * 0.045) * 3.8 * env;
        swayY = Math.cos(elapsed * 0.036) * 2.6 * env;
      }

      // ---------------------------------------------------------------------
      // Layer 0: Deep Plum-Indigo Backdrop Dim (LIGHT UI contrast anchor)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(elapsed / 220);
      const dimPeak = elapsed < 760 ? 1 : 1 - easeInOutQuad((elapsed - 760) / (durationMs - 760));
      const dimAlpha = 0.24 * dimIn * dimPeak;
      if (dimAlpha > 0.004) {
        const bgGrad = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          Math.min(width, height) * 0.04,
          primaryImpact.x,
          primaryImpact.y,
          Math.max(width, height) * 0.85
        );
        bgGrad.addColorStop(0, `rgba(67, 20, 118, ${dimAlpha * 1.15})`);
        bgGrad.addColorStop(0.45, `rgba(46, 16, 101, ${dimAlpha * 0.92})`);
        bgGrad.addColorStop(1, `rgba(24, 9, 54, ${dimAlpha * 0.65})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.save();
      ctx.translate(swayX, swayY);

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge (0 - 390ms)
      // Soft indigo-violet shimmer, warped contracting psi-rings, sparkles
      // ---------------------------------------------------------------------
      if (elapsed <= 390) {
        const chargeP = clamp01(elapsed / 320);
        const chargeFade = elapsed > 290 ? clamp01(1 - (elapsed - 290) / 100) : 1;
        const alpha = chargeFade * globalFadeOut;

        // Deep plum-indigo anchor glow behind origin (source-over for Light UI)
        const auraSz = 96 + chargeP * 84;
        ctx.globalAlpha = (0.36 + chargeP * 0.34) * alpha;
        ctx.drawImage(
          plumAuraSprite,
          origin.x - auraSz * 0.5,
          origin.y - auraSz * 0.5,
          auraSz,
          auraSz
        );

        // Contracting warped concentric psi-rings around caster
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rp = (chargeP * 1.35 + rIdx * 0.33) % 1;
          const ringR = 76 * (1 - rp * 0.72) + 14;
          const ringAlpha = Math.sin(rp * Math.PI) * 0.78 * alpha;
          ctx.save();
          ctx.globalAlpha = ringAlpha;
          // Deep violet outer edge for contrast
          ctx.strokeStyle = rIdx === 1 ? 'rgba(67, 56, 202, 0.85)' : 'rgba(134, 25, 143, 0.85)';
          ctx.lineWidth = 4.6 - rp * 1.8;
          traceWarpedEllipse(
            ctx,
            origin.x,
            origin.y,
            ringR,
            ringR * 0.88,
            5,
            0.055,
            elapsed * 0.012 + rIdx * 1.8,
            elapsed * 0.004 * (rIdx % 2 === 0 ? 1 : -1),
            48
          );
          ctx.stroke();

          ctx.strokeStyle = rIdx === 1 ? 'rgba(34, 211, 238, 0.9)' : 'rgba(244, 114, 182, 0.92)';
          ctx.lineWidth = 1.9;
          ctx.stroke();
          ctx.restore();
        }

        // Subtle rotating hypnotic spiral behind caster
        stampRotated(
          ctx,
          psiSpiralSprite,
          origin.x,
          origin.y,
          68 + chargeP * 44,
          68 + chargeP * 44,
          elapsed * 0.007,
          (0.35 + 0.3 * chargeP) * alpha
        );

        // Magenta-lavender & cyan charge sparkles pulling inward
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of chargeSparkles) {
          const dist = Math.max(4, sp.startDist * (1 - chargeP * sp.pullSpeed));
          const ang = sp.angle + chargeP * sp.swirlSpeed;
          const sx = origin.x + Math.cos(ang) * dist;
          const sy = origin.y + Math.sin(ang) * dist;
          const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.025 + sp.phase);
          const sz = sp.size * twinkle * (0.65 + 0.45 * chargeP);
          const sprite =
            sp.tint === 'cyan'
              ? cyanPsiGlowSprite
              : sp.tint === 'violet'
                ? violetHaloSprite
                : starMoteSprite;
          ctx.globalAlpha = 0.78 * twinkle * alpha;
          ctx.drawImage(sprite, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }

        // Anime eye-glint cross-star flare right before wave release
        if (elapsed >= 200 && elapsed <= 380) {
          const glintEnv = Math.sin(clamp01((elapsed - 200) / 180) * Math.PI);
          const glintSz = 42 + glintEnv * 48;
          stampRotated(
            ctx,
            pearlCoreSprite,
            origin.x,
            origin.y,
            glintSz * 1.1,
            glintSz * 1.1,
            0,
            0.88 * glintEnv
          );
          stampRotated(
            ctx,
            starMoteSprite,
            origin.x,
            origin.y,
            glintSz * 1.35,
            glintSz * 1.35,
            elapsed * 0.015,
            0.95 * glintEnv
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Trajectory / Camera Pan (180 - 940ms)
      // Undulating rainbow-violet-cyan warped telekinetic waves sweeping across
      // ---------------------------------------------------------------------
      if (elapsed >= 180 && elapsed <= 940) {
        const waveProgress = clamp01((elapsed - 180) / 360);
        const waveEased = easeOutCubic(waveProgress);
        const waveFade = elapsed > 620 ? clamp01(1 - (elapsed - 620) / 320) : 1;
        const alpha = waveFade * globalFadeOut;

        // Emit subtle wisps peeling off the sweeping telekinetic corridor
        if (elapsed - lastWispSpawn > 28 && elapsed < 760) {
          lastWispSpawn = elapsed;
          for (let w = 0; w < 2; w++) {
            const bt = Math.max(0.12, Math.min(1, waveEased * (0.3 + Math.random() * 0.7)));
            const spread = (Math.random() - 0.5) * 68;
            const wx = origin.x + dx * bt + px * spread;
            const wy = origin.y + dy * bt + py * spread;
            waveWisps.push({
              x: wx,
              y: wy,
              vx: ux * (1.2 + Math.random() * 1.8) + px * (Math.random() - 0.5) * 1.4,
              vy: uy * (1.2 + Math.random() * 1.8) + py * (Math.random() - 0.5) * 1.4,
              life: 0,
              maxLife: 420 + Math.random() * 260,
              size: 16 + Math.random() * 16,
              rotation: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.08,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlAmp: 0.14 + Math.random() * 0.1,
              tint: w % 2 === 0 ? 'cyan' : 'violet',
              trail: [],
            });
          }
        }

        // 1) Rich plum-violet undulating ribbon wake (source-over for Light UI)
        const ribbonCount = 3;
        for (let r = 0; r < ribbonCount; r++) {
          const ribbonShift = (r - 1) * 18;
          const phaseShift = r * 1.35;
          const ribbonAmp = 14 + r * 6;
          const segs = 28;
          const maxT = Math.min(1.06, waveEased * 1.06);

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          const buildPath = (extraAmp: number, freq: number, speed: number) => {
            ctx.beginPath();
            for (let i = 0; i <= segs; i++) {
              const t = (i / segs) * maxT;
              const env = Math.sin(clamp01(t) * Math.PI * 0.92);
              const lateral =
                ribbonShift * env +
                Math.sin(t * Math.PI * freq - elapsed * speed + phaseShift) *
                  (ribbonAmp + extraAmp) *
                  (0.28 + 0.72 * env);
              const x = origin.x + dx * t + px * lateral;
              const y = origin.y + dy * t + py * lateral;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          };

          // Saturated plum-indigo backing band (ensures crisp readability on white backgrounds)
          buildPath(0, 3.6, 0.022);
          ctx.strokeStyle =
            r === 0
              ? 'rgba(76, 29, 149, 0.56)'
              : r === 1
                ? 'rgba(134, 25, 143, 0.62)'
                : 'rgba(49, 46, 129, 0.52)';
          ctx.lineWidth = (r === 1 ? 26 : 16) * (0.65 + 0.35 * waveFade);
          ctx.globalAlpha = 0.78 * alpha;
          ctx.stroke();

          // Chromatic rainbow-violet-cyan wave crest
          buildPath(4, 4.2, 0.028);
          const waveGrad = ctx.createLinearGradient(
            origin.x,
            origin.y,
            primaryImpact.x,
            primaryImpact.y
          );
          waveGrad.addColorStop(0, 'rgba(129, 140, 248, 0.9)'); // indigo
          waveGrad.addColorStop(0.28, 'rgba(217, 70, 239, 0.95)'); // magenta
          waveGrad.addColorStop(0.55, 'rgba(34, 211, 238, 0.95)'); // cyan
          waveGrad.addColorStop(0.8, 'rgba(244, 114, 182, 0.95)'); // rose-pink
          waveGrad.addColorStop(1, 'rgba(167, 139, 250, 0.9)'); // lavender
          ctx.strokeStyle = waveGrad;
          ctx.lineWidth = (r === 1 ? 10.5 : 6.2) * (0.7 + 0.3 * waveFade);
          ctx.globalAlpha = 0.88 * alpha;
          ctx.stroke();

          // 'lighter' pearl-pink / cyan psi glint core
          ctx.globalCompositeOperation = 'lighter';
          buildPath(2, 4.2, 0.028);
          ctx.strokeStyle = r === 1 ? 'rgba(255, 242, 255, 0.92)' : 'rgba(207, 250, 254, 0.82)';
          ctx.lineWidth = r === 1 ? 3.2 : 1.9;
          ctx.globalAlpha = 0.74 * alpha;
          ctx.stroke();

          ctx.restore();
        }

        // 2) Sweeping pulsing concentric psychic halos traveling along the corridor
        const haloCount = 6;
        for (let h = 0; h < haloCount; h++) {
          const offset = h / haloCount;
          const travel = ((elapsed - 180) / 480 + offset) % 1.2;
          if (travel < 0 || travel > 1.02) continue;
          const tPos = Math.min(1, travel);
          const hx = origin.x + dx * tPos;
          const hy = origin.y + dy * tPos;
          const scale = 0.42 + tPos * 1.15;
          const haloAlpha = Math.sin(clamp01(tPos) * Math.PI) * 0.82 * alpha;

          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(aimAngle);
          ctx.scale(0.42, 1.0); // foreshortened ring perpendicular to wave travel
          stampRotated(
            ctx,
            warpedRingSprite,
            0,
            0,
            96 * scale,
            96 * scale,
            elapsed * 0.005 + h * 1.1,
            haloAlpha
          );
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact / Climax (360 - 1440ms, peak 360 - 760ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 360 && !impactBurstSpawned) {
        impactBurstSpawned = true;
        spawnImpactClimax(elapsed);
      }
      if (elapsed >= 580 && !secondaryBurstSpawned) {
        secondaryBurstSpawned = true;
        spawnSecondaryEcho(elapsed);
      }

      if (elapsed >= 320) {
        const impactAge = elapsed - 320;
        const hazeEnv =
          impactAge < 220
            ? easeOutCubic(impactAge / 220)
            : clamp01(1 - (impactAge - 220) / (durationMs - 540));

        // Per-card plum-violet haze veil, oscillating distortion bands & warped rings
        targets.forEach((rect, idx) => {
          const cx = rect.x + rect.width * 0.5;
          const cy = rect.y + rect.height * 0.5;
          const baseW = rect.width;
          const baseH = rect.height;
          const cardRadius = Math.max(baseW, baseH) * 0.62;

          // Deep plum-indigo aura anchor (source-over)
          const auraSz = cardRadius * (2.2 + 0.16 * Math.sin(elapsed * 0.015 + idx));
          ctx.globalAlpha = 0.44 * hazeEnv * globalFadeOut;
          ctx.drawImage(plumAuraSprite, cx - auraSz * 0.5, cy - auraSz * 0.5, auraSz, auraSz);

          // Warped shimmering magenta-violet psychic veil over the card
          ctx.save();
          const pad = 10 + Math.sin(elapsed * 0.018 + idx) * 4;
          const rx = rect.x - pad;
          const ry = rect.y - pad;
          const rw = rect.width + pad * 2;
          const rh = rect.height + pad * 2;
          const veilGrad = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
          veilGrad.addColorStop(0, `rgba(126, 34, 206, ${0.26 * hazeEnv * globalFadeOut})`);
          veilGrad.addColorStop(0.5, `rgba(217, 70, 239, ${0.20 * hazeEnv * globalFadeOut})`);
          veilGrad.addColorStop(1, `rgba(14, 165, 233, ${0.22 * hazeEnv * globalFadeOut})`);
          ctx.fillStyle = veilGrad;
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, 14);
          ctx.fill();

          // Subtle oscillating haze distortion scan-bands across card
          ctx.clip();
          const bandCount = 5;
          for (let b = 0; b < bandCount; b++) {
            const by = ry + ((b + 0.5) / bandCount) * rh + Math.sin(elapsed * 0.018 + b * 1.6 + idx) * 7;
            const shift = Math.sin(elapsed * 0.024 + b * 2.1) * 14;
            ctx.fillStyle =
              b % 2 === 0
                ? `rgba(244, 114, 182, ${0.22 * hazeEnv * globalFadeOut})`
                : `rgba(103, 232, 249, ${0.20 * hazeEnv * globalFadeOut})`;
            ctx.fillRect(rx - 18 + shift, by - 3.5, rw + 36, 7);
          }
          ctx.restore();

          // Rotating hypnotic psi-spiral centered over card
          stampRotated(
            ctx,
            psiSpiralSprite,
            cx,
            cy,
            cardRadius * (1.35 + 0.14 * Math.sin(elapsed * 0.01 + idx)),
            cardRadius * (1.35 + 0.14 * Math.sin(elapsed * 0.01 + idx)),
            elapsed * 0.0055 * (idx % 2 === 0 ? 1 : -1),
            0.38 * hazeEnv * globalFadeOut
          );

          // Warped shimmering magenta-violet bounding rings
          for (let k = 0; k < 2; k++) {
            const pulse = 1 + 0.08 * Math.sin(elapsed * 0.02 + k * 2.2 + idx);
            ctx.save();
            ctx.globalAlpha = 0.72 * hazeEnv * globalFadeOut;
            ctx.strokeStyle = k === 0 ? 'rgba(88, 28, 135, 0.78)' : 'rgba(192, 38, 211, 0.8)';
            ctx.lineWidth = k === 0 ? 5.2 : 3.2;
            traceWarpedEllipse(
              ctx,
              cx,
              cy,
              (baseW * 0.54 + k * 14) * pulse,
              (baseH * 0.54 + k * 12) * pulse,
              5 + k,
              0.048,
              elapsed * 0.011 * (k === 0 ? 1 : -1) + idx,
              k * 0.4,
              56
            );
            ctx.stroke();

            ctx.strokeStyle = k === 0 ? 'rgba(245, 208, 254, 0.92)' : 'rgba(103, 232, 249, 0.88)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
          }
        });

        // Subtle peak-climax central pearl-violet flash (~360-520ms)
        if (elapsed >= 360 && elapsed <= 540) {
          const flashEnv = Math.sin(clamp01((elapsed - 360) / 180) * Math.PI);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const center of cardCenters) {
            const fSz = 110 + flashEnv * 110;
            ctx.globalAlpha = 0.56 * flashEnv;
            ctx.drawImage(violetHaloSprite, center.x - fSz * 0.5, center.y - fSz * 0.5, fSz, fSz);
            ctx.globalAlpha = 0.68 * flashEnv;
            ctx.drawImage(
              pearlCoreSprite,
              center.x - fSz * 0.32,
              center.y - fSz * 0.32,
              fSz * 0.64,
              fSz * 0.64
            );
          }
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Expanding Warped Ring Bursts (rainbow / magenta / cyan)
      // ---------------------------------------------------------------------
      for (let i = ringBursts.length - 1; i >= 0; i--) {
        const rb = ringBursts[i];
        const age = elapsed - rb.birth;
        if (age < 0) continue;
        if (age >= rb.life) {
          ringBursts.splice(i, 1);
          continue;
        }
        const p = age / rb.life;
        const eased = easeOutCubic(p);
        const rx = rb.startRx + (rb.endRx - rb.startRx) * eased;
        const ry = rx * rb.aspect;
        const alpha = (1 - p) * (p < 0.15 ? p / 0.15 : 1) * globalFadeOut;

        ctx.save();
        ctx.globalAlpha = 0.85 * alpha;
        // Dark plum outer contrast rim first (source-over)
        traceWarpedEllipse(
          ctx,
          rb.cx,
          rb.cy,
          rx,
          ry,
          rb.lobes,
          rb.amp,
          rb.phase + elapsed * 0.01,
          rb.rot + rb.rotSpeed * p,
          64
        );
        ctx.strokeStyle = 'rgba(76, 29, 149, 0.72)';
        ctx.lineWidth = rb.lineWidth * (1.85 - 0.75 * p);
        ctx.stroke();

        // Main chromatic ring
        if (rb.style === 'rainbow') {
          const rg = ctx.createLinearGradient(rb.cx - rx, rb.cy - ry, rb.cx + rx, rb.cy + ry);
          rg.addColorStop(0, 'rgba(139, 92, 246, 0.96)');
          rg.addColorStop(0.35, 'rgba(232, 121, 249, 0.96)');
          rg.addColorStop(0.68, 'rgba(34, 211, 238, 0.96)');
          rg.addColorStop(1, 'rgba(244, 114, 182, 0.96)');
          ctx.strokeStyle = rg;
        } else if (rb.style === 'magenta') {
          ctx.strokeStyle = 'rgba(217, 70, 239, 0.95)';
        } else {
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.95)';
        }
        ctx.lineWidth = rb.lineWidth * (1.05 - 0.45 * p);
        ctx.stroke();

        // Additive pearl highlight crest
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255, 245, 255, 0.92)';
        ctx.lineWidth = Math.max(1, rb.lineWidth * 0.34);
        ctx.globalAlpha = 0.72 * alpha;
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Wave Wisps
      // ---------------------------------------------------------------------
      for (let i = waveWisps.length - 1; i >= 0; i--) {
        const w = waveWisps[i];
        w.life += dtMs;
        if (w.life >= w.maxLife) {
          waveWisps.splice(i, 1);
          continue;
        }
        const p = w.life / w.maxLife;
        const swirl = Math.sin(w.life * 0.014 + w.swirlPhase) * w.swirlAmp;
        w.vx = (w.vx + px * swirl) * Math.pow(0.95, dtScale);
        w.vy = (w.vy + py * swirl) * Math.pow(0.95, dtScale);
        w.x += w.vx * dtScale;
        w.y += w.vy * dtScale;
        w.rotation += w.rotSpeed * dtScale;
        w.trail.push({ x: w.x, y: w.y });
        if (w.trail.length > 7) w.trail.shift();

        const alpha = Math.sin(p * Math.PI) * globalFadeOut;
        drawTaperedTrail(
          ctx,
          w.trail,
          w.tint === 'cyan' ? 'rgba(34, 211, 238, 0.75)' : 'rgba(192, 38, 211, 0.75)',
          3.2,
          alpha * 0.68
        );
        stampRotated(
          ctx,
          w.tint === 'cyan' ? cyanPsiGlowSprite : violetHaloSprite,
          w.x,
          w.y,
          w.size * (0.75 + 0.45 * (1 - p)),
          w.size * (0.75 + 0.45 * (1 - p)),
          w.rotation,
          alpha * 0.72
        );
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Orbiting Psychic Star Motes
      // ---------------------------------------------------------------------
      for (let i = starMotes.length - 1; i >= 0; i--) {
        const m = starMotes[i];
        m.life += dtMs;
        if (m.life >= m.maxLife) {
          starMotes.splice(i, 1);
          continue;
        }
        const p = m.life / m.maxLife;

        if (m.orbitCx !== undefined && m.orbitCy !== undefined && m.orbitWeight > 0) {
          m.orbitAngle += m.orbitSpeed * dtMs;
          const expand = 0.72 + easeOutCubic(Math.min(1, p * 1.45)) * 0.56;
          const targetX = m.orbitCx + Math.cos(m.orbitAngle) * m.orbitRx * expand;
          const targetY = m.orbitCy + Math.sin(m.orbitAngle) * m.orbitRy * expand;
          const pull = 0.14 * dtScale;
          m.vx = (m.vx + (targetX - m.x) * pull) * Math.pow(0.84, dtScale);
          m.vy = (m.vy + (targetY - m.y) * pull) * Math.pow(0.84, dtScale);
        } else {
          const sw = Math.sin(m.life * m.swirlFreq + m.swirlPhase) * m.swirlAmp;
          m.vx = (m.vx + sw) * Math.pow(0.955, dtScale);
          m.vy = (m.vy - 0.015 * dtScale) * Math.pow(0.955, dtScale);
        }

        m.x += m.vx * dtScale;
        m.y += m.vy * dtScale;
        m.rotation += m.rotSpeed * dtScale;
        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 9) m.trail.shift();

        const env = p < 0.14 ? p / 0.14 : 1 - (p - 0.14) / 0.86;
        const alpha = env * globalFadeOut;

        const trailColor =
          m.tint === 'cyan'
            ? 'rgba(34, 211, 238, 0.85)'
            : m.tint === 'magenta'
              ? 'rgba(217, 70, 239, 0.85)'
              : 'rgba(244, 114, 182, 0.85)';

        drawTaperedTrail(ctx, m.trail, trailColor, 3.0, alpha * 0.78);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow =
          m.tint === 'cyan' ? cyanPsiGlowSprite : m.tint === 'magenta' ? violetHaloSprite : pearlCoreSprite;
        stampRotated(ctx, glow, m.x, m.y, m.size * 1.45, m.size * 1.45, m.rotation, alpha * 0.52);
        stampRotated(ctx, starMoteSprite, m.x, m.y, m.size, m.size, m.rotation, alpha * 0.96);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Drifting Sparkle Confetti
      // ---------------------------------------------------------------------
      for (let i = confetti.length - 1; i >= 0; i--) {
        const cf = confetti[i];
        cf.life += dtMs;
        if (cf.life >= cf.maxLife) {
          confetti.splice(i, 1);
          continue;
        }
        const p = cf.life / cf.maxLife;
        const flutter = Math.sin(cf.life * cf.flutterFreq + cf.flutterPhase) * cf.flutterAmp;
        cf.vx = cf.vx * Math.pow(0.945, dtScale) + flutter * 0.045 * dtScale;
        cf.vy = cf.vy * Math.pow(0.945, dtScale) + 0.055 * dtScale; // gentle drift down
        cf.x += cf.vx * dtScale;
        cf.y += cf.vy * dtScale;
        cf.rotation += cf.rotSpeed * dtScale;
        cf.trail.push({ x: cf.x, y: cf.y });
        if (cf.trail.length > 5) cf.trail.shift();

        const env = p < 0.12 ? p / 0.12 : 1 - (p - 0.12) / 0.88;
        const alpha = env * globalFadeOut;

        const scaleX = 0.45 + 0.55 * Math.abs(Math.cos(cf.life * 0.011 + cf.flutterPhase));
        const sz = cf.size * (0.8 + 0.35 * (1 - p));
        stampRotated(
          ctx,
          confettiSprites[cf.spriteIdx],
          cf.x,
          cf.y,
          sz * scaleX,
          sz,
          cf.rotation,
          alpha * 0.92
        );
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

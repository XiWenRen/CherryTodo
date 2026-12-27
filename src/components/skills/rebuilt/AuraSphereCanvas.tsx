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
  deep: boolean;
  trail: Point[];
}

interface AuraOrbParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  deep: boolean;
  trail: Point[];
}

interface AuraSparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rotSpeed: number;
  drag: number;
}

interface WindStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  width: number;
  life: number;
  maxLife: number;
  deep: boolean;
}

interface AuraMistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
  rot: number;
  rotSpeed: number;
}

interface ShockwaveRing {
  cx: number;
  cy: number;
  delay: number;
  duration: number;
  startR: number;
  endR: number;
  lineWidth: number;
  tilt: number;
  squash: number;
  cyan: boolean;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (Zero shadowBlur)
// ---------------------------------------------------------------------------

function createIndigoAuraCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Deep midnight-indigo & sapphire aura mass for strong Light UI contrast
  stampLobe(size * 0.5, size * 0.5, size * 0.47, 'rgba(23, 37, 84, 0.86)', 'rgba(30, 58, 138, 0.48)');
  stampLobe(size * 0.36, size * 0.44, size * 0.30, 'rgba(29, 78, 216, 0.62)', 'rgba(30, 64, 175, 0.24)');
  stampLobe(size * 0.64, size * 0.56, size * 0.28, 'rgba(30, 58, 138, 0.68)', 'rgba(15, 23, 42, 0.22)');
  stampLobe(size * 0.52, size * 0.36, size * 0.26, 'rgba(3, 105, 161, 0.48)', 'rgba(23, 37, 84, 0.16)');
  return c;
}

function createCobaltSphereSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  // Dense sapphire-cobalt body gradient
  const body = ctx.createRadialGradient(r * 0.92, r * 0.88, r * 0.04, r, r, r * 0.92);
  body.addColorStop(0, 'rgba(186, 230, 253, 0.98)'); // pale sky highlight
  body.addColorStop(0.24, 'rgba(14, 165, 233, 0.96)'); // saturated sky cyan
  body.addColorStop(0.56, 'rgba(29, 78, 216, 0.94)'); // rich royal cobalt
  body.addColorStop(0.80, 'rgba(30, 58, 138, 0.84)'); // deep sapphire rim
  body.addColorStop(0.94, 'rgba(23, 37, 84, 0.38)');
  body.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(r, r, r * 0.94, 0, Math.PI * 2);
  ctx.fill();

  // Internal swirling energy striations inside the sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r * 0.72, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const startA = (i / 6) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.52)' : 'rgba(23, 37, 84, 0.42)';
    ctx.lineWidth = Math.max(2, size * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(
      r + Math.cos(startA) * r * 0.14,
      r + Math.sin(startA) * r * 0.14,
      r * (0.34 + (i % 3) * 0.14),
      startA,
      startA + Math.PI * 1.15
    );
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

function createCyanShellSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  ctx.lineCap = 'round';

  // Outer rotating swirling crescent aura bands (Hadōdan / wave-bomb silhouette)
  const arms = 4;
  for (let i = 0; i < arms; i++) {
    const base = (i / arms) * Math.PI * 2;
    const g = ctx.createRadialGradient(r, r, r * 0.25, r, r, r * 0.92);
    g.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    g.addColorStop(0.5, 'rgba(34, 211, 238, 0.76)');
    g.addColorStop(0.85, 'rgba(2, 132, 199, 0.34)');
    g.addColorStop(1, 'rgba(29, 78, 216, 0)');

    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(2, size * 0.075);
    ctx.beginPath();
    ctx.arc(r, r, r * (0.58 + (i % 2) * 0.12), base, base + Math.PI * 0.86);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240, 249, 255, 0.85)';
    ctx.lineWidth = Math.max(1, size * 0.022);
    ctx.beginPath();
    ctx.arc(r, r, r * (0.56 + (i % 2) * 0.12), base + 0.12, base + Math.PI * 0.62);
    ctx.stroke();
  }

  // Rim halo
  const rim = ctx.createRadialGradient(r, r, r * 0.42, r, r, r * 0.9);
  rim.addColorStop(0, 'rgba(34, 211, 238, 0)');
  rim.addColorStop(0.65, 'rgba(56, 189, 248, 0.38)');
  rim.addColorStop(0.82, 'rgba(224, 242, 254, 0.64)');
  rim.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createAuraCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(224, 242, 254, 0.94)');
  grad.addColorStop(0.46, 'rgba(56, 189, 248, 0.68)');
  grad.addColorStop(0.76, 'rgba(29, 78, 216, 0.24)');
  grad.addColorStop(1, 'rgba(29, 78, 216, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createWaveRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const ringR = r * 0.72;
  const grad = ctx.createRadialGradient(r, r, ringR * 0.62, r, r, r * 0.96);
  grad.addColorStop(0, 'rgba(29, 78, 216, 0)');
  grad.addColorStop(0.26, 'rgba(30, 64, 175, 0.65)');
  grad.addColorStop(0.48, 'rgba(14, 165, 233, 0.94)');
  grad.addColorStop(0.60, 'rgba(240, 249, 255, 0.98)');
  grad.addColorStop(0.74, 'rgba(34, 211, 238, 0.80)');
  grad.addColorStop(0.90, 'rgba(30, 58, 138, 0.34)');
  grad.addColorStop(1, 'rgba(23, 37, 84, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createAuraStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const halo = ctx.createRadialGradient(r, r, 0, r, r, r * 0.9);
  halo.addColorStop(0, 'rgba(224, 242, 254, 0.88)');
  halo.addColorStop(0.42, 'rgba(56, 189, 248, 0.42)');
  halo.addColorStop(1, 'rgba(29, 78, 216, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const inner = r * 0.17;
  const outer = r * 0.92;
  ctx.fillStyle = 'rgba(240, 249, 255, 0.98)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const x = r + Math.cos(a) * rad;
    const y = r + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function createAuraMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stamp = (cx: number, cy: number, rad: number, a0: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, `rgba(30, 64, 175, ${a0})`);
    g.addColorStop(0.55, `rgba(14, 116, 144, ${a0 * 0.45})`);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stamp(size * 0.5, size * 0.52, size * 0.42, 0.34);
  stamp(size * 0.38, size * 0.44, size * 0.28, 0.26);
  stamp(size * 0.62, size * 0.46, size * 0.26, 0.24);
  return c;
}

// ---------------------------------------------------------------------------
// Geometry & Drawing Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function evalQuadBezierTangent(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
    y: 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
  };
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
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Main Component: AuraSphereCanvas (波导弹 / fighting_aurasphere)
// ---------------------------------------------------------------------------

export const AuraSphereCanvas: React.FC<SkillCanvasProps> = ({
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
    let w = window.innerWidth;
    let h = window.innerHeight;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 7 custom offscreen procedural sprites (zero shadowBlur)
    const indigoCloudSprite = createIndigoAuraCloudSprite(192);
    const cobaltSphereSprite = createCobaltSphereSprite(192);
    const cyanShellSprite = createCyanShellSprite(224);
    const auraCoreSprite = createAuraCoreSprite(192);
    const waveRingSprite = createWaveRingSprite(256);
    const auraStarSprite = createAuraStarSprite(64);
    const auraMistSprite = createAuraMistSprite(160);

    // Geometry setup
    const primaryImpact: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };
    const affectedCards: RectBox[] = cardRects.length > 0 ? cardRects : [target];

    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const distTotal = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / distTotal;
    const uy = dy / distTotal;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(dy, dx);

    // Lucario's palms charge focal point just ahead of origin
    const palmPt: Point = {
      x: origin.x + ux * 28,
      y: origin.y + uy * 28 - 4,
    };

    // Subtle homing arc control point (honors Aura Sphere's unerring tracking)
    const arcSide = dx >= 0 ? -1 : 1;
    const arcHeight = Math.min(110, Math.max(42, distTotal * 0.14)) * arcSide;
    const ctrlPt: Point = {
      x: (palmPt.x + primaryImpact.x) * 0.5 + px * arcHeight,
      y: (palmPt.y + primaryImpact.y) * 0.5 + py * arcHeight,
    };

    // Stateful physics arrays
    const chargeWisps: ChargeWisp[] = Array.from({ length: 34 }, (_, i) => ({
      angle: (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
      startDist: 72 + Math.random() * 115,
      swirlSpeed: (2.6 + Math.random() * 2.4) * (i % 2 === 0 ? 1 : -1),
      pullSpeed: 0.92 + Math.random() * 0.25,
      size: 14 + Math.random() * 22,
      deep: i % 3 === 0,
      trail: [],
    }));

    const auraOrbs: AuraOrbParticle[] = [];
    const sparkles: AuraSparkParticle[] = [];
    const windStreaks: WindStreak[] = [];
    const mists: AuraMistPuff[] = [];

    // Pre-computed staggered radial shockwave rings on impact
    const shockwaves: ShockwaveRing[] = [
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        delay: 360,
        duration: 420,
        startR: 26,
        endR: 245,
        lineWidth: 16,
        tilt: 0,
        squash: 1,
        cyan: true,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        delay: 388,
        duration: 460,
        startR: 20,
        endR: 290,
        lineWidth: 10,
        tilt: aimAngle + 0.35,
        squash: 0.62,
        cyan: false,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        delay: 428,
        duration: 480,
        startR: 18,
        endR: 325,
        lineWidth: 7,
        tilt: aimAngle - 0.52,
        squash: 0.54,
        cyan: true,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        delay: 490,
        duration: 520,
        startR: 32,
        endR: 360,
        lineWidth: 4.5,
        tilt: 0,
        squash: 1,
        cyan: false,
      },
    ];

    // Pre-computed kinetic burst lance angles
    const burstRays = Array.from({ length: 22 }, (_, i) => ({
      angle: (i / 22) * Math.PI * 2 + (Math.random() - 0.5) * 0.14,
      maxLen: 115 + Math.random() * 145,
      width: 3 + Math.random() * 5.5,
      speed: 0.8 + Math.random() * 0.55,
    }));

    // Timestamps / one-shot flags
    const chargeEnd = 290;
    const launchStart = 250;
    const impactTime = 365;
    let lastTrailSpawnTs = -999;
    let lastWindSpawnTs = -999;
    let impactSpawned = false;
    let secondaryPulseSpawned = false;

    const spawnImpactBurst = () => {
      // 56 radial high-energy aura orbs with curved trails
      for (let i = 0; i < 56; i++) {
        const a = (i / 56) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = 5.2 + Math.random() * 10.5;
        auraOrbs.push({
          x: primaryImpact.x + Math.cos(a) * (8 + Math.random() * 18),
          y: primaryImpact.y + Math.sin(a) * (8 + Math.random() * 18),
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0,
          maxLife: 460 + Math.random() * 380,
          size: 12 + Math.random() * 20,
          drag: 0.945 + Math.random() * 0.02,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.012 + Math.random() * 0.01,
          swirlAmp: 0.14 + Math.random() * 0.18,
          deep: i % 3 === 0,
          trail: [],
        });
      }

      // 38 shimmering 4-point spiritual sparkles
      for (let i = 0; i < 38; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 3.2 + Math.random() * 9.8;
        sparkles.push({
          x: primaryImpact.x + Math.cos(a) * (12 + Math.random() * 32),
          y: primaryImpact.y + Math.sin(a) * (12 + Math.random() * 32),
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0,
          maxLife: 520 + Math.random() * 440,
          size: 14 + Math.random() * 22,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.014,
          drag: 0.955,
        });
      }

      // 20 radial wind streaks exploding out from the blast
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
        const spd = 14 + Math.random() * 14;
        windStreaks.push({
          x: primaryImpact.x + Math.cos(a) * 18,
          y: primaryImpact.y + Math.sin(a) * 18,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          length: 54 + Math.random() * 68,
          width: 2 + Math.random() * 2.8,
          life: 0,
          maxLife: 240 + Math.random() * 160,
          deep: i % 2 === 0,
        });
      }

      // 24 dissipating deep-blue aura mist puffs
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 4.2;
        mists.push({
          x: primaryImpact.x + Math.cos(a) * (18 + Math.random() * 44),
          y: primaryImpact.y + Math.sin(a) * (18 + Math.random() * 44),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.35,
          life: 0,
          maxLife: 620 + Math.random() * 420,
          size: 62 + Math.random() * 76,
          alpha: 0.42 + Math.random() * 0.28,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.004,
        });
      }
    };

    const spawnCardRippleOrbs = () => {
      for (const rect of affectedCards) {
        const cx = rect.x + rect.width * 0.5;
        const cy = rect.y + rect.height * 0.5;
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 2.0 + Math.random() * 4.2;
          auraOrbs.push({
            x: cx + (Math.random() - 0.5) * rect.width * 0.7,
            y: cy + (Math.random() - 0.5) * rect.height * 0.6,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 0.8,
            life: 0,
            maxLife: 420 + Math.random() * 320,
            size: 10 + Math.random() * 14,
            drag: 0.94,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.015,
            swirlAmp: 0.12,
            deep: i % 2 === 0,
            trail: [],
          });
        }
      }
    };

    let startTs = 0;
    let prevTs = 0;
    let rafId = 0;

    const renderFrame = (ts: number) => {
      if (startTs === 0) {
        startTs = ts;
        prevTs = ts;
      }
      const elapsed = ts - startTs;
      const dt = Math.min(48, Math.max(1, ts - prevTs));
      prevTs = ts;
      const step = dt / 16;

      ctx.clearRect(0, 0, w, h);

      // Compute micro camera shake around impact climax (365 - 690ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= impactTime && elapsed <= 690) {
        const sp = (elapsed - impactTime) / 325;
        const mag = 9.5 * Math.pow(1 - sp, 2.1);
        shakeX = Math.sin(elapsed * 0.082) * mag + Math.cos(elapsed * 0.141) * mag * 0.45;
        shakeY = Math.cos(elapsed * 0.095) * mag * 0.85 + Math.sin(elapsed * 0.128) * mag * 0.4;
      }

      // ---------------------------------------------------------------------
      // Atmospheric Backdrop Dim (Deep Midnight Indigo — source-over first!)
      // ---------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 220) {
        dimAlpha = easeOutCubic(elapsed / 220) * 0.46;
      } else if (elapsed < 720) {
        dimAlpha = 0.46 + 0.08 * Math.sin(clamp01((elapsed - 220) / 220) * Math.PI);
      } else if (elapsed < 1180) {
        dimAlpha = 0.46 * (1 - easeInOutQuad((elapsed - 720) / 460));
      }

      if (dimAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        // Subtle radial spotlight centered around origin during charge, shifting to impact
        const focusP = clamp01((elapsed - launchStart) / (impactTime - launchStart));
        const fx = palmPt.x + (primaryImpact.x - palmPt.x) * focusP;
        const fy = palmPt.y + (primaryImpact.y - palmPt.y) * focusP;
        const maxR = Math.hypot(w, h) * 0.65;
        const bgGrad = ctx.createRadialGradient(fx, fy, 40, fx, fy, maxR);
        bgGrad.addColorStop(0, `rgba(15, 23, 42, ${dimAlpha * 0.56})`);
        bgGrad.addColorStop(0.55, `rgba(15, 23, 42, ${dimAlpha * 0.86})`);
        bgGrad.addColorStop(1, `rgba(9, 14, 34, ${dimAlpha})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // ANGLE 1 — Caster / Charge (0 - 295ms)
      // Deep indigo aura, contracting concentric rings & swirling palms sphere
      // ---------------------------------------------------------------------
      if (elapsed < chargeEnd + 65) {
        const chargeP = clamp01(elapsed / chargeEnd);
        const easedCharge = easeOutCubic(chargeP);
        const fadeOut = elapsed > chargeEnd ? Math.max(0, 1 - (elapsed - chargeEnd) / 65) : 1;

        // 1) source-over deep sapphire aura backing for crisp Light UI contrast
        const auraBackSz = 88 + easedCharge * 92;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        stampRotated(
          ctx,
          indigoCloudSprite,
          palmPt.x,
          palmPt.y,
          auraBackSz,
          auraBackSz,
          elapsed * 0.008,
          0.72 * fadeOut
        );

        // 3 contracting concentric aura compression rings
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const cycle = ((elapsed * 0.0038 + rIdx * 0.33) % 1);
          const inv = 1 - cycle;
          const ringSz = 38 + inv * (165 - easedCharge * 42);
          const ringAlpha = Math.sin(cycle * Math.PI) * (0.48 + easedCharge * 0.42) * fadeOut;
          stampRotated(
            ctx,
            waveRingSprite,
            palmPt.x,
            palmPt.y,
            ringSz,
            ringSz * (0.58 + 0.25 * (rIdx % 2)),
            aimAngle + rIdx * 0.8 + elapsed * 0.01,
            ringAlpha
          );
        }

        // Dense cobalt sphere forming between Lucario's palms
        const tremble = Math.sin(elapsed * 0.09) * 1.8 * easedCharge;
        const sphereSz = 26 + easedCharge * 48 + tremble;
        stampRotated(
          ctx,
          cobaltSphereSprite,
          palmPt.x,
          palmPt.y,
          sphereSz,
          sphereSz,
          elapsed * 0.022,
          (0.65 + easedCharge * 0.35) * fadeOut
        );
        ctx.restore();

        // 2) Swirling inward charge wisps with curved tails
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        for (const wisp of chargeWisps) {
          const dist = Math.max(0, wisp.startDist * (1 - Math.pow(chargeP, 1.35) * wisp.pullSpeed));
          const ang = wisp.angle + chargeP * wisp.swirlSpeed;
          const wx = palmPt.x + Math.cos(ang) * dist;
          const wy = palmPt.y + Math.sin(ang) * dist;
          wisp.trail.push({ x: wx, y: wy });
          if (wisp.trail.length > 5) wisp.trail.shift();

          const alpha = Math.sin(chargeP * Math.PI * 0.92 + 0.1) * fadeOut;
          if (wisp.trail.length >= 2) {
            ctx.strokeStyle = wisp.deep
              ? `rgba(29, 78, 216, ${alpha * 0.78})`
              : `rgba(14, 165, 233, ${alpha * 0.86})`;
            ctx.lineWidth = wisp.deep ? 3.2 : 2.1;
            ctx.beginPath();
            ctx.moveTo(wisp.trail[0].x, wisp.trail[0].y);
            for (let j = 1; j < wisp.trail.length; j++) {
              ctx.lineTo(wisp.trail[j].x, wisp.trail[j].y);
            }
            ctx.stroke();
          }
        }
        ctx.restore();

        // 3) 'lighter' cyan vortex shell & brilliant white-blue core
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          cyanShellSprite,
          palmPt.x,
          palmPt.y,
          sphereSz * 1.42,
          sphereSz * 1.42,
          -elapsed * 0.028,
          (0.6 + easedCharge * 0.4) * fadeOut
        );
        stampRotated(
          ctx,
          auraCoreSprite,
          palmPt.x,
          palmPt.y,
          sphereSz * 1.08,
          sphereSz * 1.08,
          0,
          (0.65 + easedCharge * 0.35) * fadeOut
        );

        // Twin counter-rotating tilted orbital wave rings
        ctx.strokeStyle = `rgba(186, 230, 253, ${(0.45 + 0.5 * easedCharge) * fadeOut})`;
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 2; k++) {
          ctx.save();
          ctx.translate(palmPt.x, palmPt.y);
          ctx.rotate(aimAngle + (k === 0 ? 0.55 : -0.55) + elapsed * 0.015 * (k === 0 ? 1 : -1));
          ctx.scale(1, 0.34);
          ctx.beginPath();
          ctx.arc(0, 0, sphereSz * 0.88, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // Launch recoil shock-ring right as the sphere bursts free (245 - 340ms)
        if (elapsed >= 245 && elapsed <= 345) {
          const rp = clamp01((elapsed - 245) / 100);
          const rr = 32 + easeOutCubic(rp) * 120;
          stampRotated(
            ctx,
            waveRingSprite,
            palmPt.x,
            palmPt.y,
            rr * 1.25,
            rr * 0.58,
            aimAngle + Math.PI * 0.5,
            (1 - rp) * 0.92
          );
        }
      }

      // ---------------------------------------------------------------------
      // ANGLE 2 — Trajectory / Camera Pan (250 - 445ms)
      // Blazing Aura Sphere rockets along a tracking curve with plasma wake
      // ---------------------------------------------------------------------
      if (elapsed >= launchStart && elapsed <= 450) {
        const travelRaw = clamp01((elapsed - launchStart) / (impactTime - launchStart));
        const travelP = easeInCubic(travelRaw * 0.45) * 0.25 + easeOutCubic(travelRaw) * 0.75;
        const wakeFade = elapsed > impactTime ? Math.max(0, 1 - (elapsed - impactTime) / 85) : 1;

        const headPos = evalQuadBezier(palmPt, ctrlPt, primaryImpact, Math.min(1, travelP));
        const headTan = evalQuadBezierTangent(palmPt, ctrlPt, primaryImpact, Math.min(1, travelP));
        const headAngle = Math.atan2(headTan.y, headTan.x);

        // Emit stateful trail orbs & high-speed wind streaks along flight corridor
        if (elapsed - lastTrailSpawnTs > 14 && elapsed <= impactTime + 20) {
          lastTrailSpawnTs = elapsed;
          for (let k = 0; k < 3; k++) {
            const bt = Math.max(0.05, Math.min(1, travelP * (0.45 + Math.random() * 0.55)));
            const bp = evalQuadBezier(palmPt, ctrlPt, primaryImpact, bt);
            auraOrbs.push({
              x: bp.x + (Math.random() - 0.5) * 24,
              y: bp.y + (Math.random() - 0.5) * 24,
              vx: Math.cos(headAngle) * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.2,
              vy: Math.sin(headAngle) * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.2,
              life: 0,
              maxLife: 290 + Math.random() * 240,
              size: 11 + Math.random() * 14,
              drag: 0.94,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.016,
              swirlAmp: 0.14,
              deep: k % 2 === 0,
              trail: [],
            });
          }
        }

        if (elapsed - lastWindSpawnTs > 18 && elapsed <= impactTime) {
          lastWindSpawnTs = elapsed;
          const off = (Math.random() - 0.5) * 140;
          const wx = headPos.x + px * off - Math.cos(headAngle) * 40;
          const wy = headPos.y + py * off - Math.sin(headAngle) * 40;
          windStreaks.push({
            x: wx,
            y: wy,
            vx: -Math.cos(headAngle) * (18 + Math.random() * 14),
            vy: -Math.sin(headAngle) * (18 + Math.random() * 14),
            length: 64 + Math.random() * 88,
            width: 1.8 + Math.random() * 2.4,
            life: 0,
            maxLife: 150 + Math.random() * 110,
            deep: Math.random() > 0.45,
          });
        }

        // 1) Thick cobalt-indigo plasma wake (source-over first!)
        const samples = 18;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < samples; i++) {
          const st = (i / (samples - 1)) * travelP;
          const sp = evalQuadBezier(palmPt, ctrlPt, primaryImpact, st);
          const wave = Math.sin(st * Math.PI * 4.5 - elapsed * 0.045) * 9 * Math.sin(st * Math.PI);
          const sx = sp.x + px * wave;
          const sy = sp.y + py * wave;
          const taper = 0.45 + 0.72 * (i / (samples - 1));
          const sz = (36 + Math.sin(elapsed * 0.05 + i) * 6) * taper;

          stampRotated(
            ctx,
            indigoCloudSprite,
            sx,
            sy,
            sz * 1.48,
            sz * 1.25,
            headAngle + i * 0.4,
            0.52 * wakeFade
          );
          stampRotated(
            ctx,
            cobaltSphereSprite,
            sx,
            sy,
            sz * 0.92,
            sz * 0.72,
            headAngle,
            0.66 * wakeFade
          );
        }
        ctx.restore();

        // 2) Mach cone wave rings trailing behind the projectile
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let m = 0; m < 4; m++) {
          const mt = travelP - m * 0.14;
          if (mt <= 0.04 || mt > 1) continue;
          const mp = evalQuadBezier(palmPt, ctrlPt, primaryImpact, mt);
          const mtan = evalQuadBezierTangent(palmPt, ctrlPt, primaryImpact, mt);
          const mang = Math.atan2(mtan.y, mtan.x);
          const ringSz = 56 + m * 22 + Math.sin(elapsed * 0.06 + m) * 5;
          stampRotated(
            ctx,
            waveRingSprite,
            mp.x,
            mp.y,
            ringSz * 0.48,
            ringSz * 1.38,
            mang,
            (0.84 - m * 0.16) * wakeFade
          );
        }

        // Core plasma beam centerline along the curved wake
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(14, 165, 233, ${0.72 * wakeFade})`;
        ctx.lineWidth = 14;
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const bt = (i / 14) * travelP;
          const bp = evalQuadBezier(palmPt, ctrlPt, primaryImpact, bt);
          if (i === 0) ctx.moveTo(bp.x, bp.y);
          else ctx.lineTo(bp.x, bp.y);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(240, 249, 255, ${0.95 * wakeFade})`;
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();

        // 3) Projectile head: dense cobalt core + swirling cyan shell + white-blue nucleus
        if (elapsed <= impactTime + 28) {
          const headScale = elapsed > impactTime ? 1.32 : 1 + 0.14 * Math.sin(elapsed * 0.07);
          const headSz = 82 * headScale;

          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          stampRotated(
            ctx,
            indigoCloudSprite,
            headPos.x,
            headPos.y,
            headSz * 1.48,
            headSz * 1.48,
            headAngle,
            0.78 * wakeFade
          );
          stampRotated(
            ctx,
            cobaltSphereSprite,
            headPos.x,
            headPos.y,
            headSz,
            headSz,
            elapsed * 0.032,
            wakeFade
          );
          ctx.restore();

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampRotated(
            ctx,
            cyanShellSprite,
            headPos.x,
            headPos.y,
            headSz * 1.45,
            headSz * 1.45,
            -elapsed * 0.038,
            0.96 * wakeFade
          );
          stampRotated(
            ctx,
            auraCoreSprite,
            headPos.x,
            headPos.y,
            headSz * 1.15,
            headSz * 1.15,
            0,
            wakeFade
          );
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // ANGLE 3 — Target Impact / Climax (360 - 740ms+, tail to 1440ms)
      // Massive radial shockwave blast, hit-flash & cardRect energy wave ripples
      // ---------------------------------------------------------------------
      if (elapsed >= impactTime && !impactSpawned) {
        impactSpawned = true;
        spawnImpactBurst();
      }
      if (elapsed >= impactTime + 115 && !secondaryPulseSpawned) {
        secondaryPulseSpawned = true;
        spawnCardRippleOrbs();
      }

      if (elapsed >= impactTime && elapsed <= 1060) {
        const ip = clamp01((elapsed - impactTime) / 695);
        const blastDomeP = clamp01((elapsed - impactTime) / 390);
        const easedDome = easeOutCubic(blastDomeP);
        const domeAlpha = Math.pow(1 - blastDomeP, 1.35);

        // 1) Deep indigo-sapphire blast dome (source-over first for Light UI punch!)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const domeSz = 78 + easedDome * 320;
        stampRotated(
          ctx,
          indigoCloudSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 1.28,
          domeSz * 1.28,
          elapsed * 0.006,
          domeAlpha * 0.88
        );
        stampRotated(
          ctx,
          cobaltSphereSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 0.92,
          domeSz * 0.92,
          -elapsed * 0.018,
          domeAlpha * 0.82
        );
        ctx.restore();

        // 2) Staggered expanding shockwave rings
        for (const ring of shockwaves) {
          if (elapsed < ring.delay || elapsed > ring.delay + ring.duration) continue;
          const rp = clamp01((elapsed - ring.delay) / ring.duration);
          const eased = easeOutCubic(rp);
          const rCur = ring.startR + (ring.endR - ring.startR) * eased;
          const alpha = Math.pow(1 - rp, 1.45);

          ctx.save();
          ctx.translate(ring.cx, ring.cy);
          ctx.rotate(ring.tilt);
          ctx.scale(1, ring.squash);

          // source-over saturated cobalt rim
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = ring.cyan
            ? `rgba(14, 165, 233, ${alpha * 0.88})`
            : `rgba(29, 78, 216, ${alpha * 0.82})`;
          ctx.lineWidth = Math.max(1.2, ring.lineWidth * (1 - rp * 0.72));
          ctx.beginPath();
          ctx.arc(0, 0, rCur, 0, Math.PI * 2);
          ctx.stroke();

          // 'lighter' cyan-white crest
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.95})`;
          ctx.lineWidth = Math.max(0.8, ring.lineWidth * 0.34 * (1 - rp * 0.65));
          ctx.beginPath();
          ctx.arc(0, 0, rCur, 0, Math.PI * 2);
          ctx.stroke();

          // Sprite soft ring glow
          ctx.globalAlpha = alpha * 0.65;
          ctx.drawImage(waveRingSprite, -rCur * 1.38, -rCur * 1.38, rCur * 2.76, rCur * 2.76);
          ctx.restore();
        }

        // 3) Radiating kinetic aura lance bursts
        if (ip < 0.72) {
          const rayP = ip / 0.72;
          const rayAlpha = Math.pow(1 - rayP, 1.6);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (const ray of burstRays) {
            const inner = 24 + rayP * 90 * ray.speed;
            const outer = inner + ray.maxLen * (1 - rayP * 0.42) * ray.speed;
            ctx.strokeStyle = `rgba(56, 189, 248, ${rayAlpha * 0.82})`;
            ctx.lineWidth = ray.width * (1 - rayP * 0.5);
            ctx.beginPath();
            ctx.moveTo(
              primaryImpact.x + Math.cos(ray.angle) * inner,
              primaryImpact.y + Math.sin(ray.angle) * inner
            );
            ctx.lineTo(
              primaryImpact.x + Math.cos(ray.angle) * outer,
              primaryImpact.y + Math.sin(ray.angle) * outer
            );
            ctx.stroke();

            ctx.strokeStyle = `rgba(240, 249, 255, ${rayAlpha * 0.95})`;
            ctx.lineWidth = Math.max(0.8, ray.width * 0.36 * (1 - rayP * 0.5));
            ctx.stroke();
          }
          ctx.restore();
        }

        // 4) Spinning cyan vortex & brilliant incandescent hit core
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          cyanShellSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 1.15,
          domeSz * 1.15,
          elapsed * 0.025,
          domeAlpha * 0.92
        );
        const coreSz = 96 + easedDome * 195;
        stampRotated(
          ctx,
          auraCoreSprite,
          primaryImpact.x,
          primaryImpact.y,
          coreSz,
          coreSz,
          0,
          domeAlpha
        );
        ctx.restore();

        // 5) Brief high-contrast hit-flash (365 - 515ms)
        if (elapsed <= impactTime + 155) {
          const fp = clamp01((elapsed - impactTime) / 155);
          const fAlpha = Math.pow(1 - fp, 2.2) * 0.56;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const flashGrad = ctx.createRadialGradient(
            primaryImpact.x,
            primaryImpact.y,
            10,
            primaryImpact.x,
            primaryImpact.y,
            Math.max(w, h) * 0.52
          );
          flashGrad.addColorStop(0, `rgba(240, 249, 255, ${fAlpha})`);
          flashGrad.addColorStop(0.28, `rgba(56, 189, 248, ${fAlpha * 0.72})`);
          flashGrad.addColorStop(0.68, `rgba(29, 78, 216, ${fAlpha * 0.25})`);
          flashGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = flashGrad;
          ctx.fillRect(-20, -20, w + 40, h + 40);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Card-Rect Energy Wave Ripples (every affected card pulses with aura)
      // ---------------------------------------------------------------------
      if (elapsed >= impactTime + 20 && elapsed <= 1180) {
        for (let idx = 0; idx < affectedCards.length; idx++) {
          const rect = affectedCards[idx];
          const delay = impactTime + 25 + idx * 45;
          if (elapsed < delay) continue;
          const cp = clamp01((elapsed - delay) / 620);
          if (cp >= 1) continue;

          const cardCx = rect.x + rect.width * 0.5;
          const cardCy = rect.y + rect.height * 0.5;
          const pulseAlpha = Math.sin(Math.pow(cp, 0.55) * Math.PI);

          // source-over saturated cobalt aura border ripple
          const pad = easeOutCubic(cp) * 28;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = `rgba(29, 78, 216, ${pulseAlpha * 0.78})`;
          ctx.lineWidth = Math.max(1.5, 5.2 * (1 - cp * 0.65));
          drawRoundedRectPath(
            ctx,
            rect.x - pad,
            rect.y - pad,
            rect.width + pad * 2,
            rect.height + pad * 2,
            12 + pad * 0.35
          );
          ctx.stroke();

          // Subtle cobalt wash across the card face
          const fillAlpha = Math.pow(1 - cp, 1.8) * 0.22;
          ctx.fillStyle = `rgba(14, 165, 233, ${fillAlpha})`;
          drawRoundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, 12);
          ctx.fill();

          // 'lighter' cyan energy ripple wave expanding from the card center
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(186, 230, 253, ${pulseAlpha * 0.92})`;
          ctx.lineWidth = Math.max(1, 2.2 * (1 - cp * 0.55));
          drawRoundedRectPath(
            ctx,
            rect.x - pad * 0.65,
            rect.y - pad * 0.65,
            rect.width + pad * 1.3,
            rect.height + pad * 1.3,
            12 + pad * 0.24
          );
          ctx.stroke();

          // Clipped interior radial wave ring sweeping across the card
          const maxCardR = Math.hypot(rect.width, rect.height) * 0.62;
          const waveR = easeOutCubic(cp) * maxCardR;
          ctx.save();
          drawRoundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, 12);
          ctx.clip();
          ctx.strokeStyle = `rgba(224, 242, 254, ${pulseAlpha * 0.85})`;
          ctx.lineWidth = Math.max(1.5, 7.5 * (1 - cp * 0.7));
          ctx.beginPath();
          ctx.arc(cardCx, cardCy, waveR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Particles: Orbs (with trails), Streaks, Sparkles, Mist
      // ---------------------------------------------------------------------

      // 1) High-speed wind streaks
      if (windStreaks.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = windStreaks.length - 1; i >= 0; i--) {
          const st = windStreaks[i];
          st.life += dt;
          if (st.life >= st.maxLife) {
            windStreaks.splice(i, 1);
            continue;
          }
          st.x += st.vx * step;
          st.y += st.vy * step;
          st.vx *= 0.96;
          st.vy *= 0.96;

          const alpha = 1 - st.life / st.maxLife;
          const spd = Math.max(0.01, Math.hypot(st.vx, st.vy));
          const nx = st.vx / spd;
          const ny = st.vy / spd;
          const tailLen = st.length * (0.45 + 0.55 * alpha);

          ctx.globalCompositeOperation = st.deep ? 'source-over' : 'lighter';
          ctx.strokeStyle = st.deep
            ? `rgba(29, 78, 216, ${alpha * 0.75})`
            : `rgba(186, 230, 253, ${alpha * 0.88})`;
          ctx.lineWidth = Math.max(0.6, st.width * alpha);
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x - nx * tailLen, st.y - ny * tailLen);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2) Swirling Aura Orb particles with curved trails (source-over cobalt + lighter core)
      if (auraOrbs.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = auraOrbs.length - 1; i >= 0; i--) {
          const o = auraOrbs[i];
          o.life += dt;
          if (o.life >= o.maxLife) {
            auraOrbs.splice(i, 1);
            continue;
          }
          o.trail.push({ x: o.x, y: o.y });
          if (o.trail.length > 7) o.trail.shift();

          const perpAngle = Math.atan2(o.vy, o.vx) + Math.PI * 0.5;
          const swirl = Math.sin(o.life * o.swirlFreq + o.swirlPhase) * o.swirlAmp;
          o.vx += Math.cos(perpAngle) * swirl * step;
          o.vy += Math.sin(perpAngle) * swirl * step - 0.028 * step;
          o.vx *= Math.pow(o.drag, step);
          o.vy *= Math.pow(o.drag, step);
          o.x += o.vx * step;
          o.y += o.vy * step;

          const alpha = 1 - o.life / o.maxLife;
          if (o.trail.length >= 2) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = o.deep
              ? `rgba(29, 78, 216, ${alpha * 0.8})`
              : `rgba(14, 165, 233, ${alpha * 0.88})`;
            ctx.lineWidth = Math.max(0.8, (o.deep ? 3.2 : 2.2) * alpha);
            ctx.beginPath();
            ctx.moveTo(o.trail[0].x, o.trail[0].y);
            for (let j = 1; j < o.trail.length; j++) {
              ctx.lineTo(o.trail[j].x, o.trail[j].y);
            }
            ctx.lineTo(o.x, o.y);
            ctx.stroke();
          }

          const sz = o.size * (0.48 + 0.52 * alpha);
          ctx.globalCompositeOperation = o.deep ? 'source-over' : 'lighter';
          ctx.globalAlpha = alpha * (o.deep ? 0.9 : 0.96);
          ctx.drawImage(
            o.deep ? cobaltSphereSprite : auraCoreSprite,
            o.x - sz * 0.5,
            o.y - sz * 0.5,
            sz,
            sz
          );
        }
        ctx.restore();
      }

      // 3) Flickering 4-point spiritual sparkles
      if (sparkles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = sparkles.length - 1; i >= 0; i--) {
          const sp = sparkles[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparkles.splice(i, 1);
            continue;
          }
          sp.vx *= Math.pow(sp.drag, step);
          sp.vy *= Math.pow(sp.drag, step);
          sp.x += sp.vx * step;
          sp.y += sp.vy * step;

          const lr = sp.life / sp.maxLife;
          const twinkle = 0.54 + 0.46 * Math.sin(elapsed * 0.028 + sp.phase);
          const alpha = Math.sin(lr * Math.PI) * twinkle;
          const sz = sp.size * (0.72 + 0.36 * twinkle);
          stampRotated(ctx, auraStarSprite, sp.x, sp.y, sz, sz, sp.life * sp.rotSpeed, alpha);
        }
        ctx.restore();
      }

      // 4) Dissipating deep-blue aura mist puffs (normal composite)
      if (mists.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = mists.length - 1; i >= 0; i--) {
          const m = mists[i];
          m.life += dt;
          if (m.life >= m.maxLife) {
            mists.splice(i, 1);
            continue;
          }
          m.x += m.vx * step;
          m.y += m.vy * step;
          m.rot += m.rotSpeed * dt;
          const p = m.life / m.maxLife;
          const alpha = Math.sin(p * Math.PI) * m.alpha;
          const sz = m.size * (0.85 + p * 0.72);
          stampRotated(ctx, auraMistSprite, m.x, m.y, sz, sz, m.rot, alpha);
        }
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
      window.removeEventListener('resize', resize);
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

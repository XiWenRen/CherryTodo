import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeWindMote {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  trailLen: number;
  dark: boolean;
}

interface GaleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  rotation: number;
  rotSpeed: number;
  bright: boolean;
  trail: Point[];
}

interface CloudPuff {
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
  dark: boolean;
}

interface FeatherParticle {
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
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  flutterPhase: number;
  flutterSpeed: number;
}

interface WindStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  length: number;
  thickness: number;
  life: number;
  maxLife: number;
  curve: number;
  bright: boolean;
}

interface SonicBoomRing {
  tOffset: number; // normalized position along beam
  radius: number;
  spinOffset: number;
  spinSpeed: number;
  wobbleAmp: number;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuad(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

function getCardAnchors(cardRects: RectBox[], fallback: Point): Point[] {
  if (!cardRects || cardRects.length === 0) return [fallback];
  return cardRects.map((r) => ({
    x: r.x + r.width * 0.5,
    y: r.y + r.height * 0.5,
  }));
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (7 custom sprites)
// ---------------------------------------------------------------------------

function createVortexCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.18, 'rgba(224, 247, 255, 0.94)');
  g.addColorStop(0.42, 'rgba(125, 211, 252, 0.62)');
  g.addColorStop(0.7, 'rgba(14, 116, 179, 0.28)');
  g.addColorStop(1, 'rgba(12, 74, 110, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStormCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string
  ) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.56, c1);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Dense cerulean-slate / storm-indigo base for light UI contrast
  stampLobe(size * 0.5, size * 0.52, size * 0.45, 'rgba(18, 48, 86, 0.80)', 'rgba(15, 33, 62, 0.42)');
  stampLobe(size * 0.34, size * 0.42, size * 0.31, 'rgba(30, 64, 115, 0.66)', 'rgba(15, 33, 62, 0.24)');
  stampLobe(size * 0.66, size * 0.40, size * 0.30, 'rgba(23, 56, 102, 0.68)', 'rgba(15, 23, 42, 0.22)');
  stampLobe(size * 0.50, size * 0.30, size * 0.25, 'rgba(56, 118, 178, 0.48)', 'rgba(30, 64, 115, 0.14)');
  return c;
}

function createMistCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string
  ) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.54, c1);
    g.addColorStop(1, 'rgba(148, 197, 233, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Billowing silver-blue / white gale cloud
  stampLobe(size * 0.5, size * 0.52, size * 0.44, 'rgba(240, 249, 255, 0.88)', 'rgba(186, 230, 253, 0.46)');
  stampLobe(size * 0.35, size * 0.42, size * 0.29, 'rgba(224, 242, 254, 0.78)', 'rgba(125, 211, 252, 0.30)');
  stampLobe(size * 0.65, size * 0.44, size * 0.28, 'rgba(248, 250, 252, 0.80)', 'rgba(148, 197, 233, 0.28)');
  stampLobe(size * 0.48, size * 0.30, size * 0.24, 'rgba(255, 255, 255, 0.72)', 'rgba(186, 230, 253, 0.20)');
  return c;
}

function createWindRibbonSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const g = ctx.createLinearGradient(0, cy, width, cy);
  g.addColorStop(0, 'rgba(56, 189, 248, 0)');
  g.addColorStop(0.28, 'rgba(186, 230, 253, 0.68)');
  g.addColorStop(0.55, 'rgba(255, 255, 255, 0.96)');
  g.addColorStop(0.8, 'rgba(125, 211, 252, 0.60)');
  g.addColorStop(1, 'rgba(14, 116, 179, 0)');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(width * 0.48, height * 0.04, width, cy);
  ctx.quadraticCurveTo(width * 0.52, height * 0.62, 0, cy);
  ctx.closePath();
  ctx.fill();

  return c;
}

function createSonicRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const outer = ctx.createRadialGradient(r, r, r * 0.58, r, r, r);
  outer.addColorStop(0, 'rgba(14, 116, 179, 0)');
  outer.addColorStop(0.32, 'rgba(56, 189, 248, 0.36)');
  outer.addColorStop(0.55, 'rgba(240, 249, 255, 0.88)');
  outer.addColorStop(0.76, 'rgba(125, 211, 252, 0.34)');
  outer.addColorStop(1, 'rgba(14, 116, 179, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function createFeatherSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  // Soft cerulean-silver outer contour for crisp visibility against bright UI
  const bodyGrad = ctx.createLinearGradient(width * 0.06, cy, width * 0.96, cy);
  bodyGrad.addColorStop(0, 'rgba(186, 230, 253, 0.96)');
  bodyGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.99)');
  bodyGrad.addColorStop(0.72, 'rgba(224, 242, 254, 0.98)');
  bodyGrad.addColorStop(1, 'rgba(30, 64, 140, 0.94)');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = 'rgba(21, 56, 108, 0.65)';
  ctx.lineWidth = Math.max(1, height * 0.045);
  ctx.beginPath();
  ctx.moveTo(width * 0.08, cy + height * 0.04);
  ctx.bezierCurveTo(
    width * 0.28,
    height * 0.1,
    width * 0.72,
    height * 0.08,
    width * 0.96,
    cy - height * 0.03
  );
  ctx.bezierCurveTo(
    width * 0.74,
    height * 0.88,
    width * 0.30,
    height * 0.88,
    width * 0.08,
    cy + height * 0.04
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle barb notch
  ctx.strokeStyle = 'rgba(125, 175, 224, 0.48)';
  ctx.lineWidth = Math.max(0.8, height * 0.03);
  ctx.beginPath();
  ctx.moveTo(width * 0.03, cy + height * 0.06);
  ctx.quadraticCurveTo(width * 0.46, cy - height * 0.04, width * 0.91, cy - height * 0.02);
  ctx.stroke();

  return c;
}

function createSparkGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(186, 230, 253, 0.88)');
  g.addColorStop(0.62, 'rgba(56, 189, 248, 0.35)');
  g.addColorStop(1, 'rgba(14, 116, 179, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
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
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawPerspectiveBoomRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  axisAngle: number,
  rx: number,
  ry: number,
  spin: number,
  frontHalf: boolean,
  alpha: number,
  lineWidth: number,
  strokeStyle: string
) {
  if (alpha <= 0.005) return;
  const startA = frontHalf ? -Math.PI * 0.5 : Math.PI * 0.5;
  const endA = frontHalf ? Math.PI * 0.5 : Math.PI * 1.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(axisAngle);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const a = startA + ((endA - startA) * i) / steps;
    const warp = 1 + Math.sin(a * 3 + spin) * 0.08;
    const px = Math.cos(a) * rx * warp;
    const py = Math.sin(a) * ry * warp;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component: 气旋攻击 / Aeroblast (flying_aeroblast — Lugia)
// ---------------------------------------------------------------------------

export const AeroblastCanvas: React.FC<SkillCanvasProps> = ({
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

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 7 offscreen procedural sprites once per invocation
    const vortexCoreSprite = createVortexCoreSprite(192);
    const stormCloudSprite = createStormCloudSprite(192);
    const mistCloudSprite = createMistCloudSprite(192);
    const windRibbonSprite = createWindRibbonSprite(180, 44);
    const sonicRingSprite = createSonicRingSprite(192);
    const featherSprite = createFeatherSprite(96, 36);
    const sparkGlowSprite = createSparkGlowSprite(64);

    // Aim geometry
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };
    const anchors = getCardAnchors(cardRects, targetCenter);
    const dx = targetCenter.x - origin.x;
    const dy = targetCenter.y - origin.y;
    const rawLen = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / rawLen;
    const uy = dy / rawLen;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(dy, dx);
    const muzzlePt: Point = {
      x: origin.x + ux * 26,
      y: origin.y + uy * 26,
    };
    const beamEndPt: Point = {
      x: targetCenter.x + ux * Math.min(90, target.width * 0.25),
      y: targetCenter.y + uy * Math.min(90, target.height * 0.25),
    };

    // Angle 1: Charge vacuum motes
    const chargeMotes: ChargeWindMote[] = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2 + Math.random() * 0.35,
      startDist: 75 + Math.random() * 145,
      swirlSpeed: (2.8 + Math.random() * 3.0) * (i % 2 === 0 ? 1 : -1),
      pullSpeed: 0.88 + Math.random() * 0.22,
      size: 6 + Math.random() * 10,
      trailLen: 14 + Math.random() * 20,
      dark: i % 3 === 0,
    }));

    // Angle 2: 9 rotating 3D elliptical sonic-boom rings wrapping the cannon
    const boomRings: SonicBoomRing[] = Array.from({ length: 9 }, (_, i) => ({
      tOffset: 0.08 + (i / 8) * 0.86,
      radius: 30 + Math.sin((i / 8) * Math.PI) * 34 + (i % 2 === 0 ? 8 : -2),
      spinOffset: i * 0.85,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.011 + (i % 3) * 0.0025),
      wobbleAmp: 0.08 + (i % 3) * 0.03,
    }));

    // Stateful physics pools
    const particles: GaleParticle[] = [];
    const clouds: CloudPuff[] = [];
    const feathers: FeatherParticle[] = [];
    const streaks: WindStreak[] = [];

    let impactSpawned = false;
    let lastBeamSpawnTs = 0;
    let lastImpactWaveTs = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let rafId = 0;

    const spawnBurstAt = (center: Point, count: number, power: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.24 + Math.random() * 0.72) * power;
        particles.push({
          x: center.x + Math.cos(ang) * (8 + Math.random() * 16),
          y: center.y + Math.sin(ang) * (8 + Math.random() * 16),
          vx: Math.cos(ang) * spd + ux * power * 0.14,
          vy: Math.sin(ang) * spd + uy * power * 0.08,
          drag: 0.965,
          life: 0,
          maxLife: 460 + Math.random() * 440,
          size: 7 + Math.random() * 13,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.009 + Math.random() * 0.008,
          swirlAmp: 0.08 + Math.random() * 0.12,
          rotation: ang,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          bright: i % 3 !== 0,
          trail: [],
        });
      }
    };

    const spawnImpactClimax = () => {
      // Dense storm & white-blue billowing shockwave clouds around target
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const spd = 0.22 + Math.random() * 0.42;
        const isDark = i % 2 === 0;
        clouds.push({
          x: targetCenter.x + Math.cos(ang) * (10 + Math.random() * 24),
          y: targetCenter.y + Math.sin(ang) * (10 + Math.random() * 24),
          vx: Math.cos(ang) * spd + ux * 0.12,
          vy: Math.sin(ang) * spd + uy * 0.06,
          drag: 0.945,
          life: 0,
          maxLife: 560 + Math.random() * 380,
          size: isDark ? 92 + Math.random() * 68 : 74 + Math.random() * 58,
          growRate: 0.11 + Math.random() * 0.10,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.003,
          alpha: isDark ? 0.62 : 0.78,
          dark: isDark,
        });
      }

      // Secondary cloud & spark bursts across card anchors
      for (let aIdx = 0; aIdx < Math.min(anchors.length, 6); aIdx++) {
        const a = anchors[aIdx];
        spawnBurstAt(a, 10, 0.78);
        for (let k = 0; k < 3; k++) {
          const ang = (k / 3) * Math.PI * 2 + aIdx * 0.9;
          clouds.push({
            x: a.x,
            y: a.y,
            vx: Math.cos(ang) * 0.22,
            vy: Math.sin(ang) * 0.22,
            drag: 0.94,
            life: 0,
            maxLife: 480 + Math.random() * 220,
            size: 62 + Math.random() * 38,
            growRate: 0.09,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.004,
            alpha: k === 0 ? 0.55 : 0.7,
            dark: k === 0,
          });
        }
      }

      // High-velocity gale streaks slicing across the target zone
      for (let i = 0; i < 22; i++) {
        const ang = aimAngle + (Math.random() - 0.5) * 1.45;
        const spd = 0.55 + Math.random() * 0.95;
        streaks.push({
          x: targetCenter.x + (Math.random() - 0.5) * 180 - Math.cos(ang) * 110,
          y: targetCenter.y + (Math.random() - 0.5) * 150 - Math.sin(ang) * 110,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          angle: ang,
          length: 90 + Math.random() * 145,
          thickness: 2.4 + Math.random() * 4.2,
          life: 0,
          maxLife: 290 + Math.random() * 240,
          curve: (Math.random() - 0.5) * 34,
          bright: i % 3 !== 0,
        });
      }

      // Iconic Lugia feathers bursting outward then fluttering under gravity/sway
      for (let i = 0; i < 34; i++) {
        const ang = -Math.PI + Math.random() * Math.PI * 2;
        const spd = 0.20 + Math.random() * 0.56;
        feathers.push({
          x: targetCenter.x + (Math.random() - 0.5) * 70,
          y: targetCenter.y + (Math.random() - 0.5) * 50,
          vx: Math.cos(ang) * spd + ux * 0.14,
          vy: Math.sin(ang) * spd - 0.18,
          drag: 0.968,
          gravity: 0.00052 + Math.random() * 0.00034,
          life: 0,
          maxLife: 760 + Math.random() * 460,
          size: 20 + Math.random() * 22,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.006,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.0065 + Math.random() * 0.0045,
          swayAmp: 0.08 + Math.random() * 0.11,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 0.011 + Math.random() * 0.008,
        });
      }

      // Radial gale motes with velocity trails
      spawnBurstAt(targetCenter, 46, 1.0);
    };

    const tick = (now: number) => {
      const dt = Math.min(48, Math.max(8, now - lastTs));
      lastTs = now;
      const elapsed = now - startTs;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      const globalFade = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Damped camera shake during cannon surge & impact climax (350 - 780ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 340 && elapsed <= 800) {
        const shakeP = (elapsed - 340) / 460;
        const amp = Math.pow(1 - shakeP, 1.7) * (elapsed < 560 ? 11 : 6);
        shakeX = Math.sin(elapsed * 0.095) * amp + Math.cos(elapsed * 0.143) * amp * 0.45;
        shakeY = Math.cos(elapsed * 0.088) * amp + Math.sin(elapsed * 0.167) * amp * 0.4;
      }

      // ---------------------------------------------------------------------
      // Backdrop: High-altitude cerulean-slate sky dim (source-over for light UI)
      // ---------------------------------------------------------------------
      const dimIn = easeOutQuad(elapsed / 190);
      const dimOut = elapsed > 940 ? clamp01(1 - (elapsed - 940) / (durationMs - 940)) : 1;
      const dimAlpha = dimIn * dimOut * 0.56;
      if (dimAlpha > 0.004) {
        const skyGrad = ctx.createRadialGradient(
          targetCenter.x,
          targetCenter.y * 0.72,
          Math.min(w, h) * 0.08,
          w * 0.5,
          h * 0.5,
          Math.hypot(w, h) * 0.72
        );
        skyGrad.addColorStop(0, `rgba(14, 52, 92, ${dimAlpha * 0.85})`);
        skyGrad.addColorStop(0.5, `rgba(10, 31, 61, ${dimAlpha * 0.94})`);
        skyGrad.addColorStop(1, `rgba(7, 19, 40, ${dimAlpha})`);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Angle 1 — Caster / Charge: Vacuum vortex convergence (0 - 380ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 410) {
        const chargeP = easeInOutCubic(elapsed / 290);
        const chargeFade = elapsed > 280 ? clamp01(1 - (elapsed - 280) / 130) : 1;

        // Dense storm-cloud vortex base (source-over)
        const baseSz = 105 + chargeP * 92;
        stampRotated(
          ctx,
          stormCloudSprite,
          muzzlePt.x,
          muzzlePt.y,
          baseSz * 1.45,
          baseSz * 1.45,
          elapsed * 0.009,
          0.74 * chargeFade
        );

        // Spinning silver-blue concentric wind rings contracting into core
        for (let i = 0; i < 4; i++) {
          const ringPhase = (elapsed * 0.0042 + i * 0.25) % 1;
          const r = (1 - ringPhase) * (105 + chargeP * 38) + 18;
          const rAlpha = Math.sin(ringPhase * Math.PI) * 0.82 * chargeFade;
          ctx.save();
          ctx.translate(muzzlePt.x, muzzlePt.y);
          ctx.rotate(elapsed * 0.006 * (i % 2 === 0 ? 1 : -1) + i);
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(12, 46, 86, ${rAlpha * 0.85})`
              : `rgba(186, 230, 253, ${rAlpha})`;
          ctx.lineWidth = i % 2 === 0 ? 5.5 : 2.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, r, r * 0.56, 0, 0, Math.PI * 1.65);
          ctx.stroke();
          ctx.restore();
        }

        // Inward spiralling vacuum motes & wind streaks
        for (const m of chargeMotes) {
          const distNow = Math.max(4, m.startDist * (1 - chargeP * m.pullSpeed));
          const ang = m.angle + chargeP * m.swirlSpeed;
          const mx = muzzlePt.x + Math.cos(ang) * distNow;
          const my = muzzlePt.y + Math.sin(ang) * distNow;
          const tx = muzzlePt.x + Math.cos(ang - 0.18 * Math.sign(m.swirlSpeed)) * (distNow + m.trailLen);
          const ty = muzzlePt.y + Math.sin(ang - 0.18 * Math.sign(m.swirlSpeed)) * (distNow + m.trailLen);

          ctx.strokeStyle = m.dark
            ? `rgba(15, 48, 88, ${0.72 * chargeFade})`
            : `rgba(224, 247, 255, ${0.84 * chargeFade})`;
          ctx.lineWidth = m.dark ? 2.6 : 1.7;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(mx, my);
          ctx.stroke();
        }

        // Pressurized glowing eye of the vortex (lighter layered after dark base)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coreSz = 42 + chargeP * 68;
        ctx.globalAlpha = 0.94 * chargeFade;
        ctx.drawImage(
          vortexCoreSprite,
          muzzlePt.x - coreSz * 0.5,
          muzzlePt.y - coreSz * 0.5,
          coreSz,
          coreSz
        );
        stampRotated(
          ctx,
          sonicRingSprite,
          muzzlePt.x,
          muzzlePt.y,
          coreSz * 1.35,
          coreSz * 1.35,
          -elapsed * 0.014,
          0.72 * chargeFade
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2 — Trajectory / Camera Pan: Colossal Spiralling Air-Cannon Beam
      // ---------------------------------------------------------------------
      if (elapsed >= 220 && elapsed <= 760) {
        const travelP = easeOutCubic((elapsed - 220) / 165);
        const beamFade = elapsed > 490 ? clamp01(1 - (elapsed - 490) / 270) : 1;
        const beamWidthScale = 0.78 + Math.sin(clamp01((elapsed - 220) / 540) * Math.PI) * 0.42;

        const curEnd: Point = {
          x: muzzlePt.x + (beamEndPt.x - muzzlePt.x) * travelP,
          y: muzzlePt.y + (beamEndPt.y - muzzlePt.y) * travelP,
        };
        const curLen = Math.hypot(curEnd.x - muzzlePt.x, curEnd.y - muzzlePt.y);

        // Emit beam wake particles along the rushing torrent
        if (elapsed - lastBeamSpawnTs > 18 && elapsed < 540) {
          lastBeamSpawnTs = elapsed;
          for (let k = 0; k < 3; k++) {
            const bt = 0.12 + Math.random() * 0.85 * travelP;
            const bx = muzzlePt.x + (beamEndPt.x - muzzlePt.x) * bt + px * (Math.random() - 0.5) * 44;
            const by = muzzlePt.y + (beamEndPt.y - muzzlePt.y) * bt + py * (Math.random() - 0.5) * 44;
            particles.push({
              x: bx,
              y: by,
              vx: ux * (0.45 + Math.random() * 0.55) + px * (Math.random() - 0.5) * 0.25,
              vy: uy * (0.45 + Math.random() * 0.55) + py * (Math.random() - 0.5) * 0.25,
              drag: 0.96,
              life: 0,
              maxLife: 320 + Math.random() * 240,
              size: 7 + Math.random() * 10,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.015,
              swirlAmp: 0.14,
              rotation: aimAngle,
              rotSpeed: 0,
              bright: k !== 0,
              trail: [],
            });
          }
        }

        // Back halves of the 9 rotating 3D elliptical sonic-boom rings (behind beam)
        for (const ring of boomRings) {
          if (ring.tOffset > travelP) continue;
          const rx = muzzlePt.x + (beamEndPt.x - muzzlePt.x) * ring.tOffset;
          const ry = muzzlePt.y + (beamEndPt.y - muzzlePt.y) * ring.tOffset;
          const rNow = ring.radius * (0.85 + 0.35 * (1 - beamFade)) * beamWidthScale;
          const spin = ring.spinOffset + elapsed * ring.spinSpeed;
          drawPerspectiveBoomRing(
            ctx,
            rx,
            ry,
            aimAngle,
            rNow * 0.34,
            rNow,
            spin,
            false,
            0.66 * beamFade,
            5.5,
            'rgba(12, 46, 86, 0.88)'
          );
          drawPerspectiveBoomRing(
            ctx,
            rx,
            ry,
            aimAngle,
            rNow * 0.34,
            rNow,
            spin,
            false,
            0.78 * beamFade,
            2.4,
            'rgba(186, 230, 253, 0.92)'
          );
        }

        // Heavy source-over azure-slate wind body (light UI contrast anchor)
        const baseW = 24 * beamWidthScale;
        const endW = 72 * beamWidthScale;
        ctx.save();
        ctx.translate(muzzlePt.x, muzzlePt.y);
        ctx.rotate(aimAngle);

        const bodyGrad = ctx.createLinearGradient(0, 0, curLen, 0);
        bodyGrad.addColorStop(0, `rgba(14, 52, 92, ${0.84 * beamFade})`);
        bodyGrad.addColorStop(0.5, `rgba(21, 76, 128, ${0.90 * beamFade})`);
        bodyGrad.addColorStop(1, `rgba(30, 108, 168, ${0.78 * beamFade})`);
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.moveTo(0, -baseW * 0.55);
        ctx.lineTo(curLen, -endW * 0.58);
        ctx.lineTo(curLen, endW * 0.58);
        ctx.lineTo(0, baseW * 0.55);
        ctx.closePath();
        ctx.fill();

        // Swirling storm cloud puffs marching down the cannon corridor
        const cloudSteps = 14;
        for (let i = 0; i < cloudSteps; i++) {
          const t = i / (cloudSteps - 1);
          if (t > travelP) continue;
          const xLocal = curLen * (t / Math.max(0.01, travelP));
          const waveY = Math.sin(t * 14 - elapsed * 0.032) * (10 + t * 18);
          const puffSz = (44 + t * 62) * beamWidthScale;
          stampRotated(
            ctx,
            i % 2 === 0 ? stormCloudSprite : mistCloudSprite,
            xLocal,
            waveY,
            puffSz,
            puffSz * 0.72,
            Math.sin(elapsed * 0.01 + i) * 0.4,
            (i % 2 === 0 ? 0.58 : 0.46) * beamFade
          );
        }

        // Double-helix spiralling translucent wind ribbons around cannon
        for (let hIdx = 0; hIdx < 2; hIdx++) {
          const phase = hIdx * Math.PI;
          ctx.beginPath();
          const segs = 38;
          for (let s = 0; s <= segs; s++) {
            const t = (s / segs) * travelP;
            const xLocal = curLen * (s / segs);
            const amp = (14 + t * 34) * beamWidthScale;
            const yLocal = Math.sin(t * Math.PI * 5.2 - elapsed * 0.038 + phase) * amp;
            if (s === 0) ctx.moveTo(xLocal, yLocal);
            else ctx.lineTo(xLocal, yLocal);
          }
          ctx.strokeStyle =
            hIdx === 0
              ? `rgba(224, 247, 255, ${0.86 * beamFade})`
              : `rgba(125, 211, 252, ${0.76 * beamFade})`;
          ctx.lineWidth = (hIdx === 0 ? 5.5 : 4.2) * beamWidthScale;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        ctx.restore();

        // Lighter layer: gleaming white-cyan pressurized beam core
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(muzzlePt.x, muzzlePt.y);
        ctx.rotate(aimAngle);

        const midGrad = ctx.createLinearGradient(0, 0, curLen, 0);
        midGrad.addColorStop(0, `rgba(125, 211, 252, ${0.88 * beamFade})`);
        midGrad.addColorStop(0.55, `rgba(224, 247, 255, ${0.95 * beamFade})`);
        midGrad.addColorStop(1, `rgba(255, 255, 255, ${0.86 * beamFade})`);
        ctx.fillStyle = midGrad;
        ctx.beginPath();
        ctx.moveTo(0, -baseW * 0.30);
        ctx.lineTo(curLen, -endW * 0.28);
        ctx.lineTo(curLen, endW * 0.28);
        ctx.lineTo(0, baseW * 0.30);
        ctx.closePath();
        ctx.fill();

        // Razor-white centerline core
        ctx.fillStyle = `rgba(255, 255, 255, ${0.96 * beamFade})`;
        ctx.beginPath();
        ctx.moveTo(0, -baseW * 0.13);
        ctx.lineTo(curLen, -endW * 0.12);
        ctx.lineTo(curLen, endW * 0.12);
        ctx.lineTo(0, baseW * 0.13);
        ctx.closePath();
        ctx.fill();

        // Sculpted wind blades tearing along the beam edge
        for (let b = 0; b < 5; b++) {
          const bt = ((b / 5) + elapsed * 0.0042) % 1;
          if (bt > travelP) continue;
          const xLocal = curLen * (bt / Math.max(0.01, travelP));
          const side = b % 2 === 0 ? 1 : -1;
          stampRotated(
            ctx,
            windRibbonSprite,
            xLocal,
            side * (16 + bt * 24) * beamWidthScale,
            108 * beamWidthScale,
            24 * beamWidthScale,
            side * 0.09,
            0.74 * beamFade
          );
        }
        ctx.restore();

        // Front halves of the 9 rotating 3D elliptical sonic-boom rings (wrapping in front)
        for (const ring of boomRings) {
          if (ring.tOffset > travelP) continue;
          const rx = muzzlePt.x + (beamEndPt.x - muzzlePt.x) * ring.tOffset;
          const ry = muzzlePt.y + (beamEndPt.y - muzzlePt.y) * ring.tOffset;
          const rNow = ring.radius * (0.85 + 0.35 * (1 - beamFade)) * beamWidthScale;
          const spin = ring.spinOffset + elapsed * ring.spinSpeed;
          drawPerspectiveBoomRing(
            ctx,
            rx,
            ry,
            aimAngle,
            rNow * 0.34,
            rNow,
            spin,
            true,
            0.78 * beamFade,
            6.2,
            'rgba(14, 52, 92, 0.72)'
          );
          drawPerspectiveBoomRing(
            ctx,
            rx,
            ry,
            aimAngle,
            rNow * 0.34,
            rNow,
            spin,
            true,
            0.94 * beamFade,
            3.2,
            'rgba(240, 249, 255, 0.98)'
          );
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3 — Target Impact / Climax (380 - 760ms climax, tapering to end)
      // ---------------------------------------------------------------------
      if (elapsed >= 375 && !impactSpawned) {
        impactSpawned = true;
        spawnImpactClimax();
      }

      if (elapsed >= 375) {
        const impElapsed = elapsed - 375;

        // Periodic trailing wind bursts during peak climax
        if (elapsed <= 680 && elapsed - lastImpactWaveTs > 65) {
          lastImpactWaveTs = elapsed;
          spawnBurstAt(targetCenter, 8, 0.72);
        }

        // Expanding layered gale shockwave rings (dark edge -> gleaming silver-white)
        for (let wIdx = 0; wIdx < 3; wIdx++) {
          const wStart = wIdx * 75;
          const wDur = 440;
          if (impElapsed < wStart || impElapsed > wStart + wDur) continue;
          const p = (impElapsed - wStart) / wDur;
          const eased = easeOutCubic(p);
          const maxR = Math.max(200, Math.max(target.width, target.height) * 0.88) + wIdx * 42;
          const rad = 28 + eased * maxR;
          const a = (1 - p) * (0.9 - wIdx * 0.14) * globalFade;

          ctx.save();
          ctx.translate(targetCenter.x, targetCenter.y);
          ctx.rotate(elapsed * 0.004 * (wIdx % 2 === 0 ? 1 : -1));
          ctx.strokeStyle = `rgba(14, 52, 92, ${a * 0.76})`;
          ctx.lineWidth = (11 - wIdx * 2) * (1 - p * 0.5);
          ctx.beginPath();
          for (let s = 0; s <= 48; s++) {
            const ang = (s / 48) * Math.PI * 2;
            const warp = 1 + Math.sin(ang * 5 + elapsed * 0.02 + wIdx) * 0.09;
            const sx = Math.cos(ang) * rad * warp;
            const sy = Math.sin(ang) * rad * 0.78 * warp;
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.stroke();

          ctx.strokeStyle = `rgba(240, 249, 255, ${a})`;
          ctx.lineWidth = (4.5 - wIdx * 0.8) * (1 - p * 0.45);
          ctx.stroke();
          ctx.restore();
        }

        // Core impact flash burst (375 - 610ms)
        if (impElapsed <= 240) {
          const fp = impElapsed / 240;
          const fa = Math.pow(1 - fp, 1.45);
          const fSz = 110 + easeOutQuad(fp) * 230;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fa * 0.94;
          ctx.drawImage(
            vortexCoreSprite,
            targetCenter.x - fSz * 0.5,
            targetCenter.y - fSz * 0.5,
            fSz,
            fSz
          );
          stampRotated(
            ctx,
            sonicRingSprite,
            targetCenter.x,
            targetCenter.y,
            fSz * 1.28,
            fSz * 1.28,
            elapsed * 0.012,
            fa * 0.85
          );
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Clouds
      // ---------------------------------------------------------------------
      for (let i = clouds.length - 1; i >= 0; i--) {
        const c = clouds[i];
        c.life += dt;
        if (c.life >= c.maxLife) {
          clouds.splice(i, 1);
          continue;
        }
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const dragMul = Math.pow(c.drag, dt / 16.67);
        c.vx *= dragMul;
        c.vy *= dragMul;
        c.size += c.growRate * dt;
        c.rotation += c.rotSpeed * dt;

        const lifeP = c.life / c.maxLife;
        const a = Math.sin(Math.min(1, lifeP * 3.2) * Math.PI * 0.5) * (1 - lifeP) * c.alpha * globalFade;
        stampRotated(
          ctx,
          c.dark ? stormCloudSprite : mistCloudSprite,
          c.x,
          c.y,
          c.size,
          c.size,
          c.rotation,
          a
        );
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Razor Wind Streaks
      // ---------------------------------------------------------------------
      for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          streaks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const p = s.life / s.maxLife;
        const a = Math.sin(p * Math.PI) * 0.88 * globalFade;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        if (s.bright) ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = s.bright
          ? `rgba(240, 249, 255, ${a})`
          : `rgba(18, 62, 108, ${a * 0.85})`;
        ctx.lineWidth = s.thickness * (1 - p * 0.4);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-s.length * 0.5, 0);
        ctx.quadraticCurveTo(0, s.curve, s.length * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Trailing Gale Motes
      // ---------------------------------------------------------------------
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const swirl = Math.sin(elapsed * pt.swirlFreq + pt.swirlPhase) * pt.swirlAmp;
        pt.x += (pt.vx + px * swirl) * dt;
        pt.y += (pt.vy + py * swirl) * dt;
        const dragMul = Math.pow(pt.drag, dt / 16.67);
        pt.vx *= dragMul;
        pt.vy *= dragMul;
        pt.rotation += pt.rotSpeed * dt;

        pt.trail.push({ x: pt.x, y: pt.y });
        if (pt.trail.length > 7) pt.trail.shift();

        const p = pt.life / pt.maxLife;
        const a = (1 - p) * globalFade;

        if (pt.trail.length > 1) {
          ctx.save();
          if (pt.bright) ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = pt.bright
            ? `rgba(186, 230, 253, ${a * 0.72})`
            : `rgba(14, 52, 92, ${a * 0.62})`;
          ctx.lineWidth = Math.max(1.2, pt.size * 0.22 * (1 - p));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.trail[0].x, pt.trail[0].y);
          for (let t = 1; t < pt.trail.length; t++) {
            ctx.lineTo(pt.trail[t].x, pt.trail[t].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        const sz = pt.size * (0.65 + (1 - p) * 0.65);
        if (pt.bright) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.9;
          ctx.drawImage(sparkGlowSprite, pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
          ctx.restore();
        } else {
          stampRotated(ctx, stormCloudSprite, pt.x, pt.y, sz * 1.4, sz * 1.4, pt.rotation, a * 0.56);
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Update & Render: Fluttering Lugia Feathers
      // ---------------------------------------------------------------------
      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          feathers.splice(i, 1);
          continue;
        }
        const swayX = Math.sin(elapsed * f.swayFreq + f.swayPhase) * f.swayAmp;
        f.vy += f.gravity * dt;
        f.x += (f.vx + swayX) * dt;
        f.y += f.vy * dt;
        const dragMul = Math.pow(f.drag, dt / 16.67);
        f.vx *= dragMul;
        f.vy *= dragMul;
        f.rotation += f.rotSpeed * dt + swayX * 0.025;

        const p = f.life / f.maxLife;
        const a = Math.min(1, p * 5) * (1 - Math.pow(p, 1.8)) * globalFade;
        const flutterScale = 0.45 + 0.55 * Math.abs(Math.cos(elapsed * f.flutterSpeed + f.flutterPhase));
        const wNow = f.size;
        const hNow = f.size * 0.375 * flutterScale;

        stampRotated(ctx, featherSprite, f.x, f.y, wNow, hNow, f.rotation, a);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

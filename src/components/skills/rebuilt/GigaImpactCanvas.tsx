import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeParticle {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullPower: number;
  size: number;
  kind: 'purple' | 'gold' | 'amber';
  trail: Point[];
}

interface WakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  kind: 'purple' | 'gold' | 'amber';
  trail: Point[];
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  sizeStart: number;
  sizeEnd: number;
  drag: number;
  buoyancy: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
}

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  drag: number;
  rotation: number;
  rotSpeed: number;
  color: string;
  trail: Point[];
}

interface StarSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  rotation: number;
  rotSpeed: number;
  phase: number;
}

interface SpeedLineDef {
  angle: number;
  width: number;
  innerFactor: number;
  outerBoost: number;
  seed: number;
  tone: 'white' | 'gold' | 'purple';
}

interface ShockRing {
  delay: number;
  duration: number;
  tilt: number;
  eccentricity: number;
  maxRadius: number;
  lineWidth: number;
  colorCore: string;
  colorRim: string;
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers
// ---------------------------------------------------------------------------
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number): number => 1 - Math.pow(1 - t, 4);
const easeInCubic = (t: number): number => t * t * t;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getBoxCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (8 baked textures, zero blur calls per frame)
// ---------------------------------------------------------------------------
function createWhiteGoldGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.18, 'rgba(255, 251, 235, 0.96)');
  g.addColorStop(0.38, 'rgba(253, 224, 71, 0.78)');
  g.addColorStop(0.64, 'rgba(249, 115, 22, 0.36)');
  g.addColorStop(0.86, 'rgba(147, 51, 234, 0.14)');
  g.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createPurpleAuraSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(245, 208, 254, 0.92)');
  g.addColorStop(0.24, 'rgba(192, 38, 211, 0.74)');
  g.addColorStop(0.55, 'rgba(126, 34, 206, 0.44)');
  g.addColorStop(0.82, 'rgba(59, 7, 100, 0.18)');
  g.addColorStop(1, 'rgba(30, 10, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createAmberFlareSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  g.addColorStop(0.28, 'rgba(251, 191, 36, 0.80)');
  g.addColorStop(0.58, 'rgba(234, 88, 12, 0.48)');
  g.addColorStop(0.86, 'rgba(154, 52, 18, 0.14)');
  g.addColorStop(1, 'rgba(124, 45, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createShockConeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const midY = height * 0.5;
  // Cone tip points right (+X), base opens left (-X)
  const drawShell = (
    tipX: number,
    baseX: number,
    halfH: number,
    gradStops: Array<[number, string]>
  ) => {
    const grad = ctx.createLinearGradient(tipX, midY, baseX, midY);
    for (const [stop, color] of gradStops) {
      grad.addColorStop(stop, color);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tipX, midY);
    ctx.quadraticCurveTo(
      lerp(tipX, baseX, 0.45),
      midY - halfH * 0.82,
      baseX,
      midY - halfH
    );
    ctx.quadraticCurveTo(
      baseX + (tipX - baseX) * 0.18,
      midY,
      baseX,
      midY + halfH
    );
    ctx.quadraticCurveTo(
      lerp(tipX, baseX, 0.45),
      midY + halfH * 0.82,
      tipX,
      midY
    );
    ctx.closePath();
    ctx.fill();
  };

  // Outer deep purple kinetic shell
  drawShell(width * 0.96, width * 0.04, height * 0.48, [
    [0, 'rgba(255, 251, 235, 0.86)'],
    [0.2, 'rgba(192, 38, 211, 0.78)'],
    [0.62, 'rgba(88, 28, 135, 0.56)'],
    [1, 'rgba(46, 16, 101, 0)'],
  ]);

  // Mid amber-orange friction shell
  drawShell(width * 0.92, width * 0.18, height * 0.34, [
    [0, 'rgba(255, 255, 255, 0.92)'],
    [0.28, 'rgba(253, 224, 71, 0.82)'],
    [0.68, 'rgba(234, 88, 12, 0.46)'],
    [1, 'rgba(194, 65, 12, 0)'],
  ]);

  // Inner sharp Mach leading edge
  drawShell(width * 0.97, width * 0.44, height * 0.18, [
    [0, 'rgba(255, 255, 255, 1)'],
    [0.45, 'rgba(254, 240, 138, 0.86)'],
    [1, 'rgba(249, 115, 22, 0)'],
  ]);

  return c;
}

function createDustSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, inner);
    g.addColorStop(0.54, mid);
    g.addColorStop(1, 'rgba(30, 22, 46, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Grounded violet-slate impact ash clouds for crisp contrast on light UI
  stampLobe(size * 0.5, size * 0.54, size * 0.45, 'rgba(54, 42, 74, 0.78)', 'rgba(38, 29, 56, 0.42)');
  stampLobe(size * 0.34, size * 0.44, size * 0.31, 'rgba(78, 61, 98, 0.62)', 'rgba(46, 35, 66, 0.30)');
  stampLobe(size * 0.66, size * 0.42, size * 0.29, 'rgba(92, 68, 92, 0.56)', 'rgba(52, 36, 62, 0.26)');
  stampLobe(size * 0.51, size * 0.31, size * 0.25, 'rgba(138, 96, 86, 0.34)', 'rgba(68, 48, 72, 0.16)');
  return c;
}

function createSparkStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.72);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  glow.addColorStop(0.35, 'rgba(253, 224, 71, 0.68)');
  glow.addColorStop(0.7, 'rgba(192, 38, 211, 0.26)');
  glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 253, 240, 0.98)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.2;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function createHelixRibbonSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const grad = ctx.createLinearGradient(0, cy, width, cy);
  grad.addColorStop(0, 'rgba(147, 51, 234, 0)');
  grad.addColorStop(0.24, 'rgba(192, 38, 211, 0.76)');
  grad.addColorStop(0.55, 'rgba(249, 115, 22, 0.88)');
  grad.addColorStop(0.82, 'rgba(253, 224, 71, 0.96)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(width * 0.5, cy - height * 0.44, width, cy);
  ctx.quadraticCurveTo(width * 0.5, cy + height * 0.44, 0, cy);
  ctx.closePath();
  ctx.fill();
  return c;
}

function createSpeedStreakSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const grad = ctx.createLinearGradient(0, cy, width, cy);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.45, 'rgba(253, 224, 71, 0.72)');
  grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(width * 0.72, cy - height * 0.36);
  ctx.lineTo(width, cy);
  ctx.lineTo(width * 0.72, cy + height * 0.36);
  ctx.closePath();
  ctx.fill();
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
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawTrail(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  color: string,
  width: number,
  alpha: number
) {
  if (pts.length < 2 || alpha <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = clamp01(alpha);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component: GigaImpactCanvas (normal_gigaimpact)
// ---------------------------------------------------------------------------
export const GigaImpactCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1480,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    // Bake 8 offscreen procedural sprites once per effect
    const whiteGoldGlow = createWhiteGoldGlowSprite(192);
    const purpleAura = createPurpleAuraSprite(192);
    const amberFlare = createAmberFlareSprite(160);
    const shockCone = createShockConeSprite(220, 140);
    const dustSmoke = createDustSmokeSprite(160);
    const sparkStar = createSparkStarSprite(96);
    const helixRibbon = createHelixRibbonSprite(160, 48);
    const speedStreak = createSpeedStreakSprite(180, 28);

    const rand = seededRand(9021047);
    const impactCenter = getBoxCenter(target);
    const dx = impactCenter.x - origin.x;
    const dy = impactCenter.y - origin.y;
    const rawDist = Math.hypot(dx, dy);
    const travelDist = Math.max(120, rawDist);
    const ux = rawDist > 1 ? dx / rawDist : 0.85;
    const uy = rawDist > 1 ? dy / rawDist : -0.52;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(uy, ux);
    const diag = Math.hypot(vw, vh);

    // Seed Phase 1 inward-pulling charge particles
    const chargeParticles: ChargeParticle[] = [];
    for (let i = 0; i < 34; i++) {
      const kindRoll = i % 3;
      chargeParticles.push({
        angle: (i / 34) * Math.PI * 2 + (rand() - 0.5) * 0.25,
        startDist: 75 + rand() * 145,
        swirlSpeed: (rand() > 0.5 ? 1 : -1) * (3.2 + rand() * 2.8),
        pullPower: 0.72 + rand() * 0.26,
        size: 16 + rand() * 22,
        kind: kindRoll === 0 ? 'purple' : kindRoll === 1 ? 'gold' : 'amber',
        trail: [],
      });
    }

    // Seed 32 radiating full-screen anime speed lines
    const speedLines: SpeedLineDef[] = [];
    for (let i = 0; i < 32; i++) {
      const baseAngle = (i / 32) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const toneRoll = i % 4;
      speedLines.push({
        angle: baseAngle,
        width: 2.4 + rand() * 7.5,
        innerFactor: 0.14 + rand() * 0.22,
        outerBoost: 0.85 + rand() * 0.45,
        seed: rand() * 100,
        tone: toneRoll === 0 ? 'purple' : toneRoll === 1 ? 'gold' : 'white',
      });
    }

    // Triple tilted concentric shockwave rings
    const shockRings: ShockRing[] = [
      {
        delay: 0,
        duration: 430,
        tilt: aimAngle + 0.22,
        eccentricity: 0.44,
        maxRadius: Math.min(diag * 0.46, 520),
        lineWidth: 26,
        colorCore: 'rgba(255, 255, 255, 0.96)',
        colorRim: 'rgba(126, 34, 206, 0.88)',
      },
      {
        delay: 55,
        duration: 510,
        tilt: aimAngle - 0.48,
        eccentricity: 0.52,
        maxRadius: Math.min(diag * 0.58, 660),
        lineWidth: 20,
        colorCore: 'rgba(253, 224, 71, 0.92)',
        colorRim: 'rgba(234, 88, 12, 0.82)',
      },
      {
        delay: 110,
        duration: 590,
        tilt: aimAngle + 0.82,
        eccentricity: 0.6,
        maxRadius: Math.min(diag * 0.72, 790),
        lineWidth: 14,
        colorCore: 'rgba(245, 208, 254, 0.9)',
        colorRim: 'rgba(76, 29, 149, 0.78)',
      },
    ];

    // Live stateful physics arrays
    const wakeParticles: WakeParticle[] = [];
    const smokePuffs: SmokePuff[] = [];
    const debrisParticles: DebrisParticle[] = [];
    const starSparks: StarSpark[] = [];

    const impactTime = 360;
    const launchStart = 220;
    let impactSpawned = false;
    let lastWakeTs = -100;
    let lastSmokeTs = -100;
    let lastTs = performance.now();
    const startTs = lastTs;
    let rafId = 0;
    let disposed = false;

    const spawnImpactBurst = () => {
      // Heavy billowing dust/ash smoke dome
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const speed = 2.4 + rand() * 8.2;
        smokePuffs.push({
          x: impactCenter.x + Math.cos(a) * (10 + rand() * 24),
          y: impactCenter.y + Math.sin(a) * (10 + rand() * 24),
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 0.9,
          life: 0,
          maxLife: 560 + rand() * 440,
          sizeStart: 42 + rand() * 34,
          sizeEnd: 130 + rand() * 95,
          drag: 0.935,
          buoyancy: -0.028 - rand() * 0.02,
          rotation: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.04,
          alpha: 0.62 + rand() * 0.24,
        });
      }

      // Ballistic tumbling sparks / kinetic rock shards
      const shardPalette = ['#FFFFFF', '#FDE047', '#FB923C', '#E879F9', '#9333EA'];
      for (let i = 0; i < 42; i++) {
        const a = rand() * Math.PI * 2;
        const speed = 5.5 + rand() * 14.5;
        debrisParticles.push({
          x: impactCenter.x + (rand() - 0.5) * 18,
          y: impactCenter.y + (rand() - 0.5) * 18,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 1.8,
          life: 0,
          maxLife: 380 + rand() * 440,
          size: 3.5 + rand() * 6.5,
          gravity: 0.26 + rand() * 0.14,
          drag: 0.962,
          rotation: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.34,
          color: shardPalette[i % shardPalette.length],
          trail: [],
        });
      }

      // 4-point kinetic anime star sparks
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.25;
        const speed = 3.2 + rand() * 11.2;
        starSparks.push({
          x: impactCenter.x,
          y: impactCenter.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0,
          maxLife: 340 + rand() * 360,
          size: 24 + rand() * 38,
          drag: 0.94,
          rotation: rand() * Math.PI,
          rotSpeed: (rand() - 0.5) * 0.18,
          phase: rand() * Math.PI * 2,
        });
      }

      // Secondary sparks across other cardRects (if present)
      for (const rect of cardRects) {
        const cc = getBoxCenter(rect);
        if (Math.hypot(cc.x - impactCenter.x, cc.y - impactCenter.y) < 20) continue;
        for (let k = 0; k < 4; k++) {
          const a = rand() * Math.PI * 2;
          const speed = 2.5 + rand() * 5.2;
          starSparks.push({
            x: cc.x + (rand() - 0.5) * rect.width * 0.6,
            y: cc.y + (rand() - 0.5) * rect.height * 0.6,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            life: 0,
            maxLife: 260 + rand() * 200,
            size: 14 + rand() * 18,
            drag: 0.92,
            rotation: rand() * Math.PI,
            rotSpeed: (rand() - 0.5) * 0.14,
            phase: rand() * Math.PI * 2,
          });
        }
      }
    };

    const drawDoubleHelix = (
      elapsed: number,
      intensity: number,
      radiusScale: number,
      axisLen: number
    ) => {
      if (intensity <= 0.01) return;
      const segCount = 26;
      const spin = elapsed * 0.016;

      // Render back pass first, then front pass for true 3D intertwining
      for (const pass of ['back', 'front'] as const) {
        for (let strand = 0; strand < 2; strand++) {
          const phaseOffset = strand * Math.PI;
          const isGold = strand === 0;

          for (let i = 0; i < segCount; i++) {
            const t = i / (segCount - 1);
            const theta = t * Math.PI * 3.8 + spin + phaseOffset;
            const depth = Math.sin(theta);
            if ((pass === 'back' && depth >= 0) || (pass === 'front' && depth < 0)) {
              continue;
            }

            const env = Math.sin(t * Math.PI);
            const rad = (20 + 52 * env) * radiusScale;
            const along = (t - 0.5) * axisLen;
            const perpOff = Math.cos(theta) * rad;

            const sx = origin.x + ux * along + px * perpOff;
            const sy = origin.y + uy * along + py * perpOff;
            const ribbonW = (30 + 36 * env) * (0.78 + 0.25 * depth);
            const ribbonH = (12 + 18 * env) * (0.78 + 0.25 * depth);
            const slope = Math.atan2(
              uy * axisLen * 0.12 - py * Math.sin(theta) * rad * 0.45,
              ux * axisLen * 0.12 - px * Math.sin(theta) * rad * 0.45
            );

            ctx.save();
            ctx.globalCompositeOperation = pass === 'front' ? 'lighter' : 'source-over';
            stampRotated(
              ctx,
              isGold ? helixRibbon : purpleAura,
              sx,
              sy,
              ribbonW,
              isGold ? ribbonH : ribbonH * 1.65,
              slope,
              intensity * (pass === 'front' ? 0.88 : 0.58)
            );
            ctx.restore();
          }
        }
      }
    };

    const drawFrame = (now: number) => {
      if (disposed) return;
      const elapsed = now - startTs;
      const dt = Math.min(40, Math.max(1, now - lastTs));
      const dtScale = dt / 16.6667;
      lastTs = now;

      if (elapsed >= durationMs) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      if (elapsed >= impactTime && !impactSpawned) {
        impactSpawned = true;
        spawnImpactBurst();
      }

      // Update stateful physics particles
      for (let i = wakeParticles.length - 1; i >= 0; i--) {
        const p = wakeParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          wakeParticles.splice(i, 1);
          continue;
        }
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 7) p.trail.shift();
        const damp = Math.pow(p.drag, dtScale);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
      }

      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const damp = Math.pow(s.drag, dtScale);
        s.vx *= damp;
        s.vy = s.vy * damp + s.buoyancy * dtScale;
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.rotation += s.rotSpeed * dtScale;
      }

      for (let i = debrisParticles.length - 1; i >= 0; i--) {
        const d = debrisParticles[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          debrisParticles.splice(i, 1);
          continue;
        }
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 6) d.trail.shift();
        const damp = Math.pow(d.drag, dtScale);
        d.vx *= damp;
        d.vy = d.vy * damp + d.gravity * dtScale;
        d.x += d.vx * dtScale;
        d.y += d.vy * dtScale;
        d.rotation += d.rotSpeed * dtScale;
      }

      for (let i = starSparks.length - 1; i >= 0; i--) {
        const sp = starSparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          starSparks.splice(i, 1);
          continue;
        }
        const damp = Math.pow(sp.drag, dtScale);
        sp.vx *= damp;
        sp.vy *= damp;
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.rotation += sp.rotSpeed * dtScale;
      }

      // Camera shake & directional pan kick
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= launchStart && elapsed < impactTime) {
        const panP = clamp01((elapsed - launchStart) / (impactTime - launchStart));
        const kick = Math.sin(panP * Math.PI) * 7;
        shakeX = -ux * kick + (Math.random() - 0.5) * 3;
        shakeY = -uy * kick + (Math.random() - 0.5) * 3;
      } else if (elapsed >= impactTime && elapsed < impactTime + 560) {
        const decay = 1 - (elapsed - impactTime) / 560;
        const mag = 26 * decay * decay;
        shakeX = Math.sin(elapsed * 0.14) * mag + (Math.random() - 0.5) * mag * 0.85;
        shakeY = Math.cos(elapsed * 0.17) * mag + (Math.random() - 0.5) * mag * 0.85;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      // -------------------------------------------------------------------
      // Global Dramatic Indigo-Amber Backdrop Dim (source-over for light UI)
      // -------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 180) {
        dimAlpha = 0.54 * easeOutCubic(elapsed / 180);
      } else if (elapsed < 820) {
        dimAlpha = 0.54 + Math.sin(((elapsed - 180) / 640) * Math.PI) * 0.14;
      } else {
        dimAlpha = 0.54 * (1 - easeOutCubic(clamp01((elapsed - 820) / (durationMs - 820))));
      }

      if (dimAlpha > 0.005) {
        const focusPt = elapsed < impactTime ? origin : impactCenter;
        const bgGrad = ctx.createRadialGradient(
          focusPt.x,
          focusPt.y,
          Math.min(vw, vh) * 0.08,
          focusPt.x,
          focusPt.y,
          diag * 0.72
        );
        bgGrad.addColorStop(0, `rgba(74, 24, 108, ${dimAlpha * 0.42})`);
        bgGrad.addColorStop(0.5, `rgba(28, 12, 54, ${dimAlpha * 0.78})`);
        bgGrad.addColorStop(1, `rgba(15, 8, 30, ${dimAlpha * 0.96})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, vw, vh);

        // Warm amber-orange horizon glow tied to action center
        const amberGrad = ctx.createRadialGradient(
          focusPt.x,
          focusPt.y,
          0,
          focusPt.x,
          focusPt.y,
          Math.min(vw, vh) * 0.45
        );
        amberGrad.addColorStop(0, `rgba(249, 115, 22, ${dimAlpha * 0.28})`);
        amberGrad.addColorStop(0.55, `rgba(147, 51, 234, ${dimAlpha * 0.18})`);
        amberGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = amberGrad;
        ctx.fillRect(0, 0, vw, vh);
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // ANGLE 1: Caster / Charge (0ms – 300ms)
      // -------------------------------------------------------------------
      if (elapsed <= 320) {
        const chargeP = clamp01(elapsed / 250);
        const chargeFade = elapsed > 235 ? 1 - clamp01((elapsed - 235) / 85) : 1;

        // Dense purple-indigo backing aura for high contrast on light UI
        const backSz = 96 + chargeP * 115;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.78 * chargeFade;
        ctx.drawImage(
          purpleAura,
          origin.x - backSz * 0.5,
          origin.y - backSz * 0.5,
          backSz,
          backSz
        );
        ctx.restore();

        // Pulling inward concentric shock rings
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rp = (elapsed * 0.0042 + rIdx * 0.33) % 1;
          const radius = lerp(155, 22, easeOutCubic(rp));
          const ringAlpha = Math.sin(rp * Math.PI) * chargeFade;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle =
            rIdx % 2 === 0
              ? `rgba(147, 51, 234, ${0.72 * ringAlpha})`
              : `rgba(234, 88, 12, ${0.74 * ringAlpha})`;
          ctx.lineWidth = 4.5 - rp * 2.2;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Inward pulling radial shock lines
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let l = 0; l < 18; l++) {
          const a = (l / 18) * Math.PI * 2 + elapsed * 0.004;
          const outerR = 135 + Math.sin(elapsed * 0.03 + l * 1.9) * 28;
          const innerR = 26 + (1 - chargeP) * 32;
          const x1 = origin.x + Math.cos(a) * outerR;
          const y1 = origin.y + Math.sin(a) * outerR;
          const x2 = origin.x + Math.cos(a) * innerR;
          const y2 = origin.y + Math.sin(a) * innerR;
          ctx.strokeStyle =
            l % 2 === 0
              ? `rgba(253, 224, 71, ${0.68 * chargeFade})`
              : `rgba(216, 180, 254, ${0.72 * chargeFade})`;
          ctx.lineWidth = 1.6 + (l % 3) * 0.7;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();

        // Spiraling double-helix kinetic aura around origin
        drawDoubleHelix(elapsed, (0.55 + chargeP * 0.45) * chargeFade, 0.78 + chargeP * 0.32, 130 + chargeP * 60);

        // Swirling inward charge particles with trails
        for (const cp of chargeParticles) {
          const dist = Math.max(8, cp.startDist * (1 - easeInCubic(chargeP) * cp.pullPower));
          const ang = cp.angle + chargeP * cp.swirlSpeed;
          const cx = origin.x + Math.cos(ang) * dist;
          const cy = origin.y + Math.sin(ang) * dist;
          cp.trail.push({ x: cx, y: cy });
          if (cp.trail.length > 6) cp.trail.shift();

          const trailColor =
            cp.kind === 'purple' ? '#C084FC' : cp.kind === 'gold' ? '#FDE047' : '#FB923C';
          drawTrail(ctx, cp.trail, trailColor, 2.6, 0.72 * chargeFade);

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.88 * chargeFade;
          const spr =
            cp.kind === 'purple' ? purpleAura : cp.kind === 'gold' ? whiteGoldGlow : amberFlare;
          const sz = cp.size * (0.65 + 0.45 * chargeP);
          ctx.drawImage(spr, cx - sz * 0.5, cy - sz * 0.5, sz, sz);
          ctx.restore();
        }

        // Core molten-gold ignition sphere
        const coreSz = 42 + chargeP * 66;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (0.78 + 0.22 * Math.sin(elapsed * 0.06)) * chargeFade;
        ctx.drawImage(
          whiteGoldGlow,
          origin.x - coreSz * 0.5,
          origin.y - coreSz * 0.5,
          coreSz,
          coreSz
        );
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 2: Trajectory / Camera Pan (220ms – 430ms)
      // -------------------------------------------------------------------
      if (elapsed >= launchStart && elapsed <= 430) {
        const travelP = clamp01((elapsed - launchStart) / (impactTime - launchStart));
        const eased = easeInCubic(travelP) * 0.65 + travelP * 0.35;
        const beamFade = elapsed > impactTime ? 1 - clamp01((elapsed - impactTime) / 70) : 1;

        const headX = origin.x + ux * travelDist * eased;
        const headY = origin.y + uy * travelDist * eased;

        // Spawn billowing trail dust & kinetic wake particles
        if (elapsed - lastSmokeTs > 16 && elapsed < impactTime + 20) {
          lastSmokeTs = elapsed;
          smokePuffs.push({
            x: headX - ux * 28 + (Math.random() - 0.5) * 26,
            y: headY - uy * 28 + (Math.random() - 0.5) * 26,
            vx: -ux * (1.2 + Math.random() * 2.2) + px * (Math.random() - 0.5) * 3.8,
            vy: -uy * (1.2 + Math.random() * 2.2) + py * (Math.random() - 0.5) * 3.8,
            life: 0,
            maxLife: 420 + Math.random() * 260,
            sizeStart: 32 + Math.random() * 20,
            sizeEnd: 94 + Math.random() * 48,
            drag: 0.92,
            buoyancy: -0.02,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.05,
            alpha: 0.54,
          });
        }

        if (elapsed - lastWakeTs > 12 && elapsed < impactTime + 20) {
          lastWakeTs = elapsed;
          for (let k = 0; k < 3; k++) {
            const side = (Math.random() - 0.5) * 44;
            const kindRoll = (k + Math.floor(elapsed)) % 3;
            wakeParticles.push({
              x: headX - ux * 16 + px * side,
              y: headY - uy * 16 + py * side,
              vx: -ux * (2.5 + Math.random() * 4.2) + px * (side * 0.14),
              vy: -uy * (2.5 + Math.random() * 4.2) + py * (side * 0.14),
              life: 0,
              maxLife: 240 + Math.random() * 200,
              size: 16 + Math.random() * 22,
              drag: 0.93,
              kind: kindRoll === 0 ? 'purple' : kindRoll === 1 ? 'gold' : 'amber',
              trail: [],
            });
          }
        }

        // Dense purple-amber kinetic slipstream corridor (source-over first)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(68, 20, 106, ${0.76 * beamFade})`;
        ctx.lineWidth = 64;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(217, 70, 239, ${0.48 * beamFade})`;
        ctx.lineWidth = 34;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(headX, headY);
        ctx.stroke();
        ctx.restore();

        // Blazing parallel speed lines along the ram corridor
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let s = 0; s < 14; s++) {
          const off = (s - 6.5) * 14 + Math.sin(elapsed * 0.05 + s) * 8;
          const tailLen = 90 + (s % 4) * 55;
          const sx = headX - ux * (s % 3) * 32 + px * off;
          const sy = headY - uy * (s % 3) * 32 + py * off;
          stampRotated(
            ctx,
            speedStreak,
            sx - ux * tailLen * 0.4,
            sy - uy * tailLen * 0.4,
            tailLen,
            8 + (s % 3) * 4,
            aimAngle,
            0.78 * beamFade
          );
        }
        ctx.restore();

        // Twisting corkscrew double-helix wake along trajectory
        const wakeSteps = 18;
        for (let i = 0; i < wakeSteps; i++) {
          const t = i / (wakeSteps - 1);
          const wx = lerp(origin.x, headX, t);
          const wy = lerp(origin.y, headY, t);
          const spinA = t * Math.PI * 5.2 - elapsed * 0.045;
          const amp = 26 * (0.45 + 0.55 * t);
          for (const strand of [0, 1]) {
            const a = spinA + strand * Math.PI;
            const ox = wx + px * Math.cos(a) * amp;
            const oy = wy + py * Math.cos(a) * amp;
            stampRotated(
              ctx,
              strand === 0 ? amberFlare : purpleAura,
              ox,
              oy,
              32 + 18 * t,
              24 + 12 * t,
              aimAngle + Math.sin(a) * 0.4,
              0.72 * beamFade
            );
          }
        }

        // Triple nested spinning conical shock shells wrapping the comet/drill ram
        const shellConfigs = [
          { offset: -44, w: 230, h: 155, alpha: 0.78 },
          { offset: -14, w: 195, h: 122, alpha: 0.9 },
          { offset: 14, w: 150, h: 86, alpha: 0.98 },
        ];
        for (const sc of shellConfigs) {
          const cx = headX + ux * sc.offset;
          const cy = headY + uy * sc.offset;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          stampRotated(ctx, shockCone, cx, cy, sc.w * 1.05, sc.h * 1.08, aimAngle, sc.alpha * 0.6 * beamFade);
          ctx.globalCompositeOperation = 'lighter';
          stampRotated(ctx, shockCone, cx, cy, sc.w, sc.h, aimAngle, sc.alpha * beamFade);
          ctx.restore();
        }

        // Blinding white-gold ram head flare
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(ctx, whiteGoldGlow, headX + ux * 16, headY + uy * 16, 128, 128, aimAngle, 0.98 * beamFade);
        stampRotated(ctx, sparkStar, headX + ux * 22, headY + uy * 22, 112, 112, elapsed * 0.025, 0.92 * beamFade);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Grounded Billowing Impact Smoke & Ash (source-over BEFORE additive)
      // -------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (const s of smokePuffs) {
        const p = s.life / s.maxLife;
        const sz = lerp(s.sizeStart, s.sizeEnd, easeOutCubic(p));
        const a = s.alpha * Math.sin(clamp01(p * 1.08) * Math.PI) * (1 - p * 0.35);
        stampRotated(ctx, dustSmoke, s.x, s.y, sz, sz, s.rotation, a);
      }
      ctx.restore();

      // Wake particles with velocity trails
      for (const wp of wakeParticles) {
        const p = wp.life / wp.maxLife;
        const alpha = 1 - p;
        const color = wp.kind === 'purple' ? '#C084FC' : wp.kind === 'gold' ? '#FDE047' : '#FB923C';
        drawTrail(ctx, wp.trail, color, 2.8 * (1 - p * 0.5), alpha * 0.72);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const spr =
          wp.kind === 'purple' ? purpleAura : wp.kind === 'gold' ? whiteGoldGlow : amberFlare;
        const sz = wp.size * (1 - p * 0.45);
        ctx.globalAlpha = alpha * 0.85;
        ctx.drawImage(spr, wp.x - sz * 0.5, wp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 3: Target Impact / Climax (360ms – 1480ms, peak 360–800ms)
      // -------------------------------------------------------------------
      if (elapsed >= impactTime) {
        const impElapsed = elapsed - impactTime;

        // 1) Triple tilted concentric shockwave rings
        for (const ring of shockRings) {
          const re = impElapsed - ring.delay;
          if (re < 0 || re > ring.duration) continue;
          const rp = re / ring.duration;
          const radius = lerp(24, ring.maxRadius, easeOutQuart(rp));
          const fade = Math.pow(1 - rp, 1.35);

          ctx.save();
          ctx.translate(impactCenter.x, impactCenter.y);
          ctx.rotate(ring.tilt);
          ctx.scale(1, ring.eccentricity);

          // Dark-violet / amber source-over rim for crisp visibility on light UI
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = fade * 0.9;
          ctx.strokeStyle = ring.colorRim;
          ctx.lineWidth = Math.max(2, ring.lineWidth * (1 - rp * 0.62) * 1.45);
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();

          // Additive blazing white-gold leading crest
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade;
          ctx.strokeStyle = ring.colorCore;
          ctx.lineWidth = Math.max(1.5, ring.lineWidth * (1 - rp * 0.68) * 0.68);
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 2) 32 radiating full-screen anime speed lines
        if (impElapsed < 540) {
          const lineP = impElapsed / 540;
          const lineFade = lineP < 0.14 ? lineP / 0.14 : Math.pow(1 - (lineP - 0.14) / 0.86, 1.45);

          ctx.save();
          for (const sl of speedLines) {
            const innerR =
              diag * (sl.innerFactor + lineP * 0.12) + Math.sin(elapsed * 0.04 + sl.seed) * 14;
            const outerR = diag * sl.outerBoost;
            const x1 = impactCenter.x + Math.cos(sl.angle) * innerR;
            const y1 = impactCenter.y + Math.sin(sl.angle) * innerR;
            const x2 = impactCenter.x + Math.cos(sl.angle) * outerR;
            const y2 = impactCenter.y + Math.sin(sl.angle) * outerR;
            const w = sl.width * (1.2 - lineP * 0.65);

            // Slight perpendicular width for sharp manga wedge speed lines
            const perpX = -Math.sin(sl.angle) * w;
            const perpY = Math.cos(sl.angle) * w;

            ctx.globalCompositeOperation = sl.tone === 'purple' ? 'source-over' : 'lighter';
            ctx.globalAlpha = clamp01(lineFade * (sl.tone === 'white' ? 0.88 : 0.72));
            ctx.fillStyle =
              sl.tone === 'purple' ? '#7E22CE' : sl.tone === 'gold' ? '#FACC15' : '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2 + perpX, y2 + perpY);
            ctx.lineTo(x2 - perpX, y2 - perpY);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // 3) Massive detonation core bloom (purple/amber backing + blinding white-gold center)
        if (impElapsed < 700) {
          const coreP = impElapsed / 700;
          const coreAlpha = Math.pow(1 - coreP, 1.45);
          const outerSz = lerp(190, 560, easeOutCubic(coreP));
          const midSz = lerp(140, 390, easeOutCubic(coreP));
          const hotSz = lerp(110, 260, easeOutQuart(coreP));

          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = coreAlpha * 0.64;
          ctx.drawImage(
            purpleAura,
            impactCenter.x - outerSz * 0.5,
            impactCenter.y - outerSz * 0.5,
            outerSz,
            outerSz
          );

          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = coreAlpha * 0.92;
          ctx.drawImage(
            amberFlare,
            impactCenter.x - midSz * 0.5,
            impactCenter.y - midSz * 0.5,
            midSz,
            midSz
          );
          ctx.globalAlpha = coreAlpha;
          ctx.drawImage(
            whiteGoldGlow,
            impactCenter.x - hotSz * 0.5,
            impactCenter.y - hotSz * 0.5,
            hotSz,
            hotSz
          );
          stampRotated(
            ctx,
            sparkStar,
            impactCenter.x,
            impactCenter.y,
            hotSz * 1.45,
            hotSz * 1.45,
            impElapsed * 0.008,
            coreAlpha * 0.92
          );
          ctx.restore();
        }

        // 4) Ballistic debris sparks with velocity trails
        for (const d of debrisParticles) {
          const p = d.life / d.maxLife;
          const alpha = 1 - p;
          drawTrail(ctx, d.trail, d.color, Math.max(1.2, d.size * 0.58 * alpha), alpha * 0.85);

          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rotation);
          ctx.globalAlpha = clamp01(alpha);
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.moveTo(d.size, 0);
          ctx.lineTo(-d.size * 0.6, -d.size * 0.55);
          ctx.lineTo(-d.size * 0.85, 0);
          ctx.lineTo(-d.size * 0.6, d.size * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // 5) 4-point kinetic star sparkles
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of starSparks) {
          const p = sp.life / sp.maxLife;
          const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.05 + sp.phase);
          const sz = sp.size * (1 - p * 0.5) * twinkle;
          stampRotated(ctx, sparkStar, sp.x, sp.y, sz, sz, sp.rotation, (1 - p) * 0.96);
        }
        ctx.restore();

        // 6) Dramatic hit-flash climax right on impact
        if (impElapsed < 170) {
          const fp = impElapsed / 170;
          const flashAlpha = Math.pow(1 - fp, 2.2) * 0.72;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const fg = ctx.createRadialGradient(
            impactCenter.x,
            impactCenter.y,
            0,
            impactCenter.x,
            impactCenter.y,
            diag * 0.68
          );
          fg.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, flashAlpha * 1.25)})`);
          fg.addColorStop(0.35, `rgba(253, 224, 71, ${flashAlpha * 0.75})`);
          fg.addColorStop(0.7, `rgba(192, 38, 211, ${flashAlpha * 0.42})`);
          fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, vw, vh);
          ctx.restore();
        }
      }

      ctx.restore(); // undo camera shake
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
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

import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface SuctionParticle {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullPower: number;
  size: number;
  crimson: boolean;
  trail: Point[];
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  buoyancy: number;
  swirlPhase: number;
  swirlFreq: number;
  crimson: boolean;
  trail: Point[];
}

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  color: string;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  phase: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
  rotation: number;
  rotSpeed: number;
}

interface ShockRing {
  t: number; // 0..1 along beam (or -1 for impact)
  bornAt: number;
  maxLife: number;
  baseRadius: number;
  expandTo: number;
  aspect: number;
  color: string;
}

interface SpeedStreak {
  perpOffset: number; // -1..1 normalized across screen perp
  speed: number;
  length: number;
  phase: number;
  thickness: number;
  alpha: number;
}

// ---------------------------------------------------------------------------
// Utility math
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

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 4);
}

function getTargetCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (6 sprites, ZERO shadowBlur)
// ---------------------------------------------------------------------------
function createSingularityGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 245, 1)');
  g.addColorStop(0.16, 'rgba(254, 243, 199, 0.96)');
  g.addColorStop(0.34, 'rgba(251, 191, 36, 0.82)');
  g.addColorStop(0.58, 'rgba(249, 115, 22, 0.48)');
  g.addColorStop(0.82, 'rgba(194, 65, 12, 0.18)');
  g.addColorStop(1, 'rgba(154, 52, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createPlasmaOuterSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(251, 146, 60, 0.95)');
  g.addColorStop(0.35, 'rgba(234, 88, 12, 0.82)');
  g.addColorStop(0.65, 'rgba(185, 28, 28, 0.52)');
  g.addColorStop(0.88, 'rgba(124, 45, 18, 0.2)');
  g.addColorStop(1, 'rgba(69, 10, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createShockRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.48, r, r, r);
  g.addColorStop(0, 'rgba(255, 247, 237, 0)');
  g.addColorStop(0.35, 'rgba(251, 146, 60, 0.35)');
  g.addColorStop(0.62, 'rgba(254, 215, 170, 0.92)');
  g.addColorStop(0.75, 'rgba(255, 255, 255, 0.98)');
  g.addColorStop(0.88, 'rgba(234, 88, 12, 0.6)');
  g.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function createHeatSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.5, size * 0.52, size * 0.45, 'rgba(68, 42, 34, 0.72)', 'rgba(41, 37, 36, 0.45)');
  drawLobe(size * 0.36, size * 0.42, size * 0.3, 'rgba(87, 52, 38, 0.56)', 'rgba(41, 37, 36, 0.32)');
  drawLobe(size * 0.65, size * 0.46, size * 0.28, 'rgba(68, 38, 30, 0.54)', 'rgba(28, 25, 23, 0.28)');
  drawLobe(size * 0.49, size * 0.32, size * 0.24, 'rgba(124, 58, 28, 0.34)', 'rgba(41, 37, 36, 0.22)');
  return c;
}

function createSparkStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;

  const g = ctx.createRadialGradient(r, r, 0, r, r, r * 0.55);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(254, 240, 138, 0.85)');
  g.addColorStop(0.7, 'rgba(249, 115, 22, 0.32)');
  g.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(r, r);
  const drawSpike = (len: number, width: number, alpha: number) => {
    ctx.fillStyle = `rgba(255, 251, 235, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(width, -width, len, 0);
    ctx.quadraticCurveTo(width, width, 0, len);
    ctx.quadraticCurveTo(-width, width, -len, 0);
    ctx.quadraticCurveTo(-width, -width, 0, -len);
    ctx.closePath();
    ctx.fill();
  };
  drawSpike(r * 0.92, r * 0.08, 0.95);
  ctx.rotate(Math.PI * 0.25);
  drawSpike(r * 0.56, r * 0.06, 0.72);
  ctx.restore();
  return c;
}

function createScorchRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.15, r, r, r);
  g.addColorStop(0, 'rgba(28, 20, 18, 0.72)');
  g.addColorStop(0.45, 'rgba(67, 20, 7, 0.58)');
  g.addColorStop(0.72, 'rgba(154, 52, 18, 0.42)');
  g.addColorStop(0.86, 'rgba(234, 88, 12, 0.18)');
  g.addColorStop(1, 'rgba(28, 25, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(r, r);
  ctx.strokeStyle = 'rgba(28, 15, 10, 0.52)';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.11;
    const inner = r * (0.28 + (i % 2) * 0.08);
    const outer = r * (0.76 + (i % 3) * 0.08);
    ctx.lineWidth = 1.6 + (i % 2) * 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a + 0.05) * (inner + outer) * 0.5, Math.sin(a + 0.05) * (inner + outer) * 0.5);
    ctx.lineTo(Math.cos(a - 0.03) * outer, Math.sin(a - 0.03) * outer);
    ctx.stroke();
  }
  ctx.restore();
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const HyperBeamCanvas: React.FC<SkillCanvasProps> = ({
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

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake offscreen procedural sprites (zero shadowBlur)
    const singularityGlow = createSingularityGlowSprite(160);
    const plasmaOuter = createPlasmaOuterSprite(140);
    const shockRingSprite = createShockRingSprite(160);
    const smokeSprite = createHeatSmokeSprite(140);
    const sparkStar = createSparkStarSprite(84);
    const scorchRing = createScorchRingSprite(180);

    // Compute aim vector
    const impactCenter = getTargetCenter(target);
    const dx = impactCenter.x - origin.x;
    const dy = impactCenter.y - origin.y;
    const dist = Math.max(120, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(uy, ux);
    const muzzle: Point = { x: origin.x + ux * 26, y: origin.y + uy * 26 };
    const diag = Math.hypot(w, h);
    const beamEnd: Point = { x: muzzle.x + ux * Math.max(dist + 90, dist * 1.12), y: muzzle.y + uy * Math.max(dist + 90, dist * 1.12) };

    // Secondary card hit points for subtle ambient blast glow
    const extraHits = cardRects.slice(0, 4).map((r) => getTargetCenter(r));

    // Seed charge suction particles
    const suctionParticles: SuctionParticle[] = Array.from({ length: 34 }, (_, i) => ({
      angle: (i / 34) * Math.PI * 2 + Math.random() * 0.25,
      startDist: 105 + Math.random() * 95,
      swirlSpeed: (1.6 + Math.random() * 1.8) * (i % 2 === 0 ? 1 : -1),
      pullPower: 0.92 + Math.random() * 0.4,
      size: 10 + Math.random() * 14,
      crimson: i % 3 === 0,
      trail: [],
    }));

    // Seed speed streaks
    const speedStreaks: SpeedStreak[] = Array.from({ length: 26 }, () => ({
      perpOffset: (Math.random() - 0.5) * 2,
      speed: 1.4 + Math.random() * 1.6,
      length: 120 + Math.random() * 240,
      phase: Math.random() * 1.2,
      thickness: 1.2 + Math.random() * 2.4,
      alpha: 0.16 + Math.random() * 0.28,
    }));

    // Stateful physics pools
    const embers: EmberParticle[] = [];
    const debris: DebrisParticle[] = [];
    const sparks: SparkParticle[] = [];
    const smokes: SmokePuff[] = [];
    const shockRings: ShockRing[] = [];

    let blastSpawned = false;
    let climaxSpawned = false;
    let recoilSmokeSpawned = false;
    let lastRingEmit = 0;
    let lastTrailEmit = 0;

    const spawnBeamRing = (t: number, bornAt: number, baseR: number, expandTo: number, maxLife = 340, color = 'rgba(251,191,36,0.92)') => {
      shockRings.push({
        t,
        bornAt,
        maxLife,
        baseRadius: baseR,
        expandTo,
        aspect: 0.34,
        color,
      });
    };

    const spawnImpactClimax = () => {
      // Heavy directional + radial embers with velocity trails
      for (let i = 0; i < 68; i++) {
        const spread = (Math.random() - 0.5) * Math.PI * 1.85;
        const ang = aimAngle + spread;
        const spd = 3.2 + Math.random() * 11.5;
        embers.push({
          x: impactCenter.x + (Math.random() - 0.5) * 32,
          y: impactCenter.y + (Math.random() - 0.5) * 32,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          life: 0,
          maxLife: 480 + Math.random() * 520,
          size: 11 + Math.random() * 16,
          drag: 0.94 + Math.random() * 0.03,
          buoyancy: 0.05 + Math.random() * 0.06,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.008 + Math.random() * 0.008,
          crimson: i % 3 === 0,
          trail: [],
        });
      }

      // Solid scorched debris chunks with gravity & spin
      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 4.5 + Math.random() * 10;
        debris.push({
          x: impactCenter.x,
          y: impactCenter.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 3.5,
          life: 0,
          maxLife: 520 + Math.random() * 440,
          size: 4 + Math.random() * 7,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.32,
          color: i % 3 === 0 ? '#7C2D12' : i % 3 === 1 ? '#C2410C' : '#292524',
        });
      }

      // Sharp star sparks
      for (let i = 0; i < 28; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.8 + Math.random() * 9.5;
        sparks.push({
          x: impactCenter.x + (Math.random() - 0.5) * 40,
          y: impactCenter.y + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 360 + Math.random() * 460,
          size: 16 + Math.random() * 24,
          rotation: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Expanding heat smoke billows
      for (let i = 0; i < 26; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.1 + Math.random() * 3.8;
        smokes.push({
          x: impactCenter.x + (Math.random() - 0.5) * 46,
          y: impactCenter.y + (Math.random() - 0.5) * 34,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (0.9 + Math.random() * 1.4),
          life: 0,
          maxLife: 620 + Math.random() * 520,
          size: 56 + Math.random() * 68,
          alpha: 0.48 + Math.random() * 0.28,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.015,
        });
      }
    };

    const spawnRecoilSmoke = () => {
      for (let i = 0; i < 8; i++) {
        const spread = (Math.random() - 0.5) * 1.1;
        const spd = 0.8 + Math.random() * 1.8;
        smokes.push({
          x: muzzle.x + (Math.random() - 0.5) * 14,
          y: muzzle.y + (Math.random() - 0.5) * 14,
          vx: Math.cos(aimAngle + spread) * spd,
          vy: Math.sin(aimAngle + spread) * spd - 1.1,
          life: 0,
          maxLife: 480 + Math.random() * 280,
          size: 32 + Math.random() * 32,
          alpha: 0.36 + Math.random() * 0.2,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.02,
        });
      }
    };

    let rafId = 0;
    let startTs: number | null = null;
    let lastTs = 0;

    const renderFrame = (ts: number) => {
      if (startTs === null) {
        startTs = ts;
        lastTs = ts;
      }
      const elapsed = ts - startTs;
      const dt = Math.min(48, Math.max(8, ts - lastTs));
      lastTs = ts;
      const step = dt / 16;

      ctx.clearRect(0, 0, w, h);

      // Camera shake: subtle rumble on charge, violent recoil shake during beam/climax
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 120 && elapsed < 290) {
        const p = (elapsed - 120) / 170;
        const amp = 1.6 * p;
        shakeX = (Math.random() - 0.5) * 2 * amp;
        shakeY = (Math.random() - 0.5) * 2 * amp;
      } else if (elapsed >= 290 && elapsed < 840) {
        const p = elapsed < 440 ? 1 : clamp01(1 - (elapsed - 440) / 400);
        const amp = (elapsed >= 360 && elapsed < 640 ? 13.5 : 8.5) * p;
        shakeX = (Math.random() - 0.5) * 2 * amp;
        shakeY = (Math.random() - 0.5) * 2 * amp;
      } else if (elapsed >= 840 && elapsed < 1050) {
        const p = clamp01(1 - (elapsed - 840) / 210);
        shakeX = (Math.random() - 0.5) * 4 * p;
        shakeY = (Math.random() - 0.5) * 4 * p;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // 0. Source-Over Dark Dramatic Vignette (Light UI contrast foundation)
      // -------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 280) {
        dimAlpha = easeOutCubic(elapsed / 280) * 0.56;
      } else if (elapsed < 820) {
        dimAlpha = 0.56 + 0.14 * Math.sin(clamp01((elapsed - 280) / 540) * Math.PI);
      } else if (elapsed < durationMs) {
        dimAlpha = 0.56 * (1 - easeOutCubic((elapsed - 820) / (durationMs - 820)));
      }

      if (dimAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const focusPt = elapsed < 360 ? muzzle : impactCenter;
        const vg = ctx.createRadialGradient(focusPt.x, focusPt.y, 40, focusPt.x, focusPt.y, Math.max(w, h) * 0.78);
        vg.addColorStop(0, `rgba(42, 14, 8, ${dimAlpha * 0.42})`);
        vg.addColorStop(0.55, `rgba(28, 12, 10, ${dimAlpha * 0.78})`);
        vg.addColorStop(1, `rgba(12, 6, 8, ${dimAlpha * 0.96})`);
        ctx.fillStyle = vg;
        ctx.fillRect(-30, -30, w + 60, h + 60);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 1: Caster Charge — Suction Filaments & Singularity (0 - 320ms)
      // -------------------------------------------------------------------
      if (elapsed < 340) {
        const chargeP = clamp01(elapsed / 280);
        const fadeOut = elapsed > 270 ? clamp01(1 - (elapsed - 270) / 70) : 1;

        // Concentric contracting energy rings around muzzle
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rp = (elapsed / 290 + rIdx * 0.33) % 1;
          const radius = (1 - easeInCubic(rp)) * 112 + 12;
          ctx.strokeStyle = `rgba(234, 88, 12, ${rp * 0.72 * fadeOut})`;
          ctx.lineWidth = 2.4 + rp * 3.8;
          ctx.beginPath();
          ctx.ellipse(muzzle.x, muzzle.y, radius * 0.72, radius, aimAngle, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Swirling suction filaments pulling inward
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const sp of suctionParticles) {
          const distNow = Math.max(0, sp.startDist * (1 - easeInCubic(clamp01(chargeP * sp.pullPower))));
          const angNow = sp.angle + chargeP * sp.swirlSpeed;
          const sx = muzzle.x + Math.cos(angNow) * distNow;
          const sy = muzzle.y + Math.sin(angNow) * distNow;
          sp.trail.push({ x: sx, y: sy });
          if (sp.trail.length > 6) sp.trail.shift();

          if (sp.trail.length >= 2) {
            ctx.strokeStyle = sp.crimson
              ? `rgba(249, 115, 22, ${0.78 * fadeOut})`
              : `rgba(253, 224, 71, ${0.88 * fadeOut})`;
            ctx.lineWidth = 2.1 * (0.5 + 0.5 * chargeP);
            ctx.beginPath();
            ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
            for (let j = 1; j < sp.trail.length; j++) {
              ctx.lineTo(sp.trail[j].x, sp.trail[j].y);
            }
            ctx.stroke();
          }

          const spr = sp.crimson ? plasmaOuter : singularityGlow;
          const sz = sp.size * (0.55 + 0.65 * chargeP);
          ctx.globalAlpha = 0.9 * fadeOut;
          ctx.drawImage(spr, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }

        // Dark crimson backing + blinding singularity sphere
        ctx.globalCompositeOperation = 'source-over';
        const outerSz = (48 + easeOutCubic(chargeP) * 94) * (1 + Math.sin(elapsed * 0.08) * 0.06);
        ctx.globalAlpha = 0.88 * fadeOut;
        ctx.drawImage(plasmaOuter, muzzle.x - outerSz * 0.5, muzzle.y - outerSz * 0.5, outerSz, outerSz);

        ctx.globalCompositeOperation = 'lighter';
        const coreSz = (26 + easeOutCubic(chargeP) * 76) * (1 + Math.sin(elapsed * 0.11) * 0.09);
        ctx.globalAlpha = 0.98 * fadeOut;
        ctx.drawImage(singularityGlow, muzzle.x - coreSz * 0.5, muzzle.y - coreSz * 0.5, coreSz, coreSz);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 2: Colossal Cannon Beam & Spiraling Helices (260 - 920ms)
      // -------------------------------------------------------------------
      if (elapsed >= 260 && elapsed < 920) {
        if (!blastSpawned) {
          blastSpawned = true;
          spawnBeamRing(0.06, elapsed, 22, 132, 340, 'rgba(255, 247, 237, 0.95)');
        }

        const extendP = easeOutQuart(clamp01((elapsed - 260) / 115));
        const collapseP = elapsed > 720 ? clamp01((elapsed - 720) / 200) : 0;
        const beamAlpha = 1 - easeInCubic(collapseP);
        const pulse = 1 + Math.sin(elapsed * 0.062) * 0.14 + Math.sin(elapsed * 0.11) * 0.07;
        const widthFactor = (1 - collapseP * 0.82) * pulse;
        const head: Point = {
          x: muzzle.x + (beamEnd.x - muzzle.x) * extendP,
          y: muzzle.y + (beamEnd.y - muzzle.y) * extendP,
        };
        const currLen = Math.hypot(head.x - muzzle.x, head.y - muzzle.y);

        // Emit periodic traveling shock rings down the barrel
        if (elapsed < 720 && elapsed - lastRingEmit > 62) {
          lastRingEmit = elapsed;
          spawnBeamRing(0.08 + Math.random() * 0.25, elapsed, 26, 118 + Math.random() * 32, 320);
        }

        // Emit trail embers along beam sheath
        if (elapsed < 760 && elapsed - lastTrailEmit > 22) {
          lastTrailEmit = elapsed;
          for (let k = 0; k < 2; k++) {
            const bt = Math.random() * extendP;
            const side = (Math.random() - 0.5) * 64 * widthFactor;
            embers.push({
              x: muzzle.x + ux * currLen * bt + px * side,
              y: muzzle.y + uy * currLen * bt + py * side,
              vx: ux * (2.5 + Math.random() * 4) + px * (side * 0.04),
              vy: uy * (2.5 + Math.random() * 4) + py * (side * 0.04) - 0.6,
              life: 0,
              maxLife: 320 + Math.random() * 260,
              size: 10 + Math.random() * 12,
              drag: 0.94,
              buoyancy: 0.04,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.012,
              crimson: k === 0,
              trail: [],
            });
          }
        }

        // Screen-wide speed streaks parallel to cannon trajectory
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const st of speedStreaks) {
          const cycle = ((elapsed * 0.0022 * st.speed) + st.phase) % 1;
          const along = (cycle - 0.5) * diag * 1.15;
          const across = st.perpOffset * Math.max(w, h) * 0.52;
          const cx = w * 0.5 + ux * along + px * across;
          const cy = h * 0.5 + uy * along + py * across;
          const a = st.alpha * Math.sin(cycle * Math.PI) * beamAlpha;
          ctx.strokeStyle = `rgba(254, 215, 170, ${a})`;
          ctx.lineWidth = st.thickness;
          ctx.beginPath();
          ctx.moveTo(cx - ux * st.length * 0.5, cy - uy * st.length * 0.5);
          ctx.lineTo(cx + ux * st.length * 0.5, cy + uy * st.length * 0.5);
          ctx.stroke();
        }
        ctx.restore();

        // Source-over deep crimson & orange-amber outer plasma shell (LIGHT UI contrast!)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'round';
        const layers: Array<{ w: number; color: string }> = [
          { w: 122 * widthFactor, color: `rgba(124, 45, 18, ${0.42 * beamAlpha})` },
          { w: 94 * widthFactor, color: `rgba(185, 28, 28, ${0.72 * beamAlpha})` },
          { w: 72 * widthFactor, color: `rgba(234, 88, 12, ${0.9 * beamAlpha})` },
          { w: 50 * widthFactor, color: `rgba(249, 115, 22, ${0.94 * beamAlpha})` },
        ];
        for (const l of layers) {
          ctx.strokeStyle = l.color;
          ctx.lineWidth = Math.max(1, l.w);
          ctx.beginPath();
          ctx.moveTo(muzzle.x, muzzle.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();
        }

        // Scorched plasma outer halo stamps along beam head & muzzle
        ctx.globalAlpha = 0.8 * beamAlpha;
        const muzzleShell = 110 * widthFactor;
        ctx.drawImage(plasmaOuter, muzzle.x - muzzleShell * 0.5, muzzle.y - muzzleShell * 0.5, muzzleShell, muzzleShell);
        ctx.restore();

        // Additive incandescent core + dual spiraling helices
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        const coreLayers: Array<{ w: number; color: string }> = [
          { w: 38 * widthFactor, color: `rgba(253, 224, 71, ${0.9 * beamAlpha})` },
          { w: 22 * widthFactor, color: `rgba(254, 249, 195, ${0.96 * beamAlpha})` },
          { w: 10 * widthFactor, color: `rgba(255, 255, 255, ${beamAlpha})` },
        ];
        for (const l of coreLayers) {
          ctx.strokeStyle = l.color;
          ctx.lineWidth = Math.max(1, l.w);
          ctx.beginPath();
          ctx.moveTo(muzzle.x, muzzle.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();
        }

        // Dual spiraling energy helices wrapping around the beam barrel
        const helixSteps = 34;
        for (let hIdx = 0; hIdx < 2; hIdx++) {
          const phaseOff = hIdx * Math.PI;
          ctx.strokeStyle = hIdx === 0
            ? `rgba(254, 240, 138, ${0.88 * beamAlpha})`
            : `rgba(251, 146, 60, ${0.82 * beamAlpha})`;
          ctx.lineWidth = Math.max(1.5, 5.2 * widthFactor);
          ctx.beginPath();
          for (let i = 0; i <= helixSteps; i++) {
            const t = i / helixSteps;
            const along = t * currLen;
            const envelope = 0.72 + 0.38 * Math.sin(t * Math.PI);
            const osc = Math.sin(t * 18 - elapsed * 0.032 + phaseOff) * 44 * widthFactor * envelope;
            const hx = muzzle.x + ux * along + px * osc;
            const hy = muzzle.y + uy * along + py * osc;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.stroke();
        }

        // Blinding muzzle flash sphere
        const mFlare = 148 * widthFactor;
        ctx.globalAlpha = 0.92 * beamAlpha;
        ctx.drawImage(singularityGlow, muzzle.x - mFlare * 0.5, muzzle.y - mFlare * 0.5, mFlare, mFlare);
        ctx.restore();
      }

      // Render traveling elliptical shock rings along the beam
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const sr = shockRings[i];
        const age = elapsed - sr.bornAt;
        if (age >= sr.maxLife) {
          shockRings.splice(i, 1);
          continue;
        }
        const p = age / sr.maxLife;
        const alongT = sr.t + p * 0.72;
        const rx = muzzle.x + (impactCenter.x - muzzle.x) * Math.min(1.06, alongT);
        const ry = muzzle.y + (impactCenter.y - muzzle.y) * Math.min(1.06, alongT);
        const rad = sr.baseRadius + (sr.expandTo - sr.baseRadius) * easeOutCubic(p);
        const alpha = (1 - p) * 0.92;

        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(aimAngle);
        ctx.scale(sr.aspect, 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.drawImage(shockRingSprite, -rad, -rad, rad * 2, rad * 2);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 3: Target Impact Dome Explosion, Shock Cones & Climax (360-1150ms)
      // -------------------------------------------------------------------
      if (elapsed >= 360) {
        if (!climaxSpawned) {
          climaxSpawned = true;
          spawnImpactClimax();
        }

        // Persistent scorch crater ring under target (source-over)
        if (elapsed < 1380) {
          const sP = clamp01((elapsed - 360) / 140);
          const sFade = elapsed > 920 ? clamp01(1 - (elapsed - 920) / 460) : 1;
          const scorchSz = 160 + easeOutCubic(sP) * 145;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.74 * sFade;
          ctx.drawImage(
            scorchRing,
            impactCenter.x - scorchSz * 0.5,
            impactCenter.y - scorchSz * 0.5,
            scorchSz,
            scorchSz
          );
          ctx.restore();
        }

        // Massive dome explosion climax (~360 - 780ms main roar, fading to 980ms)
        if (elapsed < 980) {
          const boomP = clamp01((elapsed - 360) / 420);
          const fadeOut = elapsed > 680 ? clamp01(1 - (elapsed - 680) / 300) : 1;
          const domeR = 54 + easeOutQuart(boomP) * 190;

          // Shock cones ripping past the target along the beam direction
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          for (let cIdx = 0; cIdx < 2; cIdx++) {
            const cp = clamp01((elapsed - (360 + cIdx * 75)) / 360);
            if (cp <= 0 || cp >= 1) continue;
            const coneLen = 110 + cp * 180;
            const coneSpread = 62 + cp * 110;
            const coneAlpha = (1 - cp) * 0.62;
            ctx.strokeStyle = `rgba(234, 88, 12, ${coneAlpha})`;
            ctx.lineWidth = (1 - cp) * 10 + 2;
            ctx.beginPath();
            ctx.moveTo(impactCenter.x + ux * coneLen * 0.65, impactCenter.y + uy * coneLen * 0.65);
            ctx.lineTo(impactCenter.x - ux * coneLen * 0.28 + px * coneSpread, impactCenter.y - uy * coneLen * 0.28 + py * coneSpread);
            ctx.moveTo(impactCenter.x + ux * coneLen * 0.65, impactCenter.y + uy * coneLen * 0.65);
            ctx.lineTo(impactCenter.x - ux * coneLen * 0.28 - px * coneSpread, impactCenter.y - uy * coneLen * 0.28 - py * coneSpread);
            ctx.stroke();
          }

          // Deep crimson-orange dome shell (source-over for crisp light UI pop)
          ctx.globalAlpha = 0.88 * fadeOut;
          ctx.drawImage(
            plasmaOuter,
            impactCenter.x - domeR * 1.12,
            impactCenter.y - domeR * 1.12,
            domeR * 2.24,
            domeR * 2.24
          );

          // Expanding shockwave ring outline
          const ringR = 32 + easeOutCubic(boomP) * 245;
          ctx.strokeStyle = `rgba(249, 115, 22, ${0.72 * fadeOut})`;
          ctx.lineWidth = Math.max(1.5, 11 * (1 - boomP));
          ctx.beginPath();
          ctx.arc(impactCenter.x, impactCenter.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Additive blinding white-gold explosion heart & shock ring sprite
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.94 * fadeOut;
          ctx.drawImage(
            shockRingSprite,
            impactCenter.x - ringR * 0.94,
            impactCenter.y - ringR * 0.94,
            ringR * 1.88,
            ringR * 1.88
          );
          const heartR = domeR * (0.9 + Math.sin(elapsed * 0.08) * 0.08);
          ctx.globalAlpha = 0.98 * fadeOut;
          ctx.drawImage(
            singularityGlow,
            impactCenter.x - heartR,
            impactCenter.y - heartR,
            heartR * 2,
            heartR * 2
          );

          // Subtle ambient impact glint on neighboring cards
          for (const eh of extraHits) {
            const gSz = 62 + boomP * 54;
            ctx.globalAlpha = 0.24 * fadeOut;
            ctx.drawImage(singularityGlow, eh.x - gSz * 0.5, eh.y - gSz * 0.5, gSz, gSz);
          }
          ctx.restore();
        }
      }

      // Brief impact flash strobe at exact detonation moment (360 - 465ms)
      if (elapsed >= 360 && elapsed < 465) {
        const flashA = Math.pow(1 - (elapsed - 360) / 105, 1.8) * 0.42;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 244, 214, ${flashA})`;
        ctx.fillRect(-30, -30, w + 60, h + 60);
        ctx.restore();
      }

      // Recoil smoke venting from caster after firing (820ms+)
      if (elapsed >= 820 && !recoilSmokeSpawned) {
        recoilSmokeSpawned = true;
        spawnRecoilSmoke();
      }

      // -------------------------------------------------------------------
      // Stateful Physics Particles: Debris, Smoke (source-over), Embers & Sparks (lighter)
      // -------------------------------------------------------------------
      if (debris.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.life += dt;
          if (d.life >= d.maxLife) {
            debris.splice(i, 1);
            continue;
          }
          d.vy += 0.34 * step; // gravity
          d.vx *= 0.97;
          d.x += d.vx * step;
          d.y += d.vy * step;
          d.rotation += d.rotSpeed * step;
          const a = clamp01(1 - d.life / d.maxLife);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rotation);
          ctx.globalAlpha = a;
          ctx.fillStyle = d.color;
          ctx.fillRect(-d.size * 0.5, -d.size * 0.35, d.size, d.size * 0.7);
          ctx.restore();
        }
        ctx.restore();
      }

      if (smokes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = smokes.length - 1; i >= 0; i--) {
          const sm = smokes[i];
          sm.life += dt;
          if (sm.life >= sm.maxLife) {
            smokes.splice(i, 1);
            continue;
          }
          sm.x += sm.vx * step;
          sm.y += sm.vy * step;
          sm.vx *= 0.96;
          sm.vy *= 0.96;
          sm.rotation += sm.rotSpeed * step;
          const p = sm.life / sm.maxLife;
          const a = Math.sin(p * Math.PI) * sm.alpha;
          const sz = sm.size * (0.8 + p * 0.95);
          ctx.save();
          ctx.translate(sm.x, sm.y);
          ctx.rotate(sm.rotation);
          ctx.globalAlpha = Math.max(0, a);
          ctx.drawImage(smokeSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      if (embers.length > 0 || sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = embers.length - 1; i >= 0; i--) {
          const e = embers[i];
          e.life += dt;
          if (e.life >= e.maxLife) {
            embers.splice(i, 1);
            continue;
          }
          e.trail.push({ x: e.x, y: e.y });
          if (e.trail.length > 6) e.trail.shift();

          e.vy -= e.buoyancy * step;
          e.vx += Math.sin(e.life * e.swirlFreq + e.swirlPhase) * 0.08 * step;
          e.vx *= e.drag;
          e.vy *= e.drag;
          e.x += e.vx * step;
          e.y += e.vy * step;

          const a = clamp01(1 - e.life / e.maxLife);
          if (e.trail.length >= 2) {
            ctx.strokeStyle = e.crimson
              ? `rgba(249, 115, 22, ${a * 0.85})`
              : `rgba(253, 224, 71, ${a * 0.9})`;
            ctx.lineWidth = Math.max(0.7, 2.2 * a);
            ctx.beginPath();
            ctx.moveTo(e.trail[0].x, e.trail[0].y);
            for (let j = 1; j < e.trail.length; j++) {
              ctx.lineTo(e.trail[j].x, e.trail[j].y);
            }
            ctx.lineTo(e.x, e.y);
            ctx.stroke();
          }

          const spr = e.crimson ? plasmaOuter : singularityGlow;
          const sz = e.size * (0.45 + 0.55 * a);
          ctx.globalAlpha = a;
          ctx.drawImage(spr, e.x - sz * 0.5, e.y - sz * 0.5, sz, sz);
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * step;
          sp.y += sp.vy * step;
          sp.vx *= 0.95;
          sp.vy *= 0.95;
          sp.rotation += sp.rotSpeed * step;

          const p = sp.life / sp.maxLife;
          const twinkle = 0.58 + 0.42 * Math.sin(elapsed * 0.028 + sp.phase);
          const a = Math.sin(p * Math.PI) * twinkle;
          const sz = sp.size * (0.7 + 0.4 * twinkle);
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rotation);
          ctx.globalAlpha = Math.max(0, a);
          ctx.drawImage(sparkStar, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore(); // undo camera shake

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

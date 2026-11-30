import React, { useEffect, useRef } from 'react';
import { RectBox } from './PikachuThunderboltCanvas';

interface SquirtleHydroPumpCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

interface Point {
  x: number;
  y: number;
}

interface SpiralInwardDroplet {
  baseAngle: number;
  startDist: number;
  spinSpeed: number;
  pullSpeed: number;
  size: number;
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

interface GeyserArc {
  anchor: Point;
  angle: number;
  length: number;
  curl: number;
  width: number;
  delay: number;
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
  trail: Point[];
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

// ---------------------------------------------------------------------------
// Offscreen Sprite Pre-renderers (Zero-dependency, zero shadowBlur)
// ---------------------------------------------------------------------------
function createHydroGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.24, 'rgba(186, 230, 253, 0.85)');
  grad.addColorStop(0.52, 'rgba(56, 189, 248, 0.5)');
  grad.addColorStop(0.8, 'rgba(2, 132, 199, 0.16)');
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
  const cy = size * 0.56;
  const rx = size * 0.28;

  // Subtle azure halo around droplet
  const haloR = Math.max(1, size * 0.48);
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
  halo.addColorStop(0, 'rgba(125, 211, 252, 0.45)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Teardrop / orb silhouette pointing right (+X) for velocity rotation
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.35, cy);
  ctx.quadraticCurveTo(cx - rx * 0.3, cy - rx * 1.05, cx + rx * 0.45, cy - rx * 0.92);
  ctx.arc(cx + rx * 0.35, cy, rx * 0.92, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.quadraticCurveTo(cx - rx * 0.3, cy + rx * 1.05, cx - rx * 1.35, cy);
  ctx.closePath();

  const bodyGrad = ctx.createRadialGradient(
    cx + rx * 0.25,
    cy - rx * 0.25,
    1,
    cx,
    cy,
    Math.max(1, rx * 1.3)
  );
  bodyGrad.addColorStop(0, '#7DD3FC');
  bodyGrad.addColorStop(0.52, '#0EA5E9');
  bodyGrad.addColorStop(1, '#0369A1');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Sharp #FFFFFF specular crescent
  ctx.beginPath();
  ctx.ellipse(
    cx + rx * 0.38,
    cy - rx * 0.36,
    rx * 0.42,
    rx * 0.18,
    -Math.PI * 0.22,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Crisp bright rim dot
  ctx.beginPath();
  ctx.arc(cx + rx * 0.85, cy + rx * 0.12, Math.max(0.8, size * 0.045), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.fill();

  return c;
}

function createSplashPlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const lobes = [
    { dx: 0, dy: 0, r: size * 0.44 },
    { dx: -size * 0.14, dy: -size * 0.08, r: size * 0.3 },
    { dx: size * 0.15, dy: -size * 0.06, r: size * 0.28 },
    { dx: -size * 0.08, dy: size * 0.14, r: size * 0.26 },
    { dx: size * 0.11, dy: size * 0.12, r: size * 0.27 },
  ];

  for (const lobe of lobes) {
    const r = Math.max(1, lobe.r);
    const lx = cx + lobe.dx;
    const ly = cy + lobe.dy;
    const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.5)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createWaterGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size / 2;
  const cy = size / 2;
  const r = Math.max(1, cx);

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  halo.addColorStop(0.3, 'rgba(125, 211, 252, 0.62)');
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.085;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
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
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(240, 249, 255, 0.48)');
  grad.addColorStop(0.52, 'rgba(186, 230, 253, 0.24)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Hydrodynamic Beam & Shockwave Helpers
// ---------------------------------------------------------------------------
function drawHydroTurbulentRibbon(
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  ux: number,
  uy: number,
  px: number,
  py: number,
  tipT: number,
  baseRadius: number,
  waveAmp: number,
  elapsed: number,
  fillStyle: string
) {
  if (tipT <= 0.01 || baseRadius <= 0.2) return;
  const steps = 28;
  const upper: Point[] = [];
  const lower: Point[] = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = u * tipT;
    const bx = start.x + (end.x - start.x) * t;
    const by = start.y + (end.y - start.y) * t;

    // Taper slightly near muzzle (u=0) and flare wide on impact (u=1)
    const taper = 0.68 + 0.56 * Math.pow(u, 1.35);
    const wave1 = Math.sin(t * 24 - elapsed * 0.055) * waveAmp;
    const wave2 = Math.cos(t * 41 - elapsed * 0.085 + 1.2) * (waveAmp * 0.45);
    const waveOpp = Math.sin(t * 27 - elapsed * 0.06 + 2.4) * waveAmp;

    const rTop = Math.max(1, baseRadius * taper + wave1 + wave2);
    const rBot = Math.max(1, baseRadius * taper + waveOpp - wave2 * 0.7);

    upper.push({ x: bx + px * rTop, y: by + py * rTop });
    lower.push({ x: bx - px * rBot, y: by - py * rBot });
  }

  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(upper[0].x, upper[0].y);
  for (let i = 1; i < upper.length; i++) {
    ctx.lineTo(upper[i].x, upper[i].y);
  }
  // Rounded hydraulic cap at beam tip
  const tipX = start.x + (end.x - start.x) * tipT + ux * (baseRadius * 0.45);
  const tipY = start.y + (end.y - start.y) * tipT + uy * (baseRadius * 0.45);
  ctx.quadraticCurveTo(tipX, tipY, lower[lower.length - 1].x, lower[lower.length - 1].y);

  for (let i = lower.length - 2; i >= 0; i--) {
    ctx.lineTo(lower[i].x, lower[i].y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawJaggedHydraulicShockwave(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number,
  outerColor: string,
  coreColor: string
) {
  if (radius <= 2 || alpha <= 0.01) return;
  const segments = 36;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const jitter =
      i === segments
        ? 0
        : Math.sin(i * 6.4 + radius * 0.14) * 5.2 + Math.cos(i * 11.2 - radius * 0.1) * 2.4;
    const r = Math.max(2, radius + jitter);
    const x = center.x + Math.cos(a) * r;
    const y = center.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.strokeStyle = outerColor;
  ctx.globalAlpha = alpha * 0.68;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  ctx.strokeStyle = coreColor;
  ctx.globalAlpha = alpha * 0.92;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export const SquirtleHydroPumpCanvas: React.FC<SquirtleHydroPumpCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1520,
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
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-render offscreen sprites
    const hydroGlowSprite = createHydroGlowSprite(56);
    const dropletSprite = createDropletSprite(28);
    const splashPlumeSprite = createSplashPlumeSprite(64);
    const waterGlintSprite = createWaterGlintSprite(32);
    const seaMistSprite = createSeaMistSprite(56);

    // Trajectory vectors from origin toward target
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.45,
    };
    const dirX = targetCenter.x - origin.x;
    const dirY = targetCenter.y - origin.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;
    const px = -uy;
    const py = ux;
    const beamAngle = Math.atan2(uy, ux);

    const muzzlePt: Point = {
      x: origin.x + ux * 20,
      y: origin.y + uy * 20,
    };

    const anchors: Point[] =
      cardRects.length > 0
        ? cardRects.slice(0, 6).map((r) => ({
            x: r.x + r.width * (0.28 + Math.random() * 0.44),
            y: r.y + r.height * (0.28 + Math.random() * 0.44),
          }))
        : [targetCenter];

    const primaryImpact = anchors[0];
    const impactDX = primaryImpact.x - muzzlePt.x;
    const impactDY = primaryImpact.y - muzzlePt.y;
    const impactDist = Math.hypot(impactDX, impactDY) || 1;
    const beamUX = impactDX / impactDist;
    const beamUY = impactDY / impactDist;
    const beamPX = -beamUY;
    const beamPY = beamUX;
    const mainBeamAngle = Math.atan2(beamUY, beamUX);

    // Phase 1: 24 inward spiraling water droplets
    const chargeDroplets: SpiralInwardDroplet[] = Array.from({ length: 24 }, (_, i) => ({
      baseAngle: (i / 24) * Math.PI * 2 + Math.random() * 0.25,
      startDist: 44 + Math.random() * 52,
      spinSpeed: 3.4 + Math.random() * 2.2,
      pullSpeed: 0.82 + Math.random() * 0.35,
      size: 10 + Math.random() * 10,
    }));

    // Phase 3: Radial splash geyser arcs pre-seeded at anchors
    const geyserArcs: GeyserArc[] = [];
    for (let i = 0; i < 12; i++) {
      const anchor = i < 7 ? primaryImpact : anchors[i % anchors.length];
      geyserArcs.push({
        anchor,
        angle: (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.4,
        length: 48 + Math.random() * 68,
        curl: (Math.random() > 0.5 ? 1 : -1) * (18 + Math.random() * 22),
        width: 3.5 + Math.random() * 3.5,
        delay: (i % 3) * 28,
      });
    }

    const plumes: SplashPlume[] = [];
    const droplets: BallisticDroplet[] = [];
    const glints: WaterGlint[] = [];
    const mists: SeaMistPuff[] = [];

    let impactWaveSpawned = false;
    let secondarySpraySpawned = false;
    let mistSpawned = false;

    const spawnPlumes = (count: number) => {
      for (let i = 0; i < count; i++) {
        const anchor = i < Math.ceil(count * 0.5) ? primaryImpact : anchors[i % anchors.length];
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 3.6;
        plumes.push({
          x: anchor.x + (Math.random() - 0.5) * 24,
          y: anchor.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          life: 0,
          maxLife: 320 + Math.random() * 240,
          size: 38 + Math.random() * 44,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.05,
          alpha: 0.72 + Math.random() * 0.22,
        });
      }
    };

    const spawnDropletWave = (dropletCount: number, glintCount: number) => {
      for (let i = 0; i < dropletCount; i++) {
        const useBeam = i % 6 === 0;
        const beamT = 0.25 + Math.random() * 0.7;
        const anchor = useBeam
          ? {
              x: muzzlePt.x + impactDX * beamT,
              y: muzzlePt.y + impactDY * beamT,
            }
          : anchors[i % anchors.length];

        // Spray mostly outward and slightly upward for crisp ballistic water arcs
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.4 + Math.random() * 6.8;
        droplets.push({
          x: anchor.x + (Math.random() - 0.5) * 24,
          y: anchor.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd + beamUX * 1.1,
          vy: Math.sin(ang) * spd - 1.7,
          life: 0,
          maxLife: 480 + Math.random() * 480,
          size: 11 + Math.random() * 12,
          gravity: 0.14 + Math.random() * 0.08,
          trail: [],
        });
      }

      for (let i = 0; i < glintCount; i++) {
        const useBeam = i % 4 === 0;
        const beamT = 0.22 + Math.random() * 0.74;
        const anchor = useBeam
          ? {
              x: muzzlePt.x + impactDX * beamT,
              y: muzzlePt.y + impactDY * beamT,
            }
          : anchors[i % anchors.length];

        const ang = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 2.4;
        glints.push({
          x: anchor.x + (Math.random() - 0.5) * 64,
          y: anchor.y + (Math.random() - 0.5) * 42,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.45,
          life: 0,
          maxLife: 520 + Math.random() * 520,
          size: 12 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.08,
        });
      }
    };

    const spawnSeaMist = () => {
      for (let i = 0; i < 18; i++) {
        const anchor = anchors[i % anchors.length];
        mists.push({
          x: anchor.x + (Math.random() - 0.5) * 68,
          y: anchor.y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -0.55 - Math.random() * 0.85,
          life: 0,
          maxLife: 480 + Math.random() * 260,
          size: 30 + Math.random() * 28,
          alpha: 0.34 + Math.random() * 0.22,
        });
      }
    };

    const startTs = performance.now();
    let prevTs = startTs;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTs);
      const dt = Math.min(34, Math.max(1, now - prevTs));
      prevTs = now;

      ctx.clearRect(0, 0, w, h);

      // ---------------------------------------------------------------------
      // Phase 1: Hydro Pressure Compression (0 - 220ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 240) {
        const p = Math.min(1, elapsed / 220);
        const fadeOut = elapsed > 210 ? Math.max(0, 1 - (elapsed - 210) / 30) : 1;

        // 2 contracting pressure-aim rings locked toward target
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const rp = Math.max(0, Math.min(1, p * 1.15 - rIdx * 0.22));
          const ringRx = Math.max(4, (44 - rp * 32) * (1 - rIdx * 0.15));
          const ringRy = ringRx * 0.42;
          const offset = (1 - rp) * (14 + rIdx * 10);
          const rxCenter = muzzlePt.x + ux * offset;
          const ryCenter = muzzlePt.y + uy * offset;

          ctx.save();
          ctx.translate(rxCenter, ryCenter);
          ctx.rotate(beamAngle + Math.PI / 2);
          ctx.globalAlpha = Math.sin(rp * Math.PI) * 0.85 * fadeOut;
          ctx.strokeStyle = rIdx === 0 ? '#7DD3FC' : '#E0F2FE';
          ctx.lineWidth = 2.4 - rIdx * 0.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, ringRx, ringRy, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Pulsing bright white-cyan nozzle flare at origin / muzzlePt
        const pulse = 1 + 0.22 * Math.sin(elapsed * 0.065);
        const flareSize = (24 + p * 34) * pulse;
        ctx.globalAlpha = (0.6 + 0.4 * p) * fadeOut;
        ctx.drawImage(
          hydroGlowSprite,
          muzzlePt.x - flareSize * 0.5,
          muzzlePt.y - flareSize * 0.5,
          flareSize,
          flareSize
        );
        ctx.drawImage(
          hydroGlowSprite,
          origin.x - flareSize * 0.35,
          origin.y - flareSize * 0.35,
          flareSize * 0.7,
          flareSize * 0.7
        );

        // 24 inward spiraling water droplets
        for (const d of chargeDroplets) {
          const dp = Math.min(1, p * d.pullSpeed);
          const dist = Math.max(0, d.startDist * (1 - dp));
          const ang = d.baseAngle + dp * d.spinSpeed;
          const dx = muzzlePt.x + Math.cos(ang) * dist;
          const dy = muzzlePt.y + Math.sin(ang) * dist;
          const rot = Math.atan2(muzzlePt.y - dy, muzzlePt.x - dx);
          const sz = d.size * (0.65 + 0.35 * (1 - dp));

          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(rot);
          ctx.globalAlpha = (0.55 + 0.45 * dp) * fadeOut;
          ctx.drawImage(dropletSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 2: Spiral High-Pressure Hydro Cannon (180 - 940ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 180 && elapsed <= 940) {
        const extendP = Math.min(1, (elapsed - 180) / 105);
        const fadeOut = elapsed > 760 ? Math.max(0, 1 - (elapsed - 760) / 180) : 1;
        const beamPulse = 0.92 + 0.08 * Math.sin(elapsed * 0.08);
        const beamAlpha = Math.min(1, (elapsed - 180) / 40) * fadeOut;

        // 1. Multi-pass pressurized turbulent main water column
        ctx.save();
        ctx.globalAlpha = beamAlpha;
        drawHydroTurbulentRibbon(
          ctx,
          muzzlePt,
          primaryImpact,
          beamUX,
          beamUY,
          beamPX,
          beamPY,
          extendP,
          19 * beamPulse,
          4.8,
          elapsed,
          'rgba(3, 105, 161, 0.82)' // #0369A1 deep outer turbulence (~38px width)
        );
        drawHydroTurbulentRibbon(
          ctx,
          muzzlePt,
          primaryImpact,
          beamUX,
          beamUY,
          beamPX,
          beamPY,
          extendP,
          13 * beamPulse,
          3.4,
          elapsed + 40,
          'rgba(14, 165, 233, 0.9)' // #0EA5E9 vivid surf body (~26px width)
        );

        ctx.globalCompositeOperation = 'lighter';
        drawHydroTurbulentRibbon(
          ctx,
          muzzlePt,
          primaryImpact,
          beamUX,
          beamUY,
          beamPX,
          beamPY,
          extendP,
          7 * beamPulse,
          2.0,
          elapsed + 95,
          'rgba(125, 211, 252, 0.88)' // #7DD3FC inner pressurized stream (~14px)
        );
        drawHydroTurbulentRibbon(
          ctx,
          muzzlePt,
          primaryImpact,
          beamUX,
          beamUY,
          beamPX,
          beamPY,
          extendP,
          3.1 * beamPulse,
          0.9,
          elapsed + 140,
          'rgba(255, 255, 255, 0.96)' // #FFFFFF supersonic core (~6px)
        );

        // 2. 2 Rapidly Twisting Helix Spiral Water Ribbons
        const helixSteps = 44;
        for (let hIdx = 0; hIdx < 2; hIdx++) {
          const phaseOffset = hIdx * Math.PI;
          ctx.lineCap = 'round';
          for (let s = 0; s < helixSteps; s++) {
            const t0 = (s / helixSteps) * extendP;
            const t1 = ((s + 1) / helixSteps) * extendP;
            const tm = (t0 + t1) * 0.5;

            const amp0 = 14 + t0 * 14;
            const amp1 = 14 + t1 * 14;
            const phi0 = t0 * Math.PI * 5.5 - elapsed * 0.045 + phaseOffset;
            const phi1 = t1 * Math.PI * 5.5 - elapsed * 0.045 + phaseOffset;
            const depth = Math.cos((phi0 + phi1) * 0.5);

            const x0 = muzzlePt.x + impactDX * t0 + beamPX * Math.sin(phi0) * amp0;
            const y0 = muzzlePt.y + impactDY * t0 + beamPY * Math.sin(phi0) * amp0;
            const x1 = muzzlePt.x + impactDX * t1 + beamPX * Math.sin(phi1) * amp1;
            const y1 = muzzlePt.y + impactDY * t1 + beamPY * Math.sin(phi1) * amp1;

            const isFront = depth >= 0;
            ctx.strokeStyle = isFront
              ? 'rgba(224, 242, 254, 0.92)'
              : 'rgba(56, 189, 248, 0.45)';
            ctx.lineWidth = (isFront ? 5.2 : 3.0) * beamAlpha;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
        }

        // 3. 4 Traveling Conical Pressure Rings (Mach Rings) sliding along beam
        for (let m = 0; m < 4; m++) {
          const cycle = ((elapsed - 180) * 0.0029 + m * 0.25) % 1;
          if (cycle > extendP) continue;
          const cx = muzzlePt.x + impactDX * cycle;
          const cy = muzzlePt.y + impactDY * cycle;
          const rx = 20 + cycle * 24;
          const ry = rx * 0.36;
          const ringAlpha = Math.sin(cycle * Math.PI) * 0.9 * beamAlpha;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(mainBeamAngle + Math.PI / 2);

          // Outer azure Mach halo
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.globalAlpha = ringAlpha;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Crisp white pressure shock crest
          ctx.strokeStyle = '#FFFFFF';
          ctx.globalAlpha = ringAlpha * 0.95;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 4. Secondary split jets splashing off primaryImpact onto every card anchor
        if (elapsed >= 270 && anchors.length > 1) {
          const splitP = Math.min(1, (elapsed - 270) / 85);
          for (let aIdx = 1; aIdx < anchors.length; aIdx++) {
            const dst = anchors[aIdx];
            const sdx = dst.x - primaryImpact.x;
            const sdy = dst.y - primaryImpact.y;
            const sLen = Math.hypot(sdx, sdy) || 1;
            const sux = sdx / sLen;
            const suy = sdy / sLen;
            const spx = -suy;
            const spy = sux;

            drawHydroTurbulentRibbon(
              ctx,
              primaryImpact,
              dst,
              sux,
              suy,
              spx,
              spy,
              splitP,
              7.5,
              2.1,
              elapsed + aIdx * 35,
              'rgba(14, 165, 233, 0.72)'
            );
            drawHydroTurbulentRibbon(
              ctx,
              primaryImpact,
              dst,
              sux,
              suy,
              spx,
              spy,
              splitP,
              2.8,
              0.9,
              elapsed + aIdx * 35,
              'rgba(224, 242, 254, 0.9)'
            );

            if (splitP > 0.75) {
              const hitSz = 36 + 10 * Math.sin(elapsed * 0.05 + aIdx);
              ctx.globalAlpha = beamAlpha * 0.85;
              ctx.drawImage(hydroGlowSprite, dst.x - hitSz * 0.5, dst.y - hitSz * 0.5, hitSz, hitSz);
            }
          }
        }

        // Sustained muzzle glow while cannon fires
        ctx.globalAlpha = beamAlpha * 0.92;
        ctx.drawImage(hydroGlowSprite, muzzlePt.x - 26, muzzlePt.y - 26, 52, 52);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Explosive Hydro Blast (280 - 820ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 280 && !impactWaveSpawned) {
        impactWaveSpawned = true;
        spawnPlumes(16);
        spawnDropletWave(48, 18);
      }
      if (elapsed >= 500 && !secondarySpraySpawned) {
        secondarySpraySpawned = true;
        spawnPlumes(10);
        spawnDropletWave(28, 10);
      }

      if (elapsed >= 280 && elapsed <= 820) {
        // Cool azure stage ambient flash (0.16 peak alpha, 280 - 520ms)
        if (elapsed <= 520) {
          const ambP = (elapsed - 280) / 240;
          const ambAlpha = Math.sin(ambP * Math.PI) * 0.16;
          const ambR = Math.max(120, Math.max(target.width, target.height) * 0.75);
          const ambGrad = ctx.createRadialGradient(
            targetCenter.x,
            targetCenter.y,
            0,
            targetCenter.x,
            targetCenter.y,
            ambR
          );
          ambGrad.addColorStop(0, `rgba(186, 230, 253, ${ambAlpha})`);
          ambGrad.addColorStop(0.5, `rgba(56, 189, 248, ${ambAlpha * 0.65})`);
          ambGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = ambGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Core impact flash at primaryImpact & card anchors (280 - 490ms)
        if (elapsed <= 490) {
          const flashP = (elapsed - 280) / 210;
          const flashAlpha = Math.sin(flashP * Math.PI);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = flashAlpha * 0.92;
          const r = Math.max(14, 118 * (0.45 + flashP * 0.78));
          ctx.drawImage(hydroGlowSprite, primaryImpact.x - r, primaryImpact.y - r, r * 2, r * 2);
          for (let i = 1; i < anchors.length; i++) {
            const ar = r * 0.56;
            ctx.drawImage(hydroGlowSprite, anchors[i].x - ar, anchors[i].y - ar, ar * 2, ar * 2);
          }
          ctx.restore();
        }

        // Radial splash geyser arcs erupting from impact anchors
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const arc of geyserArcs) {
          const localElapsed = elapsed - 280 - arc.delay;
          if (localElapsed <= 0 || localElapsed > 420) continue;
          const ap = localElapsed / 420;
          const arcAlpha = Math.sin(ap * Math.PI) * 0.85;
          const reach = arc.length * (0.25 + 0.85 * ap);
          const endX = arc.anchor.x + Math.cos(arc.angle) * reach;
          const endY = arc.anchor.y + Math.sin(arc.angle) * reach + ap * ap * 24;
          const ctrlX =
            arc.anchor.x +
            Math.cos(arc.angle) * (reach * 0.55) -
            Math.sin(arc.angle) * arc.curl;
          const ctrlY =
            arc.anchor.y +
            Math.sin(arc.angle) * (reach * 0.55) +
            Math.cos(arc.angle) * arc.curl -
            10;

          ctx.globalAlpha = arcAlpha;
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = arc.width * (1 - ap * 0.45);
          ctx.beginPath();
          ctx.moveTo(arc.anchor.x, arc.anchor.y);
          ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(0.8, arc.width * 0.35 * (1 - ap * 0.45));
          ctx.stroke();
        }
        ctx.restore();

        // 2 expanding jagged hydraulic shockwave rings
        if (elapsed >= 280 && elapsed <= 620) {
          const p1 = (elapsed - 280) / 340;
          drawJaggedHydraulicShockwave(
            ctx,
            primaryImpact,
            18 + p1 * 150,
            (1 - p1) * 0.88,
            'rgba(56, 189, 248, 0.9)',
            '#FFFFFF'
          );
        }
        if (elapsed >= 360 && elapsed <= 720) {
          const p2 = (elapsed - 360) / 360;
          drawJaggedHydraulicShockwave(
            ctx,
            primaryImpact,
            14 + p2 * 145,
            (1 - p2) * 0.74,
            'rgba(14, 165, 233, 0.85)',
            '#E0F2FE'
          );
        }
      }

      // Billowing white-cyan splash explosion plumes
      if (plumes.length > 0) {
        ctx.save();
        for (let i = plumes.length - 1; i >= 0; i--) {
          const pl = plumes[i];
          pl.life += dt;
          if (pl.life >= pl.maxLife) {
            plumes.splice(i, 1);
            continue;
          }
          pl.vx *= 0.955;
          pl.vy = pl.vy * 0.955 + 0.03 * (dt / 16);
          pl.x += pl.vx * (dt / 16);
          pl.y += pl.vy * (dt / 16);
          pl.rot += pl.rotSpeed * (dt / 16);

          const lp = pl.life / pl.maxLife;
          const alpha = Math.sin(lp * Math.PI) * pl.alpha;
          const sz = pl.size * (0.65 + lp * 0.75);

          ctx.save();
          ctx.translate(pl.x, pl.y);
          ctx.rotate(pl.rot);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(splashPlumeSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 4: Ballistic Spray Storm & Mist (300 - 1520ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 780 && !mistSpawned) {
        mistSpawned = true;
        spawnSeaMist();
      }

      // 76 ballistic water droplets with 5-frame curved spray trails
      if (droplets.length > 0) {
        ctx.save();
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

          d.vy += d.gravity * (dt / 16);
          d.vx *= 0.985;
          d.vy *= 0.985;
          d.x += d.vx * (dt / 16);
          d.y += d.vy * (dt / 16);

          const alpha = 1 - d.life / d.maxLife;
          if (d.trail.length >= 2) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(186, 230, 253, ${alpha * 0.78})`;
            ctx.lineWidth = Math.max(0.7, 1.8 * alpha);
            ctx.beginPath();
            ctx.moveTo(d.trail[0].x, d.trail[0].y);
            for (let j = 1; j < d.trail.length; j++) {
              ctx.lineTo(d.trail[j].x, d.trail[j].y);
            }
            ctx.lineTo(d.x, d.y);
            ctx.stroke();
            ctx.restore();
          }

          const velAngle = Math.atan2(d.vy, d.vx);
          const sz = d.size * (0.62 + 0.38 * alpha);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(velAngle);
          ctx.globalAlpha = alpha * 0.95;
          ctx.drawImage(dropletSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // 28 twinkling 4-point water glints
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
          g.x += g.vx * (dt / 16);
          g.y += g.vy * (dt / 16);
          g.vx *= 0.97;
          g.vy *= 0.97;

          const lr = g.life / g.maxLife;
          const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.025 + g.phase);
          const alpha = Math.sin(lr * Math.PI) * twinkle;
          const sz = g.size * (0.75 + 0.35 * twinkle);

          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.life * g.rotSpeed);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(waterGlintSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        ctx.restore();
      }

      // 18 rising white-azure spray mist puffs
      if (mists.length > 0) {
        ctx.save();
        for (let i = mists.length - 1; i >= 0; i--) {
          const sm = mists[i];
          sm.life += dt;
          if (sm.life >= sm.maxLife) {
            mists.splice(i, 1);
            continue;
          }
          sm.x += sm.vx * (dt / 16);
          sm.y += sm.vy * (dt / 16);
          const p = sm.life / sm.maxLife;
          const alpha = Math.sin(p * Math.PI) * sm.alpha;
          const sz = sm.size * (0.8 + p * 0.78);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(seaMistSprite, sm.x - sz * 0.5, sm.y - sz * 0.5, sz, sz);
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

import React, { useEffect, useRef } from 'react';
import { RectBox } from './PikachuThunderboltCanvas';

interface TogepiMetronomeCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
  introOnly?: boolean;
}

interface Point {
  x: number;
  y: number;
}

type MiracleTint = 'gold' | 'rose' | 'sky' | 'lavender';

interface MiracleSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swirl: number;
  life: number;
  maxLife: number;
  size: number;
  tint: MiracleTint;
  trail: Point[];
}

interface CharmStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rotSpeed: number;
  isDiamond: boolean;
  tint: MiracleTint;
}

interface MiracleMistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
}

interface ChimeBurst {
  x: number;
  y: number;
  startMs: number;
  tint: 'gold' | 'rose';
}

// ---------------------------------------------------------------------------
// Offscreen Sprite Pre-renderer (Zero-dependency, zero shadowBlur)
// ---------------------------------------------------------------------------
function createFourStopGlowSprite(
  size: number,
  coreColor: string,
  innerColor: string,
  midColor: string,
  outerColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.24, innerColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(0.84, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCharmStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  const r = Math.max(1, cx);

  // Soft pastel halo
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.32, 'rgba(253, 224, 71, 0.58)');
  grad.addColorStop(0.65, 'rgba(251, 113, 133, 0.28)');
  grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Radiant 4-point fairy sparkle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.09;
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

function createPastelMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(255, 241, 245, 0.46)');
  grad.addColorStop(0.45, 'rgba(254, 205, 211, 0.28)');
  grad.addColorStop(0.78, 'rgba(254, 240, 138, 0.12)');
  grad.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Geometry & Easing Helpers
// ---------------------------------------------------------------------------
function easeInOutSine(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/**
 * Computes pendulum angle in degrees relative to straight up (-90deg canvas angle):
 * -55deg (0ms) -> +55deg (95ms) -> -45deg (195ms) -> +35deg (285ms) -> 0deg (340ms)
 */
function getPendulumAngleDeg(elapsed: number): number {
  if (elapsed <= 95) {
    return -55 + 110 * easeInOutSine(elapsed / 95);
  }
  if (elapsed <= 195) {
    return 55 - 100 * easeInOutSine((elapsed - 95) / 100);
  }
  if (elapsed <= 285) {
    return -45 + 80 * easeInOutSine((elapsed - 195) / 90);
  }
  const settleT = Math.min(1, (elapsed - 285) / 55);
  return 35 * (1 - easeInOutSine(settleT));
}

function getPendulumPoint(pivot: Point, radius: number, angleDeg: number): Point {
  // 0deg points straight up (-Math.PI / 2)
  const rad = -Math.PI / 2 + (angleDeg * Math.PI) / 180;
  return {
    x: pivot.x + Math.cos(rad) * radius,
    y: pivot.y + Math.sin(rad) * radius,
  };
}

function drawMiracleRibbon(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  progress: number,
  phaseOffset: number,
  amplitude: number,
  frequency: number,
  outerColor: string,
  coreColor: string,
  outerWidth: number,
  coreWidth: number,
  elapsed: number
) {
  const clampedP = Math.max(0.02, Math.min(1, progress));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const steps = Math.max(14, Math.min(40, Math.floor((dist * clampedP) / 18)));
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * clampedP;
    const envelope = Math.sin(Math.min(1, u / clampedP) * Math.PI);
    const wave =
      Math.sin(u * Math.PI * 2 * frequency - elapsed * 0.024 + phaseOffset) *
      amplitude *
      envelope;
    pts.push({
      x: from.x + dx * u + nx * wave,
      y: from.y + dy * u + ny * wave,
    });
  }

  if (pts.length < 2) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer luminous pastel ribbon
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = outerWidth;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();

  // Crisp inner white-pearl filament
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = coreWidth;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();

  ctx.restore();
}

function drawSacredMandala(
  ctx: CanvasRenderingContext2D,
  center: Point,
  baseRadius: number,
  alpha: number,
  elapsed: number
) {
  if (alpha <= 0.01 || baseRadius <= 2) return;

  const rotCW = elapsed * 0.0022;
  const rotCCW = -elapsed * 0.0031;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(center.x, center.y);

  // 1. Outer rotating golden-white metronome rune ring + 12 celestial ticks
  ctx.save();
  ctx.rotate(rotCW);
  ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([14, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
  ctx.lineWidth = 1.1;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, baseRadius * 0.94, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rIn = baseRadius * (i % 3 === 0 ? 0.86 : 0.9);
    const rOut = baseRadius * (i % 3 === 0 ? 1.07 : 1.03);
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(255, 255, 255, ${alpha * 0.9})`
        : `rgba(251, 113, 133, ${alpha * 0.85})`;
    ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Counter-rotating rose-lavender inner dashed ring + 8-point sacred star
  ctx.save();
  ctx.rotate(rotCCW);
  const innerR = baseRadius * 0.74;

  ctx.strokeStyle = `rgba(251, 113, 133, ${alpha * 0.82})`;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 8-point sacred star (two offset rotated squares)
  const drawSquare = (rad: number, angleOffset: number, stroke: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = angleOffset + (i * Math.PI) / 2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  };

  drawSquare(innerR * 0.96, 0, `rgba(253, 224, 71, ${alpha * 0.86})`, 2.2);
  drawSquare(innerR * 0.96, Math.PI / 4, `rgba(251, 113, 133, ${alpha * 0.82})`, 2.0);
  drawSquare(innerR * 0.96, 0, `rgba(255, 255, 255, ${alpha * 0.88})`, 0.9);
  drawSquare(innerR * 0.96, Math.PI / 4, `rgba(255, 255, 255, ${alpha * 0.82})`, 0.9);

  // Inner sky-blue sacred octagon halo
  ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.68})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawRainbowShockwave(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number
) {
  if (radius <= 2 || alpha <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Outer sky-rose shimmer
  ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.48})`;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius * 1.03, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(251, 113, 133, ${alpha * 0.62})`;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Golden-pearl ring
  ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.78})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius * 0.97, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp white highlight
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius * 0.985, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawDiamondGlint(
  ctx: CanvasRenderingContext2D,
  size: number,
  fillColor: string,
  alpha: number
) {
  const halfH = size * 0.46;
  const halfW = size * 0.24;
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.moveTo(0, -halfH);
  ctx.lineTo(halfW, 0);
  ctx.lineTo(0, halfH);
  ctx.lineTo(-halfW, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -halfH * 0.55);
  ctx.lineTo(halfW * 0.5, 0);
  ctx.lineTo(0, halfH * 0.55);
  ctx.lineTo(-halfW * 0.5, 0);
  ctx.closePath();
  ctx.fill();
}

export const TogepiMetronomeCanvas: React.FC<TogepiMetronomeCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1520,
  introOnly = false,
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

    // Pre-render 5 offscreen sprites once per mount
    const goldPearlGlowSprite = createFourStopGlowSprite(
      48,
      'rgba(255, 255, 255, 0.98)',
      'rgba(254, 240, 138, 0.86)',
      'rgba(250, 204, 21, 0.48)',
      'rgba(245, 158, 11, 0.14)'
    );
    const roseGlowSprite = createFourStopGlowSprite(
      48,
      'rgba(255, 255, 255, 0.96)',
      'rgba(254, 205, 211, 0.84)',
      'rgba(251, 113, 133, 0.48)',
      'rgba(225, 29, 72, 0.14)'
    );
    const skyGlowSprite = createFourStopGlowSprite(
      48,
      'rgba(255, 255, 255, 0.96)',
      'rgba(186, 230, 253, 0.84)',
      'rgba(56, 189, 248, 0.48)',
      'rgba(2, 132, 199, 0.14)'
    );
    const charmStarSprite = createCharmStarSprite(32);
    const pastelMistSprite = createPastelMistSprite(48);

    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.48,
    };

    const anchors: Point[] =
      cardRects.length > 0
        ? cardRects.slice(0, 6).map((r) => ({
            x: r.x + r.width * (0.28 + Math.random() * 0.44),
            y: r.y + r.height * (0.3 + Math.random() * 0.4),
          }))
        : [targetCenter];

    const pendulumPivot: Point = { x: origin.x, y: origin.y - 8 };
    const pendulumRadius = 36;
    const launchOrigin: Point = {
      x: pendulumPivot.x,
      y: pendulumPivot.y - pendulumRadius * 0.72,
    };

    const pendulumTrail: Point[] = [];
    const apexTriggers = [
      { time: 0, fired: false, angle: -55, tint: 'gold' as const },
      { time: 95, fired: false, angle: 55, tint: 'rose' as const },
      { time: 195, fired: false, angle: -45, tint: 'gold' as const },
      { time: 285, fired: false, angle: 35, tint: 'rose' as const },
    ];
    const chimeBursts: ChimeBurst[] = [];

    const sparks: MiracleSpark[] = [];
    const stars: CharmStar[] = [];
    const mists: MiracleMistPuff[] = [];

    let showerWave1 = false;
    let showerWave2 = false;
    let mistSpawned = false;

    const tints: MiracleTint[] = ['gold', 'rose', 'sky', 'lavender'];

    const spawnFairyShower = (sparkCount: number, starCount: number) => {
      for (let i = 0; i < sparkCount; i++) {
        const useBeam = i % 6 === 0;
        const t = 0.25 + Math.random() * 0.7;
        const anchor = useBeam
          ? {
              x: launchOrigin.x + (targetCenter.x - launchOrigin.x) * t,
              y: launchOrigin.y + (targetCenter.y - launchOrigin.y) * t,
            }
          : i % 3 === 0
            ? targetCenter
            : anchors[i % anchors.length];

        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 4.8;
        sparks.push({
          x: anchor.x + (Math.random() - 0.5) * 34,
          y: anchor.y + (Math.random() - 0.5) * 26,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.75,
          swirl: (Math.random() - 0.5) * 0.14,
          life: 0,
          maxLife: 480 + Math.random() * 520,
          size: 10 + Math.random() * 12,
          tint: tints[i % tints.length],
          trail: [],
        });
      }

      for (let i = 0; i < starCount; i++) {
        const anchor = i % 3 === 0 ? targetCenter : anchors[i % anchors.length];
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.65 + Math.random() * 2.4;
        stars.push({
          x: anchor.x + (Math.random() - 0.5) * 86,
          y: anchor.y + (Math.random() - 0.5) * 64,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.5,
          life: 0,
          maxLife: 540 + Math.random() * 520,
          size: 12 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.085,
          isDiamond: i % 3 === 1,
          tint: tints[i % tints.length],
        });
      }
    };

    const spawnMiracleMist = () => {
      for (let i = 0; i < 14; i++) {
        const anchor = i < 4 ? targetCenter : anchors[i % anchors.length];
        mists.push({
          x: anchor.x + (Math.random() - 0.5) * 88,
          y: anchor.y + (Math.random() - 0.5) * 36,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -0.45 - Math.random() * 0.7,
          life: 0,
          maxLife: 420 + Math.random() * 240,
          size: 28 + Math.random() * 24,
          alpha: 0.34 + Math.random() * 0.18,
        });
      }
    };

    const getGlowSprite = (tint: MiracleTint) => {
      if (tint === 'rose' || tint === 'lavender') return roseGlowSprite;
      if (tint === 'sky') return skyGlowSprite;
      return goldPearlGlowSprite;
    };

    const getTrailStroke = (tint: MiracleTint, alpha: number) => {
      switch (tint) {
        case 'rose':
          return `rgba(251, 113, 133, ${alpha * 0.88})`;
        case 'sky':
          return `rgba(56, 189, 248, ${alpha * 0.86})`;
        case 'lavender':
          return `rgba(192, 132, 252, ${alpha * 0.86})`;
        default:
          return `rgba(253, 224, 71, ${alpha * 0.9})`;
      }
    };

    const getDiamondColor = (tint: MiracleTint) => {
      switch (tint) {
        case 'rose':
          return '#FB7185';
        case 'sky':
          return '#38BDF8';
        case 'lavender':
          return '#C084FC';
        default:
          return '#FDE047';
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
      // Phase 1: Rhythmic Finger-Wagging Pendulum Charge (0 - 340ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 370) {
        const phaseAlpha = elapsed > 300 ? Math.max(0, 1 - (elapsed - 300) / 70) : 1;
        const angleDeg = getPendulumAngleDeg(Math.min(340, elapsed));
        const tip = getPendulumPoint(pendulumPivot, pendulumRadius, angleDeg);

        if (elapsed <= 340) {
          pendulumTrail.push(tip);
          if (pendulumTrail.length > 26) pendulumTrail.shift();
        }

        // Trigger chime star bursts at each pendulum apex
        for (const trig of apexTriggers) {
          if (!trig.fired && elapsed >= trig.time) {
            trig.fired = true;
            const apexPt = getPendulumPoint(pendulumPivot, pendulumRadius, trig.angle);
            chimeBursts.push({
              x: apexPt.x,
              y: apexPt.y,
              startMs: elapsed,
              tint: trig.tint,
            });
          }
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Faint rhythmic guide arc behind the wagging finger
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.28 * phaseAlpha})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(
          pendulumPivot.x,
          pendulumPivot.y,
          pendulumRadius,
          -Math.PI / 2 - (55 * Math.PI) / 180,
          -Math.PI / 2 + (55 * Math.PI) / 180
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing pastel-gold & rose-pink swept arc ribbons along trail
        if (pendulumTrail.length >= 2) {
          for (let i = 1; i < pendulumTrail.length; i++) {
            const p0 = pendulumTrail[i - 1];
            const p1 = pendulumTrail[i];
            const frac = i / pendulumTrail.length;
            ctx.strokeStyle =
              i % 2 === 0
                ? `rgba(253, 224, 71, ${frac * 0.78 * phaseAlpha})`
                : `rgba(251, 113, 133, ${frac * 0.72 * phaseAlpha})`;
            ctx.lineWidth = 1.5 + frac * 4.5;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 255, ${frac * 0.85 * phaseAlpha})`;
            ctx.lineWidth = 0.8 + frac * 1.4;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }

        // Luminous metronome finger stem from pivot to tip
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.72 * phaseAlpha})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(pendulumPivot.x, pendulumPivot.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * phaseAlpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pendulumPivot.x, pendulumPivot.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();

        // Bright golden-white metronome spark point & pivot anchor glow
        ctx.globalAlpha = phaseAlpha * 0.92;
        ctx.drawImage(goldPearlGlowSprite, tip.x - 16, tip.y - 16, 32, 32);
        ctx.drawImage(charmStarSprite, tip.x - 12, tip.y - 12, 24, 24);
        ctx.globalAlpha = phaseAlpha * 0.65;
        ctx.drawImage(roseGlowSprite, pendulumPivot.x - 12, pendulumPivot.y - 12, 24, 24);

        // Chime star bursts at pendulum apexes
        for (const burst of chimeBursts) {
          const bElapsed = elapsed - burst.startMs;
          if (bElapsed >= 0 && bElapsed <= 210) {
            const bp = bElapsed / 210;
            const bAlpha = (1 - bp) * phaseAlpha;
            const ringR = Math.max(2, 4 + bp * 20);
            ctx.strokeStyle =
              burst.tint === 'gold'
                ? `rgba(253, 224, 71, ${bAlpha * 0.85})`
                : `rgba(251, 113, 133, ${bAlpha * 0.85})`;
            ctx.lineWidth = 1.8 * (1 - bp * 0.5);
            ctx.beginPath();
            ctx.arc(burst.x, burst.y, ringR, 0, Math.PI * 2);
            ctx.stroke();

            const starSz = 16 * (1 - bp * 0.35);
            ctx.globalAlpha = bAlpha;
            ctx.drawImage(
              charmStarSprite,
              burst.x - starSz * 0.5,
              burst.y - starSz * 0.5,
              starSz,
              starSz
            );
          }
        }

        ctx.restore();
      }

      // Intro-only summoning chime ring around origin (280 - 540ms)
      if (introOnly && elapsed >= 280 && elapsed <= 540) {
        const sp = (elapsed - 280) / 260;
        drawRainbowShockwave(ctx, pendulumPivot, 10 + sp * 46, (1 - sp) * 0.9);
      }

      // ---------------------------------------------------------------------
      // Phase 2: Miracle Beam & Sacred Star-Rune Burst (300 - 980ms)
      // ---------------------------------------------------------------------
      if (!introOnly && elapsed >= 300 && elapsed <= 980) {
        const beamP = Math.min(1, (elapsed - 300) / 115);
        const fadeOut = elapsed > 760 ? Math.max(0, 1 - (elapsed - 760) / 220) : 1;
        const shimmer = 0.86 + 0.14 * Math.sin(elapsed * 0.032);
        const beamAlpha = fadeOut * shimmer;

        // Primary 3 spiraling miracle ribbons (pastel-gold, rose-pink, sky-blue) + lavender harmonic
        drawMiracleRibbon(
          ctx,
          launchOrigin,
          targetCenter,
          beamP,
          0,
          20,
          2.6,
          `rgba(253, 224, 71, ${0.72 * beamAlpha})`,
          `rgba(255, 255, 255, ${0.95 * beamAlpha})`,
          7.5,
          2.3,
          elapsed
        );
        drawMiracleRibbon(
          ctx,
          launchOrigin,
          targetCenter,
          beamP,
          (Math.PI * 2) / 3,
          18,
          2.6,
          `rgba(251, 113, 133, ${0.68 * beamAlpha})`,
          `rgba(255, 241, 242, ${0.88 * beamAlpha})`,
          6.0,
          1.8,
          elapsed
        );
        drawMiracleRibbon(
          ctx,
          launchOrigin,
          targetCenter,
          beamP,
          (Math.PI * 4) / 3,
          18,
          2.6,
          `rgba(56, 189, 248, ${0.64 * beamAlpha})`,
          `rgba(240, 249, 255, ${0.84 * beamAlpha})`,
          5.6,
          1.6,
          elapsed
        );
        drawMiracleRibbon(
          ctx,
          launchOrigin,
          targetCenter,
          beamP,
          Math.PI * 0.5,
          11,
          3.4,
          `rgba(192, 132, 252, ${0.52 * beamAlpha})`,
          `rgba(255, 255, 255, ${0.66 * beamAlpha})`,
          3.8,
          1.1,
          elapsed
        );

        // Fan out miracle ribbons to every card anchor
        if (elapsed >= 340) {
          const fanP = Math.min(1, (elapsed - 340) / 140);
          for (let i = 0; i < anchors.length; i++) {
            const anchor = anchors[i];
            const isRose = i % 3 === 1;
            const isSky = i % 3 === 2;
            const outerCol = isRose
              ? `rgba(251, 113, 133, ${0.54 * beamAlpha})`
              : isSky
                ? `rgba(56, 189, 248, ${0.52 * beamAlpha})`
                : `rgba(253, 224, 71, ${0.58 * beamAlpha})`;
            drawMiracleRibbon(
              ctx,
              launchOrigin,
              anchor,
              fanP,
              i * 1.15,
              11,
              2.2,
              outerCol,
              `rgba(255, 255, 255, ${0.78 * beamAlpha})`,
              4.2,
              1.3,
              elapsed
            );
          }
        }

        // Launch flare & traveling pearl-star nodes along beam
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = beamAlpha * 0.92;
        const flareSz = 38 + 10 * Math.sin(elapsed * 0.04);
        ctx.drawImage(
          goldPearlGlowSprite,
          launchOrigin.x - flareSz * 0.5,
          launchOrigin.y - flareSz * 0.5,
          flareSz,
          flareSz
        );
        ctx.drawImage(charmStarSprite, launchOrigin.x - 14, launchOrigin.y - 14, 28, 28);

        // Traveling bead nodes along primary ribbon
        for (let b = 0; b < 4; b++) {
          const u = ((elapsed - 300) * 0.0022 + b * 0.25) % 1;
          if (u <= beamP) {
            const bx = launchOrigin.x + (targetCenter.x - launchOrigin.x) * u;
            const by = launchOrigin.y + (targetCenter.y - launchOrigin.y) * u;
            const beadSprite = b % 2 === 0 ? goldPearlGlowSprite : roseGlowSprite;
            ctx.globalAlpha = beamAlpha * 0.85 * Math.sin(u * Math.PI);
            ctx.drawImage(beadSprite, bx - 12, by - 12, 24, 24);
          }
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Metronome Cosmic Mandala & Card Blessings (360 - 920ms)
      // ---------------------------------------------------------------------
      if (!introOnly && elapsed >= 360 && elapsed <= 920) {
        const mandalaP = (elapsed - 360) / (920 - 360);
        const bloomP = Math.min(1, (elapsed - 360) / 140);
        const fadeOut = elapsed > 740 ? Math.max(0, 1 - (elapsed - 740) / 180) : 1;
        const mandalaAlpha = fadeOut * Math.min(1, (elapsed - 360) / 60);

        // Warm pastel-gold stage ambient glow (0.15 peak alpha)
        const ambAlpha = Math.sin(mandalaP * Math.PI) * 0.15;
        if (ambAlpha > 0.002) {
          const ambR = Math.max(120, Math.max(target.width, target.height) * 0.78);
          const ambGrad = ctx.createRadialGradient(
            targetCenter.x,
            targetCenter.y,
            0,
            targetCenter.x,
            targetCenter.y,
            ambR
          );
          ambGrad.addColorStop(0, `rgba(253, 224, 71, ${ambAlpha})`);
          ambGrad.addColorStop(0.5, `rgba(251, 113, 133, ${ambAlpha * 0.55})`);
          ambGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = ambGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Central Metronome Sacred Rune Ring over target (tx, ty)
        const maxMandalaR = Math.max(
          74,
          Math.min(148, Math.min(target.width, target.height) * 0.42)
        );
        const mandalaR = maxMandalaR * (0.35 + 0.65 * easeOutBack(bloomP));
        drawSacredMandala(ctx, targetCenter, mandalaR, mandalaAlpha, elapsed);

        // Card anchor blessing halos & mini star glints
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < anchors.length; i++) {
          const anchor = anchors[i];
          const pulse = 0.72 + 0.28 * Math.sin(elapsed * 0.025 + i * 1.3);
          const haloSz = 42 * pulse;
          const sprite = i % 3 === 1 ? roseGlowSprite : i % 3 === 2 ? skyGlowSprite : goldPearlGlowSprite;
          ctx.globalAlpha = mandalaAlpha * 0.75;
          ctx.drawImage(
            sprite,
            anchor.x - haloSz * 0.5,
            anchor.y - haloSz * 0.5,
            haloSz,
            haloSz
          );

          // Miniature blessing ring on each card
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(253, 224, 71, ${mandalaAlpha * 0.58})`
              : `rgba(251, 113, 133, ${mandalaAlpha * 0.54})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(anchor.x, anchor.y, 16 + pulse * 8, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // 2 staggered expanding rainbow-gold shockwave ripples
        if (elapsed >= 360 && elapsed <= 700) {
          const sw1 = (elapsed - 360) / 340;
          drawRainbowShockwave(ctx, targetCenter, 18 + sw1 * 155, (1 - sw1) * 0.88);
        }
        if (elapsed >= 445 && elapsed <= 800) {
          const sw2 = (elapsed - 445) / 355;
          drawRainbowShockwave(ctx, targetCenter, 14 + sw2 * 168, (1 - sw2) * 0.76);
        }
      }

      // ---------------------------------------------------------------------
      // Phase 4: Fairy-Dust Miracle Shower (380 - 1520ms)
      // ---------------------------------------------------------------------
      // 72 curved-trail sparks + 36 charm stars/diamond glints across 2 waves
      if (!introOnly && elapsed >= 380 && !showerWave1) {
        showerWave1 = true;
        spawnFairyShower(44, 22);
      }
      if (!introOnly && elapsed >= 580 && !showerWave2) {
        showerWave2 = true;
        spawnFairyShower(28, 14);
      }
      // 14 soft pearl-pink miracle mist puffs (850ms+)
      if (!introOnly && elapsed >= 850 && !mistSpawned) {
        mistSpawned = true;
        spawnMiracleMist();
      }

      // Update & render 72 curved-trail multicolored miracle sparks (6-frame trail history)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }

        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 6) s.trail.shift();

        // Gentle swirling fairy-dust curl
        const cosS = Math.cos(s.swirl * (dt / 16));
        const sinS = Math.sin(s.swirl * (dt / 16));
        const nvx = s.vx * cosS - s.vy * sinS;
        const nvy = s.vx * sinS + s.vy * cosS;
        s.vx = nvx * 0.968;
        s.vy = nvy * 0.968 + 0.028 * (dt / 16);
        s.x += s.vx * (dt / 16);
        s.y += s.vy * (dt / 16);

        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        if (s.trail.length >= 2) {
          ctx.strokeStyle = getTrailStroke(s.tint, alpha);
          ctx.lineWidth = Math.max(0.6, 1.65 * alpha);
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let j = 1; j < s.trail.length; j++) {
            ctx.lineTo(s.trail[j].x, s.trail[j].y);
          }
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        const sprite = getGlowSprite(s.tint);
        const sz = s.size * (0.48 + 0.52 * alpha);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }

      // Update & render 36 twinkling rotating 4-point charm stars & lucky diamond glints
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.x += st.vx * (dt / 16);
        st.y += st.vy * (dt / 16);
        st.vx *= 0.972;
        st.vy *= 0.972;

        const lifeRatio = st.life / st.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.024 + st.phase);
        const alpha = Math.max(0, Math.sin(lifeRatio * Math.PI) * twinkle);
        const sz = st.size * (0.75 + 0.35 * twinkle);

        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.rotate(st.life * st.rotSpeed);
        if (st.isDiamond) {
          drawDiamondGlint(ctx, sz, getDiamondColor(st.tint), alpha);
        } else {
          ctx.globalAlpha = alpha;
          ctx.drawImage(charmStarSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        }
        ctx.restore();
      }
      ctx.restore();

      // Update & render 14 soft pearl-pink miracle mist puffs
      if (mists.length > 0) {
        ctx.save();
        for (let i = mists.length - 1; i >= 0; i--) {
          const mp = mists[i];
          mp.life += dt;
          if (mp.life >= mp.maxLife) {
            mists.splice(i, 1);
            continue;
          }
          mp.x += mp.vx * (dt / 16);
          mp.y += mp.vy * (dt / 16);
          const p = mp.life / mp.maxLife;
          const alpha = Math.max(0, Math.sin(p * Math.PI) * mp.alpha);
          const sz = mp.size * (0.82 + p * 0.72);
          ctx.globalAlpha = alpha;
          ctx.drawImage(pastelMistSprite, mp.x - sz * 0.5, mp.y - sz * 0.5, sz, sz);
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
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs, introOnly]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
      aria-hidden="true"
    />
  );
};

import React, { useEffect, useRef } from 'react';
import type { RectBox } from './PikachuThunderboltCanvas';

interface BulbasaurRazorLeafCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

interface Point {
  x: number;
  y: number;
}

interface WindMote {
  startAngle: number;
  startDist: number;
  spiralTurns: number;
  speed: number;
  size: number;
  alpha: number;
}

interface RazorLeafProjectile {
  startMs: number;
  flightMs: number;
  p0: Point;
  c1: Point;
  hitPt: Point;
  exitPt: Point;
  exitCtrl: Point;
  size: number;
  spinSpeed: number;
  spinOffset: number;
  rollRate: number;
  ribbonWidth: number;
}

interface ImpactSlashArc {
  center: Point;
  startMs: number;
  durationMs: number;
  angle: number;
  length: number;
  thickness: number;
  bow: number;
}

interface WindSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  brightCore: boolean;
  trail: Point[];
}

interface LeafConfetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  tumblePhase: number;
  tumbleSpeed: number;
  swayPhase: number;
  swayAmp: number;
}

interface MintSparkle {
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

interface WindMistPuff {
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
// Offscreen Sprite Pre-renderers (Zero external deps, zero shadowBlur)
// ---------------------------------------------------------------------------

/** 48x48 emerald glow: white-lime center -> vivid emerald #22C55E -> deep forest #15803D -> transparent */
function createEmeraldGlowSprite(size = 48): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(247, 254, 231, 0.96)');
  grad.addColorStop(0.28, 'rgba(34, 197, 94, 0.62)');
  grad.addColorStop(0.68, 'rgba(21, 128, 61, 0.22)');
  grad.addColorStop(1, 'rgba(21, 128, 61, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 48x32 pointed anime razor leaf silhouette with midrib, veins & white specular edge */
function createLeafSprite(width = 48, height = 32): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const baseX = width * 0.08;
  const tipX = width * 0.94;
  const midX = width * 0.45;
  const upperY = height * 0.12;
  const lowerY = height * 0.88;

  // Upper blade half (#16A34A)
  ctx.beginPath();
  ctx.moveTo(baseX, cy);
  ctx.quadraticCurveTo(midX, upperY, tipX, cy);
  ctx.lineTo(baseX, cy);
  ctx.closePath();
  ctx.fillStyle = '#16A34A';
  ctx.fill();

  // Lower shaded half (#15803D)
  ctx.beginPath();
  ctx.moveTo(baseX, cy);
  ctx.lineTo(tipX, cy);
  ctx.quadraticCurveTo(midX, lowerY, baseX, cy);
  ctx.closePath();
  ctx.fillStyle = '#15803D';
  ctx.fill();

  // Center midrib (#BBF7D0)
  ctx.strokeStyle = '#BBF7D0';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX + 2, cy);
  ctx.lineTo(tipX - 3, cy);
  ctx.stroke();

  // Lateral veins (#BBF7D0)
  ctx.lineWidth = 1.0;
  ctx.globalAlpha = 0.85;
  const veinXs = [width * 0.28, width * 0.46, width * 0.64];
  for (let i = 0; i < veinXs.length; i++) {
    const vx = veinXs[i];
    const spanY = height * (0.24 - i * 0.045);
    ctx.beginPath();
    ctx.moveTo(vx, cy);
    ctx.lineTo(vx + width * 0.1, cy - spanY);
    ctx.moveTo(vx, cy);
    ctx.lineTo(vx + width * 0.1, cy + spanY);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Crisp #14532D outline
  ctx.beginPath();
  ctx.moveTo(baseX, cy);
  ctx.quadraticCurveTo(midX, upperY, tipX, cy);
  ctx.quadraticCurveTo(midX, lowerY, baseX, cy);
  ctx.closePath();
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp white specular razor-edge highlight along leading upper rim
  ctx.beginPath();
  ctx.moveTo(width * 0.2, height * 0.34);
  ctx.quadraticCurveTo(width * 0.5, height * 0.17, tipX - 1.5, cy - 0.6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.stroke();

  return c;
}

/** 32x32 crisp 4-point mint-white sparkle glint */
function createSparkleSprite(size = 32): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  const r = Math.max(1, cx);

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.32, 'rgba(187, 247, 208, 0.58)');
  grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.075;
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

/** 48x48 soft pale emerald-sage wind puff */
function createMistSprite(size = 48): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(220, 252, 231, 0.44)');
  grad.addColorStop(0.5, 'rgba(134, 239, 172, 0.2)');
  grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Geometry & Anime Wind-Slash Helpers
// ---------------------------------------------------------------------------

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

/** Smooth C1 2-segment leaf path: fanning curve from origin -> exact hitPt at u=0.74 -> follow-through exit */
function evalLeafTrajectory(leaf: RazorLeafProjectile, u: number): Point {
  const clamped = Math.max(0, Math.min(1, u));
  const hitU = 0.74;
  if (clamped <= hitU) {
    return evalQuadBezier(leaf.p0, leaf.c1, leaf.hitPt, clamped / hitU);
  }
  const s = (clamped - hitU) / (1 - hitU);
  return evalQuadBezier(leaf.hitPt, leaf.exitCtrl, leaf.exitPt, s);
}

/** Tapered crescent lens polygon for razor-sharp diagonal anime wind-slash cut arcs */
function drawAnimeSlashArc(
  ctx: CanvasRenderingContext2D,
  slash: ImpactSlashArc,
  elapsed: number
) {
  const localT = elapsed - slash.startMs;
  if (localT < 0 || localT > slash.durationMs) return;

  const p = localT / slash.durationMs;
  // Fast razor cut-in (0..0.32), crisp hold & fade (0.32..1.0)
  const reveal = Math.min(1, p / 0.34);
  const fade = p < 0.25 ? p / 0.25 : Math.max(0, 1 - (p - 0.25) / 0.75);
  if (fade <= 0.01) return;

  const halfLen = slash.length * 0.5;
  const startU = -1;
  const endU = -1 + 2 * reveal;
  const steps = 14;

  ctx.save();
  ctx.translate(slash.center.x, slash.center.y);
  ctx.rotate(slash.angle);
  ctx.globalCompositeOperation = 'lighter';

  const drawCrescent = (thicknessMul: number, fillStyle: string) => {
    const upper: Point[] = [];
    const lower: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = startU + ((endU - startU) * i) / steps;
      const x = u * halfLen;
      const arch = (1 - u * u) * slash.bow;
      const taper = Math.sin(((i / steps) * Math.PI));
      const halfThick = slash.thickness * thicknessMul * taper;
      upper.push({ x, y: -arch - halfThick });
      lower.push({ x, y: -arch + halfThick });
    }
    ctx.beginPath();
    ctx.moveTo(upper[0].x, upper[0].y);
    for (let i = 1; i < upper.length; i++) ctx.lineTo(upper[i].x, upper[i].y);
    for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i].x, lower[i].y);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  };

  drawCrescent(1.0, `rgba(74, 222, 128, ${fade * 0.74})`);
  drawCrescent(0.46, `rgba(255, 255, 255, ${fade * 0.96})`);
  ctx.restore();
}

function drawWindShockwaveRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number,
  brightMint: boolean
) {
  const safeR = Math.max(1, radius);
  if (safeR <= 2 || alpha <= 0.01) return;
  const segments = 36;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ripple = i === segments ? 0 : Math.sin(i * 6 + safeR * 0.12) * 3.2;
    const r = Math.max(1, safeR + ripple);
    const px = center.x + Math.cos(a) * r;
    const py = center.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle = brightMint
    ? `rgba(74, 222, 128, ${alpha * 0.68})`
    : `rgba(34, 197, 94, ${alpha * 0.6})`;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.88})`;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

export const BulbasaurRazorLeafCanvas: React.FC<BulbasaurRazorLeafCanvasProps> = ({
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

    // Pre-render offscreen sprites once per mount
    const emeraldGlowSprite = createEmeraldGlowSprite(48);
    const leafSprite = createLeafSprite(48, 32);
    const sparkleSprite = createSparkleSprite(32);
    const mistSprite = createMistSprite(48);

    // Compute launch orientation toward target center
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.48,
    };
    const dirX = targetCenter.x - origin.x;
    const dirY = targetCenter.y - origin.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;
    const perpX = -uy;
    const perpY = ux;
    const baseAngle = Math.atan2(uy, ux);

    // Anchor points on visible task cards (fallback to targetCenter)
    const anchors: Point[] =
      cardRects.length > 0
        ? cardRects.slice(0, 6).map((r) => ({
            x: r.x + r.width * (0.28 + Math.random() * 0.44),
            y: r.y + r.height * (0.3 + Math.random() * 0.4),
          }))
        : [targetCenter];

    const primaryImpact = anchors[0];

    // Phase 1: 22 swirling emerald wind motes spiraling inward (0 - 260ms)
    const windMotes: WindMote[] = Array.from({ length: 22 }, (_, i) => ({
      startAngle: (i / 22) * Math.PI * 2 + Math.random() * 0.25,
      startDist: 40 + Math.random() * 44,
      spiralTurns: Math.PI * (1.3 + Math.random() * 0.9),
      speed: 0.82 + Math.random() * 0.35,
      size: 10 + Math.random() * 11,
      alpha: 0.65 + Math.random() * 0.35,
    }));

    // Phase 2: 32 high-speed spinning razor leaves along fanning Bezier wind curves (220 - 920ms)
    const leaves: RazorLeafProjectile[] = Array.from({ length: 32 }, (_, i) => {
      const anchor = anchors[i % anchors.length];
      const hitPt: Point = {
        x: anchor.x + (Math.random() - 0.5) * 32,
        y: anchor.y + (Math.random() - 0.5) * 22,
      };
      const toHitX = hitPt.x - origin.x;
      const toHitY = hitPt.y - origin.y;
      const toHitLen = Math.hypot(toHitX, toHitY) || 1;
      const hx = toHitX / toHitLen;
      const hy = toHitY / toHitLen;
      const hPerpX = -hy;
      const hPerpY = hx;

      const fanSign = i % 2 === 0 ? 1 : -1;
      const laneBand = 0.35 + ((i % 4) / 3) * 0.65;
      const lateralOffset = fanSign * (48 + Math.random() * 96) * laneBand;
      const alongDist = toHitLen * (0.36 + Math.random() * 0.22);

      const p0: Point = {
        x: origin.x + ux * 10 + perpX * fanSign * (4 + Math.random() * 8),
        y: origin.y + uy * 10 + perpY * fanSign * (4 + Math.random() * 8),
      };
      const c1: Point = {
        x: origin.x + hx * alongDist + hPerpX * lateralOffset,
        y: origin.y + hy * alongDist + hPerpY * lateralOffset,
      };

      // C1-continuous follow-through beyond hitPt
      const tanX = hitPt.x - c1.x;
      const tanY = hitPt.y - c1.y;
      const tanLen = Math.hypot(tanX, tanY) || 1;
      const tx = tanX / tanLen;
      const ty = tanY / tanLen;
      const overshoot = 62 + Math.random() * 48;

      const exitCtrl: Point = {
        x: hitPt.x + tx * (overshoot * 0.5),
        y: hitPt.y + ty * (overshoot * 0.5),
      };
      const exitPt: Point = {
        x: hitPt.x + tx * overshoot - hPerpX * fanSign * 14,
        y: hitPt.y + ty * overshoot - hPerpY * fanSign * 14,
      };

      const startMs = 220 + (i / 31) * 390 + (Math.random() - 0.5) * 18;
      const flightMs = 240 + Math.random() * 85;

      return {
        startMs,
        flightMs,
        p0,
        c1,
        hitPt,
        exitPt,
        exitCtrl,
        size: 26 + Math.random() * 11,
        spinSpeed: 0.026 + Math.random() * 0.014,
        spinOffset: Math.random() * Math.PI * 2,
        rollRate: (Math.random() - 0.5) * 0.008,
        ribbonWidth: 3.2 + Math.random() * 2.2,
      };
    });

    // Phase 3: Crisp diagonal anime wind-slash cut arcs across every card anchor (320 - 760ms)
    const impactSlashes: ImpactSlashArc[] = [];
    anchors.forEach((anchor, idx) => {
      const cardDelay = 320 + (idx % 4) * 45;
      impactSlashes.push(
        {
          center: { x: anchor.x - 6, y: anchor.y - 4 },
          startMs: cardDelay,
          durationMs: 250,
          angle: -0.62 + (idx % 2) * 0.18,
          length: 96 + Math.random() * 28,
          thickness: 5.5,
          bow: 14,
        },
        {
          center: { x: anchor.x + 8, y: anchor.y + 4 },
          startMs: cardDelay + 95,
          durationMs: 260,
          angle: 0.68 - (idx % 2) * 0.2,
          length: 88 + Math.random() * 26,
          thickness: 4.8,
          bow: -13,
        }
      );
    });

    // Phase 4 particle pools
    const sparks: WindSpark[] = [];
    const confetti: LeafConfetti[] = [];
    const sparkles: MintSparkle[] = [];
    const mists: WindMistPuff[] = [];

    let wave1Spawned = false;
    let wave2Spawned = false;
    let mistSpawned = false;

    const spawnAftermathWave = (
      sparkCount: number,
      confettiCount: number,
      sparkleCount: number
    ) => {
      for (let i = 0; i < sparkCount; i++) {
        const useCorridor = i % 5 === 0;
        const anchor = useCorridor
          ? {
              x: origin.x + (primaryImpact.x - origin.x) * (0.3 + Math.random() * 0.6),
              y: origin.y + (primaryImpact.y - origin.y) * (0.3 + Math.random() * 0.6),
            }
          : anchors[i % anchors.length];

        const ang = Math.random() * Math.PI * 2;
        const speed = 2.0 + Math.random() * 5.2;
        sparks.push({
          x: anchor.x + (Math.random() - 0.5) * 28,
          y: anchor.y + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.55,
          life: 0,
          maxLife: 400 + Math.random() * 440,
          size: 8 + Math.random() * 10,
          brightCore: i % 3 !== 0,
          trail: [],
        });
      }

      for (let i = 0; i < confettiCount; i++) {
        const anchor = anchors[i % anchors.length];
        confetti.push({
          x: anchor.x + (Math.random() - 0.5) * 64,
          y: anchor.y + (Math.random() - 0.5) * 32,
          vx: (Math.random() - 0.5) * 2.4 + ux * 0.9,
          vy: -1.4 - Math.random() * 1.8,
          life: 0,
          maxLife: 620 + Math.random() * 340,
          size: 10 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          tumblePhase: Math.random() * Math.PI * 2,
          tumbleSpeed: 0.12 + Math.random() * 0.12,
          swayPhase: Math.random() * Math.PI * 2,
          swayAmp: 0.45 + Math.random() * 0.65,
        });
      }

      for (let i = 0; i < sparkleCount; i++) {
        const anchor = anchors[i % anchors.length];
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.6 + Math.random() * 2.2;
        sparkles.push({
          x: anchor.x + (Math.random() - 0.5) * 60,
          y: anchor.y + (Math.random() - 0.5) * 38,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.35,
          life: 0,
          maxLife: 480 + Math.random() * 480,
          size: 10 + Math.random() * 13,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.08,
        });
      }
    };

    const spawnWindMists = () => {
      for (let i = 0; i < 14; i++) {
        const anchor = anchors[i % anchors.length];
        mists.push({
          x: anchor.x + (Math.random() - 0.5) * 62,
          y: anchor.y + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -0.45 - Math.random() * 0.72,
          life: 0,
          maxLife: 440 + Math.random() * 240,
          size: 26 + Math.random() * 24,
          alpha: 0.3 + Math.random() * 0.2,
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
      // Phase 1: Charge at Poké Ball (0 - 260ms, brief 40ms release blend)
      // ---------------------------------------------------------------------
      if (elapsed < 300) {
        const chargeP = Math.min(1, elapsed / 260);
        const fadeOut = elapsed > 260 ? Math.max(0, 1 - (elapsed - 260) / 40) : 1;
        const bulbCenter: Point = {
          x: origin.x + ux * (4 + chargeP * 8),
          y: origin.y + uy * (4 + chargeP * 8),
        };

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Pulsing emerald grass-energy bulb glow
        const pulse = 0.88 + 0.12 * Math.sin(elapsed * 0.055);
        const glowSz = (24 + chargeP * 28) * pulse;
        ctx.globalAlpha = (0.55 + chargeP * 0.4) * fadeOut;
        ctx.drawImage(
          emeraldGlowSprite,
          bulbCenter.x - glowSz * 0.5,
          bulbCenter.y - glowSz * 0.5,
          glowSz,
          glowSz
        );

        // 22 swirling emerald wind motes spiraling inward
        for (const mote of windMotes) {
          const dist = Math.max(0, mote.startDist * (1 - chargeP * mote.speed));
          const ang = mote.startAngle + chargeP * mote.spiralTurns;
          const mx = bulbCenter.x + Math.cos(ang) * dist;
          const my = bulbCenter.y + Math.sin(ang) * dist;

          ctx.globalAlpha = mote.alpha * fadeOut * (0.35 + chargeP * 0.65);
          ctx.drawImage(
            emeraldGlowSprite,
            mx - mote.size * 0.5,
            my - mote.size * 0.5,
            mote.size,
            mote.size
          );

          // Tiny inward wind tail
          const tailDist = dist + 7;
          const tailAng = ang - 0.18;
          ctx.strokeStyle = `rgba(187, 247, 208, ${0.58 * fadeOut})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(
            bulbCenter.x + Math.cos(tailAng) * tailDist,
            bulbCenter.y + Math.sin(tailAng) * tailDist
          );
          ctx.lineTo(mx, my);
          ctx.stroke();
        }

        // 2 rotating emerald leaf-ring arcs around origin
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const ringRadius = 18 + (1 - chargeP) * 18 + rIdx * 6;
          const arcStart =
            baseAngle + rIdx * Math.PI + elapsed * (0.016 + rIdx * 0.004);
          const arcSpan = Math.PI * (0.62 + chargeP * 0.25);

          ctx.strokeStyle = `rgba(74, 222, 128, ${0.62 * fadeOut})`;
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, ringRadius, arcStart, arcStart + arcSpan);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${0.88 * fadeOut})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, ringRadius, arcStart + 0.12, arcStart + arcSpan);
          ctx.stroke();
        }
        ctx.restore();

        // Orbiting emerald leaf buds on the 2 ring tips
        ctx.save();
        ctx.globalAlpha = (0.5 + chargeP * 0.5) * fadeOut;
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const ringRadius = 18 + (1 - chargeP) * 18 + rIdx * 6;
          const tipAng =
            baseAngle +
            rIdx * Math.PI +
            elapsed * (0.016 + rIdx * 0.004) +
            Math.PI * (0.62 + chargeP * 0.25);
          const lx = origin.x + Math.cos(tipAng) * ringRadius;
          const ly = origin.y + Math.sin(tipAng) * ringRadius;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(tipAng + Math.PI * 0.5);
          ctx.drawImage(leafSprite, -10, -6.5, 20, 13);
          ctx.restore();
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3 Ambient Flash & Shockwave Rings (320 - 760ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 320 && elapsed <= 760) {
        // Soft emerald stage ambient flash (0.14 peak alpha, 320 - 540ms)
        if (elapsed <= 540) {
          const ambP = (elapsed - 320) / 220;
          const ambAlpha = Math.sin(ambP * Math.PI) * 0.14;
          const ambR = Math.max(
            120,
            Math.max(target.width, target.height) * 0.72
          );
          const ambGrad = ctx.createRadialGradient(
            targetCenter.x,
            targetCenter.y,
            0,
            targetCenter.x,
            targetCenter.y,
            ambR
          );
          ambGrad.addColorStop(0, `rgba(74, 222, 128, ${ambAlpha})`);
          ambGrad.addColorStop(0.55, `rgba(22, 163, 74, ${ambAlpha * 0.45})`);
          ambGrad.addColorStop(1, 'rgba(21, 128, 61, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = ambGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // 2 staggered expanding emerald wind shockwave rings
        if (elapsed <= 620) {
          const r1P = (elapsed - 320) / 300;
          drawWindShockwaveRing(
            ctx,
            primaryImpact,
            16 + r1P * 140,
            (1 - r1P) * 0.84,
            true
          );
        }
        if (elapsed >= 400 && elapsed <= 720) {
          const r2P = (elapsed - 400) / 320;
          drawWindShockwaveRing(
            ctx,
            primaryImpact,
            14 + r2P * 148,
            (1 - r2P) * 0.72,
            false
          );
        }
      }

      // ---------------------------------------------------------------------
      // Phase 2: Razor Leaf Cyclone Torrent (220 - 920ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 220 && elapsed <= 920) {
        // Launch muzzle wind flare at origin (220 - 440ms)
        if (elapsed <= 440) {
          const mP = (elapsed - 220) / 220;
          const mAlpha = Math.sin(mP * Math.PI) * 0.85;
          const mSz = 34 + mP * 28;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = mAlpha;
          ctx.drawImage(
            emeraldGlowSprite,
            origin.x + ux * 12 - mSz * 0.5,
            origin.y + uy * 12 - mSz * 0.5,
            mSz,
            mSz
          );
          ctx.restore();
        }

        // Curved tapered emerald-white aerodynamic wind-ribbon streaks & trailing slashes
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 0; i < leaves.length; i++) {
          const leaf = leaves[i];
          const local = elapsed - leaf.startMs;
          if (local < 0 || local > leaf.flightMs + 130) continue;

          const headU = Math.min(1, local / leaf.flightMs);
          const tailU = Math.max(0, (local - 105) / leaf.flightMs);
          const ribbonAlpha =
            local > leaf.flightMs
              ? Math.max(0, 1 - (local - leaf.flightMs) / 130)
              : 1;

          if (headU > tailU + 0.01 && ribbonAlpha > 0.01) {
            const segs = 8;
            const pts: Point[] = [];
            for (let s = 0; s <= segs; s++) {
              const u = tailU + ((headU - tailU) * s) / segs;
              pts.push(evalLeafTrajectory(leaf, u));
            }

            // Outer vivid emerald aerodynamic ribbon
            for (let s = 0; s < segs; s++) {
              const frac = (s + 1) / segs;
              ctx.strokeStyle = `rgba(34, 197, 94, ${0.46 * frac * ribbonAlpha})`;
              ctx.lineWidth = Math.max(0.6, leaf.ribbonWidth * frac);
              ctx.beginPath();
              ctx.moveTo(pts[s].x, pts[s].y);
              ctx.lineTo(pts[s + 1].x, pts[s + 1].y);
              ctx.stroke();
            }

            // Inner razor-white wind-slash core
            for (let s = Math.floor(segs * 0.25); s < segs; s++) {
              const frac = (s + 1) / segs;
              ctx.strokeStyle = `rgba(240, 253, 244, ${0.88 * frac * ribbonAlpha})`;
              ctx.lineWidth = Math.max(0.4, leaf.ribbonWidth * 0.36 * frac);
              ctx.beginPath();
              ctx.moveTo(pts[s].x, pts[s].y);
              ctx.lineTo(pts[s + 1].x, pts[s + 1].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();

        // Draw 32 spinning razor leaves with foreshortening scaleY
        for (let i = 0; i < leaves.length; i++) {
          const leaf = leaves[i];
          const local = elapsed - leaf.startMs;
          if (local < 0 || local > leaf.flightMs) continue;

          const u = local / leaf.flightMs;
          const pos = evalLeafTrajectory(leaf, u);
          const prevPos = evalLeafTrajectory(leaf, Math.max(0, u - 0.03));
          const velAngle = Math.atan2(pos.y - prevPos.y, pos.x - prevPos.x);

          const spinPhase = leaf.spinOffset + local * leaf.spinSpeed;
          const scaleY = Math.max(0.22, Math.abs(Math.cos(spinPhase)));
          const alpha = u > 0.84 ? Math.max(0, (1 - u) / 0.16) : Math.min(1, u / 0.08);

          // Additive emerald glint behind leaf
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha * 0.42;
          const gSz = leaf.size * 1.15;
          ctx.drawImage(
            emeraldGlowSprite,
            pos.x - gSz * 0.5,
            pos.y - gSz * 0.5,
            gSz,
            gSz
          );
          ctx.restore();

          // Crisp anime leaf silhouette
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(pos.x, pos.y);
          ctx.rotate(velAngle + local * leaf.rollRate);
          ctx.scale(1, scaleY);
          const lw = leaf.size;
          const lh = leaf.size * (32 / 48);
          ctx.drawImage(leafSprite, -lw * 0.5, -lh * 0.5, lw, lh);
          ctx.restore();
        }
      }

      // Phase 3: Crisp diagonal anime wind-slash cut arcs across each card
      if (elapsed >= 320 && elapsed <= 760) {
        for (const slash of impactSlashes) {
          drawAnimeSlashArc(ctx, slash, elapsed);
        }
      }

      // ---------------------------------------------------------------------
      // Phase 4: Cascade & Aftermath (360 - 1520ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 360 && !wave1Spawned) {
        wave1Spawned = true;
        spawnAftermathWave(34, 16, 14);
      }
      if (elapsed >= 540 && !wave2Spawned) {
        wave2Spawned = true;
        spawnAftermathWave(24, 12, 10);
      }
      if (elapsed >= 850 && !mistSpawned) {
        mistSpawned = true;
        spawnWindMists();
      }

      // 58 curved-trail emerald-white wind sparks (6-frame trail history) + 24 mint sparkles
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

        s.vy += 0.036 * (dt / 16);
        s.vx *= 0.964;
        s.vy *= 0.964;
        s.x += s.vx * (dt / 16);
        s.y += s.vy * (dt / 16);

        const alpha = 1 - s.life / s.maxLife;
        if (s.trail.length >= 2) {
          ctx.strokeStyle = s.brightCore
            ? `rgba(220, 252, 231, ${alpha * 0.9})`
            : `rgba(74, 222, 128, ${alpha * 0.84})`;
          ctx.lineWidth = 1.45 * alpha;
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let j = 1; j < s.trail.length; j++) {
            ctx.lineTo(s.trail[j].x, s.trail[j].y);
          }
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        const sz = s.size * (0.48 + 0.52 * alpha);
        ctx.globalAlpha = alpha;
        ctx.drawImage(emeraldGlowSprite, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }

      // 24 twinkling 4-point mint sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * (dt / 16);
        sp.y += sp.vy * (dt / 16);
        sp.vx *= 0.97;
        sp.vy *= 0.97;

        const lifeRatio = sp.life / sp.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.024 + sp.phase);
        const alpha = Math.sin(lifeRatio * Math.PI) * twinkle;
        const sz = sp.size * (0.72 + 0.36 * twinkle);

        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.life * sp.rotSpeed);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(sparkleSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // 28 fluttering small leaf-fragment confetti drifting downward with tumble spin
      if (confetti.length > 0) {
        ctx.save();
        for (let i = confetti.length - 1; i >= 0; i--) {
          const cf = confetti[i];
          cf.life += dt;
          if (cf.life >= cf.maxLife) {
            confetti.splice(i, 1);
            continue;
          }
          cf.vy = Math.min(2.2, cf.vy + 0.065 * (dt / 16));
          cf.vx *= 0.98;
          const sway = Math.sin(cf.life * 0.012 + cf.swayPhase) * cf.swayAmp;
          cf.x += (cf.vx + sway) * (dt / 16);
          cf.y += cf.vy * (dt / 16);
          cf.rot += cf.rotSpeed * (dt / 16);
          cf.tumblePhase += cf.tumbleSpeed * (dt / 16);

          const p = cf.life / cf.maxLife;
          const alpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : Math.min(1, p / 0.1);
          const scaleY = Math.max(0.2, Math.abs(Math.cos(cf.tumblePhase)));

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(cf.x, cf.y);
          ctx.rotate(cf.rot);
          ctx.scale(1, scaleY);
          const cw = cf.size;
          const ch = cf.size * (32 / 48);
          ctx.drawImage(leafSprite, -cw * 0.5, -ch * 0.5, cw, ch);
          ctx.restore();
        }
        ctx.restore();
      }

      // 14 rising emerald wind-mist puffs (850ms+)
      if (mists.length > 0) {
        ctx.save();
        for (let i = mists.length - 1; i >= 0; i--) {
          const m = mists[i];
          m.life += dt;
          if (m.life >= m.maxLife) {
            mists.splice(i, 1);
            continue;
          }
          m.x += m.vx * (dt / 16);
          m.y += m.vy * (dt / 16);
          const p = m.life / m.maxLife;
          const alpha = Math.sin(p * Math.PI) * m.alpha;
          const sz = m.size * (0.8 + p * 0.78);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(mistSprite, m.x - sz * 0.5, m.y - sz * 0.5, sz, sz);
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
  }, [
    origin.x,
    origin.y,
    target.x,
    target.y,
    target.width,
    target.height,
    cardRects,
    durationMs,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
      aria-hidden="true"
    />
  );
};

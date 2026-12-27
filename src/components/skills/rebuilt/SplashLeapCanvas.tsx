import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface HopDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  drag: number;
  groundY: number;
  bounces: number;
  maxBounces: number;
  restitution: number;
  rot: number;
  trail: Point[];
  variant: 0 | 1;
}

interface SprayDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  drag: number;
  rot: number;
  trail: Point[];
  variant: 0 | 1;
}

interface SplashPlume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  endScale: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
}

interface BubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  wobblePhase: number;
  wobbleFreq: number;
  wobbleAmp: number;
  squashPhase: number;
}

interface HopRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  startR: number;
  endR: number;
  aspectY: number;
  lineWidth: number;
  kind: 'puddle' | 'hop' | 'impact';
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
  rot: number;
  rotSpeed: number;
}

interface CrownTendril {
  anchorX: number;
  anchorY: number;
  angle: number;
  maxLen: number;
  curl: number;
  width: number;
  delay: number;
  duration: number;
}

interface PuddleWavelet {
  angle: number;
  distFactor: number;
  size: number;
  phase: number;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (7 custom sprites)
// ---------------------------------------------------------------------------

function createPuddleBaseSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.44;

  // Saturated outer azure edge for clear contrast on light UI
  const outerGrad = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
  outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  outerGrad.addColorStop(0.55, 'rgba(14, 165, 233, 0.68)');
  outerGrad.addColorStop(0.84, 'rgba(2, 132, 199, 0.76)');
  outerGrad.addColorStop(0.95, 'rgba(3, 105, 161, 0.55)');
  outerGrad.addColorStop(1, 'rgba(3, 105, 161, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner caustic aqua swirl ring
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
  ctx.lineWidth = Math.max(1.5, size * 0.025);
  ctx.beginPath();
  ctx.arc(cx - r * 0.06, cy - r * 0.04, r * 0.62, 0.2, Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.beginPath();
  ctx.arc(cx + r * 0.05, cy + r * 0.04, r * 0.36, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();

  return c;
}

function createTeardropSprite(size: number, tealVariant = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.52;
  const cy = size * 0.5;
  const rx = size * 0.27;

  // Soft azure halo so droplets pop softly
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, tealVariant ? 'rgba(103, 232, 249, 0.38)' : 'rgba(125, 211, 252, 0.4)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Velocity-oriented teardrop pointing along +X
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.55, cy);
  ctx.quadraticCurveTo(cx - rx * 0.35, cy - rx * 1.05, cx + rx * 0.42, cy - rx * 0.88);
  ctx.arc(cx + rx * 0.34, cy, rx * 0.88, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.quadraticCurveTo(cx - rx * 0.35, cy + rx * 1.05, cx - rx * 1.55, cy);
  ctx.closePath();

  const bodyGrad = ctx.createRadialGradient(
    cx + rx * 0.2,
    cy - rx * 0.3,
    Math.max(1, size * 0.02),
    cx,
    cy,
    rx * 1.38
  );
  if (tealVariant) {
    bodyGrad.addColorStop(0, '#67E8F9');
    bodyGrad.addColorStop(0.45, '#06B6D4');
    bodyGrad.addColorStop(0.82, '#0284C7');
    bodyGrad.addColorStop(1, '#075985');
  } else {
    bodyGrad.addColorStop(0, '#7DD3FC');
    bodyGrad.addColorStop(0.46, '#0EA5E9');
    bodyGrad.addColorStop(0.84, '#0284C7');
    bodyGrad.addColorStop(1, '#0369A1');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Crisp deep rim for light-mode legibility
  ctx.strokeStyle = 'rgba(3, 105, 161, 0.72)';
  ctx.lineWidth = Math.max(1, size * 0.024);
  ctx.stroke();

  // Glossy white specular crescent
  ctx.beginPath();
  ctx.ellipse(
    cx + rx * 0.32,
    cy - rx * 0.34,
    rx * 0.44,
    rx * 0.17,
    -Math.PI * 0.18,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Tiny secondary glint dot near nose
  ctx.beginPath();
  ctx.arc(cx + rx * 0.86, cy + rx * 0.15, Math.max(0.8, size * 0.04), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240, 249, 255, 0.92)';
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

  // Saturated cerulean under-foam layer (source-over contrast on light UI)
  const baseLobes = [
    { dx: 0, dy: size * 0.04, r: size * 0.42 },
    { dx: -size * 0.16, dy: size * 0.02, r: size * 0.28 },
    { dx: size * 0.16, dy: size * 0.03, r: size * 0.27 },
    { dx: -size * 0.06, dy: -size * 0.11, r: size * 0.29 },
    { dx: size * 0.08, dy: -size * 0.1, r: size * 0.26 },
  ];
  for (const lobe of baseLobes) {
    const grad = ctx.createRadialGradient(
      cx + lobe.dx,
      cy + lobe.dy,
      lobe.r * 0.12,
      cx + lobe.dx,
      cy + lobe.dy,
      lobe.r
    );
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.88)');
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.62)');
    grad.addColorStop(0.88, 'rgba(2, 132, 199, 0.28)');
    grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + lobe.dx, cy + lobe.dy, lobe.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp foamy white highlights on upper crests
  const foamLobes = [
    { dx: -size * 0.04, dy: -size * 0.06, r: size * 0.24 },
    { dx: size * 0.12, dy: -size * 0.05, r: size * 0.19 },
    { dx: -size * 0.14, dy: 0, r: size * 0.16 },
  ];
  for (const lobe of foamLobes) {
    const grad = ctx.createRadialGradient(
      cx + lobe.dx,
      cy + lobe.dy,
      0,
      cx + lobe.dx,
      cy + lobe.dy,
      lobe.r
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.55, 'rgba(224, 242, 254, 0.72)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + lobe.dx, cy + lobe.dy, lobe.r, 0, Math.PI * 2);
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
  const r = size * 0.4;

  // Translucent aqua interior
  const body = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.25, r * 0.08, cx, cy, r);
  body.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  body.addColorStop(0.52, 'rgba(186, 230, 253, 0.24)');
  body.addColorStop(0.84, 'rgba(56, 189, 248, 0.52)');
  body.addColorStop(1, 'rgba(2, 132, 199, 0.78)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Saturated outer bubble rim
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.72)';
  ctx.lineWidth = Math.max(1.2, size * 0.032);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Iridescent cyan/mint/lavender inner sheen arcs
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
  ctx.lineWidth = Math.max(1, size * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, Math.PI * 0.15, Math.PI * 0.58);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 181, 253, 0.65)';
  ctx.lineWidth = Math.max(1, size * 0.038);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.76, Math.PI * 0.62, Math.PI * 0.96);
  ctx.stroke();

  // Primary sharp white specular pill + secondary dot
  ctx.save();
  ctx.translate(cx - r * 0.34, cy - r * 0.34);
  ctx.rotate(-Math.PI * 0.22);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.27, r * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.52, cy - r * 0.02, Math.max(1, r * 0.09), 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createWaterGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.28, 'rgba(125, 211, 252, 0.72)');
  halo.addColorStop(0.65, 'rgba(14, 165, 233, 0.22)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp sunlit 4-point star
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.46;
  const inner = size * 0.09;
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

function createRippleRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.41;

  // Saturated azure main ripple ring
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.84)';
  ctx.lineWidth = Math.max(2, size * 0.048);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Bright sky crest
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
  ctx.lineWidth = Math.max(1.2, size * 0.025);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.stroke();

  // Soft white specular glint segment on top-left
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(1, size * 0.02);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.98, -Math.PI * 0.82, -Math.PI * 0.25);
  ctx.stroke();

  return c;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const p = clamp01(t);
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(t: number): number {
  const p = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function getCardAnchors(rects: RectBox[], fallback: RectBox): Point[] {
  if (rects.length === 0) {
    return [
      {
        x: fallback.x + fallback.width * 0.5,
        y: fallback.y + fallback.height * 0.5,
      },
    ];
  }
  return rects.map((r) => ({
    x: r.x + r.width * 0.5,
    y: r.y + r.height * 0.52,
  }));
}

function drawCrownTendril(
  ctx: CanvasRenderingContext2D,
  tendril: CrownTendril,
  elapsed: number,
  alphaScale: number
): void {
  const localT = (elapsed - tendril.delay) / tendril.duration;
  if (localT <= 0 || localT >= 1) return;

  const growP = localT < 0.35 ? easeOutCubic(localT / 0.35) : 1;
  const retractP = localT > 0.55 ? easeOutCubic((localT - 0.55) / 0.45) : 0;
  const alpha = (1 - retractP) * Math.min(1, localT * 5) * alphaScale;
  if (alpha <= 0.02) return;

  const tipLen = tendril.maxLen * growP;
  const startLen = tendril.maxLen * retractP * 0.42;
  const dirX = Math.cos(tendril.angle);
  const dirY = Math.sin(tendril.angle);
  const perpX = -dirY;
  const perpY = dirX;

  const x0 = tendril.anchorX + dirX * startLen;
  const y0 = tendril.anchorY + dirY * startLen;
  const midLen = (startLen + tipLen) * 0.52;
  const cpx =
    tendril.anchorX +
    dirX * midLen +
    perpX * tendril.curl * (1 - retractP * 0.4);
  const cpy =
    tendril.anchorY +
    dirY * midLen +
    perpY * tendril.curl * (1 - retractP * 0.4) -
    10 * growP;
  const x1 = tendril.anchorX + dirX * tipLen + perpX * tendril.curl * 0.28;
  const y1 = tendril.anchorY + dirY * tipLen + perpY * tendril.curl * 0.28 + 14 * growP * growP;

  // Saturated azure body first (source-over)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha * 0.88;
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = tendril.width * (1 - retractP * 0.35);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cpx, cpy, x1, y1);
  ctx.stroke();

  // Mid sky-blue liquid band
  ctx.globalAlpha = alpha * 0.92;
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = tendril.width * 0.62 * (1 - retractP * 0.35);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cpx, cpy, x1, y1);
  ctx.stroke();

  // Crisp white liquid highlight crest
  ctx.globalAlpha = alpha * 0.9;
  ctx.strokeStyle = '#F0F9FF';
  ctx.lineWidth = Math.max(1.2, tendril.width * 0.26);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cpx, cpy, x1, y1);
  ctx.stroke();

  // Bulbous tip bead
  ctx.globalAlpha = alpha * 0.95;
  ctx.fillStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.arc(x1, y1, Math.max(2.2, tendril.width * 0.56), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x1 - 1, y1 - 1, Math.max(1, tendril.width * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component: SplashLeapCanvas (水溅跃 / Splash — water_splash)
// ---------------------------------------------------------------------------

export const SplashLeapCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1420,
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

    // Pre-bake 7 custom offscreen procedural sprites
    const puddleSprite = createPuddleBaseSprite(168);
    const dropletBlueSprite = createTeardropSprite(64, false);
    const dropletTealSprite = createTeardropSprite(64, true);
    const plumeSprite = createSplashPlumeSprite(128);
    const bubbleSprite = createBubbleSprite(72);
    const glintSprite = createWaterGlintSprite(64);
    const rippleSprite = createRippleRingSprite(128);

    const anchors = getCardAnchors(cardRects, target);
    const originX = origin.x;
    const originY = origin.y + 8;

    // Seeded pseudo-random helper for deterministic yet lively spread
    let seed =
      Math.floor(originX * 17 + originY * 31 + target.x * 13 + anchors.length * 97) & 0x7fffffff;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // Stateful particle pools
    const hopDroplets: HopDroplet[] = [];
    const sprayDroplets: SprayDroplet[] = [];
    const plumes: SplashPlume[] = [];
    const bubbles: BubbleParticle[] = [];
    const hopRings: HopRing[] = [];
    const glints: WaterGlint[] = [];
    const originTendrils: CrownTendril[] = [];
    const impactTendrils: CrownTendril[] = [];

    // Angle 1: Playful crown tendrils arching out of origin puddle
    const originTendrilCount = 9;
    for (let i = 0; i < originTendrilCount; i++) {
      const spread = (i / (originTendrilCount - 1) - 0.5) * 1.15;
      const angle = -Math.PI * 0.5 + spread + (rand() - 0.5) * 0.14;
      originTendrils.push({
        anchorX: originX + Math.sin(spread) * 18,
        anchorY: originY - 2,
        angle,
        maxLen: 38 + rand() * 34,
        curl: (spread >= 0 ? 1 : -1) * (10 + rand() * 14),
        width: 5.5 + rand() * 3.2,
        delay: 45 + i * 14 + rand() * 18,
        duration: 280 + rand() * 120,
      });
    }

    // Playful puddle wobble wavelets
    const wavelets: PuddleWavelet[] = [];
    for (let i = 0; i < 6; i++) {
      wavelets.push({
        angle: (i / 6) * Math.PI * 2 + rand() * 0.4,
        distFactor: 0.45 + rand() * 0.42,
        size: 6 + rand() * 7,
        phase: rand() * Math.PI * 2,
      });
    }

    // Spawn helpers
    const spawnOriginPop = () => {
      // Concentric puddle rings at caster
      for (let i = 0; i < 3; i++) {
        hopRings.push({
          x: originX,
          y: originY,
          life: -i * 55,
          maxLife: 420 + i * 60,
          startR: 12,
          endR: 62 + i * 24,
          aspectY: 0.34,
          lineWidth: 3.6 - i * 0.6,
          kind: 'puddle',
        });
      }

      // Lively upward spray beads around puddle pop
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI * 0.88 + rand() * Math.PI * 0.76;
        const speed = 135 + rand() * 175;
        sprayDroplets.push({
          x: originX + (rand() - 0.5) * 28,
          y: originY - 4,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 65,
          life: 0,
          maxLife: 420 + rand() * 240,
          size: 13 + rand() * 11,
          gravity: 690 + rand() * 140,
          drag: 0.992,
          rot: a,
          trail: [],
          variant: rand() > 0.42 ? 0 : 1,
        });
      }
    };

    const spawnBouncingDropletVolley = () => {
      // 32+ glossy velocity-oriented teardrop droplets leaping in parabolic hops toward cards
      const totalDrops = Math.max(32, anchors.length * 10 + 18);
      for (let i = 0; i < totalDrops; i++) {
        const dst = anchors[i % anchors.length];
        const flightTime = 0.25 + rand() * 0.22; // seconds to first bounce near target
        const scatterX = (rand() - 0.5) * 58;
        const scatterY = (rand() - 0.5) * 26;
        const groundY = dst.y + 18 + (rand() - 0.5) * 18;
        const gravity = 980 + rand() * 260;
        const vx = (dst.x + scatterX - originX) / flightTime;
        const startY = originY - 6;
        const dy = dst.y + scatterY - startY;
        const vy = (dy - 0.5 * gravity * flightTime * flightTime) / flightTime - (35 + rand() * 75);

        hopDroplets.push({
          x: originX + (rand() - 0.5) * 24,
          y: startY,
          vx,
          vy,
          life: -(i % 8) * 14,
          maxLife: 920 + rand() * 340,
          size: 19 + rand() * 15,
          gravity,
          drag: 0.994,
          groundY,
          bounces: 0,
          maxBounces: rand() > 0.35 ? 2 : 1,
          restitution: 0.5 + rand() * 0.16,
          rot: Math.atan2(vy, vx),
          trail: [],
          variant: i % 3 === 0 ? 1 : 0,
        });
      }
    };

    const spawnCardImpactClimax = () => {
      for (let aIdx = 0; aIdx < anchors.length; aIdx++) {
        const anchor = anchors[aIdx];

        // Concentric aqua ripple rings expanding on every card
        for (let r = 0; r < 3; r++) {
          hopRings.push({
            x: anchor.x + (rand() - 0.5) * 10,
            y: anchor.y + 8,
            life: -(aIdx * 24 + r * 68),
            maxLife: 540 + r * 110,
            startR: 12 + r * 6,
            endR: 68 + r * 30 + rand() * 14,
            aspectY: 0.42,
            lineWidth: 4.0 - r * 0.75,
            kind: 'impact',
          });
        }

        // Arching impact splash crown tendrils per card
        const tendrilCount = 6;
        for (let t = 0; t < tendrilCount; t++) {
          const spread = (t / (tendrilCount - 1) - 0.5) * 1.45;
          impactTendrils.push({
            anchorX: anchor.x + Math.sin(spread) * 14,
            anchorY: anchor.y + 6,
            angle: -Math.PI * 0.5 + spread + (rand() - 0.5) * 0.14,
            maxLen: 34 + rand() * 32,
            curl: (spread >= 0 ? 1 : -1) * (10 + rand() * 14),
            width: 5 + rand() * 2.8,
            delay: 355 + aIdx * 22 + t * 14 + rand() * 20,
            duration: 340 + rand() * 130,
          });
        }

        // Foamy white-blue splash plumes bursting on every card
        const plumeCount = 6;
        for (let p = 0; p < plumeCount; p++) {
          const a = -Math.PI * 0.92 + (p / (plumeCount - 1)) * Math.PI * 0.84 + (rand() - 0.5) * 0.18;
          const speed = 70 + rand() * 115;
          plumes.push({
            x: anchor.x + Math.cos(a) * 12,
            y: anchor.y + 6 + Math.sin(a) * 6,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed - 22,
            life: -(aIdx * 20 + rand() * 45),
            maxLife: 480 + rand() * 240,
            size: 38 + rand() * 30,
            endScale: 1.45 + rand() * 0.5,
            rot: rand() * Math.PI * 2,
            rotSpeed: (rand() - 0.5) * 1.6,
            alpha: 0.92,
          });
        }

        // Secondary crisp splash beads bursting from card impacts
        for (let s = 0; s < 10; s++) {
          const a = -Math.PI * 0.95 + rand() * Math.PI * 0.9;
          const speed = 120 + rand() * 190;
          sprayDroplets.push({
            x: anchor.x + (rand() - 0.5) * 20,
            y: anchor.y + 2,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed - 48,
            life: -(aIdx * 18 + rand() * 30),
            maxLife: 480 + rand() * 260,
            size: 13 + rand() * 12,
            gravity: 720 + rand() * 170,
            drag: 0.992,
            rot: a,
            trail: [],
            variant: rand() > 0.35 ? 0 : 1,
          });
        }

        // Floating iridescent bubbles drifting upward with wobble
        const bubbleCount = 5;
        for (let b = 0; b < bubbleCount; b++) {
          bubbles.push({
            x: anchor.x + (rand() - 0.5) * 56,
            y: anchor.y + 4 + (rand() - 0.5) * 18,
            vx: (rand() - 0.5) * 44,
            vy: -(48 + rand() * 68),
            life: -(aIdx * 22 + rand() * 90),
            maxLife: 760 + rand() * 340,
            size: 16 + rand() * 18,
            wobblePhase: rand() * Math.PI * 2,
            wobbleFreq: 4.5 + rand() * 3.5,
            wobbleAmp: 18 + rand() * 22,
            squashPhase: rand() * Math.PI * 2,
          });
        }

        // Sunlit water glints twinkling on card surfaces
        const glintCount = 4;
        for (let g = 0; g < glintCount; g++) {
          glints.push({
            x: anchor.x + (rand() - 0.5) * 76,
            y: anchor.y + (rand() - 0.5) * 46,
            vx: (rand() - 0.5) * 26,
            vy: -(12 + rand() * 28),
            life: -(aIdx * 20 + rand() * 130),
            maxLife: 540 + rand() * 320,
            size: 18 + rand() * 18,
            phase: rand() * Math.PI * 2,
            rot: rand() * Math.PI * 0.5,
            rotSpeed: (rand() - 0.5) * 1.4,
          });
        }
      }
    };

    const spawnSecondaryFlopRipple = () => {
      // Extra playful second bounce wave around ~540ms
      for (let aIdx = 0; aIdx < anchors.length; aIdx++) {
        const anchor = anchors[aIdx];
        hopRings.push({
          x: anchor.x + (rand() - 0.5) * 24,
          y: anchor.y + 12,
          life: 0,
          maxLife: 480,
          startR: 10,
          endR: 54 + rand() * 18,
          aspectY: 0.38,
          lineWidth: 2.8,
          kind: 'hop',
        });

        for (let p = 0; p < 3; p++) {
          plumes.push({
            x: anchor.x + (rand() - 0.5) * 32,
            y: anchor.y + 8,
            vx: (rand() - 0.5) * 65,
            vy: -(45 + rand() * 65),
            life: 0,
            maxLife: 400 + rand() * 180,
            size: 28 + rand() * 22,
            endScale: 1.38,
            rot: rand() * Math.PI * 2,
            rotSpeed: (rand() - 0.5) * 1.2,
            alpha: 0.8,
          });
        }
      }
    };

    let originPopped = false;
    let volleyLaunched = false;
    let impactTriggered = false;
    let secondaryFlopTriggered = false;

    let rafId = 0;
    let lastTs = performance.now();
    const startTs = lastTs;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dtMs = Math.min(34, Math.max(0, now - lastTs));
      const dt = dtMs / 1000;
      lastTs = now;

      ctx.clearRect(0, 0, w, h);

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      // Phase triggers
      if (!originPopped && elapsed >= 35) {
        originPopped = true;
        spawnOriginPop();
      }
      if (!volleyLaunched && elapsed >= 105) {
        volleyLaunched = true;
        spawnBouncingDropletVolley();
      }
      if (!impactTriggered && elapsed >= 360) {
        impactTriggered = true;
        spawnCardImpactClimax();
      }
      if (!secondaryFlopTriggered && elapsed >= 540) {
        secondaryFlopTriggered = true;
        spawnSecondaryFlopRipple();
      }

      const globalFade = elapsed > durationMs - 240 ? clamp01((durationMs - elapsed) / 240) : 1;

      // ---------------------------------------------------------------------
      // Angle 1: Playful Aqua Puddle & Liquid Crown under Origin (0 - 520ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 520) {
        const appearP = easeOutBack(clamp01(elapsed / 150));
        const fadeP = elapsed > 310 ? clamp01(1 - (elapsed - 310) / 210) : 1;
        const squishX = 1 + Math.sin(elapsed * 0.028) * 0.07 * fadeP;
        const squishY = 1 - Math.sin(elapsed * 0.028) * 0.05 * fadeP;
        const pw = 112 * appearP * squishX;
        const ph = 42 * appearP * squishY;

        ctx.save();
        ctx.globalAlpha = fadeP * 0.92 * globalFade;
        ctx.drawImage(puddleSprite, originX - pw * 0.5, originY - ph * 0.5, pw, ph);

        // Animated playful puddle wavelets wobbling inside the puddle
        for (const wv of wavelets) {
          const wx = originX + Math.cos(wv.angle + elapsed * 0.002) * pw * 0.28 * wv.distFactor;
          const wy = originY + Math.sin(wv.angle + elapsed * 0.002) * ph * 0.28 * wv.distFactor;
          const bob = Math.sin(elapsed * 0.02 + wv.phase) * 2.2;
          ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
          ctx.beginPath();
          ctx.ellipse(wx, wy + bob, wv.size * 0.85, wv.size * 0.32, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Lively liquid splash crown tendrils bursting from puddle
        for (const tendril of originTendrils) {
          drawCrownTendril(ctx, tendril, elapsed, fadeP * globalFade);
        }
      }

      // ---------------------------------------------------------------------
      // Physics Updates (with hop ring spawning on droplet bounces)
      // ---------------------------------------------------------------------
      for (let i = hopDroplets.length - 1; i >= 0; i--) {
        const d = hopDroplets[i];
        d.life += dtMs;
        if (d.life < 0) continue;
        if (d.life >= d.maxLife) {
          hopDroplets.splice(i, 1);
          continue;
        }

        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 7) d.trail.shift();

        d.vy += d.gravity * dt;
        d.vx *= d.drag;
        d.vy *= d.drag;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        if (d.y >= d.groundY && d.vy > 0 && d.bounces < d.maxBounces) {
          d.y = d.groundY;
          d.vy = -d.vy * d.restitution;
          d.vx *= 0.8;
          d.bounces += 1;

          // Comical little hop ring on bounce contact
          hopRings.push({
            x: d.x,
            y: d.groundY + 2,
            life: 0,
            maxLife: 280,
            startR: 4,
            endR: 22 + d.size * 0.45,
            aspectY: 0.36,
            lineWidth: 2.2,
            kind: 'hop',
          });
        }

        d.rot = Math.atan2(d.vy, d.vx);
      }

      for (let i = sprayDroplets.length - 1; i >= 0; i--) {
        const d = sprayDroplets[i];
        d.life += dtMs;
        if (d.life < 0) continue;
        if (d.life >= d.maxLife) {
          sprayDroplets.splice(i, 1);
          continue;
        }

        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 5) d.trail.shift();

        d.vy += d.gravity * dt;
        d.vx *= d.drag;
        d.vy *= d.drag;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot = Math.atan2(d.vy, d.vx);
      }

      for (let i = plumes.length - 1; i >= 0; i--) {
        const p = plumes[i];
        p.life += dtMs;
        if (p.life < 0) continue;
        if (p.life >= p.maxLife) {
          plumes.splice(i, 1);
          continue;
        }
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.vy += 120 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpeed * dt;
      }

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.life += dtMs;
        if (b.life < 0) continue;
        if (b.life >= b.maxLife) {
          bubbles.splice(i, 1);
          continue;
        }
        const tSec = b.life / 1000;
        const wobbleX = Math.sin(tSec * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp;
        b.vx *= 0.96;
        b.x += (b.vx + wobbleX) * dt;
        b.y += b.vy * dt;
      }

      for (let i = hopRings.length - 1; i >= 0; i--) {
        const r = hopRings[i];
        r.life += dtMs;
        if (r.life >= r.maxLife) {
          hopRings.splice(i, 1);
        }
      }

      for (let i = glints.length - 1; i >= 0; i--) {
        const g = glints[i];
        g.life += dtMs;
        if (g.life < 0) continue;
        if (g.life >= g.maxLife) {
          glints.splice(i, 1);
          continue;
        }
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.vx *= 0.97;
        g.vy *= 0.97;
        g.rot += g.rotSpeed * dt;
      }

      // ---------------------------------------------------------------------
      // Pass 1 (source-over): Saturated Aqua Bodies for Light UI Contrast
      // ---------------------------------------------------------------------

      // Concentric ripple rings & comical little hop rings
      for (const ring of hopRings) {
        if (ring.life < 0) continue;
        const p = clamp01(ring.life / ring.maxLife);
        const eased = easeOutCubic(p);
        const rad = ring.startR + (ring.endR - ring.startR) * eased;
        const alpha = (1 - p) * (ring.kind === 'impact' ? 0.9 : ring.kind === 'puddle' ? 0.85 : 0.72) * globalFade;
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.translate(ring.x, ring.y);
        ctx.scale(1, ring.aspectY);
        ctx.globalAlpha = alpha;
        const sz = rad * 2.3;
        ctx.drawImage(rippleSprite, -sz * 0.5, -sz * 0.5, sz, sz);

        // Extra crisp saturated outer stroke so ripples remain sharp on light backgrounds
        ctx.strokeStyle = ring.kind === 'impact' ? '#0284C7' : '#0369A1';
        ctx.lineWidth = ring.lineWidth * (1 - p * 0.55);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft azure climax ambient glow behind card impacts (360 - 760ms)
      if (elapsed >= 360 && elapsed <= 760) {
        const climaxP = (elapsed - 360) / 400;
        const ambAlpha = Math.sin(climaxP * Math.PI) * 0.2 * globalFade;
        for (const anchor of anchors) {
          const grad = ctx.createRadialGradient(anchor.x, anchor.y, 4, anchor.x, anchor.y, 92);
          grad.addColorStop(0, `rgba(14, 165, 233, ${ambAlpha})`);
          grad.addColorStop(0.55, `rgba(56, 189, 248, ${ambAlpha * 0.55})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(anchor.x, anchor.y, 92, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Impact crown tendrils arching outward on every card
      for (const tendril of impactTendrils) {
        drawCrownTendril(ctx, tendril, elapsed, globalFade);
      }

      // Foamy white-blue splash plumes
      for (const p of plumes) {
        if (p.life < 0) continue;
        const t = clamp01(p.life / p.maxLife);
        const scale = 0.55 + easeOutCubic(t) * (p.endScale - 0.55);
        const alpha = (1 - t * t) * p.alpha * globalFade;
        if (alpha <= 0.02) continue;
        const sz = p.size * scale;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.drawImage(plumeSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // Crisp water streaks & glossy velocity-oriented bouncing teardrop droplets
      const drawDropletList = (list: Array<HopDroplet | SprayDroplet>) => {
        for (const d of list) {
          if (d.life < 0) continue;
          const t = clamp01(d.life / d.maxLife);
          const alpha = (t > 0.72 ? (1 - t) / 0.28 : 1) * globalFade;
          if (alpha <= 0.02) continue;

          // Velocity streak trail
          if (d.trail.length >= 2) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = d.variant === 0 ? '#0EA5E9' : '#06B6D4';
            ctx.globalAlpha = alpha * 0.42;
            ctx.lineWidth = Math.max(1.8, d.size * 0.22);
            ctx.beginPath();
            ctx.moveTo(d.trail[0].x, d.trail[0].y);
            for (let k = 1; k < d.trail.length; k++) {
              ctx.lineTo(d.trail[k].x, d.trail[k].y);
            }
            ctx.lineTo(d.x, d.y);
            ctx.stroke();

            ctx.strokeStyle = '#E0F2FE';
            ctx.globalAlpha = alpha * 0.55;
            ctx.lineWidth = Math.max(1, d.size * 0.1);
            ctx.stroke();
            ctx.restore();
          }

          // Glossy teardrop body sprite
          const sprite = d.variant === 0 ? dropletBlueSprite : dropletTealSprite;
          const sz = d.size * (1 - t * 0.18);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.globalAlpha = alpha * 0.96;
          ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      };

      drawDropletList(sprayDroplets);
      drawDropletList(hopDroplets);

      // Iridescent floating bubbles with gentle squash-stretch wobble
      for (const b of bubbles) {
        if (b.life < 0) continue;
        const t = clamp01(b.life / b.maxLife);
        const appear = easeOutBack(clamp01(t / 0.16));
        const fade = t > 0.78 ? clamp01((1 - t) / 0.22) : 1;
        const alpha = fade * 0.94 * globalFade;
        if (alpha <= 0.02) continue;

        const sq = Math.sin(b.life * 0.012 + b.squashPhase) * 0.08;
        const sx = appear * (1 + sq);
        const sy = appear * (1 - sq);

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(sx, sy);
        ctx.globalAlpha = alpha;
        ctx.drawImage(bubbleSprite, -b.size * 0.5, -b.size * 0.5, b.size, b.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Pass 2 ('lighter'): Crisp White Specular Highlights & Sunlit Glints
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Bright splash flash crest during impact climax (360 - 540ms)
      if (elapsed >= 360 && elapsed <= 540) {
        const fp = (elapsed - 360) / 180;
        const fa = Math.sin(fp * Math.PI) * 0.58 * globalFade;
        for (const anchor of anchors) {
          const sz = 78 + fp * 44;
          ctx.globalAlpha = fa;
          ctx.drawImage(glintSprite, anchor.x - sz * 0.5, anchor.y - sz * 0.5, sz, sz);
        }
      }

      // Twinkling sunlit water glints
      for (const g of glints) {
        if (g.life < 0) continue;
        const t = clamp01(g.life / g.maxLife);
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(g.life * 0.018 + g.phase));
        const env = Math.sin(t * Math.PI);
        const alpha = env * twinkle * 0.92 * globalFade;
        if (alpha <= 0.02) continue;
        const sz = g.size * (0.7 + env * 0.45);

        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        ctx.globalAlpha = alpha;
        ctx.drawImage(glintSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, w, h);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};

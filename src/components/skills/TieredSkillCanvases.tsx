import React, { useEffect, useRef } from 'react';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SkillCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

interface Point {
  x: number;
  y: number;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutQuad(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u;
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function getTargetCenter(target: RectBox): Point {
  return {
    x: target.x + target.width * 0.5,
    y: target.y + target.height * 0.48,
  };
}

function getCardAnchors(cardRects: RectBox[], target: RectBox, maxCount = 6): Point[] {
  if (cardRects.length === 0) {
    return [getTargetCenter(target)];
  }
  return cardRects.slice(0, maxCount).map((r, idx) => {
    const jx = ((idx * 37) % 100) / 100;
    const jy = ((idx * 53) % 100) / 100;
    return {
      x: r.x + r.width * (0.28 + jx * 0.44),
      y: r.y + r.height * (0.28 + jy * 0.44),
    };
  });
}

function generateFractalBolt(
  a: Point,
  b: Point,
  displacement: number,
  generations: number
): Point[] {
  let pts: Point[] = [a, b];
  let disp = displacement;
  for (let g = 0; g < generations; g++) {
    const next: Point[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offset = (Math.random() - 0.5) * 2 * disp;
      next.push({ x: mx + nx * offset, y: my + ny * offset }, p1);
    }
    pts = next;
    disp *= 0.54;
  }
  return pts;
}

function drawPolyline(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Cached Offscreen Sprite Atlas (Zero shadowBlur in animation loop)
// ---------------------------------------------------------------------------

function createGlowSprite(
  size: number,
  innerColor: string,
  midColor: string,
  outerColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.7, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarSprite(size: number, haloColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.32, haloColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.44;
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

function createLeafSprite(size: number, fill: string, vein: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.42);
  ctx.quadraticCurveTo(size * 0.28, -size * 0.08, 0, size * 0.42);
  ctx.quadraticCurveTo(-size * 0.28, -size * 0.08, 0, -size * 0.42);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = vein;
  ctx.lineWidth = Math.max(1, size * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.34);
  ctx.lineTo(0, size * 0.34);
  ctx.stroke();
  ctx.restore();
  return c;
}

interface SpriteAtlas {
  goldGlow: HTMLCanvasElement;
  fireGlow: HTMLCanvasElement;
  crimsonGlow: HTMLCanvasElement;
  emeraldGlow: HTMLCanvasElement;
  solarGlow: HTMLCanvasElement;
  cyanGlow: HTMLCanvasElement;
  silverGlow: HTMLCanvasElement;
  psiGlow: HTMLCanvasElement;
  goldStar: HTMLCanvasElement;
  whiteStar: HTMLCanvasElement;
  emeraldStar: HTMLCanvasElement;
  cyanStar: HTMLCanvasElement;
  psiStar: HTMLCanvasElement;
  emeraldLeaf: HTMLCanvasElement;
  goldPetal: HTMLCanvasElement;
}

let cachedAtlas: SpriteAtlas | null = null;

function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    goldGlow: createGlowSprite(
      64,
      'rgba(255, 255, 255, 0.96)',
      'rgba(255, 224, 48, 0.58)',
      'rgba(250, 175, 0, 0.14)'
    ),
    fireGlow: createGlowSprite(
      64,
      'rgba(255, 248, 215, 0.96)',
      'rgba(255, 145, 28, 0.62)',
      'rgba(234, 64, 12, 0.16)'
    ),
    crimsonGlow: createGlowSprite(
      64,
      'rgba(255, 225, 180, 0.9)',
      'rgba(249, 86, 32, 0.54)',
      'rgba(185, 28, 28, 0.14)'
    ),
    emeraldGlow: createGlowSprite(
      64,
      'rgba(236, 253, 245, 0.95)',
      'rgba(52, 211, 153, 0.58)',
      'rgba(16, 185, 129, 0.14)'
    ),
    solarGlow: createGlowSprite(
      72,
      'rgba(255, 255, 245, 0.98)',
      'rgba(190, 242, 100, 0.62)',
      'rgba(250, 204, 21, 0.16)'
    ),
    cyanGlow: createGlowSprite(
      64,
      'rgba(240, 253, 255, 0.96)',
      'rgba(34, 211, 238, 0.58)',
      'rgba(14, 165, 233, 0.15)'
    ),
    silverGlow: createGlowSprite(
      64,
      'rgba(255, 255, 255, 0.96)',
      'rgba(226, 232, 240, 0.55)',
      'rgba(148, 163, 184, 0.12)'
    ),
    psiGlow: createGlowSprite(
      64,
      'rgba(250, 245, 255, 0.95)',
      'rgba(192, 132, 252, 0.56)',
      'rgba(251, 191, 36, 0.14)'
    ),
    goldStar: createStarSprite(32, 'rgba(255, 220, 80, 0.55)'),
    whiteStar: createStarSprite(32, 'rgba(226, 232, 240, 0.55)'),
    emeraldStar: createStarSprite(32, 'rgba(74, 222, 128, 0.55)'),
    cyanStar: createStarSprite(32, 'rgba(56, 189, 248, 0.55)'),
    psiStar: createStarSprite(32, 'rgba(216, 180, 254, 0.58)'),
    emeraldLeaf: createLeafSprite(32, 'rgba(52, 211, 153, 0.94)', 'rgba(209, 250, 229, 0.85)'),
    goldPetal: createLeafSprite(32, 'rgba(253, 224, 71, 0.92)', 'rgba(255, 255, 255, 0.85)'),
  };
  return cachedAtlas;
}

// ---------------------------------------------------------------------------
// Shared High-FPS Canvas Loop Hook
// ---------------------------------------------------------------------------

type FrameRenderer = (
  ctx: CanvasRenderingContext2D,
  progress: number,
  elapsed: number,
  dt: number,
  w: number,
  h: number,
  atlas: SpriteAtlas
) => void;

function useSkillCanvasLoop(
  origin: { x: number; y: number },
  target: RectBox,
  cardRects: RectBox[],
  durationMs: number,
  setupFactory: (w: number, h: number) => FrameRenderer
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const setupRef = useRef(setupFactory);
  setupRef.current = setupFactory;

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

    const atlas = getSpriteAtlas();
    const render = setupRef.current(w, h);

    let rafId = 0;
    let startTime: number | null = null;
    let lastTime = 0;

    const frame = (now: number) => {
      if (startTime === null) {
        startTime = now;
        lastTime = now;
      }
      const elapsed = now - startTime;
      const dt = Math.min(48, Math.max(1, now - lastTime));
      lastTime = now;
      const progress = clamp01(elapsed / durationMs);

      ctx.clearRect(0, 0, w, h);
      render(ctx, progress, elapsed, dt, w, h, atlas);

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return canvasRef;
}

const CanvasElement: React.FC<{ canvasRef: React.RefObject<HTMLCanvasElement | null> }> = ({
  canvasRef,
}) => (
  <canvas
    ref={canvasRef}
    className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    style={{ width: '100vw', height: '100vh' }}
    aria-hidden="true"
  />
);

// ---------------------------------------------------------------------------
// 1. ElectricShockCanvas (electric_low, 电击)
// ---------------------------------------------------------------------------

export const ElectricShockCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1280,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 4);
    const activeTargets = anchors.slice(0, 2);
    let lastZapTick = -1;
    let bolts: Point[][] = activeTargets.map((pt) => generateFractalBolt(origin, pt, 16, 4));

    const originSparks = Array.from({ length: 8 }, (_, i) => ({
      angle: (i / 8) * Math.PI * 2 + Math.random() * 0.4,
      dist: 12 + Math.random() * 14,
      speed: 2.8 + Math.random() * 2.2,
      size: 14 + Math.random() * 10,
    }));

    const impactSparks = activeTargets.flatMap((pt) =>
      Array.from({ length: 7 }, (_, i) => ({
        origin: pt,
        angle: (i / 7) * Math.PI * 2 + Math.random() * 0.5,
        dist: 22 + Math.random() * 28,
        size: 12 + Math.random() * 10,
      }))
    );

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Nimble sparks at origin (0 -> 0.34)
      if (p < 0.38) {
        const s1 = p < 0.25 ? easeOutQuad(p / 0.25) : 1 - (p - 0.25) / 0.13;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.85;
        const glowSz = 56 + 18 * Math.sin(elapsed * 0.03);
        ctx.drawImage(atlas.goldGlow, origin.x - glowSz / 2, origin.y - glowSz / 2, glowSz, glowSz);
        for (const sp of originSparks) {
          const ang = sp.angle + elapsed * 0.008 * sp.speed;
          const r = sp.dist * (0.6 + 0.5 * s1);
          const sx = origin.x + Math.cos(ang) * r;
          const sy = origin.y + Math.sin(ang) * r;
          ctx.drawImage(atlas.goldStar, sx - sp.size / 2, sy - sp.size / 2, sp.size, sp.size);
        }
        ctx.restore();
      }

      // Stage 2: 2 thin crisp lightning arcs zapping cardRects (0.20 -> 0.70)
      if (p >= 0.2 && p <= 0.72) {
        const tick = Math.floor(elapsed / 42);
        if (tick !== lastZapTick) {
          lastZapTick = tick;
          bolts = activeTargets.map((pt) => generateFractalBolt(origin, pt, 15, 4));
        }
        const s2 = p < 0.3 ? (p - 0.2) / 0.1 : p > 0.56 ? 1 - (p - 0.56) / 0.16 : 1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const pts of bolts) {
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.42 * s2})`;
          ctx.lineWidth = 4.2;
          drawPolyline(ctx, pts);
          ctx.strokeStyle = `rgba(254, 240, 138, ${0.82 * s2})`;
          ctx.lineWidth = 2.0;
          drawPolyline(ctx, pts);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.96 * s2})`;
          ctx.lineWidth = 0.9;
          drawPolyline(ctx, pts);
        }
        ctx.restore();
      }

      // Stage 3: Small spark bursts on cardRects (0.44 -> 1.0)
      if (p >= 0.44) {
        const s3 = clamp01((p - 0.44) / 0.56);
        const alpha = Math.sin(s3 * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const pt of activeTargets) {
          ctx.globalAlpha = alpha * 0.85;
          const gsz = 46 * (0.7 + s3 * 0.6);
          ctx.drawImage(atlas.goldGlow, pt.x - gsz / 2, pt.y - gsz / 2, gsz, gsz);
        }
        for (const sp of impactSparks) {
          const r = sp.dist * easeOutCubic(s3);
          const sx = sp.origin.x + Math.cos(sp.angle) * r;
          const sy = sp.origin.y + Math.sin(sp.angle) * r;
          ctx.globalAlpha = alpha;
          ctx.drawImage(atlas.goldStar, sx - sp.size / 2, sy - sp.size / 2, sp.size, sp.size);
        }
        ctx.restore();
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 2. ElectroBallCanvas (electric_mid, 电球)
// ---------------------------------------------------------------------------

export const ElectroBallCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1420,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 5);
    const ctrlPt: Point = {
      x: (origin.x + targetCenter.x) * 0.5,
      y: Math.min(origin.y, targetCenter.y) - 54,
    };
    let lastTick = -1;
    let chainBolts: Point[][] = [];

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Swirling orb charging at origin (0 -> 0.36)
      if (p < 0.36) {
        const t = easeOutQuad(p / 0.36);
        const orbSize = 26 + t * 44;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.85 * Math.min(1, p / 0.12);
        ctx.drawImage(atlas.goldGlow, origin.x - orbSize, origin.y - orbSize, orbSize * 2, orbSize * 2);

        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + elapsed * 0.012;
          const rad = (1 - t * 0.65) * 38;
          const mx = origin.x + Math.cos(ang) * rad;
          const my = origin.y + Math.sin(ang) * rad;
          ctx.drawImage(atlas.goldStar, mx - 9, my - 9, 18, 18);
        }
        ctx.restore();
      }

      // Stage 2: Launch orb to targetCenter (0.32 -> 0.62)
      if (p >= 0.32 && p <= 0.62) {
        const t = easeInOutCubic((p - 0.32) / 0.3);
        const pos = evalQuadBezier(origin, ctrlPt, targetCenter, t);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Trail
        for (let i = 1; i <= 5; i++) {
          const tt = Math.max(0, t - i * 0.045);
          const tp = evalQuadBezier(origin, ctrlPt, targetCenter, tt);
          const sz = 46 - i * 6;
          ctx.globalAlpha = (1 - i * 0.16) * 0.65;
          ctx.drawImage(atlas.goldGlow, tp.x - sz, tp.y - sz, sz * 2, sz * 2);
        }

        // Main Electro Ball
        ctx.globalAlpha = 0.98;
        ctx.drawImage(atlas.goldGlow, pos.x - 42, pos.y - 42, 84, 84);
        ctx.translate(pos.x, pos.y);
        ctx.rotate(elapsed * 0.016);
        ctx.drawImage(atlas.goldStar, -22, -22, 44, 44);
        ctx.restore();
      }

      // Stage 3: Detonate & crackling chain arcs across cardRects (0.58 -> 1.0)
      if (p >= 0.58) {
        const t = clamp01((p - 0.58) / 0.42);
        const fade = Math.sin(t * Math.PI);
        const tick = Math.floor(elapsed / 45);
        if (tick !== lastTick) {
          lastTick = tick;
          chainBolts = anchors.map((pt) => generateFractalBolt(targetCenter, pt, 20, 4));
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Shockwave ring
        const ringR = 16 + easeOutCubic(t) * 110;
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.72 * (1 - t)})`;
        ctx.lineWidth = 3.5 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(targetCenter.x, targetCenter.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Central flash
        ctx.globalAlpha = (1 - t) * 0.9;
        const flashSz = 90 + t * 40;
        ctx.drawImage(
          atlas.goldGlow,
          targetCenter.x - flashSz / 2,
          targetCenter.y - flashSz / 2,
          flashSz,
          flashSz
        );

        // Chain arcs
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const pts of chainBolts) {
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.46 * fade})`;
          ctx.lineWidth = 5;
          drawPolyline(ctx, pts);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.92 * fade})`;
          ctx.lineWidth = 1.4;
          drawPolyline(ctx, pts);
        }

        for (const pt of anchors) {
          ctx.globalAlpha = fade * 0.9;
          ctx.drawImage(atlas.goldStar, pt.x - 14, pt.y - 14, 28, 28);
        }
        ctx.restore();
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 3. FireEmberCanvas (fire_low, 火花)
// ---------------------------------------------------------------------------

export const FireEmberCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1300,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 6);
    const embers = Array.from({ length: 7 }, (_, i) => {
      const dest = anchors[i % anchors.length];
      const delay = i * 0.045;
      const ctrl: Point = {
        x: (origin.x + dest.x) * 0.5 + (Math.random() - 0.5) * 45,
        y: Math.min(origin.y, dest.y) - (35 + Math.random() * 45),
      };
      return { dest, ctrl, delay, size: 22 + Math.random() * 10 };
    });

    return (ctx, p, _elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Warm ignition at origin (0 -> 0.25)
      if (p < 0.28) {
        const s1 = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.12;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.85;
        ctx.drawImage(atlas.fireGlow, origin.x - 28, origin.y - 28, 56, 56);
        ctx.restore();
      }

      // Stage 2 & 3: 7 glowing embers arcing + warm spark pops on cardRects
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const em of embers) {
        const start = 0.14 + em.delay;
        const flightDur = 0.42;
        if (p >= start && p <= start + flightDur) {
          const t = easeOutQuad((p - start) / flightDur);
          const pos = evalQuadBezier(origin, em.ctrl, em.dest, t);

          // Short trail
          for (let k = 1; k <= 3; k++) {
            const tt = Math.max(0, t - k * 0.07);
            const tp = evalQuadBezier(origin, em.ctrl, em.dest, tt);
            const sz = em.size * (1 - k * 0.22);
            ctx.globalAlpha = 0.45 * (1 - k * 0.25);
            ctx.drawImage(atlas.crimsonGlow, tp.x - sz / 2, tp.y - sz / 2, sz, sz);
          }

          ctx.globalAlpha = 0.95;
          ctx.drawImage(atlas.fireGlow, pos.x - em.size / 2, pos.y - em.size / 2, em.size, em.size);
        }

        // Impact pop
        const impStart = start + flightDur - 0.04;
        const impDur = 0.34;
        if (p >= impStart && p <= impStart + impDur) {
          const it = clamp01((p - impStart) / impDur);
          const alpha = Math.sin(it * Math.PI);
          const popSz = 34 * (0.6 + it * 0.8);
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(atlas.fireGlow, em.dest.x - popSz / 2, em.dest.y - popSz / 2, popSz, popSz);

          for (let s = 0; s < 4; s++) {
            const ang = (s / 4) * Math.PI * 2 + em.delay * 12;
            const r = it * 24;
            const sx = em.dest.x + Math.cos(ang) * r;
            const sy = em.dest.y + Math.sin(ang) * r - it * 10;
            ctx.globalAlpha = alpha;
            ctx.drawImage(atlas.goldStar, sx - 6, sy - 6, 12, 12);
          }
        }
      }
      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 4. FlamethrowerCanvas (fire_mid, 喷射火焰)
// ---------------------------------------------------------------------------

export const FlamethrowerCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1480,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 6);
    const leftPt = anchors.reduce((a, b) => (a.x < b.x ? a : b), anchors[0]);
    const rightPt = anchors.reduce((a, b) => (a.x > b.x ? a : b), anchors[0]);
    const sweepStart: Point = { x: leftPt.x - 24, y: leftPt.y };
    const sweepEnd: Point = { x: rightPt.x + 24, y: rightPt.y };

    const trailingEmbers = Array.from({ length: 18 }, (_, i) => ({
      anchor: anchors[i % anchors.length],
      vx: (Math.random() - 0.5) * 1.6,
      vy: -(1.0 + Math.random() * 1.8),
      size: 14 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
    }));

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Flame buildup at origin (0 -> 0.24)
      if (p < 0.28) {
        const s1 = easeOutQuad(Math.min(1, p / 0.2));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = s1 * 0.9;
        const sz = 42 + s1 * 24;
        ctx.drawImage(atlas.fireGlow, origin.x - sz / 2, origin.y - sz / 2, sz, sz);
        ctx.restore();
      }

      // Stage 2: Continuous sweeping orange-crimson flame jet (0.16 -> 0.76)
      if (p >= 0.16 && p <= 0.78) {
        const jetT = clamp01((p - 0.16) / 0.62);
        const reach = easeOutCubic(Math.min(1, jetT * 3.2));
        const fadeOut = jetT > 0.75 ? 1 - (jetT - 0.75) / 0.25 : 1;
        const sweepT = easeInOutCubic(jetT);
        const tip = lerpPoint(sweepStart, sweepEnd, sweepT);
        const currentEnd = lerpPoint(origin, tip, reach);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const steps = 18;
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const pt = lerpPoint(origin, currentEnd, frac);
          const wave = Math.sin(elapsed * 0.025 - frac * 8) * (4 + frac * 14);
          const dx = currentEnd.x - origin.x;
          const dy = currentEnd.y - origin.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const px = pt.x + nx * wave;
          const py = pt.y + ny * wave;

          const puffSz = (22 + frac * 46) * fadeOut;
          ctx.globalAlpha = (0.42 + 0.35 * (1 - frac * 0.4)) * fadeOut;
          ctx.drawImage(
            i % 3 === 0 ? atlas.crimsonGlow : atlas.fireGlow,
            px - puffSz / 2,
            py - puffSz / 2,
            puffSz,
            puffSz
          );
        }

        // Bright white-amber core line
        ctx.strokeStyle = `rgba(255, 244, 200, ${0.72 * fadeOut})`;
        ctx.lineWidth = 4 * fadeOut;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(currentEnd.x, currentEnd.y);
        ctx.stroke();

        ctx.restore();
      }

      // Stage 3: Trailing embers & warm impact flares on cardRects (0.42 -> 1.0)
      if (p >= 0.42) {
        const s3 = clamp01((p - 0.42) / 0.58);
        const alpha = Math.sin(s3 * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const em of trailingEmbers) {
          const ex = em.anchor.x + em.vx * s3 * 36;
          const ey = em.anchor.y + em.vy * s3 * 42;
          ctx.globalAlpha = alpha * (0.65 + 0.3 * Math.sin(elapsed * 0.02 + em.phase));
          ctx.drawImage(atlas.fireGlow, ex - em.size / 2, ey - em.size / 2, em.size, em.size);
        }
        ctx.restore();
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 5. VineWhipCanvas (grass_low, 藤鞭)
// ---------------------------------------------------------------------------

export const VineWhipCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1320,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 3);
    const vines = anchors.map((dest, idx) => {
      const dx = dest.x - origin.x;
      const dy = dest.y - origin.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const curveSign = idx % 2 === 0 ? 1 : -1;
      const ctrl: Point = {
        x: (origin.x + dest.x) * 0.5 + nx * curveSign * (45 + idx * 18),
        y: (origin.y + dest.y) * 0.5 + ny * curveSign * (45 + idx * 18),
      };
      return { dest, ctrl, delay: idx * 0.07 };
    });

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Botanical aura at origin (0 -> 0.25)
      if (p < 0.28) {
        const s1 = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.12;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.8;
        ctx.drawImage(atlas.emeraldGlow, origin.x - 28, origin.y - 28, 56, 56);
        ctx.restore();
      }

      // Stage 2: 3 animated emerald Bezier vines lashing out & snapping back (0.16 -> 0.72)
      for (const v of vines) {
        const start = 0.16 + v.delay;
        const dur = 0.48;
        if (p >= start && p <= start + dur) {
          const lt = (p - start) / dur;
          const extend = lt < 0.45 ? easeOutCubic(lt / 0.45) : 1 - easeInOutCubic((lt - 0.45) / 0.55);
          const steps = 20;
          const pts: Point[] = [];
          for (let i = 0; i <= steps; i++) {
            const t = (i / steps) * extend;
            pts.push(evalQuadBezier(origin, v.ctrl, v.dest, t));
          }

          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(6, 95, 70, 0.75)';
          ctx.lineWidth = 7.5;
          drawPolyline(ctx, pts);

          ctx.strokeStyle = 'rgba(16, 185, 129, 0.95)';
          ctx.lineWidth = 4.5;
          drawPolyline(ctx, pts);

          ctx.strokeStyle = 'rgba(167, 243, 208, 0.9)';
          ctx.lineWidth = 1.6;
          drawPolyline(ctx, pts);

          // Tip leaf bud
          const tip = pts[pts.length - 1];
          if (tip) {
            ctx.translate(tip.x, tip.y);
            ctx.rotate(elapsed * 0.01);
            ctx.drawImage(atlas.emeraldLeaf, -10, -10, 20, 20);
          }
          ctx.restore();
        }

        // Stage 3: Crisp leaf-spark impact on cardRects
        const impStart = start + 0.18;
        const impDur = 0.42;
        if (p >= impStart && p <= impStart + impDur) {
          const it = clamp01((p - impStart) / impDur);
          const alpha = Math.sin(it * Math.PI);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(atlas.emeraldGlow, v.dest.x - 24, v.dest.y - 24, 48, 48);

          for (let k = 0; k < 4; k++) {
            const ang = (k / 4) * Math.PI * 2 + v.delay * 10;
            const r = easeOutCubic(it) * 28;
            const lx = v.dest.x + Math.cos(ang) * r;
            const ly = v.dest.y + Math.sin(ang) * r;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang + it * 3);
            ctx.globalAlpha = alpha;
            ctx.drawImage(k % 2 === 0 ? atlas.emeraldLeaf : atlas.emeraldStar, -8, -8, 16, 16);
            ctx.restore();
          }
          ctx.restore();
        }
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 6. SolarBeamCanvas (grass_high, 日光束)
// ---------------------------------------------------------------------------

export const SolarBeamCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1540,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 6);
    const petals = anchors.flatMap((pt) =>
      Array.from({ length: 5 }, (_, i) => ({
        origin: pt,
        angle: (i / 5) * Math.PI * 2 + Math.random() * 0.5,
        dist: 26 + Math.random() * 34,
        size: 14 + Math.random() * 8,
      }))
    );

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Radiant emerald-gold sunlight gathering at origin (0 -> 0.40)
      if (p < 0.42) {
        const t = easeOutCubic(Math.min(1, p / 0.36));
        const fade = p > 0.36 ? 1 - (p - 0.36) / 0.06 : 1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = t * fade * 0.95;
        const sz = 44 + t * 62;
        ctx.drawImage(atlas.solarGlow, origin.x - sz / 2, origin.y - sz / 2, sz, sz);

        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + elapsed * 0.008;
          const r = (1 - t * 0.78) * 64;
          const mx = origin.x + Math.cos(ang) * r;
          const my = origin.y + Math.sin(ang) * r;
          ctx.drawImage(i % 2 === 0 ? atlas.goldStar : atlas.emeraldStar, mx - 9, my - 9, 18, 18);
        }
        ctx.restore();
      }

      // Stage 2: Massive sweeping solar beam (0.36 -> 0.78)
      if (p >= 0.36 && p <= 0.78) {
        const bt = clamp01((p - 0.36) / 0.42);
        const reach = easeOutCubic(Math.min(1, bt * 3.5));
        const widthMul = bt > 0.72 ? 1 - (bt - 0.72) / 0.28 : 1;
        const sweepOffset = Math.sin(bt * Math.PI) * 28;
        const endPt = lerpPoint(origin, { x: targetCenter.x + sweepOffset, y: targetCenter.y }, reach);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';

        ctx.strokeStyle = `rgba(163, 230, 53, ${0.38 * widthMul})`;
        ctx.lineWidth = 42 * widthMul;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPt.x, endPt.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 224, 71, ${0.72 * widthMul})`;
        ctx.lineWidth = 20 * widthMul;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPt.x, endPt.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.96 * widthMul})`;
        ctx.lineWidth = 8 * widthMul;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPt.x, endPt.y);
        ctx.stroke();

        ctx.globalAlpha = widthMul;
        ctx.drawImage(atlas.solarGlow, endPt.x - 45, endPt.y - 45, 90, 90);
        ctx.restore();
      }

      // Stage 3: Blooming petal & light shockwaves on target & cardRects (0.52 -> 1.0)
      if (p >= 0.52) {
        const st = clamp01((p - 0.52) / 0.48);
        const alpha = Math.sin(st * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const r1 = 20 + easeOutCubic(st) * 125;
        ctx.strokeStyle = `rgba(163, 230, 53, ${0.7 * (1 - st)})`;
        ctx.lineWidth = 3.5 * (1 - st * 0.5);
        ctx.beginPath();
        ctx.arc(targetCenter.x, targetCenter.y, r1, 0, Math.PI * 2);
        ctx.stroke();

        const r2 = 10 + easeOutCubic(st) * 85;
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.75 * (1 - st)})`;
        ctx.lineWidth = 2.5 * (1 - st * 0.5);
        ctx.beginPath();
        ctx.arc(targetCenter.x, targetCenter.y, r2, 0, Math.PI * 2);
        ctx.stroke();

        for (const pt of petals) {
          const r = easeOutCubic(st) * pt.dist;
          const px = pt.origin.x + Math.cos(pt.angle) * r;
          const py = pt.origin.y + Math.sin(pt.angle) * r - st * 12;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pt.angle + st * 2.5);
          ctx.globalAlpha = alpha;
          ctx.drawImage(atlas.goldPetal, -pt.size / 2, -pt.size / 2, pt.size, pt.size);
          ctx.restore();
        }
        ctx.restore();
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 7. WaterGunCanvas (water_low, 水枪)
// ---------------------------------------------------------------------------

export const WaterGunCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1280,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 4);
    const primaryDest = anchors[0];
    const droplets = anchors.flatMap((pt) =>
      Array.from({ length: 6 }, (_, i) => ({
        origin: pt,
        vx: Math.cos((i / 6) * Math.PI * 2) * (1.2 + Math.random() * 1.4),
        vy: Math.sin((i / 6) * Math.PI * 2) * (1.0 + Math.random() * 1.2) - 1.2,
        size: 12 + Math.random() * 8,
      }))
    );

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Pressurized aqua orb at origin (0 -> 0.24)
      if (p < 0.26) {
        const s1 = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.85;
        ctx.drawImage(atlas.cyanGlow, origin.x - 24, origin.y - 24, 48, 48);
        ctx.restore();
      }

      // Stage 2: Nimble pressurized cyan water stream (0.16 -> 0.66)
      if (p >= 0.16 && p <= 0.68) {
        const st = clamp01((p - 0.16) / 0.52);
        const reach = easeOutCubic(Math.min(1, st * 2.8));
        const fade = st > 0.72 ? 1 - (st - 0.72) / 0.28 : 1;
        const endPt = lerpPoint(origin, primaryDest, reach);

        const dx = endPt.x - origin.x;
        const dy = endPt.y - origin.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        const pts: Point[] = [];
        const segs = 16;
        for (let i = 0; i <= segs; i++) {
          const f = i / segs;
          const base = lerpPoint(origin, endPt, f);
          const osc = Math.sin(elapsed * 0.03 - f * 10) * (2.5 + f * 4);
          pts.push({ x: base.x + nx * osc, y: base.y + ny * osc });
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = `rgba(6, 182, 212, ${0.55 * fade})`;
        ctx.lineWidth = 11 * fade;
        drawPolyline(ctx, pts);

        ctx.strokeStyle = `rgba(103, 232, 249, ${0.85 * fade})`;
        ctx.lineWidth = 5.5 * fade;
        drawPolyline(ctx, pts);

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
        ctx.lineWidth = 2.2 * fade;
        drawPolyline(ctx, pts);
        ctx.restore();
      }

      // Stage 3: Crisp splash droplets on cardRects (0.42 -> 1.0)
      if (p >= 0.42) {
        const s3 = clamp01((p - 0.42) / 0.58);
        const alpha = Math.sin(s3 * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (const pt of anchors) {
          const r = 8 + easeOutCubic(s3) * 34;
          ctx.strokeStyle = `rgba(103, 232, 249, ${0.65 * (1 - s3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        for (const dr of droplets) {
          const dx = dr.origin.x + dr.vx * s3 * 30;
          const dy = dr.origin.y + dr.vy * s3 * 30 + s3 * s3 * 22;
          ctx.globalAlpha = alpha * 0.9;
          ctx.drawImage(atlas.cyanGlow, dx - dr.size / 2, dy - dr.size / 2, dr.size, dr.size);
        }
        ctx.restore();
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 8. WaterPulseCanvas (water_mid, 水之波动)
// ---------------------------------------------------------------------------

export const WaterPulseCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1440,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 5);
    const rings = [0, 0.08, 0.16, 0.24];

    return (ctx, p, _elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Concentric charging pulse at origin (0 -> 0.28)
      if (p < 0.3) {
        const s1 = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.12;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.85;
        ctx.drawImage(atlas.cyanGlow, origin.x - 32, origin.y - 32, 64, 64);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.7 * clamp01(s1)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 12 + s1 * 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Stage 2: Pulsing concentric cyan-blue energy rings traveling to target (0.20 -> 0.68)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const delay of rings) {
        const start = 0.2 + delay;
        const dur = 0.38;
        if (p >= start && p <= start + dur) {
          const t = easeInOutCubic((p - start) / dur);
          const pos = lerpPoint(origin, targetCenter, t);
          const rad = 14 + t * 28;
          const alpha = Math.sin(t * Math.PI);
          ctx.strokeStyle = `rgba(34, 211, 238, ${0.82 * alpha})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(224, 242, 254, ${0.9 * alpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rad * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Stage 3: Rippling outward across cardRects (0.50 -> 1.0)
      if (p >= 0.5) {
        const st = clamp01((p - 0.5) / 0.5);
        const alpha = Math.sin(st * Math.PI);
        for (const pt of anchors) {
          const r1 = 10 + easeOutCubic(st) * 48;
          const r2 = 6 + easeOutCubic(Math.max(0, st - 0.15) / 0.85) * 34;
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.75 * (1 - st)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r1, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(186, 230, 253, ${0.68 * (1 - st)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r2, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.8;
          ctx.drawImage(atlas.cyanStar, pt.x - 11, pt.y - 11, 22, 22);
        }
      }
      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 9. QuickAttackCanvas (normal_low, 电光一闪)
// ---------------------------------------------------------------------------

export const QuickAttackCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1250,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 5);
    const dashes = anchors.map((pt, idx) => {
      const prev = idx === 0 ? origin : anchors[idx - 1];
      return { from: prev, to: pt, delay: idx * 0.065 };
    });

    return (ctx, p, _elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Kinetic flash at origin (0 -> 0.22)
      if (p < 0.24) {
        const s1 = p < 0.14 ? p / 0.14 : 1 - (p - 0.14) / 0.1;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.9;
        ctx.drawImage(atlas.silverGlow, origin.x - 30, origin.y - 30, 60, 60);
        ctx.drawImage(atlas.whiteStar, origin.x - 18, origin.y - 18, 36, 36);
        ctx.restore();
      }

      // Stage 2 & 3: Rapid silver-white speed-dash streaks + star glints (0.16 -> 1.0)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const d of dashes) {
        const start = 0.16 + d.delay;
        const dur = 0.28;
        if (p >= start && p <= start + dur) {
          const t = easeOutCubic((p - start) / dur);
          const head = lerpPoint(d.from, d.to, t);
          const tail = lerpPoint(d.from, d.to, Math.max(0, t - 0.45));

          ctx.strokeStyle = `rgba(226, 232, 240, ${0.55 * (1 - t * 0.35)})`;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * (1 - t * 0.3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();

          ctx.globalAlpha = 0.9;
          ctx.drawImage(atlas.silverGlow, head.x - 18, head.y - 18, 36, 36);
        }

        // Star glint impact
        const impStart = start + 0.16;
        const impDur = 0.42;
        if (p >= impStart && p <= impStart + impDur) {
          const it = clamp01((p - impStart) / impDur);
          const alpha = Math.sin(it * Math.PI);
          const sz = 24 + it * 14;
          ctx.globalAlpha = alpha;
          ctx.drawImage(atlas.whiteStar, d.to.x - sz / 2, d.to.y - sz / 2, sz, sz);
        }
      }
      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 10. ConfusionCanvas (psychic_low, 念力)
// ---------------------------------------------------------------------------

export const ConfusionCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1350,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 5);
    const primary = getTargetCenter(target);
    const waveDelays = [0, 0.1, 0.2];
    const psiMotes = anchors.flatMap((pt) =>
      Array.from({ length: 5 }, (_, i) => ({
        center: pt,
        angle: (i / 5) * Math.PI * 2,
        radius: 18 + Math.random() * 18,
        size: 12 + Math.random() * 8,
      }))
    );

    return (ctx, p, elapsed, _dt, _w, _h, atlas) => {
      // Stage 1: Soft lavender/gold psychic aura at origin (0 -> 0.30)
      if (p < 0.32) {
        const s1 = p < 0.2 ? easeOutQuad(p / 0.2) : 1 - (p - 0.2) / 0.12;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(s1) * 0.8;
        ctx.drawImage(atlas.psiGlow, origin.x - 32, origin.y - 32, 64, 64);
        ctx.restore();
      }

      // Stage 2: Gentle lavender/gold psychic wave rings pulsing to target (0.20 -> 0.72)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < waveDelays.length; i++) {
        const start = 0.2 + waveDelays[i];
        const dur = 0.4;
        if (p >= start && p <= start + dur) {
          const t = easeInOutCubic((p - start) / dur);
          const pos = lerpPoint(origin, primary, t);
          const rad = 16 + t * 32;
          const alpha = Math.sin(t * Math.PI);
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(192, 132, 252, ${0.72 * alpha})`
              : `rgba(253, 224, 71, ${0.62 * alpha})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Stage 3: Floating psi motes & gentle rings around cardRects (0.48 -> 1.0)
      if (p >= 0.48) {
        const st = clamp01((p - 0.48) / 0.52);
        const alpha = Math.sin(st * Math.PI);
        for (const pt of anchors) {
          const rad = 14 + easeOutCubic(st) * 34;
          ctx.strokeStyle = `rgba(216, 180, 254, ${0.65 * (1 - st)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          ctx.stroke();
        }

        for (const m of psiMotes) {
          const ang = m.angle + elapsed * 0.004;
          const mx = m.center.x + Math.cos(ang) * m.radius;
          const my = m.center.y + Math.sin(ang) * m.radius - st * 14;
          ctx.globalAlpha = alpha * 0.9;
          ctx.drawImage(atlas.psiStar, mx - m.size / 2, my - m.size / 2, m.size, m.size);
        }
      }
      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// Export Map
// ---------------------------------------------------------------------------

export const TIERED_SKILL_CANVAS_MAP: Record<string, React.ComponentType<SkillCanvasProps>> = {
  electric_low: ElectricShockCanvas,
  electric_mid: ElectroBallCanvas,
  fire_low: FireEmberCanvas,
  fire_mid: FlamethrowerCanvas,
  grass_low: VineWhipCanvas,
  grass_high: SolarBeamCanvas,
  water_low: WaterGunCanvas,
  water_mid: WaterPulseCanvas,
  normal_low: QuickAttackCanvas,
  psychic_low: ConfusionCanvas,
};

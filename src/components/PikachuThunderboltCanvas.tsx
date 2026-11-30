import React, { useEffect, useRef } from 'react';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PikachuThunderboltCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

interface Point {
  x: number;
  y: number;
}

interface TaperedBolt {
  points: Point[];
  baseWidth: number;
  coreWidth: number;
  tint: 'gold' | 'amber';
  alphaMul: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  tint: 'gold' | 'amber';
  trail: Point[];
}

interface StarParticle {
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

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
}

interface ChargeOrb {
  angle: number;
  startDist: number;
  speed: number;
  size: number;
  tint: 'gold' | 'amber';
}

// ---------------------------------------------------------------------------
// Offscreen Sprite Pre-renderer (Zero-dependency, ~10x faster than shadowBlur)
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
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(0.65, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;

  // Soft halo
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.3, 'rgba(255, 232, 110, 0.55)');
  grad.addColorStop(1, 'rgba(255, 200, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point anime sparkle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.44;
  const inner = size * 0.08;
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

function createSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, r * 0.1, r, r, r);
  grad.addColorStop(0, 'rgba(226, 232, 240, 0.42)');
  grad.addColorStop(0.55, 'rgba(148, 163, 184, 0.18)');
  grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Midpoint-displacement fractal lightning generator
// ---------------------------------------------------------------------------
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

function strokePolylineChunk(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  startIdx: number,
  endIdx: number,
  width: number
) {
  if (endIdx <= startIdx) return;
  ctx.lineWidth = Math.max(0.4, width);
  ctx.beginPath();
  ctx.moveTo(points[startIdx].x, points[startIdx].y);
  for (let i = startIdx + 1; i <= endIdx; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

// 3-chunk tapered polyline renderer: preserves crisp taper at 60fps for 30+ bolts
function drawTaperedBolt(
  ctx: CanvasRenderingContext2D,
  bolt: TaperedBolt,
  globalAlpha: number
) {
  const { points, baseWidth, coreWidth, tint, alphaMul } = bolt;
  if (points.length < 2) return;
  const last = points.length - 1;
  const idx1 = Math.max(1, Math.floor(last * 0.35));
  const idx2 = Math.max(idx1, Math.floor(last * 0.72));

  const outerColor =
    tint === 'gold'
      ? `rgba(255, 204, 0, ${0.36 * globalAlpha * alphaMul})`
      : `rgba(255, 148, 0, ${0.32 * globalAlpha * alphaMul})`;
  const midColor =
    tint === 'gold'
      ? `rgba(255, 242, 118, ${0.72 * globalAlpha * alphaMul})`
      : `rgba(255, 224, 78, ${0.66 * globalAlpha * alphaMul})`;
  const coreColor =
    tint === 'gold'
      ? `rgba(255, 255, 255, ${0.96 * globalAlpha * alphaMul})`
      : `rgba(255, 253, 224, ${0.94 * globalAlpha * alphaMul})`;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  const passes: Array<{ color: string; width: number }> = [
    { color: outerColor, width: baseWidth },
    { color: midColor, width: baseWidth * 0.52 },
    { color: coreColor, width: coreWidth },
  ];

  for (const pass of passes) {
    ctx.strokeStyle = pass.color;
    strokePolylineChunk(ctx, points, 0, idx1, pass.width);
    strokePolylineChunk(ctx, points, idx1, idx2, pass.width * 0.72);
    strokePolylineChunk(ctx, points, idx2, last, pass.width * 0.42);
  }

  ctx.restore();
}

function drawJaggedShockwaveRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number,
  tint: 'gold' | 'amber'
) {
  if (radius <= 2 || alpha <= 0.01) return;
  const segments = 32;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const jitter = i === segments ? 0 : (Math.sin(i * 7.3 + radius * 0.15) * 4.5);
    const r = radius + jitter;
    const px = center.x + Math.cos(a) * r;
    const py = center.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle =
    tint === 'gold'
      ? `rgba(255, 214, 51, ${alpha * 0.62})`
      : `rgba(255, 176, 32, ${alpha * 0.56})`;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle =
    tint === 'gold'
      ? `rgba(255, 255, 255, ${alpha * 0.86})`
      : `rgba(255, 250, 210, ${alpha * 0.82})`;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  ctx.restore();
}

export const PikachuThunderboltCanvas: React.FC<PikachuThunderboltCanvasProps> = ({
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

    // Pre-render offscreen glow sprites (0 KB external deps, fast drawImage)
    const goldGlowSprite = createGlowSprite(
      48,
      'rgba(255, 255, 255, 0.96)',
      'rgba(255, 224, 30, 0.58)',
      'rgba(255, 165, 0, 0)'
    );
    const amberGlowSprite = createGlowSprite(
      48,
      'rgba(255, 250, 215, 0.94)',
      'rgba(255, 180, 20, 0.52)',
      'rgba(245, 120, 0, 0)'
    );
    const starSprite = createStarSprite(32);
    const smokeSprite = createSmokeSprite(48);

    // Compute dual-cheek launch geometry -> forward merge point toward target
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

    const cheekA: Point = { x: origin.x + px * 11, y: origin.y + py * 11 };
    const cheekB: Point = { x: origin.x - px * 11, y: origin.y - py * 11 };
    const mergePt: Point = { x: origin.x + ux * 22, y: origin.y + uy * 22 };

    // Anchor points on task cards (or target center fallback)
    const anchors: Point[] =
      cardRects.length > 0
        ? cardRects.slice(0, 6).map((r) => ({
            x: r.x + r.width * (0.26 + Math.random() * 0.48),
            y: r.y + r.height * (0.28 + Math.random() * 0.44),
          }))
        : [targetCenter];

    const primaryImpact = anchors[0];

    // Pre-seed 26 inward charge orbs (0 - 280ms)
    const chargeOrbs: ChargeOrb[] = Array.from({ length: 26 }, (_, i) => ({
      angle: (i / 26) * Math.PI * 2 + Math.random() * 0.3,
      startDist: 42 + Math.random() * 50,
      speed: 0.78 + Math.random() * 0.52,
      size: 10 + Math.random() * 12,
      tint: i % 4 === 0 ? 'amber' : 'gold',
    }));

    const sparks: SparkParticle[] = [];
    const stars: StarParticle[] = [];
    const smokes: SmokePuff[] = [];

    let burstWave1 = false;
    let burstWave2 = false;
    let smokeSpawned = false;
    let lastBoltRebuild = -999;
    let cachedBolts: TaperedBolt[] = [];

    const spawnParticleWave = (sparkCount: number, starCount: number) => {
      for (let i = 0; i < sparkCount; i++) {
        // Mix impact anchors, beam corridor, and full-viewport scatter
        const roll = i % 5;
        let anchor: Point;
        if (roll === 0) {
          const beamT = 0.2 + Math.random() * 0.72;
          anchor = {
            x: mergePt.x + (primaryImpact.x - mergePt.x) * beamT,
            y: mergePt.y + (primaryImpact.y - mergePt.y) * beamT,
          };
        } else if (roll === 4) {
          anchor = {
            x: Math.random() * w,
            y: Math.random() * h,
          };
        } else {
          anchor = anchors[i % anchors.length];
        }

        const angle = Math.random() * Math.PI * 2;
        const speed = 2.0 + Math.random() * 6.2;
        sparks.push({
          x: anchor.x + (Math.random() - 0.5) * 32,
          y: anchor.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.65,
          life: 0,
          maxLife: 400 + Math.random() * 460,
          size: 8 + Math.random() * 12,
          tint: i % 4 === 0 ? 'amber' : 'gold',
          trail: [],
        });
      }

      for (let i = 0; i < starCount; i++) {
        const roll = i % 4;
        let anchor: Point;
        if (roll === 0) {
          const beamT = 0.2 + Math.random() * 0.75;
          anchor = {
            x: mergePt.x + (primaryImpact.x - mergePt.x) * beamT,
            y: mergePt.y + (primaryImpact.y - mergePt.y) * beamT,
          };
        } else if (roll === 3) {
          anchor = {
            x: Math.random() * w,
            y: Math.random() * h,
          };
        } else {
          anchor = anchors[i % anchors.length];
        }

        const angle = Math.random() * Math.PI * 2;
        const speed = 0.7 + Math.random() * 2.8;
        stars.push({
          x: anchor.x + (Math.random() - 0.5) * 64,
          y: anchor.y + (Math.random() - 0.5) * 44,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.4,
          life: 0,
          maxLife: 480 + Math.random() * 540,
          size: 10 + Math.random() * 15,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.09,
        });
      }
    };

    const spawnSmokePuffs = () => {
      for (let i = 0; i < 16; i++) {
        const anchor = anchors[i % anchors.length];
        smokes.push({
          x: anchor.x + (Math.random() - 0.5) * 58,
          y: anchor.y + (Math.random() - 0.5) * 24,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.45 - Math.random() * 0.8,
          life: 0,
          maxLife: 460 + Math.random() * 300,
          size: 24 + Math.random() * 24,
          alpha: 0.3 + Math.random() * 0.2,
        });
      }
    };

    const rebuildBolts = (elapsed: number) => {
      const bolts: TaperedBolt[] = [];

      // 1. Dual-cheek convergence arcs into mergePt + amber spark arc
      bolts.push({
        points: generateFractalBolt(cheekA, mergePt, 5, 3),
        baseWidth: 2.4,
        coreWidth: 0.75,
        tint: 'gold',
        alphaMul: 0.96,
      });
      bolts.push({
        points: generateFractalBolt(cheekB, mergePt, 5, 3),
        baseWidth: 2.4,
        coreWidth: 0.75,
        tint: 'gold',
        alphaMul: 0.96,
      });
      bolts.push({
        points: generateFractalBolt(origin, mergePt, 6, 3),
        baseWidth: 2.0,
        coreWidth: 0.65,
        tint: 'amber',
        alphaMul: 0.85,
      });

      // 2. 4 Radial Poké Ball corona whips around Pikachu
      for (let c = 0; c < 4; c++) {
        const ang = (c / 4) * Math.PI * 2 + Math.random() * 1.1;
        const reach = 26 + Math.random() * 30;
        const endPt: Point = {
          x: origin.x + Math.cos(ang) * reach,
          y: origin.y + Math.sin(ang) * reach,
        };
        bolts.push({
          points: generateFractalBolt(origin, endPt, 9, 3),
          baseWidth: 2.4,
          coreWidth: 0.6,
          tint: c % 2 === 0 ? 'gold' : 'amber',
          alphaMul: 0.86,
        });
      }

      // 3. Braided primary torrent: 1 main gold + 3 escort gold + 3 amber-gold filaments
      const mainPts = generateFractalBolt(mergePt, primaryImpact, 38, 5);
      bolts.push({
        points: mainPts,
        baseWidth: 7.4,
        coreWidth: 1.6,
        tint: 'gold',
        alphaMul: 1,
      });

      const escortPts1 = generateFractalBolt(mergePt, primaryImpact, 48, 5);
      bolts.push({
        points: escortPts1,
        baseWidth: 4.8,
        coreWidth: 1.0,
        tint: 'gold',
        alphaMul: 0.92,
      });

      const escortPts2 = generateFractalBolt(mergePt, primaryImpact, 56, 5);
      bolts.push({
        points: escortPts2,
        baseWidth: 4.2,
        coreWidth: 0.9,
        tint: 'gold',
        alphaMul: 0.88,
      });

      const escortPts3 = generateFractalBolt(mergePt, primaryImpact, 62, 5);
      bolts.push({
        points: escortPts3,
        baseWidth: 3.4,
        coreWidth: 0.8,
        tint: 'gold',
        alphaMul: 0.82,
      });

      const amberPts1 = generateFractalBolt(mergePt, primaryImpact, 54, 5);
      bolts.push({
        points: amberPts1,
        baseWidth: 3.6,
        coreWidth: 0.85,
        tint: 'amber',
        alphaMul: 0.9,
      });

      const amberPts2 = generateFractalBolt(mergePt, primaryImpact, 46, 5);
      bolts.push({
        points: amberPts2,
        baseWidth: 2.8,
        coreWidth: 0.7,
        tint: 'amber',
        alphaMul: 0.84,
      });

      const amberPts3 = generateFractalBolt(mergePt, primaryImpact, 38, 5);
      bolts.push({
        points: amberPts3,
        baseWidth: 2.4,
        coreWidth: 0.65,
        tint: 'amber',
        alphaMul: 0.78,
      });

      // 4. Direct multi-card fan-out bolts from mergePt to every additional card
      const fanOutPolylines: Point[][] = [mainPts, escortPts1];
      for (let i = 1; i < anchors.length; i++) {
        const fanPts = generateFractalBolt(mergePt, anchors[i], 30, 5);
        fanOutPolylines.push(fanPts);
        bolts.push({
          points: fanPts,
          baseWidth: 4.4,
          coreWidth: 0.95,
          tint: i % 3 === 0 ? 'amber' : 'gold',
          alphaMul: 0.92,
        });
      }

      // 5. 16 primary branch forks + 10 second-order hairline sub-forks
      for (let f = 0; f < 16; f++) {
        const srcPoly = fanOutPolylines[f % fanOutPolylines.length];
        const idx = Math.floor(srcPoly.length * (0.14 + (f % 6) * 0.14));
        const forkStart = srcPoly[Math.min(idx, srcPoly.length - 1)];
        const spreadAngle =
          Math.atan2(uy, ux) + (Math.random() - 0.5) * Math.PI * 1.55;
        const reach = 95 + Math.random() * 140;
        const forkEnd: Point = {
          x: forkStart.x + Math.cos(spreadAngle) * reach,
          y: forkStart.y + Math.sin(spreadAngle) * reach,
        };
        const forkPts = generateFractalBolt(forkStart, forkEnd, 18, 4);
        bolts.push({
          points: forkPts,
          baseWidth: 3.1,
          coreWidth: 0.68,
          tint: f % 3 === 0 ? 'amber' : 'gold',
          alphaMul: 0.9,
        });

        // 2nd-order hairline sub-fork
        if (f < 10 && forkPts.length > 3) {
          const subStart = forkPts[Math.floor(forkPts.length * 0.52)];
          const subAngle = spreadAngle + (Math.random() - 0.5) * 1.5;
          const subReach = 45 + Math.random() * 65;
          const subEnd: Point = {
            x: subStart.x + Math.cos(subAngle) * subReach,
            y: subStart.y + Math.sin(subAngle) * subReach,
          };
          bolts.push({
            points: generateFractalBolt(subStart, subEnd, 11, 3),
            baseWidth: 1.9,
            coreWidth: 0.5,
            tint: f % 2 === 0 ? 'gold' : 'amber',
            alphaMul: 0.8,
          });
        }
      }

      // 6. Chain lightning across task cards
      for (let i = 0; i < anchors.length - 1; i++) {
        bolts.push({
          points: generateFractalBolt(anchors[i], anchors[i + 1], 20, 4),
          baseWidth: 3.2,
          coreWidth: 0.7,
          tint: i % 2 === 0 ? 'gold' : 'amber',
          alphaMul: 0.92,
        });
      }

      // 7. Full-stage roaming electric cage arcs across target bounding box
      const stagePadding = 12;
      const sx0 = target.x + stagePadding;
      const sx1 = target.x + target.width - stagePadding;
      const sy0 = target.y + 42;
      const sy1 = target.y + target.height - 24;
      for (let e = 0; e < 5; e++) {
        const p0: Point = {
          x: sx0 + Math.random() * Math.max(40, sx1 - sx0) * 0.45,
          y: sy0 + Math.random() * Math.max(40, sy1 - sy0),
        };
        const p1: Point = {
          x: sx0 + Math.max(40, sx1 - sx0) * (0.55 + Math.random() * 0.45),
          y: sy0 + Math.random() * Math.max(40, sy1 - sy0),
        };
        bolts.push({
          points: generateFractalBolt(p0, p1, 20, 4),
          baseWidth: 2.8,
          coreWidth: 0.65,
          tint: e % 2 === 0 ? 'amber' : 'gold',
          alphaMul: 0.86,
        });
      }

      // 7b. Full-Screen Radial Lightning Tendrils shooting out to viewport edges & corners
      const maxSpan = Math.hypot(w, h) * 0.65;
      for (let rIdx = 0; rIdx < 12; rIdx++) {
        const src = rIdx < 4 ? origin : primaryImpact;
        const baseAng = (rIdx / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const reach = maxSpan * (0.55 + Math.random() * 0.5);
        const endPt: Point = {
          x: Math.max(-20, Math.min(w + 20, src.x + Math.cos(baseAng) * reach)),
          y: Math.max(-20, Math.min(h + 20, src.y + Math.sin(baseAng) * reach)),
        };
        const radialPts = generateFractalBolt(src, endPt, 46, 5);
        bolts.push({
          points: radialPts,
          baseWidth: rIdx % 3 === 0 ? 4.0 : 2.9,
          coreWidth: rIdx % 3 === 0 ? 0.9 : 0.65,
          tint: rIdx % 3 === 0 ? 'amber' : 'gold',
          alphaMul: 0.88,
        });

        // Split branch off outer half of full-screen tendril
        if (rIdx % 2 === 0 && radialPts.length > 4) {
          const bStart = radialPts[Math.floor(radialPts.length * (0.45 + Math.random() * 0.25))];
          const bAng = baseAng + (Math.random() - 0.5) * 1.1;
          const bReach = 80 + Math.random() * 140;
          const bEnd: Point = {
            x: bStart.x + Math.cos(bAng) * bReach,
            y: bStart.y + Math.sin(bAng) * bReach,
          };
          bolts.push({
            points: generateFractalBolt(bStart, bEnd, 20, 4),
            baseWidth: 2.2,
            coreWidth: 0.55,
            tint: 'gold',
            alphaMul: 0.8,
          });
        }
      }

      // 7c. Cross-Viewport Perimeter & Sky-to-Floor High-Voltage Arcs (full-screen 0..w, 0..h)
      for (let v = 0; v < 7; v++) {
        const edgePick = v % 4;
        let p0: Point;
        let p1: Point;
        if (edgePick === 0) {
          // Left margin to right margin across full screen
          p0 = { x: Math.random() * (w * 0.22), y: Math.random() * h };
          p1 = { x: w * (0.78 + Math.random() * 0.22), y: Math.random() * h };
        } else if (edgePick === 1) {
          // Top edge sky-arc down to lower quadrant
          p0 = { x: Math.random() * w, y: Math.random() * (h * 0.16) };
          p1 = { x: Math.random() * w, y: h * (0.68 + Math.random() * 0.3) };
        } else if (edgePick === 2) {
          // Left-outer space crackling into task list
          p0 = { x: Math.random() * (w * 0.28), y: Math.random() * h };
          p1 = anchors[v % anchors.length];
        } else {
          // Right-outer space crackling into top/bottom corners
          p0 = origin;
          p1 = { x: w * (0.08 + Math.random() * 0.84), y: v % 2 === 0 ? 18 : h - 18 };
        }
        bolts.push({
          points: generateFractalBolt(p0, p1, 38, 5),
          baseWidth: 2.7,
          coreWidth: 0.65,
          tint: v % 2 === 0 ? 'gold' : 'amber',
          alphaMul: 0.8,
        });
      }

      // 8. Card surface static crackles (2 per card, up to 6 cards)
      if (elapsed < 940) {
        for (let i = 0; i < Math.min(cardRects.length, 6); i++) {
          const r = cardRects[i];
          for (let k = 0; k < 2; k++) {
            const p0: Point = {
              x: r.x + r.width * (0.1 + Math.random() * 0.3),
              y: r.y + r.height * (0.2 + Math.random() * 0.6),
            };
            const p1: Point = {
              x: r.x + r.width * (0.6 + Math.random() * 0.32),
              y: r.y + r.height * (0.15 + Math.random() * 0.7),
            };
            bolts.push({
              points: generateFractalBolt(p0, p1, 9, 3),
              baseWidth: 2.4,
              coreWidth: 0.6,
              tint: (i + k) % 2 === 0 ? 'amber' : 'gold',
              alphaMul: 0.84,
            });
          }
        }
      }

      cachedBolts = bolts;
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
      // Phase 1: Dual-Cheek Charge, Corona Whips & 26 Inward Orbs (0 - 280ms)
      // ---------------------------------------------------------------------
      if (elapsed < 340) {
        const chargeP = Math.min(1, elapsed / 280);
        const fadeOut = elapsed > 280 ? Math.max(0, 1 - (elapsed - 280) / 60) : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.9 * fadeOut;

        // Glowing cheek nodes & forward convergence flare
        const cheekSize = 20 + chargeP * 16;
        ctx.drawImage(
          goldGlowSprite,
          cheekA.x - cheekSize * 0.5,
          cheekA.y - cheekSize * 0.5,
          cheekSize,
          cheekSize
        );
        ctx.drawImage(
          goldGlowSprite,
          cheekB.x - cheekSize * 0.5,
          cheekB.y - cheekSize * 0.5,
          cheekSize,
          cheekSize
        );
        const mergeSize = 18 + chargeP * 26;
        ctx.drawImage(
          goldGlowSprite,
          mergePt.x - mergeSize * 0.5,
          mergePt.y - mergeSize * 0.5,
          mergeSize,
          mergeSize
        );

        // 26 inward converging orbs
        for (const orb of chargeOrbs) {
          const dist = Math.max(0, orb.startDist * (1 - chargeP * orb.speed));
          const ox = mergePt.x + Math.cos(orb.angle) * dist;
          const oy = mergePt.y + Math.sin(orb.angle) * dist;
          const sprite = orb.tint === 'gold' ? goldGlowSprite : amberGlowSprite;
          ctx.drawImage(sprite, ox - orb.size * 0.5, oy - orb.size * 0.5, orb.size, orb.size);
        }

        // Crackling corona arcs whipping around Poké Ball during charge
        if (chargeP > 0.25 && Math.random() > 0.25) {
          for (let c = 0; c < 4; c++) {
            const ang = (c / 4) * Math.PI * 2 + elapsed * 0.015;
            const reach = 18 + chargeP * 20;
            const endPt: Point = {
              x: origin.x + Math.cos(ang) * reach,
              y: origin.y + Math.sin(ang) * reach,
            };
            drawTaperedBolt(
              ctx,
              {
                points: generateFractalBolt(origin, endPt, 6, 2),
                baseWidth: 2.0,
                coreWidth: 0.6,
                tint: c % 2 === 0 ? 'gold' : 'amber',
                alphaMul: chargeP * fadeOut,
              },
              1
            );
          }
        }

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 2: Stage Ambient Flash, Muzzle Flare, God-Rays & Shockwave Rings
      // ---------------------------------------------------------------------
      if (elapsed >= 270 && elapsed <= 640) {
        // Full-viewport golden electric ambient flash (270 - 460ms)
        if (elapsed <= 460) {
          const ambP = (elapsed - 270) / 190;
          const ambAlpha = Math.sin(ambP * Math.PI) * 0.2;
          const ambR = Math.max(160, Math.max(w, h) * 0.92);
          const ambGrad = ctx.createRadialGradient(
            primaryImpact.x,
            primaryImpact.y,
            0,
            primaryImpact.x,
            primaryImpact.y,
            ambR
          );
          ambGrad.addColorStop(0, `rgba(255, 228, 90, ${ambAlpha})`);
          ambGrad.addColorStop(0.45, `rgba(250, 204, 21, ${ambAlpha * 0.5})`);
          ambGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = ambGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Impact burst + muzzle flare + 12 god-ray spokes (270 - 420ms)
        if (elapsed <= 420) {
          const flashP = Math.min(1, (elapsed - 270) / 150);
          const flashAlpha = Math.sin(flashP * Math.PI);

          if (!burstWave1) {
            burstWave1 = true;
            spawnParticleWave(58, 36);
          }

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = flashAlpha * 0.9;

          const r = Math.max(12, 118 * (0.45 + flashP * 0.85));
          ctx.drawImage(goldGlowSprite, primaryImpact.x - r, primaryImpact.y - r, r * 2, r * 2);

          // Launch muzzle flare at mergePt
          const mr = Math.max(10, 46 * (0.5 + flashP * 0.6));
          ctx.drawImage(goldGlowSprite, mergePt.x - mr, mergePt.y - mr, mr * 2, mr * 2);
          ctx.strokeStyle = `rgba(255, 250, 210, ${flashAlpha * 0.72})`;
          ctx.lineWidth = 1.2;
          for (let m = 0; m < 6; m++) {
            const ang = (m / 6) * Math.PI * 2 + 0.15;
            const len = 24 + (m % 2) * 14;
            ctx.beginPath();
            ctx.moveTo(mergePt.x, mergePt.y);
            ctx.lineTo(mergePt.x + Math.cos(ang) * len, mergePt.y + Math.sin(ang) * len);
            ctx.stroke();
          }

          // 12 alternating long/short god-ray spokes at primaryImpact
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 12; k++) {
            const ang = (k / 12) * Math.PI * 2 + 0.2;
            const len = k % 2 === 0 ? 124 : 58;
            ctx.beginPath();
            ctx.moveTo(primaryImpact.x, primaryImpact.y);
            ctx.lineTo(
              primaryImpact.x + Math.cos(ang) * len,
              primaryImpact.y + Math.sin(ang) * len
            );
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3 staggered expanding jagged electric shockwave rings (including wide screen wave)
        if (elapsed >= 270 && elapsed <= 550) {
          const p1 = (elapsed - 270) / 280;
          drawJaggedShockwaveRing(
            ctx,
            primaryImpact,
            16 + p1 * 155,
            (1 - p1) * 0.85,
            'gold'
          );
        }
        if (elapsed >= 320 && elapsed <= 620) {
          const p2 = (elapsed - 320) / 300;
          drawJaggedShockwaveRing(
            ctx,
            primaryImpact,
            18 + p2 * 240,
            (1 - p2) * 0.72,
            'amber'
          );
        }
        if (elapsed >= 300 && elapsed <= 640) {
          const p3 = (elapsed - 300) / 340;
          drawJaggedShockwaveRing(
            ctx,
            primaryImpact,
            30 + p3 * 360,
            (1 - p3) * 0.45,
            'gold'
          );
        }
      }

      // Secondary particle surge wave at 540ms
      if (elapsed >= 540 && !burstWave2) {
        burstWave2 = true;
        spawnParticleWave(38, 22);
      }

      // ---------------------------------------------------------------------
      // Phase 3: Sustained Braided Torrent & Electric Web (270 - 980ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 270 && elapsed <= 980) {
        if (elapsed - lastBoltRebuild > 38) {
          lastBoltRebuild = elapsed;
          rebuildBolts(elapsed);
        }

        const fadeIn = Math.min(1, (elapsed - 270) / 50);
        const fadeOut = elapsed > 790 ? Math.max(0, 1 - (elapsed - 790) / 190) : 1;
        const strobe = 0.86 + 0.14 * Math.sin(elapsed * 0.095);
        const boltAlpha = fadeIn * fadeOut * strobe;

        for (const bolt of cachedBolts) {
          drawTaperedBolt(ctx, bolt, boltAlpha);
        }

        // Glow sprites at cheek merge & impact anchors
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = boltAlpha * 0.88;
        ctx.drawImage(goldGlowSprite, mergePt.x - 18, mergePt.y - 18, 36, 36);
        for (const anchor of anchors) {
          ctx.drawImage(goldGlowSprite, anchor.x - 20, anchor.y - 20, 40, 40);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 4: Curved-Trail Sparks + Twinkling 4-Point Stars + Smoke Puffs
      // ---------------------------------------------------------------------
      if (elapsed >= 860 && !smokeSpawned) {
        smokeSpawned = true;
        spawnSmokePuffs();
      }

      // Update & draw sparks with 6-frame curved trail history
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

        s.vy += 0.045 * (dt / 16);
        s.vx *= 0.965;
        s.vy *= 0.965;
        s.x += s.vx * (dt / 16);
        s.y += s.vy * (dt / 16);

        const alpha = 1 - s.life / s.maxLife;
        if (s.trail.length >= 2) {
          ctx.strokeStyle =
            s.tint === 'gold'
              ? `rgba(255, 236, 110, ${alpha * 0.88})`
              : `rgba(255, 194, 52, ${alpha * 0.84})`;
          ctx.lineWidth = 1.45 * alpha;
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let j = 1; j < s.trail.length; j++) {
            ctx.lineTo(s.trail[j].x, s.trail[j].y);
          }
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        const sprite = s.tint === 'gold' ? goldGlowSprite : amberGlowSprite;
        const sz = s.size * (0.5 + 0.5 * alpha);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }

      // Update & draw twinkling 4-point star sparkles
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.x += st.vx * (dt / 16);
        st.y += st.vy * (dt / 16);
        st.vx *= 0.97;
        st.vy *= 0.97;

        const lifeRatio = st.life / st.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.022 + st.phase);
        const alpha = Math.sin(lifeRatio * Math.PI) * twinkle;
        const sz = st.size * (0.75 + 0.35 * twinkle);

        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.rotate(st.life * st.rotSpeed);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(starSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // Update & draw soft rising aftershock smoke puffs
      if (smokes.length > 0) {
        ctx.save();
        for (let i = smokes.length - 1; i >= 0; i--) {
          const sm = smokes[i];
          sm.life += dt;
          if (sm.life >= sm.maxLife) {
            smokes.splice(i, 1);
            continue;
          }
          sm.x += sm.vx * (dt / 16);
          sm.y += sm.vy * (dt / 16);
          const p = sm.life / sm.maxLife;
          const alpha = Math.sin(p * Math.PI) * sm.alpha;
          const sz = sm.size * (0.8 + p * 0.75);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(smokeSprite, sm.x - sz * 0.5, sm.y - sz * 0.5, sz, sz);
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

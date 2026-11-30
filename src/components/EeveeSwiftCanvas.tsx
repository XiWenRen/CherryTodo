import React, { useEffect, useRef } from 'react';
import type { RectBox } from './PikachuThunderboltCanvas';

interface EeveeSwiftCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

interface Point {
  x: number;
  y: number;
}

interface OrbitStarMote {
  baseAngle: number;
  spinRate: number;
  startDist: number;
  speed: number;
  size: number;
  phase: number;
  isStar: boolean;
}

interface SwiftStarProjectile {
  startPt: Point;
  endPt: Point;
  perpX: number;
  perpY: number;
  arcOffset: number;
  launchMs: number;
  flightMs: number;
  size: number;
  rotOffset: number;
  rotSpeed: number;
  lastWakeMs: number;
  impacted: boolean;
  anchorIdx: number;
}

interface WakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  kind: 'miniStar' | 'diamond';
}

interface StarPulseRing {
  center: Point;
  startMs: number;
  durationMs: number;
  maxRadius: number;
  rotation: number;
}

interface ScatterStarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swirl: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  kind: 'miniStar' | 'diamond';
}

// ---------------------------------------------------------------------------
// Offscreen Sprite Pre-renderers (Zero-dependency, zero shadowBlur)
// ---------------------------------------------------------------------------

/** Tight subtle halo sprite (48x48) — strictly used at <=1.15x size & <=0.24 alpha */
function createTightStarHaloSprite(size = 48): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, r * 0.15, r, r, r);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  grad.addColorStop(0.55, 'rgba(250, 204, 21, 0.32)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** Razor-crisp 5-pointed anime gold star with cel bevel & #D97706 rim (no baked fog) */
function createSwiftStarSprite(size = 48): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.44;
  const innerR = outerR * 0.42;

  // 10 vertices of the 5-pointed star (top point straight up)
  const verts: Point[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outerR : innerR;
    verts.push({
      x: cx + Math.cos(angle) * rad,
      y: cy + Math.sin(angle) * rad,
    });
  }

  // Base #FACC15 fill
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < verts.length; i++) {
    ctx.lineTo(verts[i].x, verts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = '#FACC15';
  ctx.fill();

  // Cel bevel facets from center to vertices
  for (let i = 0; i < 10; i++) {
    const p1 = verts[i];
    const p2 = verts[(i + 1) % 10];
    const midX = (p1.x + p2.x) * 0.5 - cx;
    const midY = (p1.y + p2.y) * 0.5 - cy;
    const lightDot = midX * -0.7 + midY * -0.7;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.closePath();
    if (lightDot > 0.8) {
      ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
      ctx.fill();
    } else if (lightDot < -1.2) {
      ctx.fillStyle = 'rgba(217, 119, 6, 0.34)';
      ctx.fill();
    }
  }

  // Crisp #D97706 rim
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < verts.length; i++) {
    ctx.lineTo(verts[i].x, verts[i].y);
  }
  ctx.closePath();
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 1.45;
  ctx.strokeStyle = '#D97706';
  ctx.stroke();

  // Bright #FFFFFF specular inner core star
  const coreOuter = outerR * 0.4;
  const coreInner = innerR * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? coreOuter : coreInner;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  return c;
}

/** Crisp 4-point white-gold diamond glint sprite (32x32) */
function createDiamondSparkleSprite(size = 32): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;

  const outer = size * 0.46;
  const inner = size * 0.095;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FACC15';
  ctx.fill();

  // Crisp inner white glint
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer * 0.72 : inner * 0.68;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  return c;
}

// ---------------------------------------------------------------------------
// Geometry & Delicate Star Pulse Helpers
// ---------------------------------------------------------------------------

/** Straight-to-lightly-curved crisp ballistic ray (tiny ±10..26px perpendicular arc) */
function evalLinearOrSlightArc(star: SwiftStarProjectile, t: number): Point {
  const clamped = Math.max(0, Math.min(1, t));
  // Snappy ballistic ease: fast exit, crisp arrival
  const u = 1 - Math.pow(1 - clamped, 1.32);
  const arc = Math.sin(u * Math.PI) * star.arcOffset;
  return {
    x: star.startPt.x + (star.endPt.x - star.startPt.x) * u + star.perpX * arc,
    y: star.startPt.y + (star.endPt.y - star.startPt.y) * u + star.perpY * arc,
  };
}

/** Very faint delicate 5-point star pulse outline (capped at 0.22 alpha) */
function drawDelicateStarPulseRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  outerR: number,
  rotation: number,
  alpha: number
) {
  const clampedAlpha = Math.min(0.22, alpha);
  if (outerR <= 2 || clampedAlpha <= 0.01) return;
  const innerR = outerR * 0.54;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = rotation + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = center.x + Math.cos(angle) * rad;
    const py = center.y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle = `rgba(254, 240, 138, ${clampedAlpha})`;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  ctx.restore();
}

function normalizeAngleDiff(angle: number, base: number): number {
  let d = angle - base;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export const EeveeSwiftCanvas: React.FC<EeveeSwiftCanvasProps> = ({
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
    const tightStarHaloSprite = createTightStarHaloSprite(48);
    const swiftStarSprite = createSwiftStarSprite(48);
    const diamondSparkleSprite = createDiamondSparkleSprite(32);

    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.48,
    };
    const dirX = targetCenter.x - origin.x;
    const dirY = targetCenter.y - origin.y;
    const baseDist = Math.hypot(dirX, dirY) || 260;
    const baseAngle = Math.atan2(dirY, dirX);

    // Build anchors across ALL visible cardRects (plus outer target fallback)
    const anchors: Point[] =
      cardRects.length > 0
        ? cardRects.map((r) => ({
            x: r.x + r.width * (0.18 + Math.random() * 0.64),
            y: r.y + r.height * (0.2 + Math.random() * 0.6),
          }))
        : [
            targetCenter,
            { x: target.x + target.width * 0.16, y: target.y + target.height * 0.28 },
            { x: target.x + target.width * 0.84, y: target.y + target.height * 0.28 },
            { x: target.x + target.width * 0.18, y: target.y + target.height * 0.78 },
            { x: target.x + target.width * 0.82, y: target.y + target.height * 0.78 },
          ];

    // Phase 1 (0 - 220ms): 20 crisp orbiting mini-star & diamond motes spiraling inward
    const orbitMotes: OrbitStarMote[] = Array.from({ length: 20 }, (_, i) => ({
      baseAngle: (i / 20) * Math.PI * 2 + Math.random() * 0.25,
      spinRate: (i % 2 === 0 ? 1 : -1) * (0.013 + Math.random() * 0.008),
      startDist: 34 + Math.random() * 40,
      speed: 0.82 + Math.random() * 0.34,
      size: 6 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2,
      isStar: i % 2 === 0,
    }));

    // Phase 2 (170 - 880ms): 43 crisp 5-point golden stars (12px - 26px)
    // Launched in 3 snappy staggered radial bursts (170ms, 310ms, 470ms)
    // from widely separated offsets around origin (±26px) across a wide 140°-160° scatter arc
    const salvoTimes = [170, 310, 470];
    const salvoCounts = [14, 15, 14]; // 43 total stars
    const starProjectiles: SwiftStarProjectile[] = [];

    // Pre-compute outer edge destinations around target for wide radial wings
    const targetOuterEdges: Point[] = [
      { x: target.x + 10, y: target.y + target.height * 0.14 },
      { x: target.x + target.width - 10, y: target.y + target.height * 0.14 },
      { x: target.x + 12, y: target.y + target.height * 0.5 },
      { x: target.x + target.width - 12, y: target.y + target.height * 0.5 },
      { x: target.x + 14, y: target.y + target.height * 0.86 },
      { x: target.x + target.width - 14, y: target.y + target.height * 0.86 },
      { x: target.x + target.width * 0.25, y: target.y + 12 },
      { x: target.x + target.width * 0.75, y: target.y + 12 },
      { x: target.x + target.width * 0.25, y: target.y + target.height - 12 },
      { x: target.x + target.width * 0.75, y: target.y + target.height - 12 },
    ];

    let globalStarIdx = 0;
    const totalHalfArc = ((148 * Math.PI) / 180) * 0.5; // ~148deg scatter cone (within 140°-160°)

    for (let s = 0; s < salvoTimes.length; s++) {
      const count = salvoCounts[s];
      const baseSalvoMs = salvoTimes[s];

      for (let k = 0; k < count; k++) {
        // Fan slot spanning [-1, +1] across 140°-160° cone with clean angular spacing
        const fanFrac = count > 1 ? (k / (count - 1)) * 2 - 1 : 0;
        const rayAngle =
          baseAngle + fanFrac * totalHalfArc + (Math.random() - 0.5) * 0.12;

        // Widely separated start positions around origin (±26px offset)
        const offsetX = (Math.random() - 0.5) * 52; // [-26, +26]
        const offsetY = (Math.random() - 0.5) * 52; // [-26, +26]
        const radialStep = 10 + Math.random() * 14;
        const startPt: Point = {
          x: origin.x + offsetX + Math.cos(rayAngle) * radialStep,
          y: origin.y + offsetY + Math.sin(rayAngle) * radialStep,
        };

        // Distribute hits across ALL cardRects + target outer edges, while outer wing rays
        // fan freely across the full 140°-160° arc so every star has clear dark space around it
        let endPt: Point;
        let anchorIdx: number;

        const isOuterWing = Math.abs(fanFrac) > 0.62 && k % 3 !== 1;
        if (!isOuterWing && cardRects.length > 0) {
          // Ensure every card in cardRects receives multiple spread hits across its surface
          anchorIdx = globalStarIdx % cardRects.length;
          const card = cardRects[anchorIdx];
          endPt = {
            x: card.x + card.width * (0.1 + Math.random() * 0.8),
            y: card.y + card.height * (0.14 + Math.random() * 0.72),
          };
          // Keep wing stars angled outward if card is very narrow relative to rayAngle
          const destAngleDiff = Math.abs(
            normalizeAngleDiff(Math.atan2(endPt.y - startPt.y, endPt.x - startPt.x), rayAngle)
          );
          if (destAngleDiff > 0.78 && Math.abs(fanFrac) > 0.45) {
            const reach = baseDist * (0.72 + Math.random() * 0.38);
            endPt = {
              x: Math.max(18, Math.min(w - 18, startPt.x + Math.cos(rayAngle) * reach)),
              y: Math.max(18, Math.min(h - 18, startPt.y + Math.sin(rayAngle) * reach)),
            };
          }
        } else if (!isOuterWing && targetOuterEdges.length > 0) {
          anchorIdx = globalStarIdx % anchors.length;
          const edgePt = targetOuterEdges[globalStarIdx % targetOuterEdges.length];
          endPt = {
            x: edgePt.x + (Math.random() - 0.5) * 24,
            y: edgePt.y + (Math.random() - 0.5) * 20,
          };
        } else {
          // Wide wing rays toward outer target perimeter / stage edges along rayAngle
          anchorIdx = globalStarIdx % anchors.length;
          const reach = baseDist * (0.68 + Math.random() * 0.46);
          endPt = {
            x: Math.max(16, Math.min(w - 16, startPt.x + Math.cos(rayAngle) * reach)),
            y: Math.max(16, Math.min(h - 16, startPt.y + Math.sin(rayAngle) * reach)),
          };
        }

        const dx = endPt.x - startPt.x;
        const dy = endPt.y - startPt.y;
        const len = Math.hypot(dx, dy) || 1;
        const perpX = -dy / len;
        const perpY = dx / len;
        const arcSign = (k + s) % 2 === 0 ? 1 : -1;
        const arcOffset = arcSign * (10 + Math.random() * 16); // ±10..26px slight ballistic curve

        const launchMs = baseSalvoMs + Math.random() * 26;
        const flightMs = 210 + Math.random() * 135;
        const size = 12 + Math.random() * 14; // 12px - 26px crisp stars

        starProjectiles.push({
          startPt,
          endPt,
          perpX,
          perpY,
          arcOffset,
          launchMs,
          flightMs,
          size,
          rotOffset: Math.random() * Math.PI * 2,
          rotSpeed: (globalStarIdx % 2 === 0 ? 1 : -1) * (0.011 + Math.random() * 0.012),
          lastWakeMs: launchMs - 58,
          impacted: false,
          anchorIdx,
        });

        globalStarIdx++;
      }
    }

    const wakeParticles: WakeParticle[] = [];
    const pulseRings: StarPulseRing[] = [];
    const triggeredCardImpact = new Set<number>();
    const scatterParticles: ScatterStarParticle[] = [];

    let aftermathWave1 = false;
    let aftermathWave2 = false;
    let aftermathWave3 = false;

    /** Spawn 10-14 crisp radial bursting 5-point mini-stars & 4-point diamond glints */
    const spawnImpactBurstParticles = (center: Point, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const speed = 1.8 + Math.random() * 4.4;
        const kind: ScatterStarParticle['kind'] = i % 2 === 0 ? 'miniStar' : 'diamond';

        scatterParticles.push({
          x: center.x + (Math.random() - 0.5) * 8,
          y: center.y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.35,
          swirl: (Math.random() - 0.5) * 0.06,
          life: 0,
          maxLife: 290 + Math.random() * 260,
          size: kind === 'miniStar' ? 6 + Math.random() * 6 : 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.015,
          phase: Math.random() * Math.PI * 2,
          kind,
        });
      }
    };

    /** Spawn crisp scattered aftermath mini-stars & 4-point sparkles across cards */
    const spawnAftermathSparkles = (count: number) => {
      for (let i = 0; i < count; i++) {
        const cardBox = cardRects.length > 0 ? cardRects[i % cardRects.length] : target;
        const baseX = cardBox.x + cardBox.width * (0.12 + Math.random() * 0.76);
        const baseY = cardBox.y + cardBox.height * (0.14 + Math.random() * 0.72);
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.45 + Math.random() * 1.85;
        const kind: ScatterStarParticle['kind'] = i % 3 === 0 ? 'miniStar' : 'diamond';

        scatterParticles.push({
          x: baseX,
          y: baseY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.3,
          swirl: (Math.random() - 0.5) * 0.05,
          life: 0,
          maxLife: 380 + Math.random() * 340,
          size: kind === 'miniStar' ? 6 + Math.random() * 5 : 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.012,
          phase: Math.random() * Math.PI * 2,
          kind,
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
      // Phase 1: Crisp Inward-Spiraling Starlight Charge at origin (0 - 245ms)
      // ---------------------------------------------------------------------
      if (elapsed < 245) {
        const chargeP = Math.min(1, elapsed / 210);
        const fadeOut = elapsed > 210 ? Math.max(0, 1 - (elapsed - 210) / 35) : 1;

        // Subtle thin outer pulse ring (<= 0.22 alpha, zero blurry fog blob)
        const chimeR = Math.max(4, 10 + chargeP * 40);
        const chimeAlpha = Math.min(0.22, Math.sin(chargeP * Math.PI) * 0.22 * fadeOut);
        if (chimeAlpha > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, chimeR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(254, 240, 138, ${chimeAlpha})`;
          ctx.lineWidth = 1.2 * (1 - chargeP * 0.45);
          ctx.stroke();
          ctx.restore();
        }

        // 20 crisp orbiting mini-stars & 4-point glints spiraling inward
        for (const mote of orbitMotes) {
          const dist = Math.max(0, mote.startDist * (1 - chargeP * mote.speed));
          const ang = mote.baseAngle + elapsed * mote.spinRate;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;
          const twinkle = 0.7 + 0.3 * Math.sin(elapsed * 0.03 + mote.phase);
          const mAlpha =
            Math.sin(Math.min(1, chargeP * 1.15) * Math.PI * 0.85) * fadeOut * twinkle;

          const sprite = mote.isStar ? swiftStarSprite : diamondSparkleSprite;
          ctx.save();
          ctx.globalCompositeOperation = mote.isStar ? 'source-over' : 'lighter';
          ctx.translate(mx, my);
          ctx.rotate(ang + elapsed * 0.008);
          ctx.globalAlpha = Math.max(0, Math.min(1, mAlpha));
          ctx.drawImage(sprite, -mote.size * 0.5, -mote.size * 0.5, mote.size, mote.size);
          ctx.restore();
        }

        // Crisp pulsing 5-point star silhouette at origin
        const pulseScale = 0.72 + 0.28 * Math.sin(chargeP * Math.PI * 2.5) + chargeP * 0.34;
        const starSz = 20 * pulseScale;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(origin.x, origin.y);
        ctx.rotate(elapsed * 0.012);
        ctx.globalAlpha = (0.8 + 0.2 * chargeP) * fadeOut;
        ctx.drawImage(swiftStarSprite, -starSz * 0.5, -starSz * 0.5, starSz, starSz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 2: 3-Salvo Discrete Radial Star Scatter (170 - 880ms)
      //   - Zero launchOrigin muzzle glow blob!
      //   - source-over crisp 5-pt stars + optional tight 1.15x halo @ 0.24 alpha
      //   - Sparse 58ms mini-star / 4-pt glint wakes (3px-7px, fading in 180ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 170 && elapsed <= 900) {
        for (const star of starProjectiles) {
          if (elapsed < star.launchMs) continue;
          const rawT = (elapsed - star.launchMs) / star.flightMs;

          if (rawT >= 1) {
            if (!star.impacted) {
              star.impacted = true;
              const isFirstForCard = !triggeredCardImpact.has(star.anchorIdx);
              if (isFirstForCard) {
                triggeredCardImpact.add(star.anchorIdx);
              }
              if (isFirstForCard || Math.random() > 0.42) {
                spawnImpactBurstParticles(star.endPt, isFirstForCard ? 14 : 10);
                if (isFirstForCard) {
                  pulseRings.push({
                    center: star.endPt,
                    startMs: elapsed,
                    durationMs: 240,
                    maxRadius: 34,
                    rotation: Math.random() * Math.PI * 2,
                  });
                }
              }
            }
            continue;
          }

          const t = Math.max(0, Math.min(1, rawT));
          const pos = evalLinearOrSlightArc(star, t);

          // Spawn tiny crisp mini 5-pt stars / 4-pt glints sparsely every 58ms
          while (elapsed - star.lastWakeMs >= 58) {
            star.lastWakeMs += 58;
            const kind: WakeParticle['kind'] = Math.random() < 0.45 ? 'miniStar' : 'diamond';
            const wakeSz = 3 + Math.random() * 4; // 3px - 7px crisp star dust
            const jitterAng = Math.random() * Math.PI * 2;
            const driftSpd = 0.2 + Math.random() * 0.65;

            wakeParticles.push({
              x: pos.x + (Math.random() - 0.5) * 6,
              y: pos.y + (Math.random() - 0.5) * 6,
              vx: Math.cos(jitterAng) * driftSpd,
              vy: Math.sin(jitterAng) * driftSpd,
              life: 0,
              maxLife: 165 + Math.random() * 30, // ~180ms rapid fade
              size: wakeSz,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.016,
              phase: Math.random() * Math.PI * 2,
              kind,
            });
          }

          const fadeIn = Math.min(1, t / 0.1);
          const rot = star.rotOffset + (elapsed - star.launchMs) * star.rotSpeed;

          // Very light, tight 1.15x halo at 0.24 alpha so stars stay luminous without fusing
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const haloSz = star.size * 1.15;
          ctx.globalAlpha = 0.24 * fadeIn;
          ctx.drawImage(
            tightStarHaloSprite,
            pos.x - haloSz * 0.5,
            pos.y - haloSz * 0.5,
            haloSz,
            haloSz
          );
          ctx.restore();

          // Razor-crisp 5-point anime gold star with #D97706 rim (source-over)
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.translate(pos.x, pos.y);
          ctx.rotate(rot);
          ctx.globalAlpha = fadeIn;
          ctx.drawImage(
            swiftStarSprite,
            -star.size * 0.5,
            -star.size * 0.5,
            star.size,
            star.size
          );
          ctx.restore();
        }
      }

      // Render & update sparse mini-star / 4-pt diamond wake dust
      if (wakeParticles.length > 0) {
        for (let i = wakeParticles.length - 1; i >= 0; i--) {
          const wp = wakeParticles[i];
          wp.life += dt;
          if (wp.life >= wp.maxLife) {
            wakeParticles.splice(i, 1);
            continue;
          }
          const dtScale = dt / 16;
          wp.x += wp.vx * dtScale;
          wp.y += wp.vy * dtScale;
          wp.vx *= 0.94;
          wp.vy *= 0.94;

          const lifeP = wp.life / wp.maxLife;
          const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 0.04 + wp.phase);
          const alpha = (1 - lifeP) * twinkle * 0.85;
          const sz = wp.size * (1 - lifeP * 0.3);

          const sprite = wp.kind === 'miniStar' ? swiftStarSprite : diamondSparkleSprite;
          ctx.save();
          ctx.globalCompositeOperation = wp.kind === 'miniStar' ? 'source-over' : 'lighter';
          ctx.translate(wp.x, wp.y);
          ctx.rotate(wp.rot + wp.life * wp.rotSpeed);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Phase 3: Faint Delicate Star Pulse Outlines (290 - 1100ms, max 0.22 alpha)
      // ---------------------------------------------------------------------
      for (let i = pulseRings.length - 1; i >= 0; i--) {
        const pr = pulseRings[i];
        const age = elapsed - pr.startMs;
        if (age >= pr.durationMs) {
          pulseRings.splice(i, 1);
          continue;
        }
        const p = Math.max(0, Math.min(1, age / pr.durationMs));
        drawDelicateStarPulseRing(
          ctx,
          pr.center,
          8 + p * pr.maxRadius,
          pr.rotation + p * 0.26,
          (1 - p) * 0.22
        );
      }

      // ---------------------------------------------------------------------
      // Phase 4: Crisp Particle-Scatter Card Hits & Sparkle Aftermath (290 - 1520ms)
      //   - NO shimmerPuffs mist clouds, NO blurry yellow glow discs
      // ---------------------------------------------------------------------
      if (elapsed >= 360 && !aftermathWave1) {
        aftermathWave1 = true;
        spawnAftermathSparkles(22);
      }
      if (elapsed >= 540 && !aftermathWave2) {
        aftermathWave2 = true;
        spawnAftermathSparkles(18);
      }
      if (elapsed >= 740 && !aftermathWave3) {
        aftermathWave3 = true;
        spawnAftermathSparkles(14);
      }

      if (scatterParticles.length > 0) {
        for (let i = scatterParticles.length - 1; i >= 0; i--) {
          const sp = scatterParticles[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            scatterParticles.splice(i, 1);
            continue;
          }

          const dtScale = dt / 16;
          const vx = sp.vx;
          const vy = sp.vy;
          sp.vx = (vx - vy * sp.swirl * dtScale) * 0.968;
          sp.vy = (vy + vx * sp.swirl * dtScale - 0.012 * dtScale) * 0.968;
          sp.x += sp.vx * dtScale;
          sp.y += sp.vy * dtScale;

          const lifeRatio = sp.life / sp.maxLife;
          const twinkle = 0.62 + 0.38 * Math.sin(elapsed * 0.03 + sp.phase);
          const alpha = Math.sin(lifeRatio * Math.PI) * twinkle;
          const sz = sp.size * (0.82 + 0.24 * twinkle);

          const sprite = sp.kind === 'miniStar' ? swiftStarSprite : diamondSparkleSprite;
          ctx.save();
          ctx.globalCompositeOperation = sp.kind === 'miniStar' ? 'source-over' : 'lighter';
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rot + sp.life * sp.rotSpeed);
          ctx.globalAlpha = Math.max(0, sp.kind === 'miniStar' ? alpha : alpha * 0.85);
          ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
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

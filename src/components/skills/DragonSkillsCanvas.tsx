import React from 'react';
import {
  applyCameraShake,
  CanvasElement,
  clamp01,
  drawBackdropDim,
  drawImpactFlash,
  drawPolyline,
  drawTaperedBeam,
  easeInCubic,
  easeInOutCubic,
  easeInQuad,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  evalQuadBezier,
  getCardAnchors,
  getTargetCenter,
  lerp,
  lerpPoint,
  Point,
  SkillCanvasProps,
  useSkillCanvasLoop,
} from './skillVfxPrimitives';

// ---------------------------------------------------------------------------
// Shared Deterministic Helpers
// ---------------------------------------------------------------------------

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawJaggedArc(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  segments: number,
  jitter: number,
  seed: number,
  color: string,
  lineWidth: number,
  alpha = 1
) {
  if (alpha <= 0.01) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const pts: Point[] = [a];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const env = Math.sin(t * Math.PI);
    const offset = (hash01(seed + i * 17.3) - 0.5) * 2 * jitter * env;
    pts.push({
      x: lerp(a.x, b.x, t) + nx * offset,
      y: lerp(a.y, b.y, t) + ny * offset,
    });
  }
  pts.push(b);

  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawPolyline(ctx, pts);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. TwisterCanvas (dragon_low, 龙卷风, durationMs = 1420)
// ---------------------------------------------------------------------------

interface TwisterDebris {
  heightT: number;
  orbitSpeed: number;
  phase: number;
  radiusScale: number;
  size: number;
  isStar: boolean;
  tint: 'cyan' | 'violet';
}

interface TwisterGustRing {
  cx: number;
  cy: number;
  delay: number;
  maxRx: number;
  maxRy: number;
  tilt: number;
  color: string;
}

interface TwisterBurstShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  kind: 'cyanStar' | 'violetStar' | 'crescent';
  alpha: number;
}

export const TwisterCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1420,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 6);

    const debris: TwisterDebris[] = Array.from({ length: 26 }, (_, i) => ({
      heightT: hash01(i * 3.1 + 1),
      orbitSpeed: 6.5 + hash01(i * 7.7) * 5.5,
      phase: hash01(i * 11.3) * Math.PI * 2,
      radiusScale: 0.85 + hash01(i * 5.9) * 0.55,
      size: 6 + hash01(i * 13.7) * 9,
      isStar: i % 3 === 0,
      tint: i % 2 === 0 ? 'cyan' : 'violet',
    }));

    const gustRings: TwisterGustRing[] = [
      { cx: targetCenter.x, cy: targetCenter.y + 10, delay: 0.55, maxRx: 170, maxRy: 62, tilt: -0.14, color: 'rgba(103, 232, 249, 0.85)' },
      { cx: targetCenter.x, cy: targetCenter.y - 6, delay: 0.61, maxRx: 220, maxRy: 80, tilt: 0.1, color: 'rgba(196, 181, 253, 0.8)' },
      { cx: targetCenter.x, cy: targetCenter.y + 4, delay: 0.68, maxRx: 260, maxRy: 95, tilt: -0.06, color: 'rgba(226, 232, 240, 0.72)' },
    ];

    const burstShards: TwisterBurstShard[] = Array.from({ length: 34 }, (_, i) => {
      const ang = (i / 34) * Math.PI * 2 + hash01(i * 4.3) * 0.3;
      const spd = 220 + hash01(i * 9.1) * 320;
      const anchor = anchors[i % anchors.length];
      return {
        x: anchor.x,
        y: anchor.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.72 - 40,
        rot: ang,
        vRot: (hash01(i * 19.7) - 0.5) * 12,
        size: 10 + hash01(i * 23.1) * 14,
        kind: i % 3 === 0 ? 'cyanStar' : i % 3 === 1 ? 'violetStar' : 'crescent',
        alpha: 0.85 + hash01(i * 2.7) * 0.15,
      };
    });

    return (ctx, progress, elapsed, dt, _w, _h, atlas) => {
      const dtSec = dt / 1000;
      const timeSec = elapsed / 1000;

      // Stage windows
      const s1 = clamp01(progress / 0.22);
      const s2 = clamp01((progress - 0.14) / 0.66);
      const s3 = clamp01((progress - 0.55) / 0.45);

      // Subtle camera shake during peak sweep & eruption
      if (progress > 0.48 && progress < 0.76) {
        const shakeEnv = Math.sin(((progress - 0.48) / 0.28) * Math.PI);
        applyCameraShake(ctx, shakeEnv * 4.2);
      }

      // -------------------------------------------------------------------
      // Stage 1 (0–20%): Whipping cyan-lavender wind currents spiral inward
      // -------------------------------------------------------------------
      if (progress < 0.28) {
        const fadeOut = 1 - clamp01((progress - 0.18) / 0.1);
        const auraAlpha = easeOutQuad(s1) * fadeOut;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = auraAlpha * 0.7;
        const glowR = 54 + s1 * 28;
        ctx.drawImage(atlas.cyanGlow, origin.x - glowR, origin.y - glowR, glowR * 2, glowR * 2);
        ctx.globalAlpha = auraAlpha * 0.55;
        ctx.drawImage(atlas.violetGlow, origin.x - glowR * 0.85, origin.y - glowR * 0.85, glowR * 1.7, glowR * 1.7);
        ctx.restore();

        // 7 inward-spiraling wind currents
        const streamCount = 7;
        for (let i = 0; i < streamCount; i++) {
          const baseAng = (i / streamCount) * Math.PI * 2 + timeSec * 5.2;
          const pts: Point[] = [];
          const steps = 14;
          for (let k = 0; k <= steps; k++) {
            const kt = k / steps;
            const radius = lerp(115 * (1 - s1 * 0.65), 8, kt);
            const ang = baseAng + kt * 2.8;
            pts.push({
              x: origin.x + Math.cos(ang) * radius,
              y: origin.y + Math.sin(ang) * radius * 0.62 - kt * 18 * s1,
            });
          }

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = auraAlpha * (0.45 + 0.4 * (i % 2));
          ctx.strokeStyle = i % 2 === 0 ? '#67E8F9' : '#C4B5FD';
          ctx.lineWidth = 2.6 - (i % 2) * 0.6;
          ctx.lineCap = 'round';
          drawPolyline(ctx, pts);
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // Stage 2 (14–80%): Volumetric 3D funnel tornado (28 stacked layers)
      // -------------------------------------------------------------------
      if (progress >= 0.14 && progress <= 0.84) {
        const enter = easeOutCubic(clamp01((progress - 0.14) / 0.14));
        const exit = 1 - easeInQuad(clamp01((progress - 0.72) / 0.12));
        const funnelAlpha = enter * exit;

        // Sweep path from origin across target/cardRects
        const sweepT = easeInOutCubic(s2);
        const ctrl: Point = {
          x: lerp(origin.x, targetCenter.x, 0.45),
          y: Math.min(origin.y, targetCenter.y) - 55,
        };
        const baseCenter = evalQuadBezier(origin, ctrl, { x: targetCenter.x, y: targetCenter.y + 38 }, sweepT);
        const funnelHeight = lerp(90, 275, enter) * (1 + Math.sin(s2 * Math.PI) * 0.15);

        // Swirling ground dust/smoke at funnel base
        for (let d = 0; d < 6; d++) {
          const dAng = timeSec * 6.5 + (d / 6) * Math.PI * 2;
          const drx = 26 + (d % 3) * 10;
          const dx = baseCenter.x + Math.cos(dAng) * drx;
          const dy = baseCenter.y + Math.sin(dAng) * 10;
          const puffSize = 36 + (d % 2) * 14;
          ctx.save();
          ctx.globalAlpha = funnelAlpha * 0.42;
          ctx.drawImage(atlas.smokePuff, dx - puffSize * 0.5, dy - puffSize * 0.5, puffSize, puffSize);
          ctx.restore();
        }

        // 28 stacked tapered elliptical wind-sheath layers (bottom to top)
        const layerCount = 28;
        const layerCenters: { x: number; y: number; rx: number; ry: number }[] = [];

        for (let i = 0; i < layerCount; i++) {
          const t = i / (layerCount - 1); // 0 = base, 1 = top
          const swayX =
            Math.sin(t * 4.5 - timeSec * 9.5) * (8 + t * 22) +
            Math.cos(t * 2.2 + timeSec * 4.0) * 6;
          const cx = baseCenter.x + swayX;
          const cy = baseCenter.y - t * funnelHeight;

          // Narrow churning base widening dramatically to the top
          const rx = lerp(16, 138, Math.pow(t, 1.45)) * (0.9 + 0.1 * Math.sin(timeSec * 14 + i * 0.7));
          const ry = rx * lerp(0.32, 0.25, t);
          layerCenters.push({ x: cx, y: cy, rx, ry });

          // Outer silver-violet sheath
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = funnelAlpha * lerp(0.32, 0.16, t);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(167, 139, 250, 0.55)' : 'rgba(148, 163, 184, 0.45)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, Math.sin(timeSec * 5 + t * 3) * 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Bright rim highlight on each wind sheath
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = funnelAlpha * lerp(0.55, 0.34, t);
          ctx.strokeStyle = i % 3 === 0 ? '#67E8F9' : i % 3 === 1 ? '#C4B5FD' : '#E2E8F0';
          ctx.lineWidth = lerp(2.8, 1.8, t);
          ctx.beginPath();
          const arcStart = timeSec * (i % 2 === 0 ? 8 : -7) + i * 0.55;
          ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, arcStart, arcStart + Math.PI * 1.35);
          ctx.stroke();

          // Inner cyan core glow
          ctx.globalAlpha = funnelAlpha * lerp(0.45, 0.22, t);
          ctx.fillStyle = '#22D3EE';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * 0.42, ry * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Counter-rotating inner cyan core ribbons (clockwise) & outer silver-violet ribbons (counter-clockwise)
        const ribbonConfigs = [
          { count: 3, speed: 11.5, radiusMult: 0.44, color: '#A5F3FC', width: 3.4, alpha: 0.85 },
          { count: 4, speed: -8.2, radiusMult: 1.02, color: '#DDD6FE', width: 2.6, alpha: 0.72 },
        ];

        for (const cfg of ribbonConfigs) {
          for (let r = 0; r < cfg.count; r++) {
            const pts: Point[] = [];
            const phaseOffset = (r / cfg.count) * Math.PI * 2;
            for (let i = 0; i < layerCount; i++) {
              const lc = layerCenters[i];
              const t = i / (layerCount - 1);
              const ang = timeSec * cfg.speed + t * 9.5 * (cfg.speed > 0 ? 1 : -1) + phaseOffset;
              pts.push({
                x: lc.x + Math.cos(ang) * lc.rx * cfg.radiusMult,
                y: lc.y + Math.sin(ang) * lc.ry * cfg.radiusMult,
              });
            }
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = funnelAlpha * cfg.alpha;
            ctx.strokeStyle = cfg.color;
            ctx.lineWidth = cfg.width;
            ctx.lineCap = 'round';
            drawPolyline(ctx, pts);
            ctx.restore();
          }
        }

        // Orbiting wind-sliver debris & swirling dust around cardRects
        for (const d of debris) {
          const idx = Math.min(layerCount - 1, Math.floor(d.heightT * (layerCount - 1)));
          const lc = layerCenters[idx];
          const ang = d.phase + timeSec * d.orbitSpeed;
          const px = lc.x + Math.cos(ang) * lc.rx * d.radiusScale;
          const py = lc.y + Math.sin(ang) * lc.ry * d.radiusScale;
          const depthAlpha = Math.sin(ang) > 0 ? 0.92 : 0.42;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = funnelAlpha * depthAlpha;
          if (d.isStar) {
            const sprite = d.tint === 'cyan' ? atlas.cyanStar : atlas.violetStar;
            ctx.drawImage(sprite, px - d.size, py - d.size, d.size * 2, d.size * 2);
          } else {
            ctx.translate(px, py);
            ctx.rotate(ang + Math.PI * 0.5);
            ctx.fillStyle = d.tint === 'cyan' ? '#67E8F9' : '#E2E8F0';
            ctx.beginPath();
            ctx.moveTo(d.size, 0);
            ctx.lineTo(-d.size * 0.6, d.size * 0.28);
            ctx.lineTo(-d.size * 0.35, 0);
            ctx.lineTo(-d.size * 0.6, -d.size * 0.28);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Sweeping smoke puffs across cardRects
        for (let c = 0; c < anchors.length; c++) {
          const a = anchors[c];
          const cardHit = clamp01((s2 - 0.35) / 0.55);
          if (cardHit > 0) {
            const puffR = 24 + cardHit * 22;
            ctx.save();
            ctx.globalAlpha = funnelAlpha * Math.sin(cardHit * Math.PI) * 0.45;
            ctx.drawImage(atlas.smokePuff, a.x - puffR, a.y - puffR, puffR * 2, puffR * 2);
            ctx.restore();
          }
        }
      }

      // -------------------------------------------------------------------
      // Stage 3 (55–100%): Cyclonic gust rings & scattering gale crescents/sparkles
      // -------------------------------------------------------------------
      if (progress >= 0.55) {
        // Expanding cyclonic gust rings
        for (const ring of gustRings) {
          const rt = clamp01((progress - ring.delay) / (1 - ring.delay));
          if (rt <= 0) continue;
          const eased = easeOutExpo(rt);
          const rx = lerp(24, ring.maxRx, eased);
          const ry = lerp(10, ring.maxRy, eased);
          const alpha = (1 - easeInQuad(rt)) * 0.85;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = lerp(6, 1.5, eased);
          ctx.beginPath();
          ctx.ellipse(ring.cx, ring.cy, rx, ry, ring.tilt, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.5;
          ctx.lineWidth = lerp(2.5, 0.8, eased);
          ctx.beginPath();
          ctx.ellipse(ring.cx, ring.cy, rx * 0.78, ry * 0.78, ring.tilt, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Scattering gale crescents & sparkles
        const burstFade = 1 - easeInCubic(s3);
        for (const sh of burstShards) {
          sh.x += sh.vx * dtSec;
          sh.y += sh.vy * dtSec;
          sh.vx *= Math.pow(0.28, dtSec);
          sh.vy *= Math.pow(0.28, dtSec);
          sh.rot += sh.vRot * dtSec;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = sh.alpha * burstFade;
          if (sh.kind === 'cyanStar') {
            ctx.drawImage(atlas.cyanStar, sh.x - sh.size, sh.y - sh.size, sh.size * 2, sh.size * 2);
          } else if (sh.kind === 'violetStar') {
            ctx.drawImage(atlas.violetStar, sh.x - sh.size, sh.y - sh.size, sh.size * 2, sh.size * 2);
          } else {
            ctx.translate(sh.x, sh.y);
            ctx.rotate(sh.rot);
            ctx.fillStyle = '#BAE6FD';
            ctx.beginPath();
            ctx.arc(0, 0, sh.size * 0.65, -0.9, 0.9);
            ctx.quadraticCurveTo(sh.size * 0.15, 0, Math.cos(-0.9) * sh.size * 0.65, Math.sin(-0.9) * sh.size * 0.65);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 2. DragonBreathCanvas (dragon_mid, 龙息, durationMs = 1450)
// ---------------------------------------------------------------------------

interface BreathMote {
  angle: number;
  startDist: number;
  speed: number;
  size: number;
  isIndigo: boolean;
}

interface BreathPlume {
  t: number;
  lateralOffset: number;
  scale: number;
  rot: number;
  vRot: number;
}

interface MysticSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  kind: 'emerald' | 'cyan' | 'gold';
  phase: number;
}

export const DragonBreathCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1450,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 6);

    const motes: BreathMote[] = Array.from({ length: 22 }, (_, i) => ({
      angle: (i / 22) * Math.PI * 2 + hash01(i * 3.7) * 0.4,
      startDist: 65 + hash01(i * 7.1) * 55,
      speed: 1 + hash01(i * 5.3) * 0.6,
      size: 7 + hash01(i * 11.9) * 8,
      isIndigo: i % 3 === 0,
    }));

    const plumes: BreathPlume[] = Array.from({ length: 28 }, (_, i) => ({
      t: i / 28,
      lateralOffset: (hash01(i * 13.3) - 0.5) * 2,
      scale: 0.72 + hash01(i * 17.7) * 0.62,
      rot: hash01(i * 21.1) * Math.PI * 2,
      vRot: (hash01(i * 29.3) - 0.5) * 4.5,
    }));

    const sparks: MysticSpark[] = Array.from({ length: 30 }, (_, i) => {
      const a = anchors[i % anchors.length];
      return {
        x: a.x + (hash01(i * 4.1) - 0.5) * 56,
        y: a.y + (hash01(i * 8.9) - 0.5) * 44,
        vx: (hash01(i * 12.3) - 0.5) * 65,
        vy: -55 - hash01(i * 15.7) * 95,
        size: 8 + hash01(i * 19.1) * 10,
        kind: i % 4 === 0 ? 'gold' : i % 2 === 0 ? 'emerald' : 'cyan',
        phase: hash01(i * 23.7) * Math.PI * 2,
      };
    });

    return (ctx, progress, elapsed, dt, _w, _h, atlas) => {
      const dtSec = dt / 1000;
      const timeSec = elapsed / 1000;

      const s1 = clamp01(progress / 0.22);
      const s2 = clamp01((progress - 0.16) / 0.6);
      const s3 = clamp01((progress - 0.45) / 0.55);

      // -------------------------------------------------------------------
      // Stage 1 (0–22%): Swirling emerald-teal & indigo draconic aura + motes
      // -------------------------------------------------------------------
      if (progress < 0.3) {
        const fadeOut = 1 - clamp01((progress - 0.2) / 0.1);
        const auraAlpha = easeOutCubic(s1) * fadeOut;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const r = 46 + s1 * 34;
        ctx.globalAlpha = auraAlpha * 0.75;
        ctx.drawImage(atlas.emeraldGlow, origin.x - r, origin.y - r, r * 2, r * 2);
        ctx.globalAlpha = auraAlpha * 0.55;
        ctx.drawImage(atlas.indigoGlow, origin.x - r * 0.85, origin.y - r * 0.85, r * 1.7, r * 1.7);

        // Rotating draconic ring
        ctx.translate(origin.x, origin.y);
        ctx.rotate(timeSec * 4.5);
        ctx.globalAlpha = auraAlpha * 0.8;
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 26 + s1 * 18, 0, Math.PI * 1.45);
        ctx.stroke();
        ctx.strokeStyle = '#818CF8';
        ctx.beginPath();
        ctx.arc(0, 0, 20 + s1 * 14, Math.PI, Math.PI * 2.45);
        ctx.stroke();
        ctx.restore();

        // Converging mystic energy motes
        for (const m of motes) {
          const mt = clamp01(s1 * m.speed);
          const dist = m.startDist * (1 - easeInQuad(mt));
          const ang = m.angle + mt * 2.6;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = auraAlpha * (1 - mt * 0.25);
          const sprite = m.isIndigo ? atlas.violetStar : atlas.emeraldStar;
          ctx.drawImage(sprite, mx - m.size, my - m.size, m.size * 2, m.size * 2);
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // Stage 2 (16–76%): Continuous billowing dragon-fire jet + 2 helical ribbons + paralysis arcs
      // -------------------------------------------------------------------
      if (progress >= 0.16 && progress <= 0.82) {
        const jetEnter = easeOutCubic(clamp01((progress - 0.16) / 0.14));
        const jetExit = 1 - easeInQuad(clamp01((progress - 0.68) / 0.14));
        const jetAlpha = jetEnter * jetExit;

        // Sweep across cardRects around targetCenter
        const sweepIdx = Math.sin(s2 * Math.PI * 1.5);
        const endPt: Point = {
          x: targetCenter.x + sweepIdx * Math.min(90, Math.max(30, target.width * 0.32)),
          y: targetCenter.y + Math.cos(s2 * Math.PI * 2) * 18,
        };
        const currentEnd = lerpPoint(origin, endPt, easeOutQuad(clamp01(s2 / 0.35)));

        const dx = currentEnd.x - origin.x;
        const dy = currentEnd.y - origin.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        // Core tapered dragon-breath beam
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = jetAlpha * 0.55;
        drawTaperedBeam(ctx, origin, currentEnd, 14, 58 * jetEnter, 'rgba(16, 185, 129, 0.72)');
        ctx.globalAlpha = jetAlpha * 0.75;
        drawTaperedBeam(ctx, origin, currentEnd, 7, 24 * jetEnter, 'rgba(167, 243, 208, 0.92)');
        ctx.restore();

        // Volumetric billowing emeraldFlamePlume torrent
        for (const p of plumes) {
          const flowT = (p.t + timeSec * 1.85) % 1;
          const pt = lerpPoint(origin, currentEnd, flowT);
          const coneSpread = lerp(6, 52, flowT);
          const px = pt.x + nx * p.lateralOffset * coneSpread;
          const py = pt.y + ny * p.lateralOffset * coneSpread;
          const size = lerp(26, 94, flowT) * p.scale;
          const edgeFade = Math.sin(flowT * Math.PI);

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = jetAlpha * edgeFade * 0.72;
          ctx.translate(px, py);
          ctx.rotate(p.rot + timeSec * p.vRot);
          ctx.drawImage(atlas.emeraldFlamePlume, -size * 0.5, -size * 0.5, size, size);
          ctx.restore();
        }

        // 2 intertwined helical cyan-indigo energy ribbons
        const ribbonSteps = 32;
        for (let r = 0; r < 2; r++) {
          const pts: Point[] = [];
          const phase = r * Math.PI;
          for (let i = 0; i <= ribbonSteps; i++) {
            const t = i / ribbonSteps;
            const base = lerpPoint(origin, currentEnd, t);
            const amp = lerp(8, 38, t);
            const wave = Math.sin(t * 14 - timeSec * 18 + phase) * amp;
            pts.push({ x: base.x + nx * wave, y: base.y + ny * wave });
          }

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = jetAlpha * 0.88;
          ctx.strokeStyle = r === 0 ? '#22D3EE' : '#818CF8';
          ctx.lineWidth = r === 0 ? 3.5 : 3.2;
          ctx.lineCap = 'round';
          drawPolyline(ctx, pts);
          ctx.restore();
        }

        // Snapping emerald-gold paralysis arcs along the jet
        const arcCount = 4;
        for (let a = 0; a < arcCount; a++) {
          const t0 = ((a * 0.23 + timeSec * 1.4) % 0.75) + 0.1;
          const t1 = Math.min(1, t0 + 0.22);
          const pA = lerpPoint(origin, currentEnd, t0);
          const pB = lerpPoint(origin, currentEnd, t1);
          const seed = Math.floor(timeSec * 24) * 13 + a * 31;
          drawJaggedArc(ctx, pA, pB, 6, 22, seed, '#BEF264', 2.4, jetAlpha * 0.9);
          drawJaggedArc(ctx, pA, pB, 6, 16, seed + 5, '#FEF08A', 1.2, jetAlpha * 0.85);
        }
      }

      // -------------------------------------------------------------------
      // Stage 3 (45–100%): Engulfed cards, rising mystic sparks & paralysis zigzags
      // -------------------------------------------------------------------
      if (progress >= 0.45) {
        const enter = easeOutQuad(clamp01((progress - 0.45) / 0.15));
        const exit = 1 - easeInCubic(clamp01((progress - 0.78) / 0.22));
        const stage3Alpha = enter * exit;

        // Swirling emerald fire plumes engulfing target cards
        for (let i = 0; i < anchors.length; i++) {
          const a = anchors[i];
          const glowR = 52 + Math.sin(timeSec * 8 + i) * 8;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = stage3Alpha * 0.55;
          ctx.drawImage(atlas.emeraldGlow, a.x - glowR, a.y - glowR, glowR * 2, glowR * 2);

          for (let p = 0; p < 2; p++) {
            const ang = timeSec * 4.2 + i * 1.7 + p * Math.PI;
            const px = a.x + Math.cos(ang) * 18;
            const py = a.y + Math.sin(ang) * 12 - s3 * 16;
            const plumeSize = 68 + p * 16;
            ctx.globalAlpha = stage3Alpha * 0.68;
            ctx.drawImage(
              atlas.emeraldFlamePlume,
              px - plumeSize * 0.5,
              py - plumeSize * 0.5,
              plumeSize,
              plumeSize
            );
          }
          ctx.restore();

          // Crackling electric-green paralysis zigzags across cards
          if (Math.sin(timeSec * 26 + i * 2.1) > -0.25) {
            const seed = Math.floor(timeSec * 20) * 19 + i * 41;
            const left = { x: a.x - 36, y: a.y + (hash01(seed) - 0.5) * 28 };
            const right = { x: a.x + 36, y: a.y + (hash01(seed + 3) - 0.5) * 28 };
            drawJaggedArc(ctx, left, right, 6, 18, seed, '#A3E635', 2.6, stage3Alpha * 0.92);
            drawJaggedArc(ctx, left, right, 6, 12, seed + 7, '#FEF08A', 1.3, stage3Alpha * 0.9);
          }
        }

        // Rising mystic sparks
        for (const sp of sparks) {
          sp.x += sp.vx * dtSec;
          sp.y += sp.vy * dtSec;
          const flicker = 0.65 + 0.35 * Math.sin(timeSec * 14 + sp.phase);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = stage3Alpha * flicker;
          const sprite =
            sp.kind === 'gold'
              ? atlas.goldStar
              : sp.kind === 'emerald'
                ? atlas.emeraldStar
                : atlas.cyanStar;
          ctx.drawImage(sprite, sp.x - sp.size, sp.y - sp.size, sp.size * 2, sp.size * 2);
          ctx.restore();
        }
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 3. DragonMeteorCanvas (dragon_high, 流星群 / Draco Meteor, durationMs = 1480)
// ---------------------------------------------------------------------------

interface MeteorInstance {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  tStart: number;
  duration: number;
  scale: number;
  spinSpeed: number;
  phase: number;
  impacted: boolean;
}

interface EmberSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  isGold: boolean;
}

interface ImpactDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  isRock: boolean;
}

export const DragonMeteorCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1480,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, (w) => {
    const anchors = getCardAnchors(cardRects, target, 6);
    const riftCenterX = clamp01(getTargetCenter(target).x / Math.max(1, w)) * w;
    const riftY = 46;

    // 10 staggered molten meteors plunging diagonally from the sky rift
    const meteors: MeteorInstance[] = Array.from({ length: 10 }, (_, i) => {
      const anchor = anchors[i % anchors.length];
      const jitterX = (hash01(i * 5.7 + 2) - 0.5) * 44;
      const jitterY = (hash01(i * 9.3 + 4) - 0.5) * 32;
      const endX = anchor.x + jitterX;
      const endY = anchor.y + jitterY;
      // Diagonal entry from upper-left/rift spread
      const startX = lerp(riftCenterX - 160, riftCenterX + 160, hash01(i * 11.1)) - 110;
      const startY = riftY - 25 + (hash01(i * 13.7) - 0.5) * 24;
      return {
        startX,
        startY,
        endX,
        endY,
        tStart: 0.18 + (i / 10) * 0.34,
        duration: 0.24 + hash01(i * 3.9) * 0.05,
        scale: 0.82 + hash01(i * 7.3) * 0.42,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (6 + hash01(i * 17.1) * 5),
        phase: hash01(i * 21.9) * Math.PI * 2,
        impacted: false,
      };
    });

    const embers: EmberSpark[] = [];
    const debris: ImpactDebris[] = [];
    let shakeIntensity = 0;
    let flashAlpha = 0;

    return (ctx, progress, elapsed, dt, wCur, hCur, atlas) => {
      const dtSec = dt / 1000;
      const timeSec = elapsed / 1000;

      // -------------------------------------------------------------------
      // Stage 1 (0–26%): Atmospheric twilight dim
      // -------------------------------------------------------------------
      const dimEnter = easeOutQuad(clamp01(progress / 0.18));
      const dimExit = 1 - easeInCubic(clamp01((progress - 0.78) / 0.22));
      drawBackdropDim(ctx, wCur, hCur, 0.52 * dimEnter * dimExit, '16, 8, 28');

      // Decay & apply camera shake
      shakeIntensity *= Math.pow(0.015, dtSec);
      if (shakeIntensity > 0.2) {
        applyCameraShake(ctx, shakeIntensity);
      }

      // -------------------------------------------------------------------
      // Stage 1: Blazing sphere at origin + vertical summon pillar + sky rift
      // -------------------------------------------------------------------
      if (progress < 0.34) {
        const s1 = clamp01(progress / 0.24);
        const s1Exit = 1 - clamp01((progress - 0.24) / 0.1);
        const sphereR = (38 + s1 * 32) * s1Exit;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = easeOutCubic(s1) * s1Exit;
        ctx.drawImage(atlas.crimsonGlow, origin.x - sphereR * 1.4, origin.y - sphereR * 1.4, sphereR * 2.8, sphereR * 2.8);
        ctx.drawImage(atlas.goldGlow, origin.x - sphereR, origin.y - sphereR, sphereR * 2, sphereR * 2);
        ctx.restore();

        // Sky-piercing summon pillar straight up to y = 0
        if (progress >= 0.06) {
          const pillarT = easeOutExpo(clamp01((progress - 0.06) / 0.14));
          const pillarTop = { x: origin.x, y: lerp(origin.y, 0, pillarT) };
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = s1Exit * 0.75;
          drawTaperedBeam(ctx, origin, pillarTop, 42, 68, 'rgba(249, 115, 22, 0.55)');
          ctx.globalAlpha = s1Exit * 0.92;
          drawTaperedBeam(ctx, origin, pillarTop, 16, 26, 'rgba(254, 240, 138, 0.95)');
          ctx.restore();
        }
      }

      // Swirling fiery orange-violet cosmic rift cloud across top of viewport
      if (progress >= 0.12 && progress <= 0.84) {
        const riftEnter = easeOutCubic(clamp01((progress - 0.12) / 0.14));
        const riftExit = 1 - easeInQuad(clamp01((progress - 0.68) / 0.16));
        const riftAlpha = riftEnter * riftExit;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const riftW = 320 * riftEnter;
        ctx.globalAlpha = riftAlpha * 0.65;
        ctx.drawImage(atlas.violetGlow, riftCenterX - riftW, riftY - 95, riftW * 2, 190);
        ctx.globalAlpha = riftAlpha * 0.55;
        ctx.drawImage(atlas.crimsonGlow, riftCenterX - riftW * 0.72, riftY - 72, riftW * 1.44, 144);
        ctx.globalAlpha = riftAlpha * 0.48;
        ctx.drawImage(atlas.amberGlow, riftCenterX - riftW * 0.48, riftY - 52, riftW * 0.96, 104);

        // Swirling cosmic rift arcs
        for (let r = 0; r < 3; r++) {
          ctx.globalAlpha = riftAlpha * 0.62;
          ctx.strokeStyle = r % 2 === 0 ? '#FB923C' : '#C084FC';
          ctx.lineWidth = 3 - r * 0.6;
          ctx.beginPath();
          const ang = timeSec * (3.2 - r * 0.8) + r * 2.1;
          ctx.ellipse(riftCenterX, riftY, riftW * (0.55 + r * 0.15), 26 + r * 8, 0, ang, ang + Math.PI * 1.3);
          ctx.stroke();
        }
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Stage 2 (18–76%): 10 staggered molten meteor rocks + plasma comet tails
      // -------------------------------------------------------------------
      for (let i = 0; i < meteors.length; i++) {
        const m = meteors[i];
        const localT = (progress - m.tStart) / m.duration;

        if (localT >= 0 && localT <= 1) {
          const easedT = easeInQuad(localT);
          const pos = lerpPoint({ x: m.startX, y: m.startY }, { x: m.endX, y: m.endY }, easedT);
          const prevPos = lerpPoint(
            { x: m.startX, y: m.startY },
            { x: m.endX, y: m.endY },
            Math.max(0, easedT - 0.18)
          );
          const smokePos = lerpPoint(
            { x: m.startX, y: m.startY },
            { x: m.endX, y: m.endY },
            Math.max(0, easedT - 0.28)
          );

          // Trailing smoke puff
          const smokeSize = 56 * m.scale;
          ctx.save();
          ctx.globalAlpha = 0.48 * Math.min(1, localT * 3);
          ctx.drawImage(atlas.smokePuff, smokePos.x - smokeSize * 0.5, smokePos.y - smokeSize * 0.5, smokeSize, smokeSize);
          ctx.restore();

          // Billowing crimson-orange flamePlume trail
          for (let f = 0; f < 3; f++) {
            const ft = Math.max(0, easedT - f * 0.06);
            const fp = lerpPoint({ x: m.startX, y: m.startY }, { x: m.endX, y: m.endY }, ft);
            const fSize = (64 - f * 10) * m.scale;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.72 - f * 0.18;
            ctx.translate(fp.x, fp.y);
            ctx.rotate(timeSec * 6 + f + m.phase);
            ctx.drawImage(atlas.flamePlume, -fSize * 0.5, -fSize * 0.5, fSize, fSize);
            ctx.restore();
          }

          // Tapered white-gold core streak
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.92;
          drawTaperedBeam(ctx, prevPos, pos, 4, 24 * m.scale, 'rgba(254, 240, 138, 0.92)');
          ctx.restore();

          // Spinning textured meteor rock
          const rockSize = 54 * m.scale;
          ctx.save();
          ctx.translate(pos.x, pos.y);
          ctx.rotate(m.phase + timeSec * m.spinSpeed);
          ctx.drawImage(atlas.meteorRock, -rockSize * 0.5, -rockSize * 0.5, rockSize, rockSize);
          ctx.restore();

          // Shed physics ember sparks
          if (Math.random() < 0.7) {
            embers.push({
              x: pos.x + (Math.random() - 0.5) * 14,
              y: pos.y + (Math.random() - 0.5) * 14,
              vx: (Math.random() - 0.5) * 90 - (m.endX - m.startX) * 0.25,
              vy: (Math.random() - 0.5) * 90 - 40,
              life: 0,
              maxLife: 0.25 + Math.random() * 0.22,
              size: 7 + Math.random() * 7,
              isGold: Math.random() > 0.4,
            });
          }
        }

        // Trigger Stage 3 impact on meteor arrival
        if (localT >= 1 && !m.impacted) {
          m.impacted = true;
          shakeIntensity = Math.min(14, shakeIntensity + 5.5);
          flashAlpha = Math.max(flashAlpha, 0.28);

          // Spawn ballistic molten rock shards & golden sparks
          for (let k = 0; k < 10; k++) {
            const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
            const spd = 160 + Math.random() * 260;
            debris.push({
              x: m.endX,
              y: m.endY,
              vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 90,
              vy: Math.sin(ang) * spd - 50,
              size: k < 4 ? 14 + Math.random() * 10 : 9 + Math.random() * 8,
              rot: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 14,
              life: 0,
              maxLife: 0.42 + Math.random() * 0.25,
              isRock: k < 4,
            });
          }
        }

        // -----------------------------------------------------------------
        // Stage 3 (34–100%): Per-meteor shockwave, fireball & rising ash smoke
        // -----------------------------------------------------------------
        const impactAge = progress - (m.tStart + m.duration);
        if (impactAge >= 0 && impactAge < 0.45) {
          const it = clamp01(impactAge / 0.45);
          const eased = easeOutExpo(it);
          const fade = 1 - easeInQuad(it);

          // Tilted 3D shockwave ellipse
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade * 0.85;
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = lerp(5.5, 1.2, eased);
          ctx.beginPath();
          ctx.ellipse(m.endX, m.endY + 6, lerp(16, 110 * m.scale, eased), lerp(7, 38 * m.scale, eased), -0.08, 0, Math.PI * 2);
          ctx.stroke();

          // Roaring multi-lobe fireball explosion
          const fireSize = lerp(42, 132 * m.scale, easeOutCubic(it));
          ctx.globalAlpha = fade * 0.82;
          ctx.drawImage(atlas.flamePlume, m.endX - fireSize * 0.5, m.endY - fireSize * 0.55, fireSize, fireSize);
          ctx.globalAlpha = fade * 0.65;
          ctx.drawImage(atlas.goldGlow, m.endX - fireSize * 0.42, m.endY - fireSize * 0.42, fireSize * 0.84, fireSize * 0.84);
          ctx.restore();

          // Rising ash smoke cloud
          const smokeSize = lerp(38, 108 * m.scale, it);
          ctx.save();
          ctx.globalAlpha = fade * 0.52;
          ctx.drawImage(
            atlas.smokePuff,
            m.endX - smokeSize * 0.5,
            m.endY - smokeSize * 0.65 - it * 42,
            smokeSize,
            smokeSize
          );
          ctx.restore();
        }
      }

      // Update & draw ember sparks
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dtSec;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.x += e.vx * dtSec;
        e.y += e.vy * dtSec;
        e.vx *= Math.pow(0.35, dtSec);
        e.vy *= Math.pow(0.35, dtSec);
        const alpha = 1 - e.life / e.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          e.isGold ? atlas.goldStar : atlas.crimsonStar,
          e.x - e.size,
          e.y - e.size,
          e.size * 2,
          e.size * 2
        );
        ctx.restore();
      }

      // Update & draw ballistic molten rock shards + golden sparks under gravity
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.life += dtSec;
        if (d.life >= d.maxLife) {
          debris.splice(i, 1);
          continue;
        }
        d.vy += 680 * dtSec; // gravity
        d.x += d.vx * dtSec;
        d.y += d.vy * dtSec;
        d.rot += d.vRot * dtSec;
        const alpha = 1 - easeInQuad(d.life / d.maxLife);

        ctx.save();
        if (d.isRock) {
          ctx.globalAlpha = alpha;
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.drawImage(atlas.meteorRock, -d.size * 0.5, -d.size * 0.5, d.size, d.size);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha;
          ctx.drawImage(atlas.goldStar, d.x - d.size, d.y - d.size, d.size * 2, d.size * 2);
        }
        ctx.restore();
      }

      // Brief fiery impact flash
      if (flashAlpha > 0.01) {
        drawImpactFlash(ctx, wCur, hCur, flashAlpha, 'rgba(255, 224, 178, 1)');
        flashAlpha *= Math.pow(0.002, dtSec);
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

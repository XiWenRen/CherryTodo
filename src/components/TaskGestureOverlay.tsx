import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TaskItem as ITaskItem } from '../types';
import { CardRect } from './TaskItem';
import { CherryIcon } from './CherryIcon';
import { useActiveSkin } from '../plugins/skins/SkinRegistry';
import { playCherryThrowSound } from '../utils/cherryAudio';
import { playPokemonFeedSound } from '../utils/pokemonAudio';
import { SPRING_FLUID } from '../design/motion';

export type GestureActionType = 'none' | 'delete' | 'defer' | 'planning' | 'complete';

export interface GestureData {
  task: ITaskItem;
  point: { x: number; y: number };
  cardRect: CardRect;
}

interface TaskGestureOverlayProps {
  gestureData: GestureData | null;
  onClose: () => void;
  onAction: (action: GestureActionType, task: ITaskItem) => void;
  onTargetChange?: (target: GestureActionType) => void;
  onChompChange?: (chomp: GestureActionType | null) => void;
  onJumpChange?: (jump: GestureActionType | null) => void;
}

// ==========================================
// 统一高品质卡通樱桃展示组件
// ==========================================
interface UnifiedCherryProps {
  size?: number;
}

export const UnifiedCherry: React.FC<UnifiedCherryProps> = ({ size = 34 }) => {
  return (
    <div
      className="relative flex items-center justify-center select-none pointer-events-none overflow-visible text-[var(--accent-cherry)]"
      style={{ width: size, height: size }}
    >
      <CherryIcon size={size} mood="wink" />
    </div>
  );
};

// ==========================================
// 悬浮球核心投喂手势调度组件
// ==========================================
export const TaskGestureOverlay: React.FC<TaskGestureOverlayProps> = ({
  gestureData,
  onClose,
  onAction,
  onTargetChange,
  onChompChange
}) => {
  const { activeSkin, isActiveSkinUnlocked } = useActiveSkin();
  const activeDexIdRef = useRef<number | undefined>(isActiveSkinUnlocked ? activeSkin.dexId : undefined);
  const mouthAnchorRef = useRef(activeSkin.anatomy?.mouthAnchor);
  useEffect(() => {
    activeDexIdRef.current = isActiveSkinUnlocked ? activeSkin.dexId : undefined;
    mouthAnchorRef.current = activeSkin.anatomy?.mouthAnchor;
  }, [isActiveSkinUnlocked, activeSkin.dexId, activeSkin.anatomy?.mouthAnchor]);

  const [cherryPos, setCherryPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isMorphedToCherry, setIsMorphedToCherry] = useState(false);
  const [showRipple, setShowRipple] = useState(false);
  const [tiltAngle, setTiltAngle] = useState(0);
  const [isThrowing, setIsThrowing] = useState(false);
  const [throwPos, setThrowPos] = useState<{ x: number; y: number; rotate: number; scale: number }>({
    x: 0,
    y: 0,
    rotate: 0,
    scale: 1
  });

  const currentPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const activeTargetRef = useRef<GestureActionType>('none');
  const isThrowingRef = useRef(false);
  const animFrameRef = useRef<number | null>(null);

  const onActionRef = useRef(onAction);
  const onCloseRef = useRef(onClose);
  const onTargetChangeRef = useRef(onTargetChange);
  const onChompChangeRef = useRef(onChompChange);

  useEffect(() => {
    onActionRef.current = onAction;
    onCloseRef.current = onClose;
    onTargetChangeRef.current = onTargetChange;
    onChompChangeRef.current = onChompChange;
  });

  // 初始化长按手势与变樱桃过渡动效
  useEffect(() => {
    if (gestureData) {
      const initialPos = gestureData.point;
      currentPosRef.current = initialPos;
      setCherryPos(initialPos);
      setThrowPos({ x: initialPos.x, y: initialPos.y, rotate: 0, scale: 1 });
      activeTargetRef.current = 'none';
      isThrowingRef.current = false;
      setIsThrowing(false);
      setIsMorphedToCherry(false);
      setShowRipple(false);
      setTiltAngle(0);

      onTargetChangeRef.current?.('none');
      onChompChangeRef.current?.(null);

      // 阶段 1：卡片平滑收缩
      const morphTimer = setTimeout(() => {
        setIsMorphedToCherry(true);
      }, 25);

      // 阶段 2：破茧成樱桃微光
      const rippleTimer = setTimeout(() => {
        setShowRipple(true);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(14);
          } catch {}
        }
      }, 210);

      const rippleCleanup = setTimeout(() => {
        setShowRipple(false);
      }, 700);

      return () => {
        clearTimeout(morphTimer);
        clearTimeout(rippleTimer);
        clearTimeout(rippleCleanup);
      };
    }
  }, [gestureData?.task?.id]);

  // 绑定全局鼠标与触摸移动跟踪
  useEffect(() => {
    if (!gestureData) return;

    // 锁定移动端页面滚动与弹性回弹，防止长按拖拽时被浏览器接管滚动触发 cancel
    const prevBodyTouchAction = document.body.style.touchAction;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.touchAction = 'none';
    document.documentElement.style.overscrollBehavior = 'none';

    const AURA_MAGNETIC_RADIUS = 64;

    const processMove = (clientX: number, clientY: number) => {
      if (isThrowingRef.current) return;
      const prevX = currentPosRef.current.x;
      const deltaX = clientX - prevX;
      const tilt = Math.max(-14, Math.min(14, deltaX * 1.4));
      setTiltAngle(tilt);

      currentPosRef.current = { x: clientX, y: clientY };
      setCherryPos({ x: clientX, y: clientY });

      // 核心目标：检测与常驻悬浮球的距离（64px 适配移动端手指磁吸手感）
      let detected: GestureActionType = 'none';
      const ballEl = document.getElementById('floating-companion-ball');
      if (ballEl) {
        const ballRect = ballEl.getBoundingClientRect();
        const ballCenterX = ballRect.left + ballRect.width / 2;
        const ballCenterY = ballRect.top + ballRect.height / 2;
        const distToBall = Math.hypot(clientX - ballCenterX, clientY - ballCenterY);

        if (distToBall <= AURA_MAGNETIC_RADIUS) {
          detected = 'complete';
        }
      }

      if (detected !== activeTargetRef.current) {
        activeTargetRef.current = detected;
        onTargetChangeRef.current?.(detected);
        if (detected !== 'none' && typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(12);
          } catch {}
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      // 仅对鼠标校验 buttons === 0，避免安卓触屏偶发 buttons=0 误触提前松手
      if (e.pointerType === 'mouse' && e.buttons === 0 && !isThrowingRef.current) {
        handleRelease();
        return;
      }
      processMove(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      if (e.touches && e.touches.length > 0) {
        processMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    // 核心物理抛物线弹道：直冲悬浮球嘴部锚点
    const executeParabolicThrow = (target: GestureActionType, startX: number, startY: number) => {
      isThrowingRef.current = true;
      setThrowPos({ x: startX, y: startY, rotate: 0, scale: 1 });
      setIsThrowing(true);

      // 瞄准悬浮球实时位置与伴侣嘴位锚点
      const ballEl = document.getElementById('floating-companion-ball');
      const ballRect = ballEl?.getBoundingClientRect();

      let meetX = window.innerWidth - 30;
      let meetY = window.innerHeight / 2;

      if (ballRect) {
        const anchorXStr = mouthAnchorRef.current?.left || '50%';
        const anchorYStr = mouthAnchorRef.current?.top || '50%';
        const anchorX = parseFloat(anchorXStr) / 100;
        const anchorY = parseFloat(anchorYStr) / 100;
        meetX = ballRect.left + ballRect.width * anchorX;
        meetY = ballRect.top + ballRect.height * anchorY;
      }

      const duration = 280; // 280ms ease-out quadratic Bezier arc
      const startTime = performance.now();
      const peakHeight = Math.max(60, Math.abs(startY - meetY) * 0.35 + 36);

      playCherryThrowSound();

      const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

      const animateThrow = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const t = easeOutCubic(progress);

        // Quadratic Bezier / parabolic trajectory
        const curX = startX + (meetX - startX) * t;
        const linearY = startY + (meetY - startY) * t;
        const arcY = -4 * peakHeight * t * (1 - t);
        const curY = linearY + arcY;

        // Subtle rotation & shrink into orb
        const rotate = t * 360;
        const scale = t > 0.65 ? 1 - ((t - 0.65) / 0.35) * 0.72 : 1;

        setThrowPos({
          x: curX,
          y: curY,
          rotate,
          scale
        });

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(animateThrow);
        } else {
          // 命中悬浮球嘴部！
          onChompChangeRef.current?.('complete');
          playPokemonFeedSound(activeDexIdRef.current);
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            try {
              navigator.vibrate([18, 28, 18]);
            } catch {}
          }

          setTimeout(() => {
            onActionRef.current?.('complete', gestureData.task);
            onChompChangeRef.current?.(null);
            onTargetChangeRef.current?.('none');
            onCloseRef.current?.();
          }, 500);
        }
      };

      animFrameRef.current = requestAnimationFrame(animateThrow);
    };

    const handleRelease = () => {
      if (isThrowingRef.current) return;
      let target = activeTargetRef.current;
      const releasePos = currentPosRef.current;

      // 释放时若在光圈感应范围（<= 64px）内，执行抛物线投喂
      if (target === 'none') {
        const ballEl = document.getElementById('floating-companion-ball');
        if (ballEl) {
          const ballRect = ballEl.getBoundingClientRect();
          const ballCenterX = ballRect.left + ballRect.width / 2;
          const ballCenterY = ballRect.top + ballRect.height / 2;
          const dist = Math.hypot(releasePos.x - ballCenterX, releasePos.y - ballCenterY);
          if (dist <= AURA_MAGNETIC_RADIUS) {
            target = 'complete';
          }
        }
      }

      if (target === 'complete') {
        executeParabolicThrow('complete', releasePos.x, releasePos.y);
      } else {
        // 未投中悬浮球，优雅取消回弹并彻底复位
        onTargetChangeRef.current?.('none');
        onChompChangeRef.current?.(null);
        onCloseRef.current?.();
      }
    };

    const handleCancel = () => {
      if (isThrowingRef.current) return;
      // 若系统触发 cancel 时手指已进入磁吸范围，仍顺势完成投喂而不是直接丢弃
      if (activeTargetRef.current === 'complete') {
        executeParabolicThrow('complete', currentPosRef.current.x, currentPosRef.current.y);
        return;
      }
      onTargetChangeRef.current?.('none');
      onChompChangeRef.current?.(null);
      onCloseRef.current?.();
    };

    const handlePointerCancel = (e: PointerEvent) => {
      // 移动端在 touch -> scroll 协商偶发 pointercancel 时，交由 touchcancel/touchend 裁决，避免误杀拖动
      if (e.pointerType === 'touch') return;
      handleCancel();
    };

    const handleTouchEndOrCancel = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) return;
      if (e.type === 'touchcancel') {
        handleCancel();
      } else {
        handleRelease();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { capture: true });
    window.addEventListener('pointerup', handleRelease, { capture: true });
    window.addEventListener('pointercancel', handlePointerCancel, { capture: true });
    window.addEventListener('mouseup', handleRelease, { capture: true });

    window.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', handleTouchEndOrCancel, { capture: true });
    window.addEventListener('touchcancel', handleTouchEndOrCancel, { capture: true });

    // 8 秒超时无操作保底安全退出
    const safetyTimer = setTimeout(() => {
      if (!isThrowingRef.current) {
        handleCancel();
      }
    }, 8000);

    return () => {
      clearTimeout(safetyTimer);
      document.body.style.touchAction = prevBodyTouchAction;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      window.removeEventListener('pointermove', handlePointerMove, { capture: true });
      window.removeEventListener('pointerup', handleRelease, { capture: true });
      window.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
      window.removeEventListener('mouseup', handleRelease, { capture: true });
      window.removeEventListener('touchmove', handleTouchMove, { capture: true });
      window.removeEventListener('touchend', handleTouchEndOrCancel, { capture: true });
      window.removeEventListener('touchcancel', handleTouchEndOrCancel, { capture: true });
    };
  }, [gestureData?.task?.id]);

  if (!gestureData) return null;
  const { task, cardRect } = gestureData;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] select-none touch-none overflow-hidden pointer-events-auto">
        
        {/* ========================================================= */}
        {/* 动态抛物线飞向悬浮球伴侣嘴巴的卡通樱桃 */}
        {/* ========================================================= */}
        {isThrowing && (
          <div
            className="fixed pointer-events-none z-[160]"
            style={{
              left: `${throwPos.x}px`,
              top: `${throwPos.y}px`,
              transform: `translate(-50%, -50%) rotate(${throwPos.rotate}deg) scale(${throwPos.scale})`
            }}
          >
            <UnifiedCherry size={34} />
          </div>
        )}

        {/* ========================================================= */}
        {/* 待办卡片向光标处平滑凝聚变为樱桃的多阶段有机过渡动画 */}
        {/* ========================================================= */}
        {!isThrowing && (
          <motion.div
            initial={{
              left: cardRect.left,
              top: cardRect.top,
              width: cardRect.width,
              height: cardRect.height,
              borderRadius: 12
            }}
            animate={
              isMorphedToCherry
                ? {
                    left: cherryPos.x - 17,
                    top: cherryPos.y - 17,
                    width: 34,
                    height: 34,
                    borderRadius: 999
                  }
                : {
                    left: cardRect.left,
                    top: cardRect.top,
                    width: cardRect.width,
                    height: cardRect.height,
                    borderRadius: 12
                  }
            }
            transition={SPRING_FLUID}
            className="fixed pointer-events-none z-[155] flex items-center justify-center overflow-visible"
          >
            {/* 阶段 1：原卡片内容与外框平滑收缩凝聚并淡出 */}
            <motion.div
              className="absolute inset-0 rounded-[14px] overflow-hidden flex items-center px-3.5 border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] pointer-events-none"
              animate={{
                opacity: isMorphedToCherry ? 0 : 1,
                scale: isMorphedToCherry ? 0.6 : 1,
                filter: isMorphedToCherry ? 'blur(4px)' : 'blur(0px)'
              }}
              transition={{ duration: 0.16, ease: 'easeIn' }}
            >
              <span className="text-[13px] font-medium truncate text-[var(--text-main)]">
                {task.title}
              </span>
            </motion.div>

            {/* 阶段 2：卡片收缩为果实核心时的樱桃光晕 */}
            <motion.div
              className="absolute inset-0 rounded-full pointer-events-none"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={
                isMorphedToCherry
                  ? {
                      opacity: [0, 0.7, 0],
                      scale: [0.4, 1.3, 0.9]
                    }
                  : { opacity: 0, scale: 0.4 }
              }
              transition={{
                duration: 0.32,
                times: [0, 0.5, 1],
                ease: 'easeOut'
              }}
              style={{
                background:
                  'radial-gradient(circle, var(--accent-cherry-subtle) 0%, transparent 100%)'
              }}
            />

            {/* 阶段 3：极简几何涟漪环与 4-point SVG 星芒 */}
            {showRipple && (
              <>
                <motion.div
                  initial={{ scale: 0.4, opacity: 0.85 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  transition={{ duration: 0.38, ease: 'easeOut' }}
                  className="absolute rounded-full border-[1.5px] border-[var(--accent-cherry)] pointer-events-none"
                  style={{ width: 34, height: 34 }}
                />
                <motion.svg
                  viewBox="0 0 12 12"
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: -14, y: -14, scale: 1, opacity: 0 }}
                  transition={{ duration: 0.36, ease: 'easeOut' }}
                  className="absolute w-2.5 h-2.5 text-[var(--accent-cherry)] pointer-events-none"
                  fill="none"
                >
                  <path d="M6 1L7 5L11 6L7 7L6 11L5 7L1 6L5 5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                </motion.svg>
                <motion.svg
                  viewBox="0 0 12 12"
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                  animate={{ x: 15, y: -12, scale: 1, opacity: 0 }}
                  transition={{ duration: 0.38, ease: 'easeOut' }}
                  className="absolute w-2.5 h-2.5 text-[var(--accent-amber)] pointer-events-none"
                  fill="none"
                >
                  <path d="M6 1L7 5L11 6L7 7L6 11L5 7L1 6L5 5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                </motion.svg>
              </>
            )}

            {/* 阶段 4：精致卡通樱桃果实（富有弹性的弹出动画 + 随手指摆动的动态摇晃倾角） */}
            <motion.div
              className="relative flex items-center justify-center overflow-visible pointer-events-none"
              initial={{ opacity: 0, scale: 0.1, rotate: -20 }}
              animate={
                isMorphedToCherry
                  ? {
                      opacity: 1,
                      scale: [0.1, 1.25, 0.92, 1],
                      rotate: [-20, 10, -4, tiltAngle]
                    }
                  : { opacity: 0, scale: 0.1, rotate: -20 }
              }
              transition={{
                delay: 0.08,
                duration: 0.4,
                times: [0, 0.55, 0.8, 1],
                ease: 'easeOut'
              }}
            >
              <UnifiedCherry size={34} />
            </motion.div>
          </motion.div>
        )}

      </div>
    </AnimatePresence>
  );
};

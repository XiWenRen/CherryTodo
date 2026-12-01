import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, X, ArrowRight, Target, Coffee } from 'lucide-react';
import { TaskItem, AppTheme } from '../types';
import { CherryIcon } from './CherryIcon';
import { useActiveSkin } from '../plugins/skins/SkinRegistry';
import { BACKDROP_VARIANTS, SHEET_VARIANTS, SPRING_FLUID } from '../design/motion';

interface CherryClockModalProps {
  isOpen: boolean;
  task: TaskItem | null;
  durationMinutes?: number;
  soundEnabled?: boolean;
  theme?: AppTheme;
  onClose: () => void;
  onComplete: (taskId: string, durationMinutes: number) => void;
}

export function playCherryCompletionChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.15);
    gain1.gain.setValueAtTime(0.35, now);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.9);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(783.99, now + 0.18);
    osc2.frequency.exponentialRampToValueAtTime(1046.50, now + 0.35);
    gain2.gain.setValueAtTime(0.35, now + 0.18);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.18);
    osc2.stop(now + 1.4);
  } catch (err) {
    console.warn('Audio chime playback failed:', err);
  }
}

export type ClockPhase = 'focus' | 'break';

export const CherryClockModal: React.FC<CherryClockModalProps> = ({
  isOpen,
  task,
  durationMinutes = 25,
  soundEnabled = true,
  theme: _theme,
  onClose,
  onComplete
}) => {
  const totalFocusSeconds = Math.max(1, durationMinutes * 60);
  const breakSeconds = 5 * 60;

  const [phase, setPhase] = useState<ClockPhase>('focus');
  const [completedPomodoros, setCompletedPomodoros] = useState<number>(0);

  const [secondsLeft, setSecondsLeft] = useState<number>(totalFocusSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);

  const { activeSkin, isActiveSkinUnlocked } = useActiveSkin();

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const endTimeRef = useRef<number>(0);
  const remainingSecondsRef = useRef<number>(totalFocusSeconds);
  const isCompletedRef = useRef<boolean>(false);

  const handleFocusPhaseComplete = useCallback(() => {
    if (isCompletedRef.current) return;
    isCompletedRef.current = true;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setCompletedPomodoros(prev => {
      const nextCount = prev + 1;

      if (soundEnabled) {
        playCherryCompletionChime();
      }

      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('樱桃时钟专注完成！', {
            body: `「${task?.title || '专注任务'}」已完成第 ${nextCount} 轮专注，收获 1 颗樱桃勋章，进入 5 分钟休息时间。`,
            icon: '/favicon.ico'
          });
        } catch {}
      }

      return nextCount;
    });

    if (task) {
      onComplete(task.id, durationMinutes);
    }

    setPhase('break');
    remainingSecondsRef.current = breakSeconds;
    setSecondsLeft(breakSeconds);
    endTimeRef.current = Date.now() + breakSeconds * 1000;
    isCompletedRef.current = false;
  }, [task, durationMinutes, soundEnabled, onComplete, breakSeconds]);

  const handleBreakPhaseComplete = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (soundEnabled) {
      playCherryCompletionChime();
    }

    setPhase('focus');
    remainingSecondsRef.current = totalFocusSeconds;
    setSecondsLeft(totalFocusSeconds);
    endTimeRef.current = Date.now() + totalFocusSeconds * 1000;
    isCompletedRef.current = false;
  }, [soundEnabled, totalFocusSeconds]);

  const handleSkipBreak = useCallback(() => {
    handleBreakPhaseComplete();
  }, [handleBreakPhaseComplete]);

  useEffect(() => {
    if (isOpen) {
      setPhase('focus');
      setCompletedPomodoros(0);
      remainingSecondsRef.current = totalFocusSeconds;
      setSecondsLeft(totalFocusSeconds);
      endTimeRef.current = Date.now() + totalFocusSeconds * 1000;
      setIsRunning(true);
      setShowExitConfirm(false);
      isCompletedRef.current = false;
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [isOpen, totalFocusSeconds]);

  const toggleRunning = useCallback(() => {
    setIsRunning(prev => {
      const next = !prev;
      if (next) {
        endTimeRef.current = Date.now() + remainingSecondsRef.current * 1000;
      } else {
        const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
        remainingSecondsRef.current = remaining;
        setSecondsLeft(remaining);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    if (isRunning) {
      endTimeRef.current = Date.now() + remainingSecondsRef.current * 1000;

      const syncRemaining = () => {
        const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
        remainingSecondsRef.current = remaining;
        setSecondsLeft(remaining);

        if (remaining <= 0) {
          if (phase === 'focus') {
            handleFocusPhaseComplete();
          } else {
            handleBreakPhaseComplete();
          }
        }
      };

      timerRef.current = setInterval(syncRemaining, 500);

      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          syncRemaining();
        }
      };
      const handleWindowFocus = () => {
        syncRemaining();
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('focus', handleWindowFocus);

      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('focus', handleWindowFocus);
      };
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, [isOpen, isRunning, phase, handleFocusPhaseComplete, handleBreakPhaseComplete]);

  const handleRequestClose = useCallback(() => {
    if (phase === 'break' || secondsLeft === totalFocusSeconds) {
      onClose();
      return;
    }
    setShowExitConfirm(true);
  }, [phase, secondsLeft, totalFocusSeconds, onClose]);

  const handleConfirmExit = () => {
    setShowExitConfirm(false);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleRunning();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleRequestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, toggleRunning, handleRequestClose]);

  if (!isOpen || !task) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  // 获取当前伴侣大舞台渲染器
  const CompanionStageComponent = activeSkin.CompanionStage;
  const CompanionFallbackComponent = activeSkin.CompanionWidget;

  const totalPhaseSeconds = phase === 'focus' ? totalFocusSeconds : breakSeconds;
  const progressRatio = Math.min(1, Math.max(0, (totalPhaseSeconds - secondsLeft) / totalPhaseSeconds));
  const ringSize = 260;
  const ringRadius = 122;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  // 构造大舞台通用的伴侣渲染属性
  const companionProps = {
    progressPercent: Math.round(progressRatio * 100),
    progressRatio,
    isAllCompleted: false,
    activityState: (phase === 'break' ? 'sleeping' : !isRunning ? 'stopped' : 'walking') as any,
    animDur: phase === 'break' ? '2.8s' : !isRunning ? '0s' : '1.1s',
    isStationary: phase === 'break' || !isRunning,
    isStopped: !isRunning,
    isSettling: false,
    isSleeping: phase === 'break',
    isHovered: false,
    size: 220,
    focusPhase: phase,
    isPaused: !isRunning
  };

  return (
    <AnimatePresence>
      <motion.div
        variants={BACKDROP_VARIANTS}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="fixed inset-0 z-[100] flex flex-col items-center justify-between select-none bg-[var(--bg-app)] text-[var(--text-main)] overflow-hidden p-4 sm:p-6"
      >
        {/* Subtle radial ambient glow */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          style={{
            background:
              phase === 'focus'
                ? 'radial-gradient(circle at 50% 48%, var(--accent-cherry-subtle) 0%, transparent 62%)'
                : 'radial-gradient(circle at 50% 48%, rgba(48, 209, 88, 0.12) 0%, transparent 62%)',
          }}
        />

        {/* 顶部控制栏 */}
        <div className="w-full flex items-center justify-between z-20 max-w-2xl px-2">
          {/* 左侧：任务标题 */}
          <div className="flex items-center gap-2.5 truncate min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0 animate-pulse"
              style={{
                backgroundColor: phase === 'focus' ? 'var(--accent-cherry)' : 'var(--accent-emerald)',
              }}
            />
            <span className="text-xs sm:text-sm font-medium truncate text-[var(--text-main)] opacity-90 tracking-[-0.01em]">
              {task.title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleRunning}
              className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] transition-all active:scale-95 cursor-pointer"
              title={isRunning ? '暂停 (空格)' : '继续 (空格)'}
            >
              {isRunning ? (
                <Pause className="w-4 h-4" strokeWidth={1.65} />
              ) : (
                <Play className="w-4 h-4 fill-current text-[var(--accent-cherry)]" strokeWidth={1.65} />
              )}
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--accent-cherry)] border-[0.5px] border-[var(--border-hairline)] transition-all active:scale-95 cursor-pointer"
              title="关闭 (Esc)"
            >
              <X className="w-4 h-4" strokeWidth={1.65} />
            </button>
          </div>
        </div>

        {/* 中央舞台区：倒计时与伴侣大舞台 */}
        <div className="flex flex-col items-center justify-center my-auto z-10 space-y-5 sm:space-y-6">
          {/* 大时钟数字 & 阶段徽章 */}
          <div className="text-center">
            <div className="text-[72px] sm:text-[88px] font-extralight tracking-tight tabular-nums text-[var(--text-main)] leading-none select-none">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </div>

            <div className="mt-4 flex flex-col items-center gap-2 select-none">
              <div className="flex items-center flex-wrap justify-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border-[0.5px] tabular-nums ${
                    phase === 'focus'
                      ? 'bg-[var(--accent-cherry-subtle)] text-[var(--accent-cherry)] border-[var(--accent-cherry)]/25'
                      : 'bg-emerald-500/10 text-[var(--accent-emerald)] border-emerald-500/25'
                  }`}
                >
                  {phase === 'focus' ? (
                    <>
                      <Target className="w-3.5 h-3.5" strokeWidth={1.65} />
                      <span>专注第 {completedPomodoros + 1} 轮</span>
                    </>
                  ) : (
                    <>
                      <Coffee className="w-3.5 h-3.5" strokeWidth={1.65} />
                      <span>休息时间 (5分钟) · 舒展一下</span>
                    </>
                  )}
                </span>

                {completedPomodoros > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-xs text-[var(--text-main)] font-medium tabular-nums">
                    <CherryIcon size={14} />
                    <span>已达成 {completedPomodoros} 颗樱桃</span>
                  </span>
                )}
              </div>

              {phase === 'break' && (
                <button
                  type="button"
                  onClick={handleSkipBreak}
                  className="mt-1 px-3.5 py-1.5 rounded-full text-xs font-medium text-[var(--accent-emerald)] bg-emerald-500/10 hover:bg-emerald-500/20 border-[0.5px] border-emerald-500/30 transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>跳过休息，开始下一轮专注</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.65} />
                </button>
              )}
            </div>
          </div>

          {/* Hairline Circular SVG Progress Ring + 220px Monoline Pet Stage */}
          <div className="relative flex items-center justify-center w-[260px] h-[260px] select-none pointer-events-none">
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="absolute inset-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="1.5"
              />
              <motion.circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={phase === 'focus' ? 'var(--accent-cherry)' : 'var(--accent-emerald)'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                animate={{ strokeDashoffset: ringDashOffset }}
                transition={SPRING_FLUID}
              />
            </svg>

            {/* 伴侣大舞台组件容器 (220px) */}
            <div className="relative w-[220px] h-[220px] flex items-center justify-center">
              {!isActiveSkinUnlocked ? (
                <div className="flex flex-col items-center justify-center gap-2 text-center">
                  <CherryIcon size={84} />
                  <span className="text-xs text-[var(--text-sub)]">完成本轮专注可积累宝可梦解锁进度</span>
                </div>
              ) : CompanionStageComponent ? (
                <CompanionStageComponent {...companionProps} />
              ) : (
                <CompanionFallbackComponent {...companionProps} />
              )}
            </div>
          </div>
        </div>

        {/* 底部留白占位，保持视觉居中平衡 */}
        <div className="w-full h-8 z-10" />

        {/* Unified iOS Exit Confirmation Sheet */}
        <AnimatePresence>
          {showExitConfirm && (
            <motion.div
              variants={BACKDROP_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-md p-4"
            >
              <motion.div
                variants={SHEET_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="ios-glass max-w-xs w-full rounded-[22px] p-6 text-center space-y-4 border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)]"
              >
                <div className="flex justify-center select-none">
                  <CherryIcon size={36} />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                    提前离开将不记录此轮樱桃
                  </h3>
                  <p className="text-xs text-[var(--text-sub)] mt-1.5 leading-relaxed">
                    {completedPomodoros > 0
                      ? `当前番茄时钟尚未完成，提前退出不会记录此轮樱桃（此前已达成的 ${completedPomodoros} 颗樱桃勋章已安全入账），确认要离开吗？`
                      : '倒计时尚未完成，提前退出不会生成樱桃子任务，确认要离开吗？'}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(false)}
                    className="flex-1 py-2 rounded-xl text-xs font-medium text-[var(--text-main)] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)] transition-colors active:scale-95 cursor-pointer"
                  >
                    继续专注
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmExit}
                    className="flex-1 py-2 rounded-xl text-xs font-medium text-white bg-[var(--accent-cherry)] hover:opacity-90 transition-opacity active:scale-95 cursor-pointer"
                  >
                    确认退出
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
};

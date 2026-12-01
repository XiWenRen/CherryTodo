import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, SlidersHorizontal, Sun, CloudSun, Coffee, Moon, Footprints, Zap, BookOpen } from 'lucide-react';
import { TaskItem } from '../types';
import { OrganizeOptions } from './JevOrganizeConfirmModal';
import { useActiveSkin } from '../plugins/skins/SkinRegistry';
import { usePokemonUnlock, POKEMON_RARITY_TIERS } from '../plugins/skins/pokemonUnlock';
import { playPokemonSkillSound } from '../utils/pokemonAudio';
import { CompanionRenderProps, CompanionActivityState, CompanionActionPreset } from '../plugins/skins/types';
import { CherryIcon } from './CherryIcon';
import { SPRING_FLUID, SPRING_BOUNCY } from '../design/motion';

interface FloatingProgressWidgetProps {
  tasks: TaskItem[];
  adviceSummary: string;
  overdueCount: number;
  staleCount?: number;
  rollForwardCount?: number;
  isCompactMode?: boolean;
  onConfirmOrganize: (options: OrganizeOptions) => void;
  onOpenConfirmModal?: () => void;
  isGestureActive?: boolean;
  isMagnetized?: boolean;
  isChomping?: boolean;
  externalActionTrigger?: { preset: CompanionActionPreset; seq: number } | null;
  onPreviewSkillAttack?: () => void;
  onOpenStarterPicker?: () => void;
  onOpenCompanionLibrary?: () => void;
}

export const FloatingProgressWidget: React.FC<FloatingProgressWidgetProps> = ({
  tasks,
  adviceSummary: _adviceSummary,
  overdueCount,
  staleCount = 0,
  rollForwardCount = 0,
  isCompactMode = false,
  onConfirmOrganize,
  isGestureActive = false,
  isMagnetized = false,
  isChomping = false,
  externalActionTrigger = null,
  onPreviewSkillAttack,
  onOpenStarterPicker,
  onOpenCompanionLibrary
}) => {
  const { activeSkin, allSkins, isActiveSkinUnlocked } = useActiveSkin();
  const { state: unlockState, isUnlocked: isThemeUnlocked } = usePokemonUnlock();
  const CompanionWidget = activeSkin.CompanionWidget;

  // 检查当前是否有已实现且可立即解锁的宝可梦
  const hasReadyUnlock =
    unlockState.initialFreeChance > 0 ||
    allSkins.some((theme) => {
      if (theme.styleTag !== 'pokemon' || theme.comingSoon || isThemeUnlocked(theme)) return false;
      const tier = POKEMON_RARITY_TIERS.find((t) => t.id === (theme.rarityTier || 'common'));
      if (!tier) return false;
      return unlockState.currentTasks >= tier.requiredTasks && unlockState.currentFocus >= tier.requiredFocus;
    });

  const [activityState, setActivityState] = useState<CompanionActivityState>('walking');
  const [animDur, setAnimDur] = useState<string>('1.1s');
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isPopoverOpen, setIsPopoverOpen] = useState<boolean>(false);
  const [actionOverride, setActionOverride] = useState<CompanionActionPreset | null>(null);
  const actionOverrideTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 计算今日/核心任务进度
  const todayTasks = tasks.filter(t => t.category === '即刻完成');
  const totalTasksCount = todayTasks.length > 0 ? todayTasks.length : tasks.length;
  const completedTasksCount = todayTasks.length > 0 
    ? todayTasks.filter(t => t.completed).length 
    : tasks.filter(t => t.completed).length;

  const progressPercent = totalTasksCount > 0 
    ? Math.round((completedTasksCount / totalTasksCount) * 100) 
    : 100;

  // 进度深度系数 0 ~ 1 (无任务完成时跑轮淡雅轻盈，随完成度加深显色润泽)
  const progressRatio = Math.max(0, Math.min(1, progressPercent / 100));

  // 计算樱桃总专注完成次数
  const totalCherryCount = tasks.reduce((sum, t) => sum + (t.cherrySubtasks?.length || 0), 0);

  // 投喂成功后的美味满足表情气泡维持状态（timer 存放在 ref 中，避免 isChomping 复位为 false 时误清理定时关闭）
  const [showFedThought, setShowFedThought] = useState(false);
  const fedThoughtTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isChomping) {
      setShowFedThought(true);
      if (fedThoughtTimerRef.current) clearTimeout(fedThoughtTimerRef.current);
      fedThoughtTimerRef.current = setTimeout(() => {
        setShowFedThought(false);
        fedThoughtTimerRef.current = null;
      }, 1400);
    }
  }, [isChomping]);

  useEffect(() => {
    return () => {
      if (fedThoughtTimerRef.current) clearTimeout(fedThoughtTimerRef.current);
    };
  }, []);

// 宝可梦头像级小表情气泡 (优先使用官方 SVG 解析重绘的纯头像表情，无对应 dexId 时优雅兜底)
const CuteCompanionThought: React.FC<{ mood: 'wait' | 'magnet' | 'fed'; dexId?: number; petName?: string }> = ({
  mood,
  dexId,
  petName = '宝可梦'
}) => {
  if (dexId) {
    return (
      <div className="relative flex items-center justify-center w-7 h-7">
        <img
          src={`/assets/pokemon/${dexId}-heads/${mood}.svg`}
          alt={`${petName} ${mood}`}
          draggable={false}
          className="w-7 h-7 object-contain pointer-events-none select-none"
        />
      </div>
    );
  }

  if (mood === 'fed') {
    // 投喂完成：惬意从容闭眼放松，微抿笑意 ( - ◡ - )，安静治愈，不浮夸谄媚
    return (
      <div className="relative flex items-center justify-center w-5 h-3 text-[var(--text-main,#334155)]">
        <svg viewBox="0 0 24 14" className="w-5 h-3 overflow-visible">
          {/* 左眼：惬意细线弯月弧 */}
          <path d="M 4 7 Q 6.5 4.5 9 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          {/* 右眼：惬意细线弯月弧 */}
          <path d="M 15 7 Q 17.5 4.5 20 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          {/* 微抿的满足浅笑 */}
          <path d="M 10.5 9.5 Q 12 11 13.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (mood === 'magnet') {
    // 磁吸靠近：灵动好奇轻笑 (• ‿ •)，眼神清亮，自然期待
    return (
      <div className="relative flex items-center justify-center w-5 h-3 text-[var(--text-main,#334155)]">
        <svg viewBox="0 0 24 14" className="w-5 h-3 overflow-visible">
          {/* 清澈黑曜石豆豆眼（带纯净微白高光） */}
          <circle cx="6.5" cy="6.5" r="2" fill="currentColor" />
          <circle cx="5.9" cy="5.9" r="0.7" fill="#ffffff" />
          <circle cx="17.5" cy="6.5" r="2" fill="currentColor" />
          <circle cx="16.9" cy="5.9" r="0.7" fill="#ffffff" />
          {/* 自然微扬的浅笑嘴 */}
          <path d="M 10.5 9.5 Q 12 11 13.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  // 等待投喂 (wait)：清爽纯真小豆豆眼 (•  •)，安静陪伴
  return (
    <div className="relative flex items-center justify-center w-5 h-3 text-[var(--text-main,#334155)]">
      <svg viewBox="0 0 24 14" className="w-5 h-3 overflow-visible">
        {/* 清澈平静小圆眼 */}
        <circle cx="6.5" cy="6.5" r="1.8" fill="currentColor" />
        <circle cx="6" cy="6" r="0.6" fill="#ffffff" />
        <circle cx="17.5" cy="6.5" r="1.8" fill="currentColor" />
        <circle cx="17" cy="6" r="0.6" fill="#ffffff" />
        {/* 平静微翘的小三瓣猫嘴 */}
        <path d="M 10.2 9.5 Q 11.1 10.5 12 9.5 Q 12.9 10.5 13.8 9.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    </div>
  );
};

  // 生成温暖自然的伴侣纯对话内容，将关键数据直接加粗高光内嵌在文案中（零原生 emoji）
  const getDialogueInfo = () => {
    const hour = new Date().getHours();
    let greetingText = '你好主人';
    let GreetingIcon: React.ReactNode = <Sun className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)] inline-block align-[-2px] mr-1" />;

    if (hour >= 5 && hour < 11) {
      greetingText = '早上好主人';
      GreetingIcon = <Sun className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)] inline-block align-[-2px] mr-1" />;
    } else if (hour >= 11 && hour < 13) {
      greetingText = '中午好主人';
      GreetingIcon = <CloudSun className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)] inline-block align-[-2px] mr-1" />;
    } else if (hour >= 13 && hour < 18) {
      greetingText = '下午好主人';
      GreetingIcon = <Coffee className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)] inline-block align-[-2px] mr-1" />;
    } else {
      greetingText = '晚上好主人';
      GreetingIcon = <Moon className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-indigo)] inline-block align-[-2px] mr-1" />;
    }

    const greetingNode = (
      <span className="inline-flex items-center font-medium text-[var(--text-main)]">
        {GreetingIcon}
        <span>{greetingText}</span>
      </span>
    );

    const remaining = Math.max(0, totalTasksCount - completedTasksCount);

    if (totalTasksCount === 0) {
      return {
        greeting: greetingText,
        content: (
          <span>
            {greetingNode}，今天清单里还没有安排待办，整个人都很清闲呢。随时在下方输入框添加新任务吧。
          </span>
        ),
        canOrganize: false
      };
    }

    if (remaining === 0) {
      return {
        greeting: greetingText,
        content: (
          <span>
            {greetingNode}，今天规划的 <strong className="text-[var(--accent-emerald)] font-semibold tabular-nums">{totalTasksCount} 项工作</strong>已经全部完成啦
            {totalCherryCount > 0 ? (
              <>
                （收获 <CherryIcon size={13} className="inline-block align-[-2px] mx-0.5 text-[var(--accent-cherry)]" /> <strong className="text-[var(--accent-cherry)] font-semibold tabular-nums">{totalCherryCount} 颗樱桃</strong>）
              </>
            ) : null}
            ！效率超高，快去休息一下吧 <Sparkles className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)] inline-block align-[-2px] mx-0.5" /> 需要我帮你整理其他事情吗？
          </span>
        ),
        canOrganize: true
      };
    }

    if (completedTasksCount === 0) {
      return {
        greeting: greetingText,
        content: (
          <span>
            {greetingNode}，今天共有 <strong className="text-[var(--accent-amber)] font-semibold tabular-nums">{totalTasksCount} 项待办</strong>待处理
            {overdueCount > 0 ? (
              <>（其中 <strong className="text-[var(--accent-cherry)] font-semibold tabular-nums">{overdueCount} 项已逾期</strong>）</>
            ) : null}
            。需要我帮你整理其他事情吗？
          </span>
        ),
        canOrganize: true
      };
    }

    return {
      greeting: greetingText,
      content: (
        <span>
          {greetingNode}，你今天已经完成 <strong className="text-[var(--accent-emerald)] font-semibold tabular-nums">{completedTasksCount} 项工作</strong>
          {totalCherryCount > 0 ? (
            <>
              （收获 <CherryIcon size={13} className="inline-block align-[-2px] mx-0.5 text-[var(--accent-cherry)]" /> <strong className="text-[var(--accent-cherry)] font-semibold tabular-nums">{totalCherryCount} 颗樱桃</strong>）
            </>
          ) : null}
          ，还剩 <strong className="text-[var(--accent-amber)] font-semibold tabular-nums">{remaining} 项待办</strong>
          {overdueCount > 0 ? (
            <>（其中 <strong className="text-[var(--accent-cherry)] font-semibold tabular-nums">{overdueCount} 项已逾期</strong>）</>
          ) : null}
          。需要我帮你整理其他事情吗？
        </span>
      ),
      canOrganize: true
    };
  };

  const dialogue = getDialogueInfo();

  const timerIdsRef = useRef<NodeJS.Timeout[]>([]);
  const isFirstMount = useRef<boolean>(true);
  const prevCompletedCountRef = useRef<number>(completedTasksCount);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // 清除所有调度定时器
  const clearAllTimers = () => {
    timerIdsRef.current.forEach(id => clearTimeout(id));
    timerIdsRef.current = [];
  };

  const scheduleStep = (fn: () => void, delayMs: number) => {
    const id = setTimeout(fn, delayMs);
    timerIdsRef.current.push(id);
    return id;
  };

  // 线性平滑减速直到站定，再慢慢趴下入睡：
  // 走 (walking) -> 线性放慢步频 (1.8s -> 2.6s -> 3.6s -> 4.8s) -> 站定 (stopped) -> 慢慢趴下 (settling) -> 安稳熟睡 (sleeping)
  const startLinearSlowdown = () => {
    clearAllTimers();
    setActivityState('slowing');

    // 线性递增动画周期，步频与跑轮由快到慢逐步减速
    // 第 1 档缓行: 1.8s
    setAnimDur('1.8s');

    scheduleStep(() => {
      // 第 2 档慢步: 2.6s
      setAnimDur('2.6s');

      scheduleStep(() => {
        // 第 3 档极慢收步: 3.6s
        setAnimDur('3.6s');

        scheduleStep(() => {
          // 第 4 档临近刹车: 4.8s
          setAnimDur('4.8s');

          scheduleStep(() => {
            // 第 5 档停下站定: 四足平稳落于底轨，身体挺拔自然 (800ms)
            setActivityState('stopped');

            scheduleStep(() => {
              // 第 6 档慢慢趴下: 肚皮轻落贴轨，四肢蜷曲内收，双眼半耷拉放松 (1200ms)
              setActivityState('settling');

              scheduleStep(() => {
                // 第 7 档安稳熟睡: 双眼完全闭合，进入轻柔呼吸循环，飘出 Zzz 气泡
                setActivityState('sleeping');
              }, 1200);
            }, 800);
          }, 900);
        }, 800);
      }, 700);
    }, 600);
  };

  // 完整平滑状态链路：冲刺跑 (1.8s) -> 慢跑减速 (1.0s) -> 轻松漫步 (1.2s) -> 线性放慢步频 -> 站定 -> 慢慢趴下 -> 安稳熟睡
  const startFullRunSequence = () => {
    clearAllTimers();

    // 阶段 1：飞快冲刺
    setActivityState('running');
    setAnimDur('0.34s');

    scheduleStep(() => {
      // 阶段 2：慢速缓跑
      setActivityState('decelerating');
      setAnimDur('0.72s');

      scheduleStep(() => {
        // 阶段 3：慢走漫步
        setActivityState('walking');
        setAnimDur('1.2s');

        scheduleStep(() => {
          // 阶段 4：若未 hover 且未打开整理气泡，开始线性减速入睡
          if (!isHovered && !isPopoverOpen) {
            startLinearSlowdown();
          }
        }, 1200);
      }, 1000);
    }, 1800);
  };

  // 任务完成时，驱动仓鼠高速冲刺狂奔带轮运转
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      prevCompletedCountRef.current = completedTasksCount;
      return;
    }

    if (completedTasksCount > prevCompletedCountRef.current) {
      startFullRunSequence();
    }
    prevCompletedCountRef.current = completedTasksCount;
  }, [completedTasksCount, isHovered, isPopoverOpen]);

  // 当樱桃拖拽手势激活时，唤醒悬浮球宠物待命（高速跑动状态狂奔迎接樱桃）
  useEffect(() => {
    if (isGestureActive) {
      clearAllTimers();
      setActivityState('running');
      setAnimDur('0.36s');
    } else if (!isPopoverOpen && !isHovered) {
      startLinearSlowdown();
    }
  }, [isGestureActive]);

  // 当樱桃投喂吞食瞬间，触发高能冲刺狂奔
  useEffect(() => {
    if (isChomping) {
      startFullRunSequence();
    }
  }, [isChomping]);

  // 监听 ESC 键关闭气泡
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPopoverOpen) {
        setIsPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPopoverOpen]);

  // 组件卸载时清除定时器
  useEffect(() => {
    return () => {
      clearAllTimers();
      if (actionOverrideTimerRef.current) clearTimeout(actionOverrideTimerRef.current);
    };
  }, []);

  // 手动触发大幅度动作组合（跑跳 / 放技能）
  const triggerCompanionAction = (preset: CompanionActionPreset) => {
    clearAllTimers();
    if (actionOverrideTimerRef.current) clearTimeout(actionOverrideTimerRef.current);
    setActivityState('walking');
    setAnimDur('1.0s');
    setActionOverride(preset);
    actionOverrideTimerRef.current = setTimeout(
      () => {
        setActionOverride(null);
        actionOverrideTimerRef.current = null;
      },
      preset === 'skill' ? 2000 : 2150
    );
  };

  useEffect(() => {
    if (externalActionTrigger) {
      triggerCompanionAction(externalActionTrigger.preset);
    }
  }, [externalActionTrigger?.seq]);

  // 鼠标悬停：唤醒并开始轻快漫步
  const handleMouseEnter = () => {
    setIsHovered(true);
    clearAllTimers();
    if (activityState !== 'running' && activityState !== 'decelerating') {
      setActivityState('walking');
      setAnimDur('1.2s');
    }
  };

  // 鼠标离开：若气泡未展开且未处于投喂手势，才进入线性放慢步频 -> 站定 -> 趴下 -> 熟睡流程
  const handleMouseLeave = () => {
    setIsHovered(false);
    if (!isPopoverOpen && !isGestureActive) {
      startLinearSlowdown();
    }
  };

  // 整理气泡关闭且鼠标未悬停时，若未处于投喂手势，也触发平滑线性减速入睡
  useEffect(() => {
    if (!isPopoverOpen && !isHovered && !isGestureActive && (activityState === 'walking' || activityState === 'running' || activityState === 'decelerating')) {
      startLinearSlowdown();
    }
  }, [isPopoverOpen, isHovered, isGestureActive]);

  // 点击悬浮球：若尚未选定初始宝可梦，直接打开精灵球选择界面；否则启动冲刺序列并展开气泡
  const handleClick = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([16, 22]);
      } catch {}
    }

    if (!isActiveSkinUnlocked && unlockState.initialFreeChance > 0) {
      onOpenStarterPicker?.();
      return;
    }

    startFullRunSequence();

    // 展开/收起向左气泡
    setIsPopoverOpen(prev => !prev);
  };

  // 执行任务重排（包括任务重新排序、逾期顺延与待办流转）
  const handleExecuteReorder = () => {
    startFullRunSequence();
    onConfirmOrganize({
      reorderTasks: true,
      deferOverdue: overdueCount > 0,
      archiveStale: staleCount > 0,
      rollForwardDueTasks: true
    });
    setIsPopoverOpen(false);
  };

  const isStopped = activityState === 'stopped';
  const isSettling = activityState === 'settling';
  const isSleeping = activityState === 'sleeping';
  const isStationary = isStopped || isSettling || isSleeping;

  // -------------------------------------------------------------
  // 可拖拽悬浮球坐标管理与本地持久化 (始终限位在任务栏 #cherry-task-list-stage 内部)
  // -------------------------------------------------------------
  const STORAGE_KEY = 'cherry_floating_widget_coords_v3';

  const getStageBounds = (compact: boolean) => {
    const ballSize = 52;
    const insetX = 12;
    const insetY = 14;
    if (typeof window === 'undefined') {
      return { minX: 12, maxX: 356, minY: 80, maxY: 500, defaultX: 356, defaultY: 300 };
    }
    const stageEl = document.getElementById('cherry-task-list-stage');
    const stageRect = stageEl?.getBoundingClientRect();
    const fallbackWidth = Math.min(window.innerWidth - 16, compact ? 420 : 576);
    const stageLeft = stageRect ? stageRect.left : (window.innerWidth - fallbackWidth) / 2;
    const stageRight = stageRect ? stageRect.right : (window.innerWidth + fallbackWidth) / 2;
    const stageTop = stageRect ? stageRect.top : 72;
    const stageBottom = stageRect ? stageRect.bottom : window.innerHeight - 96;

    const minX = Math.max(8, Math.round(stageLeft + insetX));
    const maxX = Math.max(minX, Math.round(Math.min(window.innerWidth - ballSize - 8, stageRight - ballSize - insetX)));
    const minY = Math.max(8, Math.round(stageTop + insetY));
    const maxY = Math.max(minY, Math.round(Math.min(window.innerHeight - ballSize - 84, stageBottom - ballSize - insetY)));
    const defaultX = maxX;
    const defaultY = Math.max(minY, Math.min(maxY, Math.round(stageTop + (stageBottom - stageTop) * 0.44)));
    return { minX, maxX, minY, maxY, defaultX, defaultY };
  };

  const clampPosToStage = (
    pos: { x: number; y: number } | null,
    compact: boolean,
    snapEdge = false
  ) => {
    const bounds = getStageBounds(compact);
    if (!pos) return { x: bounds.defaultX, y: bounds.defaultY };
    const midX = (bounds.minX + bounds.maxX) / 2;
    const clampedX = snapEdge
      ? pos.x >= midX
        ? bounds.maxX
        : bounds.minX
      : Math.max(bounds.minX, Math.min(bounds.maxX, pos.x));
    const clampedY = Math.max(bounds.minY, Math.min(bounds.maxY, pos.y));
    return { x: clampedX, y: clampedY };
  };

  const getDefaultPos = () => {
    const bounds = getStageBounds(isCompactMode);
    return { x: bounds.defaultX, y: bounds.defaultY };
  };

  const [coords, setCoords] = useState<{ x: number; y: number } | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch {}
    return null;
  });

  // 挂载、切换宽窄模式、窗口 resize 或任务栏容器尺寸变化时，始终将悬浮球贴边限位在任务栏内部
  useEffect(() => {
    const syncToStage = () => {
      setCoords((prev) => clampPosToStage(prev, isCompactMode, true));
    };

    syncToStage();
    const rafId = requestAnimationFrame(syncToStage);
    window.addEventListener('resize', syncToStage);

    const stageEl = document.getElementById('cherry-task-list-stage');
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && stageEl
        ? new ResizeObserver(syncToStage)
        : null;
    if (stageEl && resizeObserver) {
      resizeObserver.observe(stageEl);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncToStage);
      resizeObserver?.disconnect();
    };
  }, [isCompactMode]);

  const currentCoords = coords || getDefaultPos();
  const stageBounds = getStageBounds(isCompactMode);
  const isRightSide = currentCoords.x >= (stageBounds.minX + stageBounds.maxX) / 2;

  // 指针拖拽跟踪（仅在真正发生 >10px 位移时才捕获指针，避免移动端 Safari/Chrome 吞掉轻触 click）
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number } | null>(null);
  const hasDraggedRef = useRef<boolean>(false);
  const justDraggedRef = useRef<boolean>(false);
  const justDraggedTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    return () => {
      if (justDraggedTimerRef.current) clearTimeout(justDraggedTimerRef.current);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: currentCoords.x,
      initY: currentCoords.y
    };
    hasDraggedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;

    if (!hasDraggedRef.current && Math.hypot(dx, dy) > 10) {
      hasDraggedRef.current = true;
      setIsDragging(true);
      setIsPopoverOpen(false);
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}
    }

    if (hasDraggedRef.current) {
      const bounds = getStageBounds(isCompactMode);
      const nextX = Math.max(bounds.minX, Math.min(bounds.maxX, dragStartRef.current.initX + dx));
      const nextY = Math.max(bounds.minY, Math.min(bounds.maxY, dragStartRef.current.initY + dy));
      setCoords({ x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    try {
      if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (hasDraggedRef.current) {
      // Edge-snap inside the task stage's inner left/right border
      const bounds = getStageBounds(isCompactMode);
      const midX = (bounds.minX + bounds.maxX) / 2;
      const snappedX = currentCoords.x >= midX ? bounds.maxX : bounds.minX;
      const snappedY = Math.max(bounds.minY, Math.min(bounds.maxY, currentCoords.y));
      setIsDragging(false);
      setCoords({ x: snappedX, y: snappedY });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: snappedX, y: snappedY }));
      } catch {}

      justDraggedRef.current = true;
      if (justDraggedTimerRef.current) clearTimeout(justDraggedTimerRef.current);
      justDraggedTimerRef.current = setTimeout(() => {
        justDraggedRef.current = false;
      }, 150);
    }

    dragStartRef.current = null;
    hasDraggedRef.current = false;
  };

  const handlePointerCancel = (e: React.PointerEvent) => {
    try {
      if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      }
    } catch {}
    setIsDragging(false);
    dragStartRef.current = null;
    hasDraggedRef.current = false;
  };

  const handleBallClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (justDraggedRef.current) return;
    handleClick();
  };

  const companionProps: CompanionRenderProps = {
    progressPercent,
    progressRatio,
    isAllCompleted: progressPercent === 100,
    activityState,
    animDur,
    isStationary,
    isStopped,
    isSettling,
    isSleeping,
    isHovered,
    isMagnetized,
    isChomping,
    actionOverride
  };

  const defaultButtonStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-panel)',
    backdropFilter: 'blur(28px) saturate(190%)',
    WebkitBackdropFilter: 'blur(28px) saturate(190%)',
    border: '0.5px solid var(--border-hairline)',
    boxShadow: 'var(--shadow-card)',
    transition: 'box-shadow 0.4s ease, background-color 0.4s ease'
  };

  const buttonStyle = activeSkin.getCompanionButtonStyle 
    ? activeSkin.getCompanionButtonStyle(companionProps) 
    : defaultButtonStyle;

  return (
    <motion.div
      className="fixed z-[45] select-none touch-none"
      animate={{ left: currentCoords.x, top: currentCoords.y }}
      transition={isDragging ? { duration: 0 } : SPRING_FLUID}
      style={{ left: currentCoords.x, top: currentCoords.y }}
    >
      {/* Frosted Speech Popover */}
      <AnimatePresence>
        {isPopoverOpen && (
          <>
            <div 
              className="fixed inset-0 z-[120] cursor-default" 
              onPointerDown={() => setIsPopoverOpen(false)}
            />

            <motion.div
              ref={popoverRef}
              initial={{ opacity: 0, scale: 0.94, x: isRightSide ? 10 : -10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.94, x: isRightSide ? 8 : -8 }}
              transition={SPRING_FLUID}
              className={`ios-glass absolute top-1/2 -translate-y-1/2 ${
                isRightSide ? 'right-[60px]' : 'left-[60px]'
              } w-[260px] max-w-[calc(100vw-88px)] sm:w-[296px] rounded-[18px] px-3.5 py-3 z-[130] select-none flex flex-col shrink-0 text-left`}
              style={{
                boxShadow: 'var(--shadow-sheet)'
              }}
            >
              <div className="text-xs text-[var(--text-sub)] leading-relaxed select-text">
                {dialogue.content}
                {dialogue.canOrganize && (
                  <button
                    type="button"
                    onClick={handleExecuteReorder}
                    className="inline-flex items-center justify-center w-5 h-5 ml-1.5 rounded-md bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--accent-amber)] border-[0.5px] border-[var(--border-hairline)] transition-all active:scale-95 hover:scale-105 cursor-pointer align-middle select-none"
                    title="整理其他事情"
                  >
                    <SlidersHorizontal className="w-2.5 h-2.5 stroke-[1.65]" />
                  </button>
                )}
              </div>

              {!isActiveSkinUnlocked && unlockState.initialFreeChance > 0 ? (
                <div className="mt-2.5 pt-2 border-t border-[var(--border-hairline)] flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPopoverOpen(false);
                      onOpenStarterPicker?.();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-white bg-emerald-500 hover:bg-emerald-600 transition-all active:scale-95 cursor-pointer shadow-sm"
                  >
                    <Sparkles className="w-3.5 h-3.5 stroke-[1.8]" />
                    <span>选择初始宝可梦伙伴 (1 次机会)</span>
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {activeSkin.skillName && isActiveSkinUnlocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => triggerCompanionAction('runjump')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border-[0.5px] transition-all active:scale-95 cursor-pointer ${
                            actionOverride === 'runjump'
                              ? 'bg-[var(--chip-hover)] text-[var(--text-main)] border-[var(--text-muted)]'
                              : 'bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <Footprints className="w-3 h-3 stroke-[1.65]" />
                          <span>跑跳</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onPreviewSkillAttack) {
                              setIsPopoverOpen(false);
                              onPreviewSkillAttack();
                            } else {
                              playPokemonSkillSound(isActiveSkinUnlocked ? activeSkin.dexId : undefined);
                              triggerCompanionAction('skill');
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border-[0.5px] transition-all active:scale-95 cursor-pointer ${
                            actionOverride === 'skill'
                              ? 'bg-amber-500/20 text-[var(--accent-amber)] border-amber-500/40'
                              : 'bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--accent-amber)] border-[var(--border-hairline)]'
                          }`}
                        >
                          <Zap className="w-3 h-3 stroke-[1.65]" />
                          <span>{activeSkin.skillName}</span>
                        </button>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPopoverOpen(false);
                      onOpenCompanionLibrary?.();
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border-[0.5px] transition-all active:scale-95 cursor-pointer ${
                      hasReadyUnlock
                        ? 'bg-emerald-500/15 text-[var(--accent-emerald)] border-emerald-500/40 hover:bg-emerald-500/25'
                        : 'bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[var(--border-hairline)]'
                    }`}
                    title={`本轮进度：${unlockState.currentTasks} 任务 · ${unlockState.currentFocus} 专注`}
                  >
                    <BookOpen className="w-3 h-3 stroke-[1.65]" />
                    <span>{hasReadyUnlock ? '可解锁' : '图鉴'}</span>
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* 磁吸呼吸光晕 */}
      <AnimatePresence>
        {isGestureActive && !isChomping && (
          <motion.div
            key="gesture-magnet-glow"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center overflow-visible"
          >
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{
                scale: [0.95, 1.12, 0.95],
                opacity: [0.22, 0.42, 0.22]
              }}
              transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
              className="absolute -inset-3 rounded-full blur-xl pointer-events-none"
              style={{
                background: `radial-gradient(circle, ${activeSkin.accentColor || 'var(--accent-cherry)'}40 0%, transparent 75%)`
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 宠物斜上方小想法气泡 */}
      <AnimatePresence>
        {((isGestureActive && !isChomping) || showFedThought) && (
          <motion.div
            key={showFedThought ? 'fed-thought' : isMagnetized ? 'magnet-thought' : 'wait-thought'}
            initial={{ opacity: 0, y: 4, scale: 0.6 }}
            animate={{ 
              opacity: 1, 
              y: [0, -2, 0],
              scale: showFedThought ? [1, 1.15, 1.02] : 1 
            }}
            exit={{ opacity: 0, y: -3, scale: 0.6, transition: { duration: 0.15 } }}
            transition={{
              y: { repeat: Infinity, duration: 1.6, ease: 'easeInOut' },
              scale: SPRING_BOUNCY
            }}
            className={`absolute -top-10 ${isRightSide ? '-left-3 items-end' : '-right-3 items-start'} pointer-events-none select-none z-30 flex flex-col`}
          >
            <div className="ios-glass px-1.5 py-1 rounded-2xl flex items-center justify-center shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]">
              <CuteCompanionThought
                mood={showFedThought ? 'fed' : isMagnetized ? 'magnet' : 'wait'}
                dexId={isActiveSkinUnlocked ? activeSkin.dexId : undefined}
                petName={isActiveSkinUnlocked ? activeSkin.name : '精灵球'}
              />
            </div>

            <div className={`flex flex-col ${isRightSide ? 'items-end pr-1' : 'items-start pl-1'} gap-[1.5px] mt-[1.5px]`}>
              <span className="w-1.5 h-1.5 rounded-full ios-glass" />
              <span className="w-1 h-1 rounded-full opacity-80 ios-glass" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimalist Feeding Burst: expanding hairline ring + 6 radial 4-point SVG sparkles */}
      <AnimatePresence>
        {isChomping && (
          <div className="absolute inset-0 pointer-events-none z-50 flex items-center justify-center overflow-visible">
            {/* 1. Expanding hairline ring */}
            <motion.div
              initial={{ scale: 0.7, opacity: 0.9 }}
              animate={{ scale: 2.3, opacity: 0 }}
              transition={{ duration: 0.52, ease: 'easeOut' }}
              className="absolute w-[48px] h-[48px] rounded-full border-[1.5px] border-[var(--accent-cherry)]"
            />

            {/* 2. 6 radial geometric 4-point SVG sparkles */}
            {[0, 60, 120, 180, 240, 300].map((angle, idx) => {
              const rad = (angle * Math.PI) / 180;
              const targetX = Math.cos(rad) * 34;
              const targetY = Math.sin(rad) * 34;
              const colorVar = idx % 2 === 0 ? 'var(--accent-cherry)' : 'var(--accent-amber)';

              return (
                <motion.svg
                  key={angle}
                  viewBox="0 0 12 12"
                  width={8}
                  height={8}
                  fill="none"
                  initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
                  animate={{
                    x: targetX,
                    y: targetY,
                    scale: [0.3, 1.15, 0.2],
                    opacity: [1, 1, 0]
                  }}
                  transition={{ ...SPRING_BOUNCY, duration: 0.55 }}
                  className="absolute pointer-events-none"
                  style={{ color: colorVar }}
                >
                  <path
                    d="M6 1L7.1 4.9L11 6L7.1 7.1L6 11L4.9 7.1L1 6L4.9 4.9Z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </motion.svg>
              );
            })}
          </div>
        )}
      </AnimatePresence>

      {/* 52px 精灵球悬浮伴侣枢纽 */}
      <motion.button
        id="floating-companion-ball"
        type="button"
        onClick={handleBallClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        animate={
          isChomping
            ? { scale: [1, 1.16, 0.94, 1.06, 1], y: [0, -5, 0], rotate: [0, -12, 10, -5, 0] }
            : isGestureActive
            ? {
                y: [0, -8, 2, -4, 0, 0, 0],
                rotate: [0, -10, 8, -5, 0, 0, 0],
                scale: [1, 1.06, 0.96, 1.02, 1, 1, 1]
              }
            : !isActiveSkinUnlocked
            ? {
                rotate: [0, -14, 14, -9, 9, -4, 0],
                y: [0, -2, 0, -1, 0, 0, 0],
                scale: 1
              }
            : { scale: 1, y: 0, rotate: 0 }
        }
        transition={
          isChomping
            ? SPRING_BOUNCY
            : isGestureActive
            ? {
                repeat: Infinity,
                duration: 2.6,
                ease: 'easeInOut'
              }
            : !isActiveSkinUnlocked
            ? {
                duration: 0.72,
                repeat: Infinity,
                repeatDelay: 2.6,
                ease: 'easeInOut'
              }
            : { duration: 0.2 }
        }
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        className="relative w-[52px] h-[52px] rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing outline-none focus:outline-none select-none group z-[125] overflow-visible touch-none"
        style={buttonStyle}
        title={
          !isActiveSkinUnlocked
            ? '点击选择你的初始宝可梦伙伴 (1 次免费机会)'
            : `${activeSkin.name} · 今日完成率 ${progressPercent}% (可按住拖拽定位，点击展开流转气泡)`
        }
      >
        {/* 精灵球极简质感底盘（上红下白 + 黑腰带 + 脉冲中心按钮） */}
        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none border border-slate-900/20 dark:border-white/20">
          <svg viewBox="0 0 52 52" className="w-full h-full">
            <defs>
              <linearGradient id="pokeball-red" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF5B69" />
                <stop offset="100%" stopColor="#E11D48" />
              </linearGradient>
              <linearGradient id="pokeball-white" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#E2E8F0" />
              </linearGradient>
            </defs>
            {/* 上半球红壳 */}
            <path d="M 0 26 A 26 26 0 0 1 52 26 Z" fill="url(#pokeball-red)" />
            {/* 顶部高光弧 */}
            <path d="M 9 16 A 18 18 0 0 1 28 7" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.48" />
            {/* 下半球珍珠白壳 */}
            <path d="M 0 26 A 26 26 0 0 0 52 26 Z" fill="url(#pokeball-white)" />
            {/* 精灵球中线腰带 */}
            <rect x="0" y="23.7" width="52" height="4.6" fill="#1E293B" />
            {/* 中心卡扣外环 */}
            <circle cx="26" cy="26" r="8.2" fill="#1E293B" />
            <circle cx="26" cy="26" r="5.6" fill="#F8FAFC" />
            <circle
              cx="26"
              cy="26"
              r="3.2"
              fill={
                isMagnetized || isChomping || actionOverride === 'skill' || !isActiveSkinUnlocked
                  ? '#FACC15'
                  : '#E2E8F0'
              }
            />
            {/* 轻微柔光托底，让宝可梦在红白底上更立体清晰 */}
            <circle cx="26" cy="26" r="22" fill="#FFFFFF" opacity="0.16" />
          </svg>
        </div>

        {/* 60px outer ultra-thin SVG progress ring (strokeWidth="1.75") */}
        <div
          className="absolute -inset-1 w-[60px] h-[60px] pointer-events-none origin-center"
        >
          <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60">
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke="var(--border-hairline)"
              strokeWidth="1.75"
            />
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke={progressPercent === 100 ? 'var(--accent-emerald)' : 'var(--accent-cherry)'}
              strokeWidth="1.75"
              strokeDasharray={163.36}
              strokeDashoffset={163.36 - (163.36 * progressPercent) / 100}
              strokeLinecap="round"
              className="transition-all duration-700 ease-out"
            />
          </svg>
        </div>

        {/* 球内宠物渲染层（未选定初始宝可梦时保持纯净精灵球样式） */}
        {isActiveSkinUnlocked && (
          <div
            className="relative flex items-center justify-center w-full h-full pointer-events-none z-10"
            style={{ filter: 'drop-shadow(0 1.5px 2.5px rgba(15, 23, 42, 0.32))' }}
          >
            <CompanionWidget {...companionProps} />
          </div>
        )}

        {/* 可解锁提示角标（已启用伴侣且有新解锁可用时提示） */}
        {isActiveSkinUnlocked && hasReadyUnlock && (
          <span
            className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-[1.5px] border-white dark:border-slate-900 shadow-sm z-30 pointer-events-none"
            title="有新宝可梦可解锁"
          />
        )}
      </motion.button>
    </motion.div>
  );
};

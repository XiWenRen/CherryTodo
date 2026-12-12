import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  X,
  Check,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Copy,
  Zap,
  CalendarClock,
  Compass,
  Trash2,
  Cpu
} from 'lucide-react';
import {
  TaskItem,
  OrganizeActionItem,
  OrganizeActionType,
  OrganizePlanResponse
} from '../types';
import { BACKDROP_VARIANTS, SHEET_VARIANTS } from '../design/motion';

export interface OrganizeOptions {
  reorderTasks: boolean;
  deferOverdue: boolean;
  archiveStale: boolean;
  rollForwardDueTasks?: boolean;
}

interface JevOrganizeConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  plan: OrganizePlanResponse | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onApplyPlan: (selectedActions: OrganizeActionItem[], plan: OrganizePlanResponse | null) => void;
}

interface ActionMeta {
  label: string;
  badgeClass: string;
  icon: React.ReactNode;
}

const ACTION_META: Record<Exclude<OrganizeActionType, 'keep'>, ActionMeta> = {
  promote_today: {
    label: '升入即刻',
    badgeClass: 'bg-amber-500/15 text-[var(--accent-amber)] border-amber-500/30',
    icon: <Zap className="w-3 h-3 shrink-0" strokeWidth={1.75} />
  },
  reschedule: {
    label: '智能改期',
    badgeClass: 'bg-sky-500/15 text-[var(--accent-sky)] border-sky-500/30',
    icon: <CalendarClock className="w-3 h-3 shrink-0" strokeWidth={1.75} />
  },
  archive_planning: {
    label: '沉淀规划',
    badgeClass: 'bg-indigo-500/15 text-[var(--accent-indigo)] border-indigo-500/30',
    icon: <Compass className="w-3 h-3 shrink-0" strokeWidth={1.75} />
  },
  suggest_cleanup: {
    label: '建议清理',
    badgeClass: 'bg-rose-500/15 text-[var(--accent-cherry)] border-rose-500/30',
    icon: <Trash2 className="w-3 h-3 shrink-0" strokeWidth={1.75} />
  }
};

export const JevOrganizeConfirmModal: React.FC<JevOrganizeConfirmModalProps> = ({
  isOpen,
  onClose,
  tasks,
  plan,
  isLoading,
  error,
  onRetry,
  onApplyPlan
}) => {
  const taskMap = useMemo(() => {
    const map = new Map<string, TaskItem>();
    tasks.forEach(t => map.set(t.id, t));
    return map;
  }, [tasks]);

  const actionableItems = useMemo(() => {
    if (!plan?.actions) return [];
    return plan.actions.filter(
      (item): item is OrganizeActionItem & { action: Exclude<OrganizeActionType, 'keep'> } => {
        if (item.action === 'keep') return false;
        const t = taskMap.get(item.taskId);
        if (!t || t.completed || t.isRecurrenceHistory) return false;
        if (
          t.recurrence &&
          !t.recurrence.paused &&
          (item.action === 'suggest_cleanup' || item.action === 'archive_planning')
        ) {
          return false;
        }
        return true;
      }
    );
  }, [plan, taskMap]);

  const safeDuplicatePairs = useMemo(() => {
    if (!plan?.duplicatePairs) return [];
    return plan.duplicatePairs.filter((pair) => {
      const a = taskMap.get(pair.taskIdA);
      const b = taskMap.get(pair.taskIdB);
      if (!a || !b) return false;
      if (a.completed || b.completed || a.isRecurrenceHistory || b.isRecurrenceHistory) return false;
      if (a.recurrenceSeriesId && b.recurrenceSeriesId && a.recurrenceSeriesId === b.recurrenceSeriesId) {
        return false;
      }
      return true;
    });
  }, [plan, taskMap]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Default select all actionable items whenever a new plan loads
  useEffect(() => {
    if (plan && actionableItems.length > 0) {
      setSelectedIds(new Set(actionableItems.map(a => a.taskId)));
    } else {
      setSelectedIds(new Set());
    }
  }, [plan, actionableItems]);

  const allSelected =
    actionableItems.length > 0 && selectedIds.size === actionableItems.length;

  const handleToggleItem = (taskId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(actionableItems.map(a => a.taskId)));
    }
  };

  const handleConfirmApply = () => {
    const chosen = actionableItems.filter(item => selectedIds.has(item.taskId));
    onApplyPlan(chosen, plan);
  };

  const handleReorderOnly = () => {
    onApplyPlan([], plan);
  };

  const engineLabel = useMemo(() => {
    if (!plan) return '';
    const engine = plan.model || plan.provider || plan.source || 'AI';
    const ms = typeof plan.durationMs === 'number' ? `${plan.durationMs}ms` : '';
    return ms ? `${engine} · ${ms}` : engine;
  }, [plan]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={BACKDROP_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
        >
          {/* Unified iOS Glass Sheet Modal */}
          <motion.div
            variants={SHEET_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="ios-glass relative w-full max-w-[440px] rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] p-5 flex flex-col select-none text-[var(--text-main)]"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] absolute top-3.5 right-3.5 text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors cursor-pointer"
              title="关闭"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.65} />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 mb-3.5 pr-7">
              <div className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)]">
                <Sparkles
                  className={`w-4.5 h-4.5 text-[var(--accent-sky)] ${isLoading ? 'animate-pulse' : ''}`}
                  strokeWidth={1.65}
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] leading-[20px] font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                  AI 智能整理预览
                </h3>
                <p className="text-[11px] text-[var(--text-sub)] mt-0.5 truncate">
                  {isLoading
                    ? 'AI 正在全局分析您的未完成任务...'
                    : error
                      ? '本次 AI 分析未能完成'
                      : '请核对并勾选您希望应用的变更项'}
                </p>
              </div>
            </div>

            {/* Body */}
            <div className="w-full space-y-3">
              {/* Loading Skeleton State */}
              {isLoading && (
                <div className="space-y-2.5 py-1">
                  <div className="p-3 rounded-xl bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] space-y-2 animate-pulse">
                    <div className="flex items-center justify-between">
                      <div className="h-3 w-28 rounded-full bg-[var(--border-medium)]" />
                      <div className="h-3 w-16 rounded-full bg-[var(--border-hairline)]" />
                    </div>
                    <div className="h-3 w-full rounded-full bg-[var(--border-hairline)]" />
                    <div className="h-3 w-4/5 rounded-full bg-[var(--border-hairline)]" />
                  </div>
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[var(--bg-card)]/60 border-[0.5px] border-[var(--border-hairline)] flex items-start gap-2.5 animate-pulse"
                    >
                      <div className="w-4 h-4 rounded-md bg-[var(--border-medium)] mt-0.5 shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-14 rounded-full bg-[var(--border-medium)]" />
                          <div className="h-3 w-36 rounded-full bg-[var(--border-hairline)]" />
                        </div>
                        <div className="h-2.5 w-3/4 rounded-full bg-[var(--border-hairline)]" />
                      </div>
                    </div>
                  ))}
                  <p className="text-center text-[11px] text-[var(--text-faint)] pt-1">
                    AI 正在全局分析您的未完成任务...
                  </p>
                </div>
              )}

              {/* Error State */}
              {!isLoading && error && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border-[0.5px] border-rose-500/25 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[var(--accent-cherry)] shrink-0 mt-0.5" strokeWidth={1.7} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[var(--accent-cherry)]">
                        无法获取 AI 整理方案
                      </div>
                      <p className="text-[11px] text-[var(--text-sub)] leading-relaxed mt-0.5 break-words">
                        {error}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={onRetry}
                      className="flex-1 h-8 rounded-lg bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-medium)] text-xs font-medium text-[var(--text-main)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.65} />
                      <span>重新分析</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReorderOnly}
                      className="flex-1 h-8 rounded-lg bg-sky-500/12 hover:bg-sky-500/20 border-[0.5px] border-sky-500/25 text-xs font-medium text-[var(--accent-sky)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" strokeWidth={1.65} />
                      <span>仅按优先级重排</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Plan Loaded State */}
              {!isLoading && !error && plan && (
                <>
                  {/* 1. AI Global Advice Summary Card */}
                  <div className="p-3 rounded-xl bg-sky-500/8 border-[0.5px] border-sky-500/20 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-sky)]">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                        <span>全局执行建议</span>
                      </div>
                      {engineLabel && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-[10px] text-[var(--text-faint)] tabular-nums truncate max-w-[180px]">
                          <Cpu className="w-2.5 h-2.5 shrink-0" strokeWidth={1.65} />
                          <span className="truncate">{engineLabel}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-main)] leading-relaxed">
                      {plan.adviceSummary}
                    </p>
                  </div>

                  {/* Scrollable Preview Content */}
                  <div className="max-h-[45vh] overflow-y-auto space-y-3 pr-0.5">
                    {/* 2. Actionable Checklist or Healthy State */}
                    {actionableItems.length > 0 ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-0.5">
                          <span className="text-[11px] font-medium text-[var(--text-sub)] tabular-nums">
                            建议变更 ({selectedIds.size}/{actionableItems.length})
                          </span>
                          <button
                            type="button"
                            onClick={handleToggleAll}
                            className="text-[11px] font-medium text-[var(--accent-sky)] hover:opacity-80 transition-opacity cursor-pointer"
                          >
                            {allSelected ? '取消全选' : '全选'}
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {actionableItems.map((item) => {
                            const task = taskMap.get(item.taskId);
                            const meta = ACTION_META[item.action];
                            const isChecked = selectedIds.has(item.taskId);
                            const targetParts: string[] = [];
                            if (item.newCategory && item.newCategory !== task?.category) {
                              targetParts.push(item.newCategory);
                            }
                            if (item.newDueDate) {
                              targetParts.push(item.newDueDate);
                            }

                            return (
                              <button
                                key={item.taskId}
                                type="button"
                                onClick={() => handleToggleItem(item.taskId)}
                                className={`w-full text-left p-2.5 rounded-xl border-[0.5px] transition-all flex items-start gap-2.5 cursor-pointer ${
                                  isChecked
                                    ? 'bg-[var(--bg-card)] border-[var(--border-medium)] shadow-[var(--shadow-card)]'
                                    : 'bg-[var(--chip-bg)]/50 border-[var(--border-hairline)] opacity-65 hover:opacity-90'
                                }`}
                              >
                                {/* Checkbox */}
                                <span
                                  className={`w-4 h-4 rounded-[5px] mt-0.5 shrink-0 flex items-center justify-center border transition-colors ${
                                    isChecked
                                      ? 'bg-[var(--accent-bg)] border-transparent text-[var(--accent-fg)]'
                                      : 'border-[var(--border-medium)] bg-transparent'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                                </span>

                                {/* Task Details */}
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded-md border-[0.5px] text-[10px] font-semibold shrink-0 ${meta.badgeClass}`}
                                    >
                                      {meta.icon}
                                      <span>{meta.label}</span>
                                    </span>
                                    <span className="text-xs font-medium text-[var(--text-main)] truncate">
                                      {task?.title || item.taskId}
                                    </span>
                                  </div>

                                  {targetParts.length > 0 && (
                                    <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--accent-sky)]">
                                      <ArrowRight className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                                      <span className="truncate">{targetParts.join(' · ')}</span>
                                    </div>
                                  )}

                                  {item.reason && (
                                    <p className="text-[11px] text-[var(--text-sub)] leading-snug">
                                      {item.reason}
                                    </p>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-emerald-500/8 border-[0.5px] border-emerald-500/20 flex flex-col items-center text-center gap-1.5">
                        <CheckCircle2 className="w-6 h-6 text-[var(--accent-emerald)]" strokeWidth={1.65} />
                        <div className="text-xs font-semibold text-[var(--text-main)]">
                          当前待办结构良好，无需调整
                        </div>
                        <p className="text-[11px] text-[var(--text-sub)]">
                          您可以直接按最新紧迫度与截止时间重排列表顺序。
                        </p>
                      </div>
                    )}

                    {/* 3. Semantic Duplicate Pairs Alert */}
                    {safeDuplicatePairs.length > 0 && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border-[0.5px] border-amber-500/25 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-amber)]">
                          <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
                          <span>发现疑似语义重复 ({safeDuplicatePairs.length} 组)</span>
                        </div>
                        <div className="space-y-1.5">
                          {safeDuplicatePairs.map((pair, idx) => {
                            const titleA = taskMap.get(pair.taskIdA)?.title || pair.taskIdA;
                            const titleB = taskMap.get(pair.taskIdB)?.title || pair.taskIdB;
                            return (
                              <div
                                key={`${pair.taskIdA}-${pair.taskIdB}-${idx}`}
                                className="p-2 rounded-lg bg-[var(--bg-card)]/70 border-[0.5px] border-[var(--border-hairline)] text-[11px] space-y-0.5"
                              >
                                <div className="font-medium text-[var(--text-main)] leading-snug">
                                  「{titleA}」与「{titleB}」
                                </div>
                                {pair.reason && (
                                  <div className="text-[var(--text-sub)] leading-snug">
                                    {pair.reason}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer Actions */}
            <div className="w-full pt-3.5 mt-3.5 border-t-[0.5px] border-[var(--border-hairline)] flex flex-col gap-1.5">
              {!error && (
                <button
                  type="button"
                  disabled={isLoading || (actionableItems.length > 0 && selectedIds.size === 0)}
                  onClick={actionableItems.length > 0 ? handleConfirmApply : handleReorderOnly}
                  className="w-full h-9 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                >
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.65} />
                  <span>
                    {isLoading
                      ? '正在分析待办...'
                      : actionableItems.length > 0
                        ? `确认应用已选整理 (${selectedIds.size} 项)`
                        : '仅按优先级重排'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full h-7 rounded-lg text-xs text-[var(--text-faint)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                取消
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

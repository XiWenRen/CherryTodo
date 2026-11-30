import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import { TaskItem } from '../types';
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
  onConfirm: (options: OrganizeOptions) => void;
  tasks: TaskItem[];
  adviceSummary: string;
  overdueCount: number;
  staleCount: number;
  rollForwardCount?: number;
}

export const JevOrganizeConfirmModal: React.FC<JevOrganizeConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  overdueCount,
  staleCount,
  rollForwardCount = 0
}) => {
  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm({
      reorderTasks: true,
      deferOverdue: overdueCount > 0,
      archiveStale: staleCount > 0,
      rollForwardDueTasks: rollForwardCount > 0
    });
    onClose();
  };

  const handleRollForwardOnly = () => {
    onConfirm({
      reorderTasks: false,
      deferOverdue: false,
      archiveStale: false,
      rollForwardDueTasks: true
    });
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        variants={BACKDROP_VARIANTS}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={onClose}
        className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
      >
        {/* Unified iOS Sheet Modal */}
        <motion.div
          variants={SHEET_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          className="ios-glass relative w-full max-w-[320px] rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] p-5 flex flex-col items-center text-center select-none text-[var(--text-main)]"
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

          {/* Icon Badge */}
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center mb-3 shrink-0 bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)]">
            <Sparkles className="w-5 h-5 text-[var(--accent-sky)]" strokeWidth={1.65} />
          </div>

          {/* Title */}
          <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)] mb-1">
            智能日程与待办整理
          </h3>

          {/* Concise summary message */}
          <p className="text-xs text-[var(--text-sub)] leading-relaxed mb-3 px-1">
            Cherry 将按紧迫度与截止时间重排任务执行顺序
            {overdueCount > 0 ? (
              <span>，并顺延 <b className="text-[var(--text-main)] font-semibold tabular-nums">{overdueCount} 项逾期待办</b> 至明天</span>
            ) : null}
            。
          </p>

          {/* Jev Evolution Highlight Card */}
          {rollForwardCount > 0 && (
            <div className="w-full p-2.5 rounded-xl border-[0.5px] bg-sky-500/10 border-sky-500/25 text-left mb-4">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--accent-sky)] mb-0.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} />
                <span>Jev 智能日程流转就绪</span>
              </div>
              <div className="text-[11px] text-[var(--text-sub)] leading-snug">
                发现 <span className="font-semibold text-[var(--accent-sky)] underline tabular-nums">{rollForwardCount} 项待办</span> 已进入今日执行窗口，将由 Jev 重新评估并流转至「即刻完成」。
              </div>
            </div>
          )}

          {/* Confirmation Actions */}
          <div className="w-full space-y-2">
            <button
              type="button"
              onClick={handleConfirm}
              className="w-full h-9 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90 tabular-nums"
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.65} />
              <span>{rollForwardCount > 0 ? `智能整理并流转 (${rollForwardCount}项)` : '立即开始整理'}</span>
            </button>

            {rollForwardCount > 0 && (
              <button
                type="button"
                onClick={handleRollForwardOnly}
                className="w-full h-8 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer bg-sky-500/12 hover:bg-sky-500/20 text-[var(--accent-sky)] border-[0.5px] border-sky-500/25 tabular-nums"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.65} />
                <span>仅执行 Jev 日程流转 ({rollForwardCount} 项)</span>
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
    </AnimatePresence>
  );
};

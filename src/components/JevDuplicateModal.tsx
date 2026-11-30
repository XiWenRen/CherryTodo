import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, X } from 'lucide-react';
import { TaskItem as ITaskItem, TaskCategory } from '../types';
import { BACKDROP_VARIANTS, SHEET_VARIANTS } from '../design/motion';

interface JevDuplicateModalProps {
  isOpen: boolean;
  duplicateInfo: {
    newInput: string;
    matchedTask: ITaskItem;
    similarity: number;
    reason: string;
    parsedCategory?: TaskCategory;
    parsedDueDate?: string;
    parsedTags?: string[];
  } | null;
  onIgnore: () => void;
  onAppendToExisting: (matchedTask: ITaskItem, supplementalText: string, newTags?: string[], newDueDate?: string) => void;
  onForceCreateNew?: (newInput: string) => void;
  onClose: () => void;
}

export const JevDuplicateModal: React.FC<JevDuplicateModalProps> = ({
  isOpen,
  duplicateInfo,
  onIgnore,
  onAppendToExisting,
  onForceCreateNew,
  onClose
}) => {
  if (!isOpen || !duplicateInfo) return null;

  const { newInput, matchedTask, parsedDueDate, parsedTags } = duplicateInfo;

  return (
    <AnimatePresence>
      <motion.div
        variants={BACKDROP_VARIANTS}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          variants={SHEET_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="ios-glass relative w-full max-w-[320px] rounded-[22px] p-5 shadow-[var(--shadow-sheet)] border-[0.5px] border-[var(--border-medium)] space-y-3"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] absolute top-3.5 right-3.5 text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors cursor-pointer"
            title="关闭"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.65} />
          </button>

          {/* Minimal Essential Comparison */}
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-faint)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-amber)] animate-pulse" />
              <span>已有相似待办</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] text-xs text-[var(--text-main)] font-medium leading-snug break-words">
              {matchedTask.title}
              {matchedTask.dueDate && (
                <div className="text-[10px] text-[var(--text-sub)] mt-1 font-normal tabular-nums">
                  {matchedTask.dueDate}
                </div>
              )}
            </div>

            {newInput.trim() !== matchedTask.title.trim() && (
              <div className="text-[11px] text-[var(--text-sub)] px-1 leading-snug break-words">
                新输入：<span className="text-[var(--text-main)]">{newInput}</span>
              </div>
            )}
          </div>

          {/* Two Prominent Minimal Action Buttons: 忽略 vs 补充 */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onIgnore}
              className="flex-1 py-2 px-3 rounded-xl border-[0.5px] border-[var(--border-hairline)] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-xs font-medium text-[var(--text-sub)] hover:text-[var(--text-main)] transition-all active:scale-95 text-center cursor-pointer"
            >
              忽略
            </button>

            <button
              type="button"
              onClick={() => onAppendToExisting(matchedTask, newInput, parsedTags, parsedDueDate)}
              className="flex-1 py-2 px-3 rounded-xl bg-[var(--accent-amber)] hover:opacity-90 text-stone-950 text-xs font-semibold transition-all active:scale-95 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              补充
            </button>
          </div>

          {/* Subtle alternative to force create */}
          {onForceCreateNew && (
            <div className="text-center pt-0.5">
              <button
                type="button"
                onClick={() => onForceCreateNew(newInput)}
                className="text-[10px] text-[var(--text-faint)] hover:text-[var(--text-sub)] transition-colors cursor-pointer"
              >
                仍作为新待办创建
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

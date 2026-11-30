import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CheckCircle2, Circle, Clock, FileText, Check } from 'lucide-react';
import { TaskSnapshot } from '../types/operationLog';
import { TaskCategory } from '../types';
import { BACKDROP_VARIANTS, SHEET_VARIANTS } from '../design/motion';

interface TaskSnapshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  timestamp?: number;
  tasks: TaskSnapshot[];
}

export const TaskSnapshotModal: React.FC<TaskSnapshotModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  timestamp,
  tasks
}) => {
  if (!isOpen) return null;

  const formatTime = (ts?: number) => {
    if (!ts) return '';
    const d = new Date(ts);
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    const h = d.getHours().toString().padStart(2, '0');
    const min = d.getMinutes().toString().padStart(2, '0');
    const s = d.getSeconds().toString().padStart(2, '0');
    return `${m}-${day} ${h}:${min}:${s}`;
  };

  const getCategoryMeta = (cat: TaskCategory) => {
    switch (cat) {
      case '即刻完成':
        return { label: '即刻完成', color: 'text-amber-500 bg-amber-500/10 border-amber-500/20' };
      case '近期完成':
        return { label: '近期完成', color: 'text-blue-500 bg-blue-500/10 border-blue-500/20' };
      case '规划待办':
        return { label: '规划待办', color: 'text-purple-500 bg-purple-500/10 border-purple-500/20' };
      default:
        return { label: cat, color: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20' };
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        variants={BACKDROP_VARIANTS}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={onClose}
        className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-md"
      >
        {/* Modal Window */}
        <motion.div
          variants={SHEET_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          className="ios-glass relative w-full max-w-lg rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] flex flex-col max-h-[85vh] overflow-hidden text-[var(--text-main)]"
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b-[0.5px] border-[var(--border-hairline)] flex items-start justify-between shrink-0">
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-emerald-500/12 border-[0.5px] border-emerald-500/25 flex items-center justify-center text-[var(--accent-emerald)] shrink-0">
                  <FileText className="w-3.5 h-3.5" strokeWidth={1.65} />
                </div>
                <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)] truncate max-w-[280px] sm:max-w-md">
                  {title}
                </h3>
              </div>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--text-sub)] tabular-nums">
                {timestamp && <span>{formatTime(timestamp)}</span>}
                {timestamp && <span>·</span>}
                <span>共涉及 <b className="text-[var(--text-main)]">{tasks.length}</b> 项待办</span>
                {description && (
                  <>
                    <span>·</span>
                    <span className="truncate max-w-[200px]">{description}</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title="关闭"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.65} />
            </button>
          </div>

          {/* Task Snapshot List */}
          <div className="p-4 overflow-y-auto space-y-2 flex-1 min-h-[160px]">
            {tasks.length === 0 ? (
              <div className="text-center py-8 text-xs text-[var(--text-faint)]">
                暂无关联的任务记录
              </div>
            ) : (
              tasks.map((task, idx) => {
                const catMeta = getCategoryMeta(task.category);
                return (
                  <div
                    key={`${task.id}-${idx}`}
                    className="p-3 rounded-[14px] border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)]/75 hover:bg-[var(--bg-card)] transition-colors flex flex-col gap-1.5 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-start gap-2.5 justify-between">
                      <div className="flex items-start gap-2 min-w-0">
                        <div className="mt-0.5 shrink-0">
                          {task.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-emerald)]" strokeWidth={1.65} />
                          ) : (
                            <Circle className="w-4 h-4 text-[var(--text-faint)]" strokeWidth={1.65} />
                          )}
                        </div>
                        <span
                          className={`text-xs font-medium leading-snug break-words ${
                            task.completed ? 'line-through text-[var(--text-faint)]' : 'text-[var(--text-main)]'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>

                      {/* Action Note Tag */}
                      {task.actionNote && (
                        <span className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/12 text-[var(--accent-emerald)] border-[0.5px] border-emerald-500/25 flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" strokeWidth={1.65} />
                          <span>{task.actionNote}</span>
                        </span>
                      )}
                    </div>

                    {/* Metadata Footer */}
                    <div className="flex flex-wrap items-center gap-1.5 pl-6 text-[10px] text-[var(--text-sub)]">
                      <span className={`px-1.5 py-0.5 rounded-md border-[0.5px] font-medium ${catMeta.color}`}>
                        {catMeta.label}
                      </span>

                      {task.dueDate && (
                        <span className="flex items-center gap-1 text-[var(--text-faint)] tabular-nums">
                          <Clock className="w-2.5 h-2.5" strokeWidth={1.65} />
                          <span>{task.dueDate}</span>
                        </span>
                      )}

                      {task.tags && task.tags.length > 0 && (
                        <div className="flex items-center gap-1">
                          {task.tags.map(tag => (
                            <span key={tag} className="text-[var(--text-faint)]">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t-[0.5px] border-[var(--border-hairline)] flex items-center justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-xs font-medium text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] transition-colors cursor-pointer"
            >
              关闭
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, ChevronDown, ChevronRight, Inbox, CheckSquare, Trash2, Calendar, Check } from 'lucide-react';
import { TaskItem as ITaskItem, TaskCategory } from '../types';
import { TaskItem, CardRect } from './TaskItem';
import { SPRING_SNAPPY, SPRING_GENTLE } from '../design/motion';

interface TaskSectionProps {
  category: TaskCategory | '全部事项';
  tasks: ITaskItem[];
  activeGestureTaskId?: string | null;
  isBatchMode?: boolean;
  selectedTaskIds?: Set<string>;
  onToggleBatchMode?: () => void;
  onToggleSelectTask?: (id: string) => void;
  onSelectAll?: () => void;
  onClearSelection?: () => void;
  onBatchComplete?: () => void;
  onBatchDefer?: () => void;
  onBatchDelete?: () => void;
  onToggleComplete: (id: string) => void;
  onUpdateTask: (task: ITaskItem) => void;
  onDeleteTask: (id: string) => void;
  onMoveToPlanning: (id: string) => void;
  onDeferTask?: (id: string) => void;
  onSkipRecurring?: (id: string) => void;
  onStartGesture?: (task: ITaskItem, point: { x: number; y: number }, cardRect: CardRect) => void;
  onStartCherryClock?: (task: ITaskItem) => void;
}

export const TaskSection: React.FC<TaskSectionProps> = ({
  category,
  tasks,
  activeGestureTaskId,
  isBatchMode = false,
  selectedTaskIds = new Set(),
  onToggleBatchMode,
  onToggleSelectTask,
  onSelectAll,
  onClearSelection,
  onBatchComplete,
  onBatchDefer,
  onBatchDelete,
  onToggleComplete,
  onUpdateTask,
  onDeleteTask,
  onMoveToPlanning,
  onDeferTask,
  onSkipRecurring,
  onStartGesture,
  onStartCherryClock
}) => {
  const [showCompleted, setShowCompleted] = useState(false);

  const pendingTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => t.completed);
  const isAllSelected = pendingTasks.length > 0 && pendingTasks.every(t => selectedTaskIds.has(t.id));
  const selectedCount = selectedTaskIds.size;

  return (
    <div className="space-y-2">
      {/* Section Header & Inline Batch Toolbar (Strictly single-row, no wrap, no emojis) */}
      {pendingTasks.length > 0 && onToggleBatchMode && (
        <div className="select-none">
          <AnimatePresence mode="wait" initial={false}>
            {isBatchMode ? (
              <motion.div
                key="batch-toolbar"
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={SPRING_SNAPPY}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-[12px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] gap-2"
              >
                {/* Left: Select All Checkbox + Count */}
                <div className="flex items-center gap-2 min-w-0 shrink-0">
                  <button
                    type="button"
                    onClick={isAllSelected ? onClearSelection : onSelectAll}
                    className="flex items-center gap-1.5 text-xs text-[var(--text-main)] font-medium cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    <span className={`w-4 h-4 rounded-[5px] border-[0.5px] flex items-center justify-center transition-colors ${
                      isAllSelected 
                        ? 'bg-[var(--accent-bg)] border-transparent text-[var(--accent-fg)]' 
                        : 'border-[var(--border-medium)] bg-[var(--bg-input)]'
                    }`}>
                      {isAllSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </span>
                    <span>全选</span>
                  </button>
                  <span className="text-[11px] text-[var(--text-sub)] tabular-nums">
                    已选 {selectedCount}
                  </span>
                </div>

                {/* Right: Unified Action Buttons */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={selectedCount === 0}
                    onClick={onBatchComplete}
                    className="h-7 px-2 rounded-[8px] text-[11px] font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-1 transition-all disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    title="批量完成所选待办"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-emerald)]" />
                    <span>完成</span>
                  </button>

                  <button
                    type="button"
                    disabled={selectedCount === 0}
                    onClick={onBatchDefer}
                    className="h-7 px-2 rounded-[8px] text-[11px] font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-1 transition-all disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    title="批量顺延至明天"
                  >
                    <Calendar className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)]" />
                    <span>延后</span>
                  </button>

                  <button
                    type="button"
                    disabled={selectedCount === 0}
                    onClick={onBatchDelete}
                    className="h-7 px-2 rounded-[8px] text-[11px] font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-1 transition-all disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    title="批量删除所选待办"
                  >
                    <Trash2 className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-cherry)]" />
                    <span>删除</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleBatchMode}
                    className="h-7 px-2 rounded-[8px] text-[11px] text-[var(--text-faint)] hover:text-[var(--text-main)] hover:bg-[var(--chip-hover)] transition-colors flex items-center justify-center cursor-pointer ml-0.5"
                    title="退出批量操作"
                  >
                    <span>退出</span>
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="section-header"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="flex items-center justify-between px-1 py-0.5"
              >
                <div className="text-[11px] font-medium text-[var(--text-sub)] flex items-center gap-1.5">
                  <span>待办事项</span>
                  <span className="text-[10px] px-1.5 py-[1px] rounded-full bg-[var(--chip-bg)] text-[var(--text-faint)] tabular-nums font-semibold">
                    {pendingTasks.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onToggleBatchMode}
                  className="h-7 px-2.5 rounded-[9px] text-[11px] font-medium text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--chip-bg)] border-[0.5px] border-transparent hover:border-[var(--border-hairline)] transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="进入批量管理模式"
                >
                  <CheckSquare className="w-3.5 h-3.5 stroke-[1.65] opacity-75" />
                  <span>批量</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Pending Tasks List */}
      {pendingTasks.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-[16px] border-[0.5px] border-dashed border-[var(--border-medium)] bg-[var(--chip-bg)]/50">
          <div className="w-10 h-10 mx-auto mb-2.5 rounded-full bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] flex items-center justify-center text-[var(--text-faint)]">
            <Inbox className="w-5 h-5 stroke-[1.5] opacity-75" />
          </div>
          <p className="text-xs text-[var(--text-main)] font-medium">
            {category === '全部事项' ? '全部事项已清空' : `${category}暂无未完成待办`}
          </p>
          <p className="text-[11px] text-[var(--text-faint)] mt-1">
            可在下方直接输入或语音添加，AI 将自动智能分类
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <AnimatePresence mode="popLayout" initial={false}>
            {pendingTasks.map(task => (
              <TaskItem
                key={task.id}
                task={task}
                isGhost={task.id === activeGestureTaskId}
                isBatchMode={isBatchMode}
                isSelected={selectedTaskIds.has(task.id)}
                onToggleSelect={onToggleSelectTask}
                onToggleComplete={onToggleComplete}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
                onMoveToPlanning={onMoveToPlanning}
                onDefer={onDeferTask}
                onSkipRecurring={onSkipRecurring}
                onStartGesture={onStartGesture}
                onStartCherryClock={onStartCherryClock}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Completed Tasks Collapsible Footer */}
      {completedTasks.length > 0 && (
        <div className="pt-3">
          <button
            type="button"
            onClick={() => setShowCompleted(!showCompleted)}
            className="w-full py-1.5 px-2 flex items-center justify-between text-xs text-[var(--text-faint)] hover:text-[var(--text-main)] hover:bg-[var(--chip-bg)] rounded-[10px] transition-colors select-none cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-emerald)]" />
              <span className="tabular-nums">已完成事项 ({completedTasks.length})</span>
            </span>
            <span className="p-0.5">
              {showCompleted ? (
                <ChevronDown className="w-3.5 h-3.5 stroke-[1.65]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 stroke-[1.65]" />
              )}
            </span>
          </button>

          <AnimatePresence>
            {showCompleted && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={SPRING_GENTLE}
                className="overflow-hidden pt-2 space-y-1.5"
              >
                {completedTasks.map(task => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    onToggleComplete={onToggleComplete}
                    onUpdate={onUpdateTask}
                    onDelete={onDeleteTask}
                    onMoveToPlanning={onMoveToPlanning}
                    onStartCherryClock={onStartCherryClock}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Clock, 
  AlertCircle,
  X,
  Calendar,
  Trash2,
  Check,
  Plus,
  MessageSquare,
  Repeat,
  Pause,
  Play,
  SkipForward
} from 'lucide-react';
import { TaskItem as ITaskItem, TaskCategory, RecurrenceRule, RecurrenceFrequency } from '../types';
import { formatDynamicDueDate, extractDateTime } from '../utils/jev';
import { getLocalTzOffsetMinutes, getWallClockParts, pad2 } from '../shared/time/index.js';
import {
  buildRecurrenceDueFields,
  computeNextOccurrence,
  formatRecurrenceLabel
} from '../shared/recurrence/index.js';
import { CherryIcon } from './CherryIcon';
import { SPRING_FLUID, SPRING_GENTLE } from '../design/motion';

export interface CardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface TaskItemProps {
  task: ITaskItem;
  isGhost?: boolean;
  isBatchMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onUpdate: (updated: ITaskItem) => void;
  onDelete: (id: string) => void;
  onMoveToPlanning?: (id: string) => void;
  onDefer?: (id: string) => void;
  onSkipRecurring?: (id: string) => void;
  onStartGesture?: (task: ITaskItem, point: { x: number; y: number }, cardRect: CardRect) => void;
  onStartCherryClock?: (task: ITaskItem) => void;
}

export interface DueDateStatus {
  colorClass: string;
  dotClass: string;
  isOverdue: boolean;
  relativeDesc: string;
  displayDate: string;
  fullExactDate: string;
  hasDueDate: boolean;
}

export function getDueDateStatus(task: ITaskItem, referenceNow: Date = new Date()): DueDateStatus {
  const formatted = formatDynamicDueDate(task, referenceNow);
  return {
    colorClass: formatted.colorClass,
    dotClass: formatted.dotClass,
    isOverdue: formatted.isOverdue,
    relativeDesc: formatted.relativeDesc,
    displayDate: formatted.displayDate,
    fullExactDate: formatted.fullExactDate,
    hasDueDate: formatted.hasDueDate
  };
}

function toDatetimeLocalString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function getPickerValueFromStr(dueDateStr: string, fallbackTask?: ITaskItem): string {
  if (dueDateStr.trim()) {
    const parsed = extractDateTime(dueDateStr.trim());
    if (parsed.dueTimestamp) {
      return toDatetimeLocalString(new Date(parsed.dueTimestamp));
    }
  }
  if (fallbackTask?.dueTimestamp) {
    return toDatetimeLocalString(new Date(fallbackTask.dueTimestamp));
  }
  if (fallbackTask?.dueDateIso) {
    const d = new Date(fallbackTask.dueDateIso);
    if (!isNaN(d.getTime())) {
      return toDatetimeLocalString(d);
    }
  }
  return '';
}

export const TaskItem: React.FC<TaskItemProps> = ({
  task,
  isGhost = false,
  isBatchMode = false,
  isSelected = false,
  onToggleSelect,
  onToggleComplete,
  onUpdate,
  onDelete,
  onMoveToPlanning,
  onDefer,
  onSkipRecurring,
  onStartGesture,
  onStartCherryClock
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDueDate, setEditDueDate] = useState(task.dueDate || '');
  const [editCategory, setEditCategory] = useState<TaskCategory>(task.category);
  const [editRecurrence, setEditRecurrence] = useState<RecurrenceRule | undefined>(task.recurrence);
  const [editNotes, setEditNotes] = useState<string[]>(task.notes || []);
  const [newNoteInput, setNewNoteInput] = useState('');
  const [showNewNoteInput, setShowNewNoteInput] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);
  const datetimeInputRef = useRef<HTMLInputElement | null>(null);

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) {
      setEditDueDate('');
      return;
    }
    const formatted = val.replace('T', ' ');
    const parsed = extractDateTime(formatted);
    if (parsed.dueDate) {
      setEditDueDate(parsed.dueDate);
    } else {
      setEditDueDate(formatted);
    }
  };

  // Swipe drawer state
  const [swipeOffset, setSwipeOffset] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Close swipe offset on outside click
  useEffect(() => {
    if (swipeOffset === 0) return;
    const handleGlobalClick = (e: MouseEvent | TouchEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setSwipeOffset(0);
      }
    };
    window.addEventListener('pointerdown', handleGlobalClick);
    return () => window.removeEventListener('pointerdown', handleGlobalClick);
  }, [swipeOffset]);

  // Reset swipe when entering batch mode or completing task
  useEffect(() => {
    if (isBatchMode || task.completed) {
      setSwipeOffset(0);
    }
  }, [isBatchMode, task.completed]);

  // Sync edit fields when task changes or edit mode opens
  useEffect(() => {
    setEditTitle(task.title);
    const dynamic = formatDynamicDueDate(task);
    setEditDueDate(dynamic.hasDueDate ? (dynamic.displayDate || task.dueDate || '') : '');
    setEditCategory(task.category);
    setEditRecurrence(task.recurrence ? { ...task.recurrence } : undefined);
    setEditNotes(task.notes ? [...task.notes] : []);
    setNewNoteInput('');
    setShowNewNoteInput(false);
  }, [task, isEditing]);

  // Long press tracking refs
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pointerStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerLatestPosRef = useRef<{ x: number; y: number } | null>(null);
  const pointerTypeRef = useRef<string>('mouse');
  const activePointerIdRef = useRef<number | null>(null);
  const gestureTargetElRef = useRef<HTMLElement | null>(null);
  const cardRectRef = useRef<CardRect | null>(null);
  const isGestureActiveRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const handleUpdateNote = (index: number, newText: string) => {
    setEditNotes(prev => {
      const next = [...prev];
      next[index] = newText;
      return next;
    });
  };

  const handleDeleteNote = (index: number) => {
    setEditNotes(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddNewNote = () => {
    const trimmed = newNoteInput.trim();
    if (trimmed) {
      setEditNotes(prev => [...prev, trimmed]);
      setNewNoteInput('');
      setShowNewNoteInput(false);
    }
  };

  const handleSaveEdit = () => {
    if (!editTitle.trim()) return;

    let nextDueDate: string | undefined = undefined;
    let nextDueDateIso: string | undefined = undefined;
    let nextDueTimestamp: number | undefined = undefined;

    const cleanDateStr = editDueDate.trim();
    if (cleanDateStr) {
      const parsed = extractDateTime(cleanDateStr);
      if (parsed.dueTimestamp) {
        nextDueDate = parsed.dueDate;
        nextDueDateIso = parsed.dueDateIso;
        nextDueTimestamp = parsed.dueTimestamp;
      } else {
        nextDueDate = cleanDateStr;
      }
    }

    let finalCategory = editCategory;
    let finalRecurrence = editRecurrence ? { ...editRecurrence } : undefined;
    if (finalRecurrence) {
      const tzOffset = getLocalTzOffsetMinutes();
      const nowMs = Date.now();
      if (nextDueTimestamp) {
        const dp = getWallClockParts(nextDueTimestamp, tzOffset);
        finalRecurrence.timeOfDay = `${pad2(dp.hour)}:${pad2(dp.minute)}`;
      }
      finalRecurrence.label = formatRecurrenceLabel(finalRecurrence);
      if (!nextDueTimestamp) {
        const nextMs = computeNextOccurrence(finalRecurrence, nowMs, tzOffset, { inclusive: true });
        if (nextMs !== null) {
          const rf = buildRecurrenceDueFields(finalRecurrence, nextMs, nowMs, tzOffset);
          nextDueDate = rf.dueDate;
          nextDueDateIso = rf.dueDateIso;
          nextDueTimestamp = rf.dueTimestamp;
          finalCategory = rf.category;
        }
      }
    }

    // Merge any pending unsubmitted newNoteInput
    const pending = newNoteInput.trim();
    const mergedNotes = pending ? [...editNotes, pending] : editNotes;
    const finalNotes = mergedNotes.map(n => n.trim()).filter(Boolean);

    onUpdate({
      ...task,
      title: editTitle.trim(),
      dueDate: nextDueDate,
      dueDateIso: nextDueDateIso,
      dueTimestamp: nextDueTimestamp,
      category: finalCategory,
      recurrence: finalRecurrence,
      recurrenceSeriesId: finalRecurrence ? (task.recurrenceSeriesId || `series_${task.id}`) : undefined,
      recurrenceOccurrence: finalRecurrence ? (task.recurrenceOccurrence || 1) : undefined,
      notes: finalNotes.length > 0 ? finalNotes : undefined,
      updatedAt: Date.now()
    });
    setIsEditing(false);
  };

  const handleAddTag = () => {
    const cleanTag = newTagInput.replace(/^#/, '').trim();
    if (cleanTag && !task.tags.includes(cleanTag)) {
      onUpdate({
        ...task,
        tags: [...task.tags, cleanTag],
        updatedAt: Date.now()
      });
    }
    setNewTagInput('');
    setShowTagInput(false);
  };

  const handleCancelAddTag = () => {
    setNewTagInput('');
    setShowTagInput(false);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onUpdate({
      ...task,
      tags: task.tags.filter(t => t !== tagToRemove),
      updatedAt: Date.now()
    });
  };

  // Card click event handler (handles batch mode selection cleanly without duplicate pointer events)
  const handleCardClick = (e: React.MouseEvent) => {
    if (isEditing) return;

    // If card was swiped open, clicking it snaps it shut
    if (swipeOffset < 0) {
      setSwipeOffset(0);
      return;
    }

    // In batch mode, clicking anywhere on the card toggles selection exactly once
    if (isBatchMode) {
      const target = e.target as HTMLElement;
      if (target.closest('input')) return;
      onToggleSelect?.(task.id);
      return;
    }
  };

  // Long press pointer events
  const handlePointerDown = (e: React.PointerEvent) => {
    if (isEditing) return;

    // If card was swiped open, clicking it snaps it shut
    if (swipeOffset < 0) {
      setSwipeOffset(0);
      return;
    }

    // In batch mode, do NOT trigger drag or long press gestures
    if (isBatchMode) {
      return;
    }

    if (task.completed) return;

    // Don't trigger if clicking tag inputs or buttons
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input')) return;

    // Clear any accidental text selection on touch
    if (typeof window !== 'undefined' && window.getSelection) {
      window.getSelection()?.removeAllRanges();
    }

    // Record pointer position and card bounding box
    pointerStartPosRef.current = { x: e.clientX, y: e.clientY };
    pointerLatestPosRef.current = { x: e.clientX, y: e.clientY };
    pointerTypeRef.current = e.pointerType || 'mouse';
    activePointerIdRef.current = e.pointerId;
    gestureTargetElRef.current = e.currentTarget as HTMLElement;
    const rect = e.currentTarget.getBoundingClientRect();
    cardRectRef.current = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height
    };
    isGestureActiveRef.current = false;

    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }

    longPressTimerRef.current = setTimeout(() => {
      isGestureActiveRef.current = true;
      // 激活手势后锁定指针捕获，防止移动端在滑动瞬间丢失跟踪
      if (gestureTargetElRef.current && activePointerIdRef.current !== null) {
        try {
          gestureTargetElRef.current.setPointerCapture(activePointerIdRef.current);
        } catch {}
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(15); } catch {}
      }
      const spawnPoint = pointerLatestPosRef.current || pointerStartPosRef.current;
      if (spawnPoint && cardRectRef.current && onStartGesture) {
        onStartGesture(task, spawnPoint, cardRectRef.current);
      }
    }, 240);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!pointerStartPosRef.current) return;
    pointerLatestPosRef.current = { x: e.clientX, y: e.clientY };
    if (isGestureActiveRef.current) return;
    const dist = Math.hypot(
      e.clientX - pointerStartPosRef.current.x,
      e.clientY - pointerStartPosRef.current.y
    );
    // 移动端触屏手指按压存在自然微抖动，放宽至 14px（鼠标保留 7px）避免未触发即被取消
    const cancelThreshold = pointerTypeRef.current === 'touch' ? 14 : 7;
    if (dist > cancelThreshold) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handlePointerUp = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (gestureTargetElRef.current && activePointerIdRef.current !== null) {
      try {
        if (gestureTargetElRef.current.hasPointerCapture?.(activePointerIdRef.current)) {
          gestureTargetElRef.current.releasePointerCapture(activePointerIdRef.current);
        }
      } catch {}
    }
    activePointerIdRef.current = null;
  };

  // Dynamic time status and color
  const dueStatus = getDueDateStatus(task);
  const isOverdue = !task.completed && dueStatus.isOverdue;

  return (
    <motion.div
      ref={cardRef}
      data-task-card="true"
      layout="position"
      exit={{ opacity: 0, scale: 0.96 }}
      transition={SPRING_GENTLE}
      className="relative w-full rounded-[14px] overflow-hidden select-none group/card-wrapper bg-[var(--chip-bg)]/30"
    >
      {/* 樱桃投喂手势调度中：同节点内覆盖虚线占位框，保持原触控卡片 DOM 挂载不断流 */}
      {isGhost && (
        <div
          className="absolute inset-0 z-20 rounded-[14px] border-[0.5px] border-dashed border-[var(--accent-cherry)]/45 bg-[var(--accent-cherry-subtle)]/40 flex items-center justify-center select-none pointer-events-none"
        >
          <span className="text-[11px] font-medium text-[var(--accent-cherry)]/80 flex items-center gap-1.5 tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-cherry)]/60 animate-ping" />
            <span>正在投喂...</span>
          </span>
        </div>
      )}

      {/* Swipe Action Floating Dock Behind Card (Revealed on Left Swipe) */}
      {!task.completed && !isEditing && !isBatchMode && !isGhost && (
        <div className="absolute inset-y-0 right-0 w-[132px] flex items-center justify-end gap-1.5 p-1 z-0">
          {/* 延后 Capsule Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDefer?.(task.id);
              setSwipeOffset(0);
            }}
            className="h-[calc(100%-2px)] w-[58px] rounded-[12px] flex flex-col items-center justify-center gap-1 bg-[var(--accent-amber)]/12 hover:bg-[var(--accent-amber)]/20 active:scale-95 border-[0.5px] border-[var(--accent-amber)]/25 text-[var(--accent-amber)] transition-all cursor-pointer select-none"
            title="顺延至明天"
          >
            <Calendar className="w-3.5 h-3.5 stroke-[1.65]" />
            <span className="text-[10px] font-medium tracking-wide">延后</span>
          </button>

          {/* 删除 Capsule Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(task.id);
              setSwipeOffset(0);
            }}
            className="h-[calc(100%-2px)] w-[58px] rounded-[12px] flex flex-col items-center justify-center gap-1 bg-[var(--accent-cherry-subtle)] hover:bg-[var(--accent-cherry)]/20 active:scale-95 border-[0.5px] border-[var(--accent-cherry)]/25 text-[var(--accent-cherry)] transition-all cursor-pointer select-none"
            title="快速删除"
          >
            <Trash2 className="w-3.5 h-3.5 stroke-[1.65]" />
            <span className="text-[10px] font-medium tracking-wide">删除</span>
          </button>
        </div>
      )}

      {/* Foreground Swipeable Card (isGhost 时保留 DOM 挂载仅隐藏，防止移动端失去 touchmove/touchend) */}
      <motion.div
        drag={!isEditing && !isBatchMode && !task.completed && !isGhost ? "x" : false}
        dragDirectionLock
        dragConstraints={{ left: -132, right: 0 }}
        dragElastic={0.25}
        animate={{ x: isGhost ? 0 : swipeOffset }}
        transition={SPRING_FLUID}
        onDragStart={() => {
          if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        onDragEnd={(_, info) => {
          if (isGhost) return;
          if (info.offset.x < -45 || info.velocity.x < -200) {
            setSwipeOffset(-132);
          } else {
            setSwipeOffset(0);
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => {
          if (!isEditing) {
            e.preventDefault();
          }
        }}
        onClick={handleCardClick}
        style={{
          touchAction: isGhost ? 'none' : 'pan-y',
          WebkitTouchCallout: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none'
        }}
        className={`relative z-10 w-full rounded-[14px] px-3.5 py-2.5 transition-colors duration-150 bg-[var(--bg-card)] border-[0.5px] shadow-[var(--shadow-card)] select-none cursor-pointer ${
          isGhost ? 'opacity-0 pointer-events-none' : ''
        } ${
          task.completed
            ? 'opacity-50 border-transparent'
            : isSelected
            ? 'border-[var(--accent-bg)]/50 bg-[var(--chip-bg)] ring-1 ring-[var(--accent-bg)]/15'
            : isOverdue
            ? 'border-[var(--accent-cherry)]/35 hover:border-[var(--accent-cherry)]/55'
            : 'border-[var(--border-hairline)] hover:bg-[var(--bg-card-hover)] hover:border-[var(--border-hover)]'
        } ${swipeOffset < 0 ? 'shadow-[-8px_0_20px_rgba(0,0,0,0.16)]' : ''}`}
      >
        {!isEditing ? (
          <div className="flex items-start justify-between gap-2">
            {/* Main Task Information */}
            <div className="flex-1 min-w-0">
              {/* Title Row */}
              <div className="flex items-start gap-2 min-w-0">
                {/* Batch Mode Checkbox */}
                {isBatchMode && (
                  <div
                    className={`mt-0.5 w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 transition-all pointer-events-none border-[0.5px] ${
                      isSelected
                        ? 'bg-[var(--accent-bg)] border-transparent text-[var(--accent-fg)]'
                        : 'border-[var(--border-medium)] bg-[var(--bg-input)]'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </div>
                )}

                {/* Ultra-Minimalist Cherry Clock Entry: 24px hit target with 16px monoline CherryIcon */}
                {!isBatchMode && onStartCherryClock && !task.completed && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartCherryClock(task);
                    }}
                    className="-ml-1 -mt-0.5 w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 text-[var(--text-sub)] hover:text-[var(--accent-cherry)] hover:scale-115 active:scale-90 transition-all cursor-pointer select-none"
                    title="开启樱桃时钟倒计时"
                  >
                    <CherryIcon size={16} />
                  </button>
                )}

                <div className="flex-1 min-w-0 flex items-center gap-1.5 flex-wrap">
                  <span
                    onClick={() => {
                      if (!isBatchMode) {
                        setIsEditing(true);
                      }
                    }}
                    className={`text-[14.5px] select-none font-[450] leading-[20px] tracking-[-0.01em] break-words transition-colors ${
                      task.completed
                        ? 'line-through text-[var(--text-faint)]'
                        : isBatchMode
                        ? 'text-[var(--text-main)]'
                        : 'text-[var(--text-main)] hover:text-[var(--accent-sky)]'
                    }`}
                    title={isBatchMode ? "点击选择待办" : "点击快速编辑文本"}
                  >
                    {task.title}
                  </span>

                  {/* Stale warning */}
                  {task.isStale && !task.completed && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--accent-amber)] bg-[var(--accent-amber)]/10 px-1.5 py-[1px] rounded-md font-medium shrink-0">
                      <AlertCircle className="w-2.5 h-2.5 stroke-[1.65]" />
                      <span>停滞</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Ultra-Minimalist Meta Row */}
              <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-faint)]">
                {task.isEnriching && !task.completed && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-[var(--accent-sky)] bg-[var(--accent-sky)]/10 border-[0.5px] border-[var(--accent-sky)]/25 px-1.5 py-[1px] rounded-md font-medium animate-pulse">
                    <span>AI 解析中...</span>
                  </span>
                )}
                {/* Due Date: tabular-nums */}
                {dueStatus.hasDueDate && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsEditing(true);
                    }}
                    className={`inline-flex items-center gap-1 tabular-nums px-1.5 py-0.5 rounded-md transition-colors hover:opacity-100 cursor-pointer ${
                      isOverdue
                        ? 'bg-[var(--accent-cherry-subtle)] text-[var(--accent-cherry)] font-medium'
                        : dueStatus.colorClass
                    }`}
                    title={`${dueStatus.fullExactDate} (${dueStatus.relativeDesc || '正常'}) · 点击修改截止时间`}
                  >
                    <Clock className="w-3 h-3 stroke-[1.65] opacity-85" />
                    <span>{dueStatus.displayDate}</span>
                    {dueStatus.relativeDesc && isOverdue && (
                      <span className="text-[10px] font-medium opacity-90">
                        · {dueStatus.relativeDesc}
                      </span>
                    )}
                  </button>
                )}

                {/* Recurring Task Badge */}
                {task.recurrence && !task.isRecurrenceHistory && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isBatchMode) setIsEditing(true);
                    }}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                      task.recurrence.paused
                        ? 'bg-[var(--chip-bg)] text-[var(--text-faint)] border-[0.5px] border-[var(--border-hairline)]'
                        : 'bg-[var(--accent-indigo)]/10 text-[var(--accent-indigo)] border-[0.5px] border-[var(--accent-indigo)]/25 hover:bg-[var(--accent-indigo)]/15'
                    }`}
                    title={`循环任务${task.recurrenceOccurrence ? ` · 第${task.recurrenceOccurrence}期` : ''}${task.recurrence.paused ? ' (已暂停)' : ' · 完成后将自动流转至下一期'} · 点击编辑周期`}
                  >
                    <Repeat className="w-2.5 h-2.5 stroke-[1.85]" />
                    <span>{task.recurrence.paused ? '已暂停' : (task.recurrence.label || formatRecurrenceLabel(task.recurrence))}</span>
                  </button>
                )}

                {/* Tags: clean typographic tags without bulky frames */}
                {task.tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-0.5 text-[var(--text-sub)] hover:text-[var(--text-main)] transition-colors group/tag"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveTag(tag);
                      }}
                      className="opacity-0 group-hover/tag:opacity-100 hover:text-[var(--accent-cherry)] transition-opacity ml-0.5 cursor-pointer"
                      title={`移除标签 #${tag}`}
                    >
                      <X className="w-2.5 h-2.5 stroke-[1.65]" />
                    </button>
                  </span>
                ))}

                {/* Minimal inline tag adder */}
                {showTagInput ? (
                  <div 
                    className="inline-flex items-center gap-1 bg-[var(--bg-input)] border-[0.5px] border-[var(--border-hairline)] rounded-md px-1.5 py-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      autoFocus
                      placeholder="标签名"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddTag();
                        if (e.key === 'Escape') handleCancelAddTag();
                      }}
                      className="w-14 text-[11px] bg-transparent text-[var(--text-main)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="text-[11px] text-[var(--text-main)] hover:underline font-medium cursor-pointer"
                    >
                      确定
                    </button>
                    <span className="text-[10px] opacity-40">/</span>
                    <button
                      type="button"
                      onClick={handleCancelAddTag}
                      className="text-[11px] text-[var(--text-faint)] hover:text-[var(--accent-cherry)] cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowTagInput(true);
                    }}
                    className="hover:text-[var(--text-sub)] transition-colors opacity-75 hover:opacity-100 cursor-pointer"
                    title="添加标签"
                  >
                    +标签
                  </button>
                )}

                {/* +补充 快捷入口 */}
                {!task.completed && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowNewNoteInput(true);
                      setIsEditing(true);
                    }}
                    className="hover:text-[var(--accent-amber)] transition-colors opacity-75 hover:opacity-100 flex items-center gap-0.5 cursor-pointer"
                    title="添加补充内容/备注"
                  >
                    +补充
                  </button>
                )}
              </div>

              {/* Supplemental Notes / Info if any */}
              {task.notes && task.notes.length > 0 && (
                <div className="mt-2 space-y-1">
                  {task.notes.map((note, idx) => (
                    <div
                      key={idx}
                      onClick={(e) => {
                        if (!isBatchMode) {
                          e.stopPropagation();
                          setIsEditing(true);
                        }
                      }}
                      className={`flex items-start gap-1.5 text-[11px] text-[var(--text-sub)] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] rounded-[8px] px-2.5 py-1.5 leading-relaxed ${
                        !isBatchMode ? 'cursor-pointer hover:border-[var(--accent-amber)]/40 transition-colors' : ''
                      }`}
                      title={!isBatchMode ? "点击编辑补充内容" : undefined}
                    >
                      <span className="text-[var(--accent-amber)] shrink-0 font-medium select-none inline-flex items-center gap-1 mt-0.5">
                        <MessageSquare className="w-3 h-3 stroke-[1.65]" />
                        <span>补充:</span>
                      </span>
                      <span className="flex-1 break-words">{note}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Cherry Clock Subtasks: strictly read-only, automatically created on timer completion */}
              {task.cherrySubtasks && task.cherrySubtasks.length > 0 && (
                <div className="mt-2.5 pt-2 border-t-[0.5px] border-[var(--border-hairline)] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--accent-cherry)] font-medium">
                    <span className="flex items-center gap-1.5">
                      <CherryIcon size={13} />
                      <span className="tabular-nums">樱桃专注记录 ({task.cherrySubtasks.length}次)</span>
                    </span>
                    <span className="text-[10px] text-[var(--text-faint)] tabular-nums">
                      累计 {task.cherrySubtasks.reduce((sum, c) => sum + (c.durationMinutes || 25), 0)} 分钟
                    </span>
                  </div>
                  <div className="space-y-1">
                    {task.cherrySubtasks.map((cherry, idx) => (
                      <div
                        key={cherry.id || idx}
                        className="flex items-center justify-between text-[11px] bg-[var(--accent-cherry-subtle)]/60 border-[0.5px] border-[var(--accent-cherry)]/20 rounded-[8px] px-2.5 py-1 select-none"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <CherryIcon size={12} className="text-[var(--accent-cherry)] shrink-0" />
                          <span className="font-medium text-[var(--text-main)] truncate">
                            {(cherry.title || `专注完成 (${cherry.durationMinutes}m)`).replace(/^🍒\s*/, '')}
                          </span>
                          <span className="text-[10px] text-[var(--accent-cherry)] tabular-nums shrink-0">
                            {cherry.durationMinutes}m
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--text-faint)] tabular-nums shrink-0 ml-2">
                          {new Date(cherry.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Clean Inline Edit Mode */
          <div className="space-y-2.5 py-0.5" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full text-[14.5px] font-medium bg-transparent border-b-[0.5px] border-[var(--border-medium)] focus:border-[var(--accent-bg)] pb-1 text-[var(--text-main)] outline-none transition-colors"
              placeholder="任务标题"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveEdit();
                if (e.key === 'Escape') setIsEditing(false);
              }}
            />

            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <div className="relative flex-1 min-w-[140px] flex items-center">
                <input
                  type="text"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  placeholder="截止时间 (输入或选时)"
                  className="w-full text-xs tabular-nums bg-[var(--bg-input)] border-[0.5px] border-[var(--border-hairline)] rounded-[9px] pl-2.5 pr-7 py-1.5 text-[var(--text-main)] outline-none focus:border-[var(--border-hover)]"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveEdit();
                  }}
                />
                <label 
                  className="absolute right-1 w-6 h-6 flex items-center justify-center cursor-pointer text-[var(--text-sub)] hover:text-[var(--accent-cherry)] rounded-md hover:bg-[var(--chip-bg)] transition-colors"
                  title="选择日期和时间"
                >
                  <Calendar className="w-3.5 h-3.5 stroke-[1.65] pointer-events-none" />
                  <input
                    ref={datetimeInputRef}
                    type="datetime-local"
                    value={getPickerValueFromStr(editDueDate, task)}
                    onChange={handlePickerChange}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    onClick={(e) => {
                      try {
                        (e.target as HTMLInputElement).showPicker?.();
                      } catch {}
                    }}
                  />
                </label>
              </div>

              {/* Compact Category Segmented Chips */}
              <div className="inline-flex items-center p-0.5 rounded-[9px] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)]">
                {(['即刻完成', '近期完成', '规划待办'] as TaskCategory[]).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setEditCategory(cat)}
                    className={`px-2 py-1 rounded-[7px] text-[11px] transition-all cursor-pointer ${
                      editCategory === cat
                        ? 'bg-[var(--bg-card)] text-[var(--text-main)] font-semibold shadow-[var(--shadow-card)]'
                        : 'text-[var(--text-sub)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {cat.slice(0, 2)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-2.5 py-1 text-xs rounded-full text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--chip-bg)] transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-3 py-1 text-xs bg-[var(--accent-bg)] text-[var(--accent-fg)] rounded-full hover:opacity-90 font-medium transition-opacity cursor-pointer"
                >
                  保存
                </button>
              </div>
            </div>

            {/* Quick deadline presets */}
            <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-[var(--text-sub)] pt-0.5 select-none">
              <span className="text-[var(--text-faint)]">快速设定:</span>
              <label className="relative px-2 py-0.5 rounded-full bg-[var(--accent-cherry-subtle)] hover:opacity-90 text-[var(--accent-cherry)] font-medium cursor-pointer transition-opacity flex items-center gap-1">
                <Calendar className="w-3 h-3 stroke-[1.65] pointer-events-none" />
                <span>日历选时</span>
                <input
                  type="datetime-local"
                  value={getPickerValueFromStr(editDueDate, task)}
                  onChange={handlePickerChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  onClick={(e) => {
                    try {
                      (e.target as HTMLInputElement).showPicker?.();
                    } catch {}
                  }}
                />
              </label>
              {['今天 18:00', '明天 10:00', '后天 18:00', '这周五 18:00'].map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setEditDueDate(preset)}
                  className="px-2 py-0.5 rounded-full tabular-nums bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
              {editDueDate && (
                <button
                  type="button"
                  onClick={() => setEditDueDate('')}
                  className="px-2 py-0.5 rounded-full text-[var(--accent-cherry)] hover:bg-[var(--accent-cherry-subtle)] transition-colors cursor-pointer"
                >
                  清空
                </button>
              )}
            </div>

            {/* 循环周期设置 */}
            <div className="pt-1.5 border-t-[0.5px] border-[var(--border-hairline)] space-y-2 text-[11px] select-none">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[var(--text-faint)]">
                  <Repeat className="w-3 h-3 stroke-[1.65]" />
                  <span>循环周期:</span>
                </span>
                {(
                  [
                    { key: 'none', label: '不循环' },
                    { key: 'daily', label: '每天' },
                    { key: 'workdays', label: '工作日' },
                    { key: 'weekly', label: '每周' },
                    { key: 'monthly', label: '每月' },
                    { key: 'yearly', label: '每年' }
                  ] as Array<{ key: 'none' | RecurrenceFrequency; label: string }>
                ).map(opt => {
                  const isActive = opt.key === 'none'
                    ? !editRecurrence
                    : editRecurrence?.frequency === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        if (opt.key === 'none') {
                          setEditRecurrence(undefined);
                          return;
                        }
                        const nowParts = getWallClockParts(Date.now(), getLocalTzOffsetMinutes());
                        const nextRule: RecurrenceRule = {
                          frequency: opt.key,
                          interval: editRecurrence?.frequency === opt.key ? (editRecurrence.interval || 1) : 1,
                          byWeekdays: opt.key === 'weekly' ? (editRecurrence?.byWeekdays?.length ? editRecurrence.byWeekdays : [nowParts.isoWeekday]) : undefined,
                          byMonthDay: opt.key === 'monthly' || opt.key === 'yearly' ? (editRecurrence?.byMonthDay ?? nowParts.day) : undefined,
                          byMonth: opt.key === 'yearly' ? (editRecurrence?.byMonth ?? nowParts.month) : undefined,
                          timeOfDay: editRecurrence?.timeOfDay,
                          anchorMode: editRecurrence?.anchorMode || 'schedule',
                          endType: editRecurrence?.endType || 'never',
                          paused: editRecurrence?.paused
                        };
                        nextRule.label = formatRecurrenceLabel(nextRule);
                        setEditRecurrence(nextRule);
                      }}
                      className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--accent-indigo)]/15 text-[var(--accent-indigo)] border-[0.5px] border-[var(--accent-indigo)]/35 font-medium'
                          : 'bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {editRecurrence && (
                <div className="flex items-center gap-2 flex-wrap pl-1 text-[11px] text-[var(--text-sub)]">
                  {editRecurrence.frequency !== 'workdays' && editRecurrence.frequency !== 'weekends' && (
                    <label className="inline-flex items-center gap-1">
                      <span>每</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={editRecurrence.interval || 1}
                        onChange={(e) => {
                          const v = Math.max(1, Math.min(365, parseInt(e.target.value || '1', 10) || 1));
                          setEditRecurrence(prev => prev ? { ...prev, interval: v } : prev);
                        }}
                        className="w-10 text-center bg-[var(--bg-input)] border-[0.5px] border-[var(--border-hairline)] rounded-md py-0.5 text-[var(--text-main)] outline-none tabular-nums"
                      />
                      <span>
                        {editRecurrence.frequency === 'daily' ? '天' : editRecurrence.frequency === 'weekly' ? '周' : editRecurrence.frequency === 'monthly' ? '月' : '年'}
                      </span>
                    </label>
                  )}

                  {editRecurrence.frequency === 'weekly' && (
                    <div className="inline-flex items-center gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map(wd => {
                        const labels = ['', '一', '二', '三', '四', '五', '六', '日'];
                        const selected = (editRecurrence.byWeekdays || []).includes(wd);
                        return (
                          <button
                            key={wd}
                            type="button"
                            onClick={() => {
                              const cur = editRecurrence.byWeekdays || [];
                              const next = selected ? cur.filter(d => d !== wd) : [...cur, wd].sort((a, b) => a - b);
                              if (next.length > 0) {
                                setEditRecurrence(prev => prev ? { ...prev, byWeekdays: next } : prev);
                              }
                            }}
                            className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[var(--accent-indigo)] text-white font-medium'
                                : 'bg-[var(--chip-bg)] text-[var(--text-sub)] hover:bg-[var(--chip-hover)]'
                            }`}
                          >
                            {labels[wd]}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {editRecurrence.frequency === 'monthly' && !editRecurrence.bySetPos && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const isLast = editRecurrence.byMonthDay === -1;
                          const nowDay = getWallClockParts(Date.now(), getLocalTzOffsetMinutes()).day;
                          setEditRecurrence(prev => prev ? { ...prev, byMonthDay: isLast ? nowDay : -1 } : prev);
                        }}
                        className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                          editRecurrence.byMonthDay === -1
                            ? 'bg-[var(--accent-indigo)]/15 text-[var(--accent-indigo)] font-medium'
                            : 'bg-[var(--chip-bg)] text-[var(--text-sub)]'
                        }`}
                      >
                        月末最后一天
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditRecurrence(prev => prev ? {
                        ...prev,
                        anchorMode: prev.anchorMode === 'completion' ? 'schedule' : 'completion'
                      } : prev);
                    }}
                    className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                      editRecurrence.anchorMode === 'completion'
                        ? 'bg-[var(--accent-amber)]/15 text-[var(--accent-amber)] font-medium'
                        : 'bg-[var(--chip-bg)] text-[var(--text-sub)]'
                    }`}
                    title="切换固定日程周期 vs 完成后顺延间隔"
                  >
                    {editRecurrence.anchorMode === 'completion' ? '完成后间隔' : '固定日程'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditRecurrence(prev => prev ? { ...prev, paused: !prev.paused } : prev);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] cursor-pointer"
                  >
                    {editRecurrence.paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                    <span>{editRecurrence.paused ? '恢复' : '暂停'}</span>
                  </button>

                  {task.recurrence && !task.recurrence.paused && !task.isRecurrenceHistory && onSkipRecurring && (
                    <button
                      type="button"
                      onClick={() => {
                        onSkipRecurring(task.id);
                        setIsEditing(false);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-cherry-subtle)] hover:opacity-90 text-[var(--accent-cherry)] cursor-pointer"
                      title="跳过本次循环并自动推进至下一期"
                    >
                      <SkipForward className="w-2.5 h-2.5" />
                      <span>跳过本次</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 补充内容 / 备注编辑区 */}
            <div className="mt-2 pt-2.5 border-t-[0.5px] border-[var(--border-hairline)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-sub)] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)]" />
                  <span>补充内容 / 备注</span>
                  {editNotes.length > 0 && (
                    <span className="text-[10px] px-1.5 py-[1px] rounded-full bg-[var(--chip-bg)] text-[var(--text-faint)] tabular-nums">
                      {editNotes.length}
                    </span>
                  )}
                </span>
                {!showNewNoteInput && (
                  <button
                    type="button"
                    onClick={() => setShowNewNoteInput(true)}
                    className="text-xs text-[var(--accent-amber)] hover:opacity-80 font-medium flex items-center gap-1 transition-opacity cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[1.65]" />
                    <span>添加补充</span>
                  </button>
                )}
              </div>

              {/* 已有补充内容列表 */}
              {editNotes.length > 0 && (
                <div className="space-y-1.5">
                  {editNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-1.5 bg-[var(--bg-input)] border-[0.5px] border-[var(--border-hairline)] rounded-[10px] p-1.5 group/note focus-within:border-[var(--accent-amber)]/40"
                    >
                      <span className="text-[10px] text-[var(--accent-amber)] tabular-nums select-none pt-0.5 shrink-0">
                        #{idx + 1}
                      </span>
                      <textarea
                        rows={1}
                        value={note}
                        onChange={(e) => handleUpdateNote(idx, e.target.value)}
                        placeholder="补充内容..."
                        className="flex-1 text-xs bg-transparent text-[var(--text-main)] outline-none resize-none leading-relaxed"
                        style={{ minHeight: '24px' }}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(idx)}
                        className="text-[var(--text-faint)] hover:text-[var(--accent-cherry)] p-1 rounded transition-colors shrink-0 opacity-60 group-hover/note:opacity-100 cursor-pointer"
                        title="删除此条补充"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[1.65]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 新增补充内容输入区 */}
              {showNewNoteInput ? (
                <div className="flex items-start gap-1.5 bg-[var(--bg-input)] border-[0.5px] border-[var(--accent-amber)]/40 rounded-[10px] p-2">
                  <textarea
                    rows={2}
                    autoFocus
                    value={newNoteInput}
                    onChange={(e) => setNewNoteInput(e.target.value)}
                    placeholder="输入补充内容或备注（按 Ctrl+Enter 或点击添加）..."
                    className="flex-1 text-xs bg-transparent text-[var(--text-main)] outline-none resize-none leading-relaxed"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        handleAddNewNote();
                      } else if (e.key === 'Escape') {
                        setShowNewNoteInput(false);
                      }
                    }}
                  />
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleAddNewNote}
                      disabled={!newNoteInput.trim()}
                      className="px-2.5 py-1 text-xs bg-[var(--accent-amber)] hover:opacity-90 disabled:opacity-40 text-white rounded-full font-medium transition-opacity cursor-pointer"
                    >
                      添加
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewNoteInput('');
                        setShowNewNoteInput(false);
                      }}
                      className="px-2.5 py-0.5 text-[11px] text-[var(--text-faint)] hover:text-[var(--text-main)] cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                </div>
              ) : editNotes.length === 0 ? (
                <div 
                  onClick={() => setShowNewNoteInput(true)}
                  className="text-xs text-[var(--text-faint)] hover:text-[var(--accent-amber)] border-[0.5px] border-dashed border-[var(--border-medium)] hover:border-[var(--accent-amber)]/40 rounded-[10px] py-2 px-3 text-center cursor-pointer transition-colors"
                >
                  + 点击添加第一条补充内容或备注
                </div>
              ) : null}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

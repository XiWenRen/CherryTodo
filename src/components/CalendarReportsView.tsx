import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Copy, 
  Download, 
  Check, 
  Sparkles, 
  X, 
  Tag as TagIcon,
  Plus,
  Bookmark,
  FileText,
  Repeat
} from 'lucide-react';
import { TaskItem, TaskCategory, AppTheme, CalendarViewMode, ReportType, CherrySubtask } from '../types';
import { DAY_MS, formatYmd, getLocalTzOffsetMinutes, resolveCompatibleDueTimestamp, wallClockToEpochMs } from '../shared/time/index.js';
import { ProjectedCalendarTask, projectRecurrenceOccurrencesInRange } from '../shared/recurrence/index.js';
import { CherryIcon } from './CherryIcon';
import { BACKDROP_VARIANTS, SHEET_VARIANTS, SPRING_SNAPPY } from '../design/motion';

interface CalendarReportsViewProps {
  tasks: TaskItem[];
  theme: AppTheme;
  onSelectCategory?: (category: TaskCategory) => void;
  onUpdateTask?: (updated: TaskItem) => void;
}

type CalendarItemState = 'completed' | 'missed' | 'skipped' | 'projected' | 'pending';

function getCalendarItemState(
  task: ProjectedCalendarTask,
  dateStr: string,
  todayStr: string
): CalendarItemState {
  if (task.completed) return 'completed';
  if (task.recurrenceStatus === 'skipped') return 'skipped';
  if (task.recurrenceStatus === 'missed') return 'missed';
  if (task.isProjectedRecurrence) return 'projected';
  if (dateStr < todayStr) return 'missed';
  return 'pending';
}

function parseYmdStartMs(ymd: string, tzOffset: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return Date.now();
  return wallClockToEpochMs(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10), 0, 0, 0, tzOffset);
}

interface TagPreset {
  id: string;
  name: string;
  tags: string[];
  includeUntagged: boolean;
}

const STORAGE_KEY_TAG_PRESETS = 'cherry_tag_presets_v1';

function toDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTaskDate(task: TaskItem): string {
  const tzOffset = getLocalTzOffsetMinutes();
  const resolvedMs = resolveCompatibleDueTimestamp(task, tzOffset);
  if (resolvedMs !== null) {
    return formatYmd(resolvedMs, tzOffset);
  }
  if (task.completed && task.completedAt) {
    return formatYmd(task.completedAt, tzOffset);
  }
  return formatYmd(task.createdAt, tzOffset);
}

function getMondayOfCurrentWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // 0 for Monday
  d.setDate(d.getDate() - day);
  return d;
}

const WEEKDAY_NAMES = ['一', '二', '三', '四', '五', '六', '日'];
const MONTH_NAMES = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

export const CalendarReportsView: React.FC<CalendarReportsViewProps> = ({
  tasks,
  theme: _theme,
  onSelectCategory: _onSelectCategory,
  onUpdateTask
}) => {
  // Main Sub-Tab: 'calendar' | 'heatmap' (Reports moved to modal inside calendar view)
  const [activeTab, setActiveTab] = useState<'calendar' | 'heatmap'>('calendar');
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);

  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => toDateStr(today), [today]);

  // ----------------------------------------------------------------------
  // Universal Tag Filtering & Tag Presets (Requirement 2)
  // ----------------------------------------------------------------------
  const allUniqueTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach(t => t.tags.forEach(tag => set.add(tag)));
    return Array.from(set);
  }, [tasks]);

  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [includeUntagged, setIncludeUntagged] = useState<boolean>(true);
  const [isTagFilterExpanded, setIsTagFilterExpanded] = useState<boolean>(false);
  const [isSavingPreset, setIsSavingPreset] = useState<boolean>(false);
  const [newPresetName, setNewPresetName] = useState<string>('');

  // Tag Presets from localStorage
  const [tagPresets, setTagPresets] = useState<TagPreset[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TAG_PRESETS);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse tag presets:', e);
    }
    return [
      { id: 'all', name: '全部', tags: [], includeUntagged: true }
    ];
  });

  // Sync selectedTags initially when allUniqueTags are loaded
  useEffect(() => {
    if (selectedTags.length === 0 && allUniqueTags.length > 0) {
      setSelectedTags(allUniqueTags);
    }
  }, [allUniqueTags]);

  // Close report modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isReportModalOpen) {
        setIsReportModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReportModalOpen]);

  const handleToggleTag = (tag: string) => {
    setSelectedTags(prev => {
      if (prev.includes(tag)) {
        return prev.filter(t => t !== tag);
      } else {
        return [...prev, tag];
      }
    });
  };

  const handleRemoveTag = (tag: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTags(prev => prev.filter(t => t !== tag));
  };

  const handleSelectAllTags = () => {
    setSelectedTags(allUniqueTags);
    setIncludeUntagged(true);
  };

  const handleApplyPreset = (preset: TagPreset) => {
    if (preset.id === 'all') {
      setSelectedTags(allUniqueTags);
      setIncludeUntagged(true);
    } else {
      setSelectedTags(preset.tags);
      setIncludeUntagged(preset.includeUntagged);
    }
  };

  const handleSaveCurrentAsPreset = () => {
    if (!newPresetName.trim()) return;
    const newPreset: TagPreset = {
      id: `preset-${Date.now()}`,
      name: newPresetName.trim(),
      tags: [...selectedTags],
      includeUntagged
    };
    const updated = [...tagPresets, newPreset];
    setTagPresets(updated);
    try {
      localStorage.setItem(STORAGE_KEY_TAG_PRESETS, JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save preset', e);
    }
    setNewPresetName('');
    setIsSavingPreset(false);
  };

  const handleDeletePreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = tagPresets.filter(p => p.id !== id);
    setTagPresets(updated);
    try {
      localStorage.setItem(STORAGE_KEY_TAG_PRESETS, JSON.stringify(updated));
    } catch (e) {
      console.warn(e);
    }
  };

  // Master Tag-Filtered Task Dataset for ALL 3 tabs
  const tagFilteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (t.tags.length === 0) {
        return includeUntagged;
      }
      return t.tags.some(tag => selectedTags.includes(tag));
    });
  }, [tasks, selectedTags, includeUntagged]);

  // Master Universal Filtered Task Dataset (Tag + Status) across ALL tabs
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'missed' | 'completed'>('all');

  const universalFilteredTasks = useMemo(() => {
    return tagFilteredTasks.filter(task => {
      if (statusFilter === 'pending') return !task.completed && !task.isRecurrenceHistory;
      if (statusFilter === 'missed') {
        const dStr = getTaskDate(task);
        return !task.completed && (task.recurrenceStatus === 'missed' || task.recurrenceStatus === 'skipped' || dStr < todayStr);
      }
      if (statusFilter === 'completed') return task.completed;
      return true;
    });
  }, [tagFilteredTasks, statusFilter, todayStr]);

  // Comprehensive Cherry Clock analytics across universalFilteredTasks
  const allCherryStats = useMemo(() => {
    let totalCherryCount = 0;
    let totalCherryMinutes = 0;
    const cherryByDate: Record<string, { count: number; minutes: number; items: { subtask: CherrySubtask; parentTask: TaskItem }[] }> = {};

    universalFilteredTasks.forEach(task => {
      if (task.cherrySubtasks && task.cherrySubtasks.length > 0) {
        task.cherrySubtasks.forEach(cs => {
          totalCherryCount++;
          const mins = cs.durationMinutes || 25;
          totalCherryMinutes += mins;

          const dateKey = toDateStr(new Date(cs.completedAt));
          if (!cherryByDate[dateKey]) {
            cherryByDate[dateKey] = { count: 0, minutes: 0, items: [] };
          }
          cherryByDate[dateKey].count++;
          cherryByDate[dateKey].minutes += mins;
          cherryByDate[dateKey].items.push({ subtask: cs, parentTask: task });
        });
      }
    });

    return { totalCherryCount, totalCherryMinutes, cherryByDate };
  }, [universalFilteredTasks]);

  // ----------------------------------------------------------------------
  // Calendar State & Calculations
  // ----------------------------------------------------------------------
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [calendarMode, setCalendarMode] = useState<CalendarViewMode>('month');
  const [selectedTask, setSelectedTask] = useState<ProjectedCalendarTask | null>(null);
  const [dayTasksModal, setDayTasksModal] = useState<{ date: string; tasks: ProjectedCalendarTask[] } | null>(null);

  const monthMatrix = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
    const totalDays = lastDay.getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean; isToday: boolean }[] = [];

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, dayNum);
      const str = toDateStr(prevDate);
      days.push({ dateStr: str, dayNum, isCurrentMonth: false, isToday: str === todayStr });
    }

    for (let i = 1; i <= totalDays; i++) {
      const curDate = new Date(year, month, i);
      const str = toDateStr(curDate);
      days.push({ dateStr: str, dayNum: i, isCurrentMonth: true, isToday: str === todayStr });
    }

    const targetLength = days.length > 35 ? 42 : 35;
    const remaining = targetLength - days.length;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      const str = toDateStr(nextDate);
      days.push({ dateStr: str, dayNum: i, isCurrentMonth: false, isToday: str === todayStr });
    }

    return days;
  }, [currentDate, todayStr]);

  const weekDays = useMemo(() => {
    const d = new Date(currentDate);
    const dayOfWeek = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dayOfWeek);
    const days: { dateStr: string; dayNum: number; isToday: boolean; weekdayName: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(d);
      cur.setDate(d.getDate() + i);
      const str = toDateStr(cur);
      days.push({
        dateStr: str,
        dayNum: cur.getDate(),
        isToday: str === todayStr,
        weekdayName: WEEKDAY_NAMES[i]
      });
    }
    return days;
  }, [currentDate, todayStr]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, ProjectedCalendarTask[]> = {};
    const tzOffset = getLocalTzOffsetMinutes();

    universalFilteredTasks.forEach(task => {
      const dateKey = getTaskDate(task);
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(task);
    });

    // Project future recurring schedules across the visible calendar range
    if (statusFilter === 'all' || statusFilter === 'pending') {
      let rangeStartMs = parseYmdStartMs(todayStr, tzOffset);
      let rangeEndMs = rangeStartMs + 30 * DAY_MS - 1;

      if (calendarMode === 'month' && monthMatrix.length > 0) {
        rangeStartMs = parseYmdStartMs(monthMatrix[0].dateStr, tzOffset);
        rangeEndMs = parseYmdStartMs(monthMatrix[monthMatrix.length - 1].dateStr, tzOffset) + DAY_MS - 1;
      } else if (calendarMode === 'week' && weekDays.length > 0) {
        rangeStartMs = parseYmdStartMs(weekDays[0].dateStr, tzOffset);
        rangeEndMs = parseYmdStartMs(weekDays[weekDays.length - 1].dateStr, tzOffset) + DAY_MS - 1;
      }

      const projected = projectRecurrenceOccurrencesInRange(tagFilteredTasks, rangeStartMs, rangeEndMs, tzOffset);
      for (const proj of projected) {
        const dateKey = getTaskDate(proj);
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(proj);
      }
    }

    const stateOrder: Record<CalendarItemState, number> = {
      pending: 0,
      projected: 1,
      missed: 2,
      skipped: 3,
      completed: 4
    };

    Object.keys(map).forEach(key => {
      map[key].sort((a, b) => {
        const sa = stateOrder[getCalendarItemState(a, key, todayStr)];
        const sb = stateOrder[getCalendarItemState(b, key, todayStr)];
        if (sa !== sb) return sa - sb;
        return (b.urgencyScore || 0) - (a.urgencyScore || 0);
      });
    });
    return map;
  }, [universalFilteredTasks, tagFilteredTasks, statusFilter, calendarMode, monthMatrix, weekDays, todayStr]);

  const handlePrev = () => {
    const next = new Date(currentDate);
    if (calendarMode === 'month') {
      next.setMonth(next.getMonth() - 1);
    } else {
      next.setDate(next.getDate() - 7);
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (calendarMode === 'month') {
      next.setMonth(next.getMonth() + 1);
    } else {
      next.setDate(next.getDate() + 7);
    }
    setCurrentDate(next);
  };

  // ----------------------------------------------------------------------
  // Heatmap State & Calculations (using universalFilteredTasks)
  // ----------------------------------------------------------------------
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState<string>(todayStr);

  const heatmapData = useMemo(() => {
    const weeksCount = 26;
    const end = new Date(today);
    const endDayOfWeek = (end.getDay() + 6) % 7;
    end.setDate(end.getDate() + (6 - endDayOfWeek));

    const start = new Date(end);
    start.setDate(start.getDate() - (weeksCount * 7 - 1));

    const dateCounts: Record<string, { completed: number; created: number }> = {};
    universalFilteredTasks.forEach(t => {
      if (t.completed && t.completedAt) {
        const dStr = toDateStr(new Date(t.completedAt));
        if (!dateCounts[dStr]) dateCounts[dStr] = { completed: 0, created: 0 };
        dateCounts[dStr].completed++;
      }
      const cStr = toDateStr(new Date(t.createdAt));
      if (!dateCounts[cStr]) dateCounts[cStr] = { completed: 0, created: 0 };
      dateCounts[cStr].created++;
    });

    const weeks: Array<Array<{
      dateStr: string;
      count: number;
      level: 0 | 1 | 2 | 3 | 4;
      isFuture: boolean;
      isToday: boolean;
    }>> = [];

    const cursor = new Date(start);
    let currentWeek: Array<any> = [];
    let totalCompleted = 0;
    let maxSingleDay = 0;

    while (cursor <= end) {
      const dStr = toDateStr(cursor);
      const isFuture = cursor > today;
      const isToday = dStr === todayStr;
      const entry = dateCounts[dStr] || { completed: 0, created: 0 };
      const metricCount = statusFilter === 'completed' ? entry.completed : statusFilter === 'pending' ? entry.created : (entry.completed + entry.created);

      if (!isFuture) {
        totalCompleted += entry.completed;
        if (metricCount > maxSingleDay) maxSingleDay = metricCount;
      }

      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (metricCount >= 5) level = 4;
      else if (metricCount >= 3) level = 3;
      else if (metricCount >= 2) level = 2;
      else if (metricCount >= 1) level = 1;

      currentWeek.push({
        dateStr: dStr,
        count: metricCount,
        level,
        isFuture,
        isToday
      });

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    if (currentWeek.length > 0) weeks.push(currentWeek);

    // Current streak
    let currentStreak = 0;
    const checkCursor = new Date(today);
    while (true) {
      const str = toDateStr(checkCursor);
      const done = (dateCounts[str]?.completed || 0) > 0;
      if (done) {
        currentStreak++;
        checkCursor.setDate(checkCursor.getDate() - 1);
      } else {
        if (str === todayStr) {
          checkCursor.setDate(checkCursor.getDate() - 1);
          continue;
        }
        break;
      }
    }

    return { weeks, totalCompleted, maxSingleDay, currentStreak };
  }, [universalFilteredTasks, statusFilter, today, todayStr]);

  const selectedHeatmapTasks = useMemo(() => {
    return universalFilteredTasks.filter(t => {
      const isDone = t.completed && t.completedAt && toDateStr(new Date(t.completedAt)) === selectedHeatmapDate;
      const isCreated = toDateStr(new Date(t.createdAt)) === selectedHeatmapDate;
      const isDue = getTaskDate(t) === selectedHeatmapDate;
      return isDone || isCreated || isDue;
    });
  }, [universalFilteredTasks, selectedHeatmapDate]);

  // ----------------------------------------------------------------------
  // Reports State & Arbitrary Range Selection (Requirement 1)
  // ----------------------------------------------------------------------
  const [reportType, setReportType] = useState<ReportType>('daily');
  const [reportDate, setReportDate] = useState<string>(todayStr);

  // Arbitrary Range for Weekly/Custom Report
  const [rangeStartDate, setRangeStartDate] = useState<string>(() => {
    const monday = getMondayOfCurrentWeek();
    return toDateStr(monday);
  });
  const [rangeEndDate, setRangeEndDate] = useState<string>(() => {
    const monday = getMondayOfCurrentWeek();
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return toDateStr(sunday);
  });

  const [isCopied, setIsCopied] = useState(false);
  const [aiPolishSummary, setAiPolishSummary] = useState<string | null>(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // Quick preset ranges
  const setRangeThisWeek = () => {
    const mon = getMondayOfCurrentWeek();
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    setRangeStartDate(toDateStr(mon));
    setRangeEndDate(toDateStr(sun));
  };

  const setRangeLastWeek = () => {
    const mon = getMondayOfCurrentWeek();
    mon.setDate(mon.getDate() - 7);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    setRangeStartDate(toDateStr(mon));
    setRangeEndDate(toDateStr(sun));
  };

  const setRangeLast7Days = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);
    setRangeStartDate(toDateStr(start));
    setRangeEndDate(toDateStr(end));
  };

  const reportData = useMemo(() => {
    if (reportType === 'daily') {
      const completedList = universalFilteredTasks.filter(t => t.completed && t.completedAt && toDateStr(new Date(t.completedAt)) === reportDate);
      const inProgressList = universalFilteredTasks.filter(t => !t.completed && (getTaskDate(t) === reportDate || t.category === '即刻完成'));
      const tomorrow = new Date(reportDate);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = toDateStr(tomorrow);
      const upcomingList = universalFilteredTasks.filter(t => !t.completed && (getTaskDate(t) === tomorrowStr || t.category === '近期完成')).slice(0, 4);

      return {
        title: `工作日报 · ${reportDate}`,
        period: reportDate,
        completedList,
        inProgressList,
        upcomingList
      };
    } else {
      const sDate = rangeStartDate || '2000-01-01';
      const eDate = rangeEndDate || '2099-12-31';

      const completedList = universalFilteredTasks.filter(t => {
        if (!t.completed || !t.completedAt) return false;
        const dStr = toDateStr(new Date(t.completedAt));
        return dStr >= sDate && dStr <= eDate;
      });

      const inProgressList = universalFilteredTasks.filter(t => !t.completed).slice(0, 6);
      const upcomingList = universalFilteredTasks.filter(t => !t.completed && t.category === '规划待办').slice(0, 5);

      return {
        title: `周期报告 · ${sDate} ~ ${eDate}`,
        period: `${sDate} ~ ${eDate}`,
        completedList,
        inProgressList,
        upcomingList
      };
    }
  }, [reportType, reportDate, rangeStartDate, rangeEndDate, universalFilteredTasks]);

  const markdownContent = useMemo(() => {
    let md = `# ${reportData.title} (${reportData.period})\n\n`;
    if (aiPolishSummary) {
      md += `> ${aiPolishSummary}\n\n`;
    }
    md += `## 已完成 (${reportData.completedList.length})\n`;
    if (reportData.completedList.length === 0) {
      md += `- 无\n`;
    } else {
      reportData.completedList.forEach(t => {
        md += `- [x] ${t.title}\n`;
      });
    }

    md += `\n## 进行中 (${reportData.inProgressList.length})\n`;
    if (reportData.inProgressList.length === 0) {
      md += `- 无\n`;
    } else {
      reportData.inProgressList.forEach(t => {
        md += `- [ ] ${t.title}\n`;
      });
    }

    md += `\n## 规划 (${reportData.upcomingList.length})\n`;
    if (reportData.upcomingList.length === 0) {
      md += `- 无\n`;
    } else {
      reportData.upcomingList.forEach(t => {
        md += `- ${t.title}\n`;
      });
    }
    return md;
  }, [reportData, aiPolishSummary]);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(markdownContent);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 1500);
    } catch (e) {
      console.error(e);
    }
  };

  const handleExportMarkdown = () => {
    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${reportType === 'daily' ? '日报_' + reportDate : '周报_' + rangeStartDate + '_' + rangeEndDate}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleGenerateAiSummary = () => {
    setIsGeneratingAi(true);
    setTimeout(() => {
      const topTasks = reportData.completedList.slice(0, 3).map(t => t.title).join('、');
      if (topTasks) {
        setAiPolishSummary(`聚焦推进 ${topTasks}，完成 ${reportData.completedList.length} 项关键交付，整体按排期推进。`);
      } else {
        setAiPolishSummary(`主要推进需求梳理与规划，跟进待办 ${reportData.inProgressList.length} 项，节奏平稳。`);
      }
      setIsGeneratingAi(false);
    }, 400);
  };

  return (
    <div className="w-full space-y-2 select-none">
      {/* 1. Top Sub-Tab Switcher & Universal Status Filter */}
      <div className="flex items-center justify-between gap-2 border-b-[0.5px] border-[var(--border-hairline)] pb-2.5">
        <div className="p-[3px] rounded-[12px] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] flex items-center relative">
          {(['calendar', 'heatmap'] as const).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`relative px-3 py-1 rounded-[9px] text-[12px] leading-[16px] tracking-[-0.01em] whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[var(--text-main)] font-semibold'
                    : 'text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="trajectory-segment-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[9px] bg-[var(--bg-card)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]"
                  />
                )}
                <span className="relative z-10">{tab === 'calendar' ? '日历日程' : '专注热力'}</span>
              </button>
            );
          })}
        </div>

        {/* Universal Status Filter (shared across Calendar, Heatmap, Reports) */}
        <div className="flex items-center gap-0.5 bg-[var(--chip-bg)] p-[3px] rounded-[10px] border-[0.5px] border-[var(--border-hairline)]">
          {(['all', 'pending', 'missed', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2 py-0.5 rounded-[7px] text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[var(--bg-card)] text-[var(--text-main)] font-medium shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]'
                  : 'text-[var(--text-faint)] hover:text-[var(--text-sub)]'
              }`}
            >
              {st === 'all' ? '全部' : st === 'pending' ? '待办' : st === 'missed' ? '未办' : '已办'}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Universal Tag Filter & Presets Bar */}
      <div className="p-2 rounded-[14px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] space-y-1.5">
        <div className="flex items-center justify-between gap-1 text-[11px]">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 pr-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setIsTagFilterExpanded(prev => !prev)}
              className="flex items-center gap-1 text-[var(--text-main)] font-medium shrink-0 hover:opacity-80 cursor-pointer tabular-nums"
              title="展开/收起标签筛选"
            >
              <TagIcon className="w-3 h-3 text-[var(--accent-indigo)]" strokeWidth={1.65} />
              <span>标签 ({selectedTags.length}/{allUniqueTags.length})</span>
            </button>

            {/* Tag Preset Chips */}
            <div className="flex items-center gap-1 shrink-0 ml-1">
              {tagPresets.map(preset => (
                <div
                  key={preset.id}
                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-[10px]"
                >
                  <button
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="hover:text-[var(--accent-indigo)] transition-colors cursor-pointer"
                  >
                    {preset.name}
                  </button>
                  {preset.id !== 'all' && (
                    <button
                      type="button"
                      onClick={(e) => handleDeletePreset(preset.id, e)}
                      className="text-[var(--text-faint)] hover:text-[var(--accent-cherry)] ml-0.5 cursor-pointer flex items-center"
                      aria-label="删除预设"
                    >
                      <X className="w-2.5 h-2.5" strokeWidth={1.65} />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setIsSavingPreset(true)}
                className="px-1.5 py-0.5 rounded-md bg-[var(--chip-bg)] text-[10px] text-[var(--accent-indigo)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-0.5 cursor-pointer"
                title="将当前选中的标签保存为组合"
              >
                <Plus className="w-2.5 h-2.5" strokeWidth={1.65} />
                <span>存组合</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleSelectAllTags}
              className="text-[10px] text-[var(--accent-sky)] hover:underline shrink-0 cursor-pointer"
            >
              全选
            </button>
          </div>
        </div>

        {/* Inline Save Preset Input */}
        {isSavingPreset && (
          <div className="flex items-center gap-1.5 pt-1.5 border-t-[0.5px] border-[var(--border-hairline)] text-xs">
            <Bookmark className="w-3 h-3 text-[var(--accent-indigo)] shrink-0" strokeWidth={1.65} />
            <input
              type="text"
              placeholder="输入组合名称（如：工作项目）"
              value={newPresetName}
              onChange={e => setNewPresetName(e.target.value)}
              className="flex-1 bg-[var(--bg-input)] px-2 py-1 rounded-lg text-xs text-[var(--text-main)] outline-none border-[0.5px] border-[var(--border-hairline)]"
              autoFocus
            />
            <button
              type="button"
              onClick={handleSaveCurrentAsPreset}
              className="px-2.5 py-1 rounded-lg bg-[var(--accent-indigo)] text-white text-[11px] whitespace-nowrap cursor-pointer"
            >
              保存
            </button>
            <button
              type="button"
              onClick={() => setIsSavingPreset(false)}
              className="text-[11px] text-[var(--text-faint)] hover:text-[var(--text-main)] px-1 cursor-pointer"
            >
              取消
            </button>
          </div>
        )}

        {/* Scrollable / Multi-line Tag Chips */}
        <div className={`flex flex-wrap gap-1 ${isTagFilterExpanded ? '' : 'max-h-12 overflow-y-auto'}`}>
          {allUniqueTags.map(tag => {
            const isSelected = selectedTags.includes(tag);
            return (
              <span
                key={tag}
                onClick={() => handleToggleTag(tag)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] cursor-pointer transition-colors border-[0.5px] ${
                  isSelected
                    ? 'bg-indigo-500/12 text-[var(--accent-indigo)] border-indigo-500/25'
                    : 'bg-[var(--chip-bg)] text-[var(--text-faint)] border-transparent opacity-60'
                }`}
              >
                <span>#{tag}</span>
                {isSelected && (
                  <button
                    type="button"
                    onClick={(e) => handleRemoveTag(tag, e)}
                    className="hover:text-[var(--accent-cherry)] ml-0.5 flex items-center cursor-pointer"
                    title="移除该标签"
                  >
                    <X className="w-2.5 h-2.5" strokeWidth={1.65} />
                  </button>
                )}
              </span>
            );
          })}

          {/* Include Untagged Toggle Chip */}
          <span
            onClick={() => setIncludeUntagged(prev => !prev)}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] cursor-pointer transition-colors border-[0.5px] ${
              includeUntagged
                ? 'bg-[var(--chip-hover)] text-[var(--text-sub)] border-[var(--border-hairline)]'
                : 'bg-[var(--chip-bg)] text-[var(--text-faint)] border-transparent opacity-60'
            }`}
          >
            <span>无标签事项</span>
            {includeUntagged ? (
              <Check className="w-2.5 h-2.5" strokeWidth={1.65} />
            ) : (
              <X className="w-2.5 h-2.5" strokeWidth={1.65} />
            )}
          </span>
        </div>
      </div>

      {/* 3. Visual Transition Divider */}
      <div className="relative py-2 flex items-center justify-center">
        <div className="w-full border-t-[0.5px] border-[var(--border-hairline)]" />
        <div className="absolute px-3 py-0.5 rounded-full text-[10px] font-medium tracking-wider text-[var(--text-sub)] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] flex items-center gap-1.5 tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-indigo)]" />
          <span>{activeTab === 'calendar' ? '日历视图' : '活跃热度'}</span>
          <span className="text-[9px] text-[var(--text-faint)]">
            ({statusFilter === 'all' ? '全部' : statusFilter === 'pending' ? '待办' : statusFilter === 'missed' ? '未办' : '已办'} · {universalFilteredTasks.length}项)
          </span>
        </div>
      </div>

      {/* ====================================================================== */}
      {/* Tab 1: Calendar View                                                   */}
      {/* ====================================================================== */}
      {activeTab === 'calendar' && (
        <div className="space-y-2">
          {/* Calendar Navigation Bar */}
          <div className="flex items-center justify-between gap-1 py-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentDate(new Date())}
                className="px-2.5 py-1 rounded-lg text-xs bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] whitespace-nowrap cursor-pointer"
              >
                今天
              </button>
              <button
                type="button"
                onClick={handlePrev}
                className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-[var(--chip-hover)] text-[var(--text-sub)] cursor-pointer"
                title="上一期"
              >
                <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.65} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-[var(--chip-hover)] text-[var(--text-sub)] cursor-pointer"
                title="下一期"
              >
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.65} />
              </button>

              <span className="text-xs font-semibold text-[var(--text-main)] ml-0.5 whitespace-nowrap tabular-nums">
                {currentDate.getFullYear()}年 {MONTH_NAMES[currentDate.getMonth()]}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Report Modal Trigger Button */}
              <button
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="h-6 px-2.5 rounded-lg bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-1.5 text-[11px] font-medium transition-all cursor-pointer active:scale-95"
                title="打开任务效能与工作报告弹窗"
              >
                <FileText className="w-3 h-3 text-[var(--accent-sky)]" strokeWidth={1.65} />
                <span>生成报告</span>
              </button>

              {/* Mode: 月 / 周 / 日程 */}
              <div className="flex items-center bg-[var(--chip-bg)] p-[2px] rounded-lg border-[0.5px] border-[var(--border-hairline)]">
                {(['month', 'week', 'agenda'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCalendarMode(m)}
                    className={`px-2 py-0.5 rounded-[6px] text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                      calendarMode === m
                        ? 'bg-[var(--bg-card)] text-[var(--text-main)] font-medium shadow-[var(--shadow-card)]'
                        : 'text-[var(--text-faint)] hover:text-[var(--text-sub)]'
                    }`}
                  >
                    {m === 'month' ? '月' : m === 'week' ? '周' : '日程'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3-State Legend (Pure Border & Fill Swatches, no prefix icons) */}
          <div className="flex items-center justify-end gap-3 px-1 text-[10px] text-[var(--text-faint)] select-none">
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-2 rounded-[3px] bg-[var(--accent-emerald)]/15 border border-[var(--accent-emerald)]/35" />
              <span>已办</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-2 rounded-[3px] bg-[var(--accent-cherry-subtle)] border border-[var(--accent-cherry)]/35" />
              <span>未办</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-2 rounded-[3px] bg-[var(--accent-indigo)]/12 border border-[var(--accent-indigo)]/30" />
              <span>待办</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-2 rounded-[3px] bg-[var(--accent-sky)]/[0.08] border border-dashed border-[var(--accent-sky)]/55" />
              <span>循环计划</span>
            </span>
          </div>

          {/* Month Matrix */}
          {calendarMode === 'month' && (
            <div className="rounded-[14px] border-[0.5px] border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
              {/* Weekday Header */}
              <div className="grid grid-cols-7 border-b-[0.5px] border-[var(--border-hairline)] bg-[var(--chip-bg)] text-center text-[10px] font-medium text-[var(--text-sub)] py-1.5">
                {WEEKDAY_NAMES.map(w => (
                  <div key={w}>{w}</div>
                ))}
              </div>

              {/* 7 Columns Matrix */}
              <div className="grid grid-cols-7 divide-x-[0.5px] divide-y-[0.5px] divide-[var(--border-hairline)]">
                {monthMatrix.map(day => {
                  const dayTasks = tasksByDate[day.dateStr] || [];
                  const topTasks = dayTasks.slice(0, 2);
                  const moreCount = dayTasks.length - 2;
                  const hasCherry = Boolean(allCherryStats.cherryByDate[day.dateStr]);
                  const hasCompleted = dayTasks.some(t => getCalendarItemState(t, day.dateStr, todayStr) === 'completed');
                  const hasMissed = dayTasks.some(t => {
                    const st = getCalendarItemState(t, day.dateStr, todayStr);
                    return st === 'missed' || st === 'skipped';
                  });
                  const hasPending = dayTasks.some(t => {
                    const st = getCalendarItemState(t, day.dateStr, todayStr);
                    return st === 'pending' || st === 'projected';
                  });

                  return (
                    <div
                      key={day.dateStr}
                      className={`h-[72px] sm:h-[82px] p-1 flex flex-col justify-between overflow-hidden transition-colors ${
                        day.isCurrentMonth ? 'bg-transparent' : 'opacity-40'
                      } ${day.isToday ? 'bg-indigo-500/[0.06]' : ''}`}
                    >
                      {/* Date Header */}
                      <div className="flex items-center justify-between leading-none">
                        <span
                          className={`text-[10px] tabular-nums leading-none w-[20px] h-[20px] flex items-center justify-center rounded-full ${
                            day.isToday
                              ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                              : day.isCurrentMonth
                              ? 'text-[var(--text-main)] font-medium'
                              : 'text-[var(--text-faint)]'
                          }`}
                        >
                          {day.dayNum}
                        </span>

                        {/* 4px Semantic Dot Indicators */}
                        <div className="flex items-center gap-[3px]">
                          {hasCherry && (
                            <span
                              className="w-1 h-1 rounded-full bg-[var(--accent-cherry)]"
                              title={`本日达成 ${allCherryStats.cherryByDate[day.dateStr].count} 次樱桃专注`}
                            />
                          )}
                          {hasCompleted && (
                            <span className="w-1 h-1 rounded-full bg-[var(--accent-emerald)]" title="有已办事项" />
                          )}
                          {hasMissed && (
                            <span className="w-1 h-1 rounded-full bg-[var(--accent-cherry)]" title="有未办/跳过事项" />
                          )}
                          {hasPending && (
                            <span className="w-1 h-1 rounded-full bg-[var(--accent-indigo)]" title="有待办/循环计划" />
                          )}
                        </div>
                      </div>

                      {/* Task Pills */}
                      <div className="space-y-0.5 overflow-hidden flex-1 mt-0.5">
                        {topTasks.map(t => {
                          const itemState = getCalendarItemState(t, day.dateStr, todayStr);
                          const pillCls =
                            itemState === 'completed'
                              ? 'line-through opacity-60 bg-[var(--accent-emerald)]/12 border-[var(--accent-emerald)]/30 text-[var(--text-faint)]'
                              : itemState === 'missed' || itemState === 'skipped'
                                ? 'bg-[var(--accent-cherry-subtle)]/80 border-[var(--accent-cherry)]/35 text-[var(--accent-cherry)]'
                                : itemState === 'projected'
                                  ? 'border-dashed border-[var(--accent-sky)]/55 bg-[var(--accent-sky)]/[0.08] text-[var(--text-main)] hover:bg-[var(--accent-sky)]/14'
                                  : 'bg-[var(--accent-indigo)]/10 border-[var(--accent-indigo)]/30 text-[var(--text-main)] hover:bg-[var(--accent-indigo)]/16';

                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSelectedTask(t)}
                              className={`w-full text-left h-[18px] px-1.5 rounded-[5px] flex items-center gap-1 text-[10px] truncate border-[0.5px] cursor-pointer transition-colors ${pillCls}`}
                            >
                              {t.cherrySubtasks && t.cherrySubtasks.length > 0 && (
                                <CherryIcon size={10} className="text-[var(--accent-cherry)] shrink-0" />
                              )}
                              <span className="truncate whitespace-nowrap">{t.title}</span>
                            </button>
                          );
                        })}

                        {moreCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setDayTasksModal({ date: day.dateStr, tasks: dayTasks })}
                            className="text-[9px] tabular-nums text-[var(--accent-indigo)] hover:underline leading-none pl-0.5 cursor-pointer"
                          >
                            +{moreCount}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Week Mode */}
          {calendarMode === 'week' && (
            <div className="rounded-[14px] border-[0.5px] border-[var(--border-hairline)] overflow-hidden bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
              <div className="grid grid-cols-7 divide-x-[0.5px] divide-[var(--border-hairline)]">
                {weekDays.map(col => {
                  const dayTasks = tasksByDate[col.dateStr] || [];
                  return (
                    <div
                      key={col.dateStr}
                      className={`min-h-[260px] max-h-[360px] flex flex-col ${
                        col.isToday ? 'bg-indigo-500/[0.04]' : 'bg-transparent'
                      }`}
                    >
                      <div className="p-1.5 border-b-[0.5px] border-[var(--border-hairline)] text-center bg-[var(--chip-bg)] flex flex-col items-center gap-0.5">
                        <div className="text-[10px] text-[var(--text-sub)]">{col.weekdayName}</div>
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs tabular-nums font-semibold ${
                            col.isToday
                              ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                              : 'text-[var(--text-main)]'
                          }`}
                        >
                          {col.dayNum}
                        </div>
                        {allCherryStats.cherryByDate[col.dateStr] && (
                          <div className="text-[9px] text-[var(--accent-cherry)] tabular-nums flex items-center justify-center gap-0.5 mt-0.5">
                            <CherryIcon size={10} />
                            <span>{allCherryStats.cherryByDate[col.dateStr].count}</span>
                          </div>
                        )}
                      </div>
                      <div className="p-1 space-y-1 overflow-y-auto flex-1">
                        {dayTasks.map(t => {
                          const itemState = getCalendarItemState(t, col.dateStr, todayStr);
                          const cardCls =
                            itemState === 'completed'
                              ? 'bg-[var(--accent-emerald)]/12 border-[var(--accent-emerald)]/30'
                              : itemState === 'missed' || itemState === 'skipped'
                                ? 'bg-[var(--accent-cherry-subtle)]/80 border-[var(--accent-cherry)]/35'
                                : itemState === 'projected'
                                  ? 'border-dashed border-[var(--accent-sky)]/55 bg-[var(--accent-sky)]/[0.08]'
                                  : 'bg-[var(--accent-indigo)]/10 border-[var(--accent-indigo)]/30 hover:bg-[var(--accent-indigo)]/16';
                          return (
                            <div
                              key={t.id}
                              onClick={() => setSelectedTask(t)}
                              className={`p-1 rounded-md border-[0.5px] text-[10px] truncate cursor-pointer transition-colors ${cardCls}`}
                            >
                              <div className="flex items-center gap-1">
                                {t.cherrySubtasks && t.cherrySubtasks.length > 0 && (
                                  <CherryIcon size={10} className="text-[var(--accent-cherry)] shrink-0" />
                                )}
                                <span
                                  className={`truncate ${
                                    itemState === 'completed'
                                      ? 'line-through text-[var(--text-faint)]'
                                      : itemState === 'missed' || itemState === 'skipped'
                                        ? 'text-[var(--accent-cherry)]'
                                        : 'text-[var(--text-main)]'
                                  }`}
                                >
                                  {t.title}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Agenda Mode */}
          {calendarMode === 'agenda' && (
            <div className="rounded-[14px] border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] p-2.5 space-y-2 max-h-[380px] overflow-y-auto">
              {Object.keys(tasksByDate).length === 0 ? (
                <div className="text-center py-6 text-xs text-[var(--text-faint)]">暂无事项</div>
              ) : (
                Object.keys(tasksByDate).sort().map(dStr => {
                  const dayTasks = tasksByDate[dStr];
                  return (
                    <div key={dStr} className="space-y-1">
                      <div className="text-[11px] tabular-nums font-semibold text-[var(--text-sub)]">
                        {dStr} ({dayTasks.length})
                      </div>
                      <div className="space-y-1">
                        {dayTasks.map(t => {
                          const itemState = getCalendarItemState(t, dStr, todayStr);
                          const stateLabel =
                            itemState === 'completed'
                              ? '已办'
                              : itemState === 'missed'
                                ? '未办'
                                : itemState === 'skipped'
                                  ? '已跳过'
                                  : itemState === 'projected'
                                    ? '循环计划'
                                    : '待办';
                          const badgeCls =
                            itemState === 'completed'
                              ? 'bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]'
                              : itemState === 'missed' || itemState === 'skipped'
                                ? 'bg-[var(--accent-cherry-subtle)] text-[var(--accent-cherry)]'
                                : itemState === 'projected'
                                  ? 'bg-[var(--accent-sky)]/12 text-[var(--accent-sky)]'
                                  : 'bg-[var(--accent-indigo)]/12 text-[var(--accent-indigo)]';
                          const agendaCls =
                            itemState === 'completed'
                              ? 'bg-[var(--accent-emerald)]/12 border-[var(--accent-emerald)]/30'
                              : itemState === 'missed' || itemState === 'skipped'
                                ? 'bg-[var(--accent-cherry-subtle)]/80 border-[var(--accent-cherry)]/35'
                                : itemState === 'projected'
                                  ? 'border-dashed border-[var(--accent-sky)]/55 bg-[var(--accent-sky)]/[0.08] hover:bg-[var(--accent-sky)]/14'
                                  : 'bg-[var(--accent-indigo)]/10 border-[var(--accent-indigo)]/30 hover:bg-[var(--accent-indigo)]/16';
                          return (
                            <div
                              key={t.id}
                              onClick={() => setSelectedTask(t)}
                              className={`p-1.5 rounded-lg border-[0.5px] text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${agendaCls}`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`truncate ${
                                    itemState === 'completed'
                                      ? 'line-through text-[var(--text-faint)]'
                                      : itemState === 'missed' || itemState === 'skipped'
                                        ? 'text-[var(--accent-cherry)]'
                                        : 'text-[var(--text-main)]'
                                  }`}
                                >
                                  {t.title}
                                </span>
                              </div>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${badgeCls}`}>
                                {stateLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================== */}
      {/* Tab 2: Activity Heatmap                                                */}
      {/* ====================================================================== */}
      {activeTab === 'heatmap' && (
        <div className="space-y-2.5">
          {/* Minimal 4-Pill Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <div className="px-2.5 py-2 rounded-[12px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] text-xs flex items-center justify-between">
              <span className="text-[var(--text-faint)]">已完成</span>
              <span className="tabular-nums font-semibold text-[var(--text-main)]">{heatmapData.totalCompleted}</span>
            </div>
            <div className="px-2.5 py-2 rounded-[12px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] text-xs flex items-center justify-between">
              <span className="text-[var(--text-faint)]">连续打卡</span>
              <span className="tabular-nums font-semibold text-[var(--accent-amber)]">{heatmapData.currentStreak}天</span>
            </div>
            <div className="px-2.5 py-2 rounded-[12px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] text-xs flex items-center justify-between">
              <span className="text-[var(--text-faint)]">单日最高</span>
              <span className="tabular-nums font-semibold text-[var(--text-main)]">{heatmapData.maxSingleDay}项</span>
            </div>
            <div className="px-2.5 py-2 rounded-[12px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] text-xs flex items-center justify-between">
              <span className="text-[var(--text-faint)]">当前范围</span>
              <span className="tabular-nums font-semibold text-[var(--text-main)]">{universalFilteredTasks.length}项</span>
            </div>
            {/* Cherry Clock Global Stats Pill */}
            <div className="px-3 py-2 rounded-[12px] bg-[var(--accent-cherry-subtle)] border-[0.5px] border-[var(--accent-cherry)]/20 text-xs flex items-center justify-between col-span-2 sm:col-span-4">
              <div className="flex items-center gap-1.5 text-[var(--accent-cherry)] font-medium">
                <CherryIcon size={14} />
                <span>樱桃专注达成</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="font-semibold text-[var(--accent-cherry)]">{allCherryStats.totalCherryCount} 颗</span>
                <span className="text-[10px] text-[var(--text-faint)]">({allCherryStats.totalCherryMinutes} 分钟专注)</span>
              </div>
            </div>
          </div>

          {/* Heatmap Grid (5-level stepped emerald opacity + 0.5px hairline) */}
          <div className="p-3 rounded-[14px] border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] overflow-x-auto">
            <div className="inline-flex gap-1">
              <div className="flex flex-col justify-between pr-1.5 text-[9px] text-[var(--text-faint)] tabular-nums">
                <span>一</span>
                <span>三</span>
                <span>五</span>
                <span>日</span>
              </div>
              {heatmapData.weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1">
                  {week.map(day => (
                    <button
                      key={day.dateStr}
                      type="button"
                      onClick={() => setSelectedHeatmapDate(day.dateStr)}
                      className={`w-3 h-3 rounded-[4px] border-[0.5px] border-[var(--border-hairline)] transition-transform cursor-pointer ${
                        day.isFuture
                          ? 'opacity-20 bg-transparent border-dashed pointer-events-none'
                          : day.dateStr === selectedHeatmapDate
                          ? 'ring-1.5 ring-[var(--accent-indigo)] scale-115 z-10'
                          : 'hover:scale-120'
                      } ${
                        day.level === 0
                          ? 'bg-[var(--chip-bg)]'
                          : day.level === 1
                          ? 'bg-emerald-500/25'
                          : day.level === 2
                          ? 'bg-emerald-500/45'
                          : day.level === 3
                          ? 'bg-emerald-500/70'
                          : 'bg-[var(--accent-emerald)]'
                      }`}
                      title={`${day.dateStr}: ${day.count}项`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Selected Date List */}
          <div className="p-3 rounded-[14px] border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] space-y-2">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-[var(--text-main)] font-semibold">{selectedHeatmapDate}</span>
              <span className="text-[var(--text-faint)]">{selectedHeatmapTasks.length} 任务</span>
            </div>

            {/* Cherry Clock subtasks completed on this date */}
            {allCherryStats.cherryByDate[selectedHeatmapDate] && (
              <div className="p-2 rounded-[10px] bg-[var(--accent-cherry-subtle)] border-[0.5px] border-[var(--accent-cherry)]/20 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[var(--accent-cherry)] font-semibold">
                  <span className="flex items-center gap-1.5">
                    <CherryIcon size={13} />
                    <span className="tabular-nums">本日收获 {allCherryStats.cherryByDate[selectedHeatmapDate].count} 颗樱桃</span>
                  </span>
                  <span className="text-[10px] tabular-nums text-[var(--text-faint)]">
                    共 {allCherryStats.cherryByDate[selectedHeatmapDate].minutes} 分钟
                  </span>
                </div>
                <div className="space-y-1">
                  {allCherryStats.cherryByDate[selectedHeatmapDate].items.map((item, idx) => (
                    <div
                      key={item.subtask.id || idx}
                      onClick={() => setSelectedTask(item.parentTask)}
                      className="flex items-center justify-between text-[11px] bg-[var(--bg-card)]/60 hover:bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] rounded-lg px-2 py-1 cursor-pointer transition-colors"
                      title={`点击查看父任务: ${item.parentTask.title}`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <CherryIcon size={11} className="text-[var(--accent-cherry)] shrink-0" />
                        <span className="font-medium text-[var(--text-main)] truncate">
                          {item.subtask.title || `专注完成 (${item.subtask.durationMinutes}m)`}
                        </span>
                        <span className="text-[10px] text-[var(--text-faint)] truncate">
                          · {item.parentTask.title}
                        </span>
                      </div>
                      <span className="text-[10px] text-[var(--text-faint)] tabular-nums shrink-0 ml-1">
                        {new Date(item.subtask.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedHeatmapTasks.length === 0 ? (
              <div className="text-center py-2 text-[11px] text-[var(--text-faint)]">无普通任务记录</div>
            ) : (
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {selectedHeatmapTasks.map(t => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTask(t)}
                    className="p-1.5 rounded-lg bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-xs flex items-center justify-between cursor-pointer hover:bg-[var(--chip-hover)]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {t.cherrySubtasks && t.cherrySubtasks.length > 0 && (
                        <CherryIcon size={11} className="text-[var(--accent-cherry)] shrink-0" />
                      )}
                      <span className={`truncate ${t.completed ? 'line-through text-[var(--text-faint)]' : 'text-[var(--text-main)]'}`}>
                        {t.title}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* Report Modal Dialog (Unified iOS Sheet Chrome)                         */}
      {/* ====================================================================== */}
      <AnimatePresence>
        {isReportModalOpen && (
          <motion.div
            variants={BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setIsReportModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-md"
          >
            <motion.div
              variants={SHEET_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={e => e.stopPropagation()}
              className="ios-glass w-full max-w-xl max-h-[85vh] flex flex-col rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] overflow-hidden text-left"
            >
              {/* Modal Header */}
              <div className="h-[52px] px-5 border-b-[0.5px] border-[var(--border-hairline)] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-sky-500/12 border-[0.5px] border-sky-500/25 text-[var(--accent-sky)] flex items-center justify-center">
                    <FileText className="w-3.5 h-3.5" strokeWidth={1.65} />
                  </span>
                  <div>
                    <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                      任务效能与工作报告
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] flex items-center justify-center text-[var(--text-sub)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                  title="关闭"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.65} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {/* Toolbar */}
                <div className="p-2.5 rounded-[14px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] space-y-2">
                  {/* Row 1: Mode Switcher & Actions */}
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-0.5 bg-[var(--chip-bg)] p-[3px] rounded-lg border-[0.5px] border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() => setReportType('daily')}
                        className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors cursor-pointer ${
                          reportType === 'daily'
                            ? 'bg-[var(--bg-card)] text-[var(--text-main)] font-semibold shadow-[var(--shadow-card)]'
                            : 'text-[var(--text-faint)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        日报
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportType('weekly')}
                        className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors cursor-pointer ${
                          reportType === 'weekly'
                            ? 'bg-[var(--bg-card)] text-[var(--text-main)] font-semibold shadow-[var(--shadow-card)]'
                            : 'text-[var(--text-faint)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        周期报表
                      </button>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleGenerateAiSummary}
                        disabled={isGeneratingAi}
                        className="px-2.5 py-1 rounded-lg text-xs bg-indigo-500/12 text-[var(--accent-indigo)] hover:bg-indigo-500/20 border-[0.5px] border-indigo-500/25 whitespace-nowrap flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" strokeWidth={1.65} />
                        <span>{isGeneratingAi ? '...' : 'AI总结'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyReport}
                        className="px-2.5 py-1 rounded-lg text-xs bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        {isCopied ? (
                          <Check className="w-3 h-3 text-[var(--accent-emerald)]" strokeWidth={1.65} />
                        ) : (
                          <Copy className="w-3 h-3" strokeWidth={1.65} />
                        )}
                        <span>{isCopied ? '已复制' : '复制'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportMarkdown}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-sub)] hover:text-[var(--text-main)] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)] cursor-pointer"
                        title="导出 .md"
                      >
                        <Download className="w-3.5 h-3.5" strokeWidth={1.65} />
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Date Selector */}
                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t-[0.5px] border-[var(--border-hairline)] text-xs">
                    {reportType === 'daily' ? (
                      <>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setReportDate(todayStr)}
                            className={`px-2 py-0.5 rounded-md text-[11px] whitespace-nowrap cursor-pointer border-[0.5px] border-[var(--border-hairline)] ${
                              reportDate === todayStr
                                ? 'bg-[var(--chip-hover)] text-[var(--text-main)] font-semibold'
                                : 'text-[var(--text-sub)] hover:text-[var(--text-main)]'
                            }`}
                          >
                            今天
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const y = new Date();
                              y.setDate(y.getDate() - 1);
                              setReportDate(toDateStr(y));
                            }}
                            className="px-2 py-0.5 rounded-md text-[11px] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] whitespace-nowrap cursor-pointer"
                          >
                            昨天
                          </button>
                        </div>
                        <input
                          aria-label="选择日报日期"
                          type="date"
                          value={reportDate}
                          onChange={e => setReportDate(e.target.value)}
                          className="h-6 px-1.5 text-xs tabular-nums rounded-md bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-[var(--text-main)] outline-none"
                        />
                      </>
                    ) : (
                      <div className="w-full flex items-center justify-between gap-1 flex-wrap">
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={setRangeThisWeek}
                            className="px-1.5 py-0.5 rounded-md text-[11px] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] whitespace-nowrap cursor-pointer"
                          >
                            本周
                          </button>
                          <button
                            type="button"
                            onClick={setRangeLastWeek}
                            className="px-1.5 py-0.5 rounded-md text-[11px] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] whitespace-nowrap cursor-pointer"
                          >
                            上周
                          </button>
                          <button
                            type="button"
                            onClick={setRangeLast7Days}
                            className="px-1.5 py-0.5 rounded-md text-[11px] text-[var(--text-sub)] hover:text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] whitespace-nowrap cursor-pointer"
                          >
                            近7天
                          </button>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            aria-label="选择起始日期"
                            type="date"
                            value={rangeStartDate}
                            onChange={e => setRangeStartDate(e.target.value)}
                            className="h-6 px-1 text-[11px] tabular-nums rounded-md bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-[var(--text-main)] outline-none"
                          />
                          <span className="text-[var(--text-faint)] tabular-nums">~</span>
                          <input
                            aria-label="选择结束日期"
                            type="date"
                            value={rangeEndDate}
                            onChange={e => setRangeEndDate(e.target.value)}
                            className="h-6 px-1 text-[11px] tabular-nums rounded-md bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-[var(--text-main)] outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Formatted Report */}
                <div className="p-3.5 rounded-[14px] border-[0.5px] border-[var(--border-hairline)] bg-[var(--bg-card)] space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b-[0.5px] border-[var(--border-hairline)] pb-2">
                    <span className="font-semibold text-sm text-[var(--text-main)] truncate">{reportData.title}</span>
                    <span className="text-[11px] text-[var(--text-faint)] tabular-nums shrink-0 ml-1">{reportData.period}</span>
                  </div>

                  {aiPolishSummary && (
                    <div className="p-2.5 rounded-lg bg-indigo-500/10 border-[0.5px] border-indigo-500/20 text-[var(--text-main)] text-xs flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent-indigo)] shrink-0 mt-0.5" strokeWidth={1.65} />
                      <span>{aiPolishSummary}</span>
                    </div>
                  )}

                  {/* Done */}
                  <div className="space-y-1">
                    <div className="font-semibold text-[var(--text-main)] tabular-nums">已完成 ({reportData.completedList.length})</div>
                    {reportData.completedList.length === 0 ? (
                      <div className="text-[var(--text-faint)] pl-2">无</div>
                    ) : (
                      <div className="space-y-1 pl-2">
                        {reportData.completedList.map(t => (
                          <div key={t.id} className="flex items-center justify-between text-[11px]">
                            <span className="truncate">• {t.title}</span>
                            <span className="text-[var(--text-faint)] shrink-0 ml-1">{t.category}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pending */}
                  <div className="space-y-1">
                    <div className="font-semibold text-[var(--text-main)] tabular-nums">进行中 ({reportData.inProgressList.length})</div>
                    {reportData.inProgressList.length === 0 ? (
                      <div className="text-[var(--text-faint)] pl-2">无</div>
                    ) : (
                      <div className="space-y-1 pl-2">
                        {reportData.inProgressList.map(t => (
                          <div key={t.id} className="flex items-center justify-between text-[11px]">
                            <span className="truncate">• {t.title}</span>
                            <span className="text-[var(--text-faint)] shrink-0 ml-1 tabular-nums">{t.dueDate || t.category}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Planning */}
                  <div className="space-y-1">
                    <div className="font-semibold text-[var(--text-main)] tabular-nums">规划 ({reportData.upcomingList.length})</div>
                    {reportData.upcomingList.length === 0 ? (
                      <div className="text-[var(--text-faint)] pl-2">无</div>
                    ) : (
                      <div className="space-y-1 pl-2">
                        {reportData.upcomingList.map(t => (
                          <div key={t.id} className="text-[11px] truncate">
                            • {t.title}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Task Read-Only Detail Modal */}
      <AnimatePresence>
        {selectedTask && (
          <motion.div
            variants={BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setSelectedTask(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/45 backdrop-blur-md"
          >
            <motion.div
              variants={SHEET_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={e => e.stopPropagation()}
              className="ios-glass w-full max-w-sm rounded-[22px] border-[0.5px] border-[var(--border-medium)] p-4 space-y-3 shadow-[var(--shadow-sheet)]"
            >
              <div className="flex items-center justify-between pb-2 border-b-[0.5px] border-[var(--border-hairline)]">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-indigo-500/12 text-[var(--accent-indigo)] border-[0.5px] border-indigo-500/25">
                  {selectedTask.category}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] flex items-center justify-center text-[var(--text-sub)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.65} />
                </button>
              </div>

              <div className="text-[14.5px] font-medium text-[var(--text-main)] leading-snug">
                {selectedTask.title}
              </div>

              <div className="p-2.5 rounded-[12px] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] space-y-1 text-xs text-[var(--text-sub)]">
                <div className="flex justify-between">
                  <span>截止:</span>
                  <span className="tabular-nums text-[var(--text-main)]">{selectedTask.dueDate || '未设'}</span>
                </div>
                <div className="flex justify-between">
                  <span>创建:</span>
                  <span className="tabular-nums text-[var(--text-main)]">{toDateStr(new Date(selectedTask.createdAt))}</span>
                </div>
                <div className="flex justify-between">
                  <span>状态:</span>
                  {(() => {
                    const st = getCalendarItemState(selectedTask, getTaskDate(selectedTask), todayStr);
                    const label = st === 'completed' ? '已办' : st === 'missed' ? '未办' : st === 'skipped' ? '已跳过' : st === 'projected' ? '循环计划 · 尚未到期' : '待办';
                    const cls = st === 'completed' ? 'text-[var(--accent-emerald)]' : st === 'missed' || st === 'skipped' ? 'text-[var(--accent-cherry)]' : st === 'projected' ? 'text-[var(--accent-sky)]' : 'text-[var(--accent-indigo)]';
                    return <span className={`font-medium ${cls}`}>{label}</span>;
                  })()}
                </div>
                {selectedTask.recurrence?.label && (
                  <div className="flex justify-between">
                    <span>循环周期:</span>
                    <span className="text-[var(--accent-indigo)] font-medium inline-flex items-center gap-1">
                      <Repeat className="w-3 h-3" />
                      <span>{selectedTask.recurrence.label}</span>
                    </span>
                  </div>
                )}
              </div>

              {onUpdateTask && !selectedTask.completed && !selectedTask.isProjectedRecurrence && (selectedTask.recurrenceStatus === 'missed' || selectedTask.recurrenceStatus === 'skipped' || getTaskDate(selectedTask) < todayStr) && (
                <button
                  type="button"
                  onClick={() => {
                    const updated: TaskItem = {
                      ...selectedTask,
                      completed: true,
                      completedAt: Date.now(),
                      recurrenceStatus: 'completed',
                      updatedAt: Date.now()
                    };
                    onUpdateTask(updated);
                    setSelectedTask(null);
                  }}
                  className="w-full py-1.5 rounded-[10px] bg-[var(--accent-emerald)]/15 hover:bg-[var(--accent-emerald)]/25 border-[0.5px] border-[var(--accent-emerald)]/35 text-[var(--accent-emerald)] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>补签为已办</span>
                </button>
              )}

              {selectedTask.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTask.tags.map(tag => (
                    <span key={tag} className="text-[11px] text-[var(--text-sub)]">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Cherry Clock subtasks summary */}
              {selectedTask.cherrySubtasks && selectedTask.cherrySubtasks.length > 0 && (
                <div className="p-2.5 rounded-[12px] bg-[var(--accent-cherry-subtle)] border-[0.5px] border-[var(--accent-cherry)]/20 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[var(--accent-cherry)] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <CherryIcon size={13} />
                      <span className="tabular-nums">樱桃专注记录 ({selectedTask.cherrySubtasks.length}次)</span>
                    </span>
                    <span className="text-[10px] tabular-nums text-[var(--text-faint)]">
                      累计 {selectedTask.cherrySubtasks.reduce((sum, c) => sum + (c.durationMinutes || 25), 0)} 分钟
                    </span>
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {selectedTask.cherrySubtasks.map((cherry, idx) => (
                      <div
                        key={cherry.id || idx}
                        className="flex items-center justify-between text-[10px] bg-[var(--bg-card)]/60 border-[0.5px] border-[var(--border-hairline)] rounded-md px-2 py-1"
                      >
                        <div className="flex items-center gap-1.5 text-[var(--text-main)]">
                          <CherryIcon size={10} className="text-[var(--accent-cherry)]" />
                          <span>{cherry.title || `专注完成 (${cherry.durationMinutes}m)`}</span>
                        </div>
                        <span className="text-[9px] text-[var(--text-faint)] tabular-nums">
                          {new Date(cherry.completedAt).toLocaleDateString([], { month: 'numeric', day: 'numeric' })}{' '}
                          {new Date(cherry.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overflow Day Tasks Modal */}
      <AnimatePresence>
        {dayTasksModal && (
          <motion.div
            variants={BACKDROP_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setDayTasksModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/45 backdrop-blur-md"
          >
            <motion.div
              variants={SHEET_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={e => e.stopPropagation()}
              className="ios-glass w-full max-w-xs rounded-[22px] border-[0.5px] border-[var(--border-medium)] p-4 space-y-2.5 shadow-[var(--shadow-sheet)]"
            >
              <div className="flex items-center justify-between pb-2 border-b-[0.5px] border-[var(--border-hairline)]">
                <span className="text-xs tabular-nums font-semibold text-[var(--text-main)]">
                  {dayTasksModal.date} ({dayTasksModal.tasks.length})
                </span>
                <button
                  type="button"
                  onClick={() => setDayTasksModal(null)}
                  className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] flex items-center justify-center text-[var(--text-sub)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.65} />
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {dayTasksModal.tasks.map(t => {
                  const st = getCalendarItemState(t, dayTasksModal.date, todayStr);
                  const stateLabel = st === 'completed' ? '已办' : st === 'missed' ? '未办' : st === 'skipped' ? '已跳过' : st === 'projected' ? '循环计划' : '待办';
                  const badgeCls =
                    st === 'completed'
                      ? 'bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]'
                      : st === 'missed' || st === 'skipped'
                        ? 'bg-[var(--accent-cherry-subtle)] text-[var(--accent-cherry)]'
                        : st === 'projected'
                          ? 'bg-[var(--accent-sky)]/12 text-[var(--accent-sky)]'
                          : 'bg-[var(--accent-indigo)]/12 text-[var(--accent-indigo)]';
                  return (
                    <div
                      key={t.id}
                      onClick={() => {
                        setDayTasksModal(null);
                        setSelectedTask(t);
                      }}
                      className={`p-2 rounded-lg border-[0.5px] text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        st === 'projected'
                          ? 'border-dashed border-[var(--accent-sky)]/45 bg-[var(--accent-sky)]/[0.05] hover:bg-[var(--accent-sky)]/10'
                          : 'bg-[var(--chip-bg)] border-[var(--border-hairline)] hover:bg-[var(--chip-hover)]'
                      }`}
                    >
                      <span className={`truncate ${st === 'completed' ? 'line-through text-[var(--text-faint)]' : st === 'missed' || st === 'skipped' ? 'text-[var(--accent-cherry)]' : 'text-[var(--text-main)]'}`}>
                        {t.title}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${badgeCls}`}>
                        {stateLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

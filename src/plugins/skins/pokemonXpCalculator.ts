import type { TaskItem } from '../../types';

export type TaskDifficulty = 'easy' | 'medium' | 'hard' | 'epic';

export interface TaskXpEvaluation {
  xp: number;
  difficulty: TaskDifficulty;
  difficultyLabel: string;
  estimatedMinutes: number;
  summary: string;
}

export interface FocusXpEvaluation {
  xp: number;
  durationMinutes: number;
  summary: string;
}

const COMPLEXITY_KEYWORD_RE =
  /架构|重构|方案|报告|设计|评审|开发|上线|调试|排查|面试|论文|答辩|deploy|refactor|architecture|design|review|debug|presentation|report|proposal|migration/i;

const QUICK_CHORE_KEYWORD_RE =
  /买|喝水|取快递|打卡|回复|确认|提醒|发消息|整理桌面|buy|drink|reply|check|ping|remind/i;

const HOUR_DURATION_RE = /(\d+(?:\.\d+)?)\s*(?:小时|hrs?\b|h\b)/i;
const MINUTE_DURATION_RE = /(\d+)\s*(?:分钟|min\b|m\b)/i;

const DIFFICULTY_LABELS: Record<TaskDifficulty, string> = {
  easy: '轻松',
  medium: '标准',
  hard: '困难',
  epic: '史诗',
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function parseExplicitDurationMinutes(text: string): number | null {
  const hourMatch = text.match(HOUR_DURATION_RE);
  if (hourMatch) {
    const hours = Number.parseFloat(hourMatch[1]);
    if (Number.isFinite(hours) && hours > 0) {
      return clamp(Math.round(hours * 60), 5, 480);
    }
  }

  const minuteMatch = text.match(MINUTE_DURATION_RE);
  if (minuteMatch) {
    const mins = Number.parseInt(minuteMatch[1], 10);
    if (Number.isFinite(mins) && mins > 0) {
      return clamp(mins, 5, 480);
    }
  }

  if (/一天|全天/.test(text)) {
    return 480;
  }
  if (/半天/.test(text)) {
    return 240;
  }

  return null;
}

export function evaluateTaskXp(task: TaskItem): TaskXpEvaluation {
  const combinedText = `${task.title || ''} ${task.rawInput || ''}`.trim();
  const isComplex = COMPLEXITY_KEYWORD_RE.test(combinedText);
  const isQuickChore = QUICK_CHORE_KEYWORD_RE.test(combinedText);
  const notesCount = Array.isArray(task.notes) ? task.notes.length : 0;
  const titleLength = (task.title || '').trim().length;
  const urgency = clamp(
    typeof task.urgencyScore === 'number' && Number.isFinite(task.urgencyScore)
      ? task.urgencyScore
      : 0.4,
    0,
    1
  );

  const actualFocusMinutes = Array.isArray(task.cherrySubtasks)
    ? task.cherrySubtasks.reduce((sum, sub) => {
        const mins =
          typeof sub?.durationMinutes === 'number' && Number.isFinite(sub.durationMinutes)
            ? Math.max(0, sub.durationMinutes)
            : 0;
        return sum + mins;
      }, 0)
    : 0;

  const explicitMinutes = parseExplicitDurationMinutes(combinedText);

  let inferredMinutes = 25;
  if (isComplex) inferredMinutes += 35;
  if (isQuickChore && !isComplex) inferredMinutes -= 15;
  if (task.category === '规划待办') inferredMinutes += 20;
  else if (task.category === '近期完成') inferredMinutes += 10;
  if (urgency >= 0.8) inferredMinutes += 10;
  if (notesCount > 0) inferredMinutes += Math.min(notesCount * 8, 24);
  if (titleLength >= 24) inferredMinutes += 10;
  if (task.recurrence && isQuickChore) inferredMinutes -= 5;

  const baseEstimated = explicitMinutes ?? clamp(inferredMinutes, 5, 480);
  const estimatedMinutes =
    actualFocusMinutes > 0
      ? clamp(Math.max(Math.round(actualFocusMinutes), baseEstimated), 5, 480)
      : baseEstimated;

  let xp = 18 + Math.round(Math.min(estimatedMinutes, 240) * 0.45);
  xp += Math.round(urgency * 20);

  if (task.category === '规划待办') xp += 14;
  else if (task.category === '近期完成') xp += 8;
  else xp += 4;

  if (isComplex) xp += 18;
  else if (isQuickChore) xp -= 8;

  if (actualFocusMinutes > 0) {
    xp += Math.round(Math.min(actualFocusMinutes, 120) * 0.4);
  }

  xp += Math.min(notesCount * 5, 20);
  if (titleLength >= 28) xp += 6;
  if (task.recurrence && isQuickChore) xp -= 4;

  xp = clamp(Math.round(xp), 18, 220);

  let difficulty: TaskDifficulty = 'easy';
  if (xp >= 120 || estimatedMinutes >= 150) {
    difficulty = 'epic';
  } else if (xp >= 75) {
    difficulty = 'hard';
  } else if (xp >= 40) {
    difficulty = 'medium';
  }

  const difficultyLabel = DIFFICULTY_LABELS[difficulty];
  const summary =
    actualFocusMinutes > 0
      ? `${difficultyLabel} · 专注${Math.round(actualFocusMinutes)}m`
      : `${difficultyLabel} · 约${estimatedMinutes}m`;

  return {
    xp,
    difficulty,
    difficultyLabel,
    estimatedMinutes,
    summary,
  };
}

export function evaluateFocusXp(durationMinutes: number, task?: TaskItem): FocusXpEvaluation {
  const safeMinutes = Math.max(
    1,
    Math.round(Number.isFinite(durationMinutes) ? durationMinutes : 1)
  );

  let xp = Math.round(safeMinutes * 1.8);

  if (safeMinutes >= 60) {
    xp += 30;
  } else if (safeMinutes >= 45) {
    xp += 20;
  } else if (safeMinutes >= 25) {
    xp += 10;
  }

  if (task) {
    const { difficulty } = evaluateTaskXp(task);
    if (difficulty === 'epic') {
      xp += 20;
    } else if (difficulty === 'hard') {
      xp += 10;
    }
  }

  xp = clamp(xp, 15, 200);

  return {
    xp,
    durationMinutes: safeMinutes,
    summary: `专注 ${safeMinutes}m`,
  };
}

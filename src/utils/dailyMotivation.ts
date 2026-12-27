import type {DiaryData} from '../types';
import {
  addDays,
  computeProductivityScore,
  computeStreaks,
  formatMinutes,
  getTodayKey,
  toDateKey,
} from './dateUtils';

export interface DailyMotivation {
  line: string;
  context: string;
  source: 'yesterday' | 'thought';
}

const DAILY_THOUGHTS: {line: string; context: string}[] = [
  {
    line: 'Focus on one concrete task before checking anything else. Momentum is built in the first 25 minutes.',
    context: 'Daily thought',
  },
  {
    line: 'Small, steady sessions beat occasional heroic sprints. Protect one quiet block today.',
    context: 'Daily thought',
  },
  {
    line: 'Clarity comes from doing. Write down the smallest next step and start the clock.',
    context: 'Daily thought',
  },
  {
    line: 'Leave today’s work cleaner and better documented than you found it.',
    context: 'Daily thought',
  },
  {
    line: 'Consistency is quieter than motivation, and far more reliable.',
    context: 'Daily thought',
  },
  {
    line: 'You don’t need a perfect day — just one honest focus block that moves the needle.',
    context: 'Daily thought',
  },
  {
    line: 'Depth requires subtraction. Pick the single priority that makes today count.',
    context: 'Daily thought',
  },
  {
    line: 'Finish one thing completely before starting the next. Unfinished work taxes attention.',
    context: 'Daily thought',
  },
  {
    line: 'Track the effort you control, not just the outcome. Good sessions compound quietly.',
    context: 'Daily thought',
  },
  {
    line: 'Every line written and every problem solved today makes tomorrow easier.',
    context: 'Daily thought',
  },
  {
    line: 'Rest is part of the rhythm. Work deeply when the clock runs, then step away cleanly.',
    context: 'Daily thought',
  },
  {
    line: 'Your streak is built by showing up on ordinary days, not just inspired ones.',
    context: 'Daily thought',
  },
  {
    line: 'Reduce friction before you begin: close extra tabs, name your task, press start.',
    context: 'Daily thought',
  },
  {
    line: 'Progress looks slow in a single afternoon and unmistakable across a calendar year.',
    context: 'Daily thought',
  },
];

function getDaySeed(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 100000;
  }
  return Math.abs(hash);
}

export function buildYesterdayReflections(data: DiaryData): DailyMotivation[] {
  const today = getTodayKey();
  const yesterday = addDays(today, -1);

  const sessions = data.focusSessions.filter(
    (s) => s.date === yesterday && s.completed,
  );
  const focusMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const log = data.dailyLogs[yesterday];
  const goalMinutes =
    log?.focusGoalMinutes || data.preferences.defaultDailyFocusGoalMinutes || 120;
  const score = computeProductivityScore(focusMinutes, goalMinutes);
  const completedTasks = data.tasks.filter(
    (t) =>
      t.completed &&
      t.completedAt &&
      toDateKey(new Date(t.completedAt)) === yesterday,
  );
  const didToday = log?.didToday || [];
  const streaks = computeStreaks(data);

  const reflections: DailyMotivation[] = [];

  if (focusMinutes > 0 && score >= 100) {
    reflections.push({
      line: `Yesterday you hit your full focus goal with ${formatMinutes(focusMinutes)} across ${sessions.length} session${sessions.length === 1 ? '' : 's'}. Protect that same rhythm today.`,
      context: `From yesterday · Score ${score}/100`,
      source: 'yesterday',
    });
  } else if (focusMinutes > 0 && score >= 60) {
    const gap = Math.max(5, goalMinutes - focusMinutes);
    reflections.push({
      line: `You logged ${formatMinutes(focusMinutes)} of deep work yesterday (${score}/100). One extra ${formatMinutes(gap)} block today takes you all the way to 100.`,
      context: `From yesterday · ${sessions.length} session${sessions.length === 1 ? '' : 's'}`,
      source: 'yesterday',
    });
  } else if (focusMinutes > 0) {
    reflections.push({
      line: `You showed up for ${formatMinutes(focusMinutes)} yesterday and kept momentum alive. Build on that floor with one crisp focus session this morning.`,
      context: `From yesterday · Score ${score}/100`,
      source: 'yesterday',
    });
  }

  if (didToday.length > 0) {
    const latest = didToday[didToday.length - 1].text;
    const trimmed =
      latest.length > 88 ? `${latest.slice(0, 85).trim()}…` : latest;
    reflections.push({
      line: `Yesterday you wrapped up: “${trimmed}” Carry that momentum into your first priority today.`,
      context: `From yesterday’s log · ${didToday.length} item${didToday.length === 1 ? '' : 's'}`,
      source: 'yesterday',
    });
  }

  if (completedTasks.length > 0) {
    reflections.push({
      line: `You closed out ${completedTasks.length} task${completedTasks.length === 1 ? '' : 's'} yesterday. Pick your single most important task and finish it early today.`,
      context: 'From yesterday’s tasks',
      source: 'yesterday',
    });
  }

  if (streaks.currentStreak >= 2) {
    reflections.push({
      line: `You’re on a ${streaks.currentStreak}-day streak. One focused session today keeps the chain unbroken.`,
      context: `Streak momentum · Best ${streaks.longestStreak}d`,
      source: 'yesterday',
    });
  }

  return reflections;
}

export function getDailyMotivation(
  data: DiaryData,
  offset = 0,
): DailyMotivation {
  const yesterdayItems = buildYesterdayReflections(data);
  const allThoughts: DailyMotivation[] = DAILY_THOUGHTS.map((t) => ({
    line: t.line,
    context: t.context,
    source: 'thought',
  }));

  const pool = [...yesterdayItems, ...allThoughts];
  if (yesterdayItems.length > 0) {
    const idx = ((offset % pool.length) + pool.length) % pool.length;
    return pool[idx];
  }

  const baseIdx = getDaySeed(getTodayKey()) % allThoughts.length;
  const idx =
    ((baseIdx + offset) % allThoughts.length + allThoughts.length) %
    allThoughts.length;
  return allThoughts[idx];
}

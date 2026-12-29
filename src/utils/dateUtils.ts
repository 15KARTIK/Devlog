import type {
  CalendarEvent,
  DailyLog,
  DaySummary,
  DiaryData,
  FocusSession,
  StreakStats,
  Task,
} from '../types';
import {getCompletedTaskDateKey} from './taskRules';

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export const EDIT_LOCK_DAYS = 30;

export function getDaysAgo(
  dateKey: string,
  todayKey = getTodayKey(),
): number {
  const target = parseDateKey(dateKey);
  const today = parseDateKey(todayKey);
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24),
  );
}

export function isDateLocked(
  dateKey: string,
  todayKey = getTodayKey(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  return getDaysAgo(dateKey, todayKey) > EDIT_LOCK_DAYS;
}

export function getEarliestEditableDateKey(todayKey = getTodayKey()): string {
  return addDays(todayKey, -EDIT_LOCK_DAYS);
}

export function isCountedFocusSession(session: FocusSession): boolean {
  return session.completed && session.category !== 'life';
}

export function formatHourLabel(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

export function formatTimeHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function formatHumanDate(dateKey: string, includeYear = true): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(includeYear ? {year: 'numeric'} : {}),
  });
}

export function formatLongDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthShort(monthIndex: number): string {
  return new Date(2026, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'short',
  });
}

export function formatMonthLong(monthIndex: number): string {
  return new Date(2026, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'long',
  });
}

export function formatMinutes(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getFirstDayOfWeek(year: number, monthIndex: number): number {
  return new Date(year, monthIndex, 1).getDay(); // 0 = Sun
}

export function computeProductivityScore(
  focusMinutes: number,
  goalMinutes: number,
): number {
  if (goalMinutes <= 0) return focusMinutes > 0 ? 100 : 0;
  return Math.min(100, Math.round((focusMinutes / goalMinutes) * 100));
}

export function getHeatmapLevelFromMinutes(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

export function getHeatmapLevelFromScore(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score <= 0) return 0;
  if (score < 30) return 1;
  if (score < 60) return 2;
  if (score < 90) return 3;
  return 4;
}

export function getDaySummary(
  dateKey: string,
  focusSessions: FocusSession[],
  dailyLogs: Record<string, DailyLog>,
  tasks: Task[],
  calendarEvents: CalendarEvent[],
  defaultGoalMinutes: number,
): DaySummary {
  const daySessions = focusSessions.filter(
    (s) => s.date === dateKey && isCountedFocusSession(s),
  );
  const focusMinutes = daySessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0,
  );
  const log = dailyLogs[dateKey];
  const focusGoalMinutes =
    log && log.focusGoalMinutes > 0 ? log.focusGoalMinutes : defaultGoalMinutes;
  const productivityScore = computeProductivityScore(
    focusMinutes,
    focusGoalMinutes,
  );
  const didTodayCount = log ? log.didToday.length : 0;
  const hasNote = Boolean(log && log.notes.trim().length > 0);
  const completedTasksCount = tasks.filter(
    (t) => getCompletedTaskDateKey(t) === dateKey,
  ).length;
  const eventCount = calendarEvents.filter((e) => e.date === dateKey).length;
  const isActive = focusMinutes > 0;

  return {
    date: dateKey,
    focusMinutes,
    sessionCount: daySessions.length,
    focusGoalMinutes,
    productivityScore,
    didTodayCount,
    completedTasksCount,
    eventCount,
    hasNote,
    isActive,
  };
}

export function buildDaySummaryMap(data: DiaryData): Map<string, DaySummary> {
  const defaultGoal = data.preferences.defaultDailyFocusGoalMinutes || 120;
  const map = new Map<string, DaySummary>();

  const dateKeys = new Set<string>();
  data.focusSessions.forEach((s) => dateKeys.add(s.date));
  Object.keys(data.dailyLogs).forEach((k) => dateKeys.add(k));
  data.calendarEvents.forEach((e) => dateKeys.add(e.date));
  data.tasks.forEach((t) => {
    const dk = getCompletedTaskDateKey(t);
    if (dk) dateKeys.add(dk);
  });

  dateKeys.forEach((dateKey) => {
    map.set(
      dateKey,
      getDaySummary(
        dateKey,
        data.focusSessions,
        data.dailyLogs,
        data.tasks,
        data.calendarEvents,
        defaultGoal,
      ),
    );
  });

  return map;
}

export function computeStreaks(data: DiaryData): StreakStats {
  const activeDates = new Set<string>();
  let totalFocusMinutes = 0;
  let totalSessions = 0;

  data.focusSessions.forEach((s) => {
    if (isCountedFocusSession(s) && s.durationMinutes > 0) {
      activeDates.add(s.date);
      totalFocusMinutes += s.durationMinutes;
      totalSessions += 1;
    }
  });

  const defaultGoal = data.preferences.defaultDailyFocusGoalMinutes || 120;
  const sortedDates = Array.from(activeDates).sort();

  // Compute average productivity score across active days
  let scoreSum = 0;
  sortedDates.forEach((dateKey) => {
    const mins = data.focusSessions
      .filter((s) => isCountedFocusSession(s) && s.date === dateKey)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    const goal =
      data.dailyLogs[dateKey]?.focusGoalMinutes || defaultGoal;
    scoreSum += computeProductivityScore(mins, goal);
  });
  const averageScore =
    sortedDates.length > 0 ? Math.round(scoreSum / sortedDates.length) : 0;

  // Compute longest streak
  let longestStreak = 0;
  let running = 0;
  let prev: string | null = null;
  for (const dateKey of sortedDates) {
    if (prev && addDays(prev, 1) === dateKey) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prev = dateKey;
  }

  // Compute current streak (includes today, or yesterday if today not yet logged)
  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  let currentStreak = 0;
  let cursor: string | null = activeDates.has(today)
    ? today
    : activeDates.has(yesterday)
      ? yesterday
      : null;

  while (cursor && activeDates.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: activeDates.size,
    totalFocusMinutes,
    totalSessions,
    averageScore,
  };
}

export function buildHeatmapWeeks(yearOrRolling: 'rolling' | number): string[][] {
  let start: Date;
  let end: Date;

  if (yearOrRolling === 'rolling') {
    end = new Date();
    end.setHours(0, 0, 0, 0);
    start = new Date(end);
    start.setDate(start.getDate() - 364);
    // Align start backward to Sunday
    start.setDate(start.getDate() - start.getDay());
  } else {
    start = new Date(yearOrRolling, 0, 1);
    start.setDate(start.getDate() - start.getDay());
    end = new Date(yearOrRolling, 11, 31);
  }

  const weeks: string[][] = [];
  const cursor = new Date(start);

  while (cursor <= end) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(toDateKey(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }

  return weeks;
}

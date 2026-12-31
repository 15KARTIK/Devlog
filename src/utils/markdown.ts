import type {DiaryData} from '../types';
import {
  computeProductivityScore,
  formatHourLabel,
  formatLongDate,
  formatMinutes,
  isCountedFocusSession,
} from './dateUtils';
import {
  getCompletedTaskDateKey,
  getTaskListScope,
  getTaskMyDayDate,
} from './taskRules';

export function generateDayMarkdown(dateKey: string, data: DiaryData): string {
  const log = data.dailyLogs[dateKey];
  const sessions = data.focusSessions.filter(
    (s) => s.date === dateKey && isCountedFocusSession(s),
  );
  const lifeSessions = data.focusSessions.filter(
    (s) => s.date === dateKey && s.completed && s.category === 'life',
  );
  const focusMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const lifeMinutes = lifeSessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const goalMinutes =
    log?.focusGoalMinutes || data.preferences.defaultDailyFocusGoalMinutes || 120;
  const score = computeProductivityScore(focusMinutes, goalMinutes);
  const events = data.calendarEvents.filter((e) => e.date === dateKey);
  const completedTasks = data.tasks.filter(
    (t) => getCompletedTaskDateKey(t) === dateKey,
  );
  const dueTasks = data.tasks.filter((t) => {
    if (t.completed) return false;
    if (getTaskListScope(t) === 'my-day') {
      return getTaskMyDayDate(t) === dateKey;
    }
    return t.dueDate === dateKey;
  });

  const lines: string[] = [
    `# ${formatLongDate(dateKey)}`,
    '',
    `- **Productivity Score:** ${score}/100`,
    `- **Focus Time:** ${formatMinutes(focusMinutes)} / ${formatMinutes(goalMinutes)} goal (${sessions.length} session${sessions.length === 1 ? '' : 's'})`,
    ...(lifeMinutes > 0
      ? [`- **Life / Activity Time:** ${formatMinutes(lifeMinutes)} (${lifeSessions.length} entr${lifeSessions.length === 1 ? 'y' : 'ies'})`]
      : []),
    '',
  ];

  const priorities = (log?.topPriorities || []).filter((p) => p.text.trim().length > 0);
  if (priorities.length > 0) {
    lines.push('## Top 3 Priorities', '');
    priorities.forEach((p, idx) => {
      lines.push(`- [${p.completed ? 'x' : ' '}] ${idx + 1}. ${p.text.trim()}`);
    });
    lines.push('');
  }

  if (log && log.didToday.length > 0) {
    lines.push('## What I Did Today', '');
    log.didToday.forEach((item) => {
      lines.push(`- \`${item.createdAt}\` ${item.text}`);
    });
    lines.push('');
  }

  const hourlyEntries = Object.entries(log?.hourlyLogs || {})
    .filter(([, text]) => text.trim().length > 0)
    .sort(([a], [b]) => Number(a) - Number(b));
  if (hourlyEntries.length > 0) {
    lines.push('## Hourly Check-In', '');
    hourlyEntries.forEach(([hourKey, text]) => {
      lines.push(`- \`${formatHourLabel(Number(hourKey))}\` ${text.trim()}`);
    });
    lines.push('');
  }

  if (sessions.length > 0) {
    lines.push('## Focus Sessions', '');
    sessions.forEach((s) => {
      const subjectPart = s.subject ? ` [${s.subject}]` : '';
      const taskPart = s.taskTitle ? ` — ${s.taskTitle}` : '';
      const notePart = s.note ? ` (${s.note})` : '';
      lines.push(
        `- \`${s.startTime}–${s.endTime}\` **${s.durationMinutes}m**${subjectPart}${taskPart}${notePart}`,
      );
    });
    lines.push('');
  }

  if (lifeSessions.length > 0) {
    lines.push('## Life & Activities', '');
    lifeSessions.forEach((s) => {
      const subjectPart = s.subject ? ` [${s.subject}]` : '';
      const notePart = s.note ? ` (${s.note})` : '';
      lines.push(
        `- \`${s.startTime}–${s.endTime}\` **${s.durationMinutes}m**${subjectPart}${notePart}`,
      );
    });
    lines.push('');
  }

  if (completedTasks.length > 0) {
    lines.push('## Completed Tasks', '');
    completedTasks.forEach((t) => {
      lines.push(`- [x] ${t.title}${t.important ? ' *(important)*' : ''}`);
    });
    lines.push('');
  }

  if (dueTasks.length > 0) {
    lines.push('## Planned / Open Tasks', '');
    dueTasks.forEach((t) => {
      lines.push(`- [ ] ${t.title}${t.important ? ' *(important)*' : ''}`);
    });
    lines.push('');
  }

  if (events.length > 0) {
    lines.push('## Calendar Events', '');
    events.forEach((e) => {
      const when = e.allDay
        ? 'All day'
        : `${e.startTime || ''}${e.endTime ? `–${e.endTime}` : ''}`;
      lines.push(`- **${when}** ${e.title}${e.description ? ` — ${e.description}` : ''}`);
    });
    lines.push('');
  }

  if (log && log.notes.trim().length > 0) {
    lines.push('## Notes', '', log.notes.trim(), '');
  }

  lines.push('---', `_Exported from DevLog (local offline diary)_`, '');
  return lines.join('\n');
}

export function generateFullDiaryMarkdown(data: DiaryData): string {
  const allDates = new Set<string>();
  Object.keys(data.dailyLogs).forEach((d) => allDates.add(d));
  data.focusSessions.forEach((s) => allDates.add(s.date));
  data.calendarEvents.forEach((e) => allDates.add(e.date));
  data.tasks.forEach((t) => {
    const dk = getCompletedTaskDateKey(t);
    if (dk) allDates.add(dk);
  });

  const sortedDates = Array.from(allDates).sort().reverse();
  const header: string[] = [
    '# DevLog — Complete Local Diary Export',
    '',
    `Exported on ${new Date().toLocaleDateString()} · ${sortedDates.length} logged day${sortedDates.length === 1 ? '' : 's'} · ${data.tasks.length} task${data.tasks.length === 1 ? '' : 's'} · ${data.focusSessions.filter((s) => s.completed).length} focus session${data.focusSessions.filter((s) => s.completed).length === 1 ? '' : 's'}`,
    '',
    '---',
    '',
  ];

  if (sortedDates.length === 0) {
    header.push('No daily logs recorded yet.', '');
    return header.join('\n');
  }

  const extras: string[] = [];
  const goals = data.goals || [];
  if (goals.length > 0) {
    extras.push('## Goals & Exam Countdowns', '');
    goals.forEach((g) => {
      extras.push(
        `- **${g.title}** — ${g.targetDate}${g.note ? ` (${g.note})` : ''}`,
      );
    });
    extras.push('');
  }

  const reviews = Object.values(data.weeklyReviews || {}).sort((a, b) =>
    b.weekStart.localeCompare(a.weekStart),
  );
  if (reviews.length > 0) {
    extras.push('## Weekly Reviews', '');
    reviews.forEach((r) => {
      extras.push(`### Week of ${r.weekStart}`, '');
      if (r.wentWell.trim()) extras.push(`- **What went well:** ${r.wentWell.trim()}`);
      if (r.distracted.trim()) extras.push(`- **What distracted me:** ${r.distracted.trim()}`);
      if (r.nextGoal.trim()) extras.push(`- **Next week’s #1 goal:** ${r.nextGoal.trim()}`);
      if (r.learnings && r.learnings.trim()) {
        extras.push(
          `- **Learnings & interesting topics:** ${r.learnings.trim()}${r.learningsRevisedAt ? ` *(revised ${r.learningsRevisedAt})*` : ''}`,
        );
      }
      extras.push('');
    });
  }

  const sections = sortedDates.map((dateKey) =>
    generateDayMarkdown(dateKey, data),
  );
  return header.join('\n') + sections.join('\n') + (extras.length > 0 ? '\n' + extras.join('\n') : '');
}

export function generateFolderReadme(): string {
  return [
    '# My DevLog Local Diary',
    '',
    'This folder is managed offline by **DevLog**.',
    '',
    '## Structure',
    '',
    '- `diary-data.json` — Complete structured state for fast reloading.',
    '- `daily-logs/YYYY-MM-DD.md` — Clean Markdown diary logs for each active day.',
    '- `calendar.ics` — Offline calendar events and focus sessions export.',
    '- `README.md` — This overview file.',
    '',
    'You can version-control this folder with Git or back it up anywhere you like.',
    '',
  ].join('\n');
}

export interface ReportCardExportData {
  periodLabel: string;
  mode: 'weekly' | 'monthly';
  dateRangeLabel: string;
  totalDays: number;
  activeDays: number;
  focusMinutes: number;
  focusSessions: number;
  lifeMinutes: number;
  lifeSessions: number;
  avgScore: number;
  goalHitDays: number;
  tasksCompleted: number;
  prioritiesDone: number;
  prioritiesTotal: number;
  bestDayLabel: string | null;
  topSubjects: {subject: string; minutes: number; pct: number}[];
  habitStats: {name: string; kept: number; slipped: number}[];
}

export function generateReportCardMarkdown(r: ReportCardExportData): string {
  const lines: string[] = [
    `# DevLog ${r.mode === 'weekly' ? 'Weekly' : 'Monthly'} Report Card — ${r.periodLabel}`,
    `_${r.dateRangeLabel}_`,
    '',
    '## Overview',
    '',
    `- **Focus Time:** ${formatMinutes(r.focusMinutes)} (${r.focusSessions} session${r.focusSessions === 1 ? '' : 's'})`,
    `- **Active Days:** ${r.activeDays} / ${r.totalDays}`,
    `- **Avg Focus Score:** ${r.avgScore}/100 (${r.goalHitDays} goal-hit day${r.goalHitDays === 1 ? '' : 's'})`,
    `- **Tasks Completed:** ${r.tasksCompleted}`,
    ...(r.prioritiesTotal > 0
      ? [`- **Top 3 Priorities Done:** ${r.prioritiesDone} / ${r.prioritiesTotal}`]
      : []),
    ...(r.lifeMinutes > 0
      ? [`- **Life & Activities:** ${formatMinutes(r.lifeMinutes)} (${r.lifeSessions} entr${r.lifeSessions === 1 ? 'y' : 'ies'})`]
      : []),
    ...(r.bestDayLabel ? [`- **Best Day:** ${r.bestDayLabel}`] : []),
    '',
  ];

  if (r.topSubjects.length > 0) {
    lines.push('## Top Focus Subjects', '');
    r.topSubjects.forEach((s) => {
      lines.push(`- **${s.subject}:** ${formatMinutes(s.minutes)} (${s.pct}%)`);
    });
    lines.push('');
  }

  if (r.habitStats.length > 0) {
    lines.push('## Habits Kept vs. Slipped', '');
    r.habitStats.forEach((h) => {
      lines.push(`- **${h.name}:** ${h.kept} kept · ${h.slipped} slipped`);
    });
    lines.push('');
  }

  lines.push('---', '_Exported from DevLog (local offline diary)_', '');
  return lines.join('\n');
}

export function getActiveDatesForExport(data: DiaryData): string[] {
  const dates = new Set<string>();
  Object.entries(data.dailyLogs).forEach(([dateKey, log]) => {
    if (
      log.didToday.length > 0 ||
      log.notes.trim().length > 0 ||
      Object.values(log.hourlyLogs || {}).some((v) => v.trim().length > 0) ||
      (log.topPriorities || []).some((p) => p.text.trim().length > 0)
    ) {
      dates.add(dateKey);
    }
  });
  data.focusSessions.forEach((s) => {
    if (s.completed) dates.add(s.date);
  });
  return Array.from(dates).sort();
}

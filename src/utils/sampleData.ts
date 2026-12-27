import type {
  CalendarEvent,
  DailyLog,
  DiaryData,
  FocusSession,
  Task,
} from '../types';
import {addDays, getTodayKey} from './dateUtils';

// Deterministic PRNG so sample preview is consistent and clean
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAMPLE_ACTIVITIES = [
  'Refactored local storage serialization and verified Markdown output',
  'Solved 3 LeetCode medium graph problems (BFS & Union-Find)',
  'Built keyboard navigation and focus rings for sidebar views',
  'Reviewed pull request comments and cleaned up edge cases',
  'Wrote unit notes for system design caching strategies',
  'Finished reading chapter on database indexing internals',
  'Drafted README documentation and deployment steps for GitHub',
  'Debugged timezone off-by-one bug in calendar month grid',
  'Sketched minimal data model for offline .ics event parsing',
  'Practiced timed coding drills for 45 minutes',
];

const SAMPLE_NOTES = [
  'Deep work flowed best before lunch. Keeping notifications off helped sustain a full block.',
  'Good consistency today. Need to break larger tasks into 25-minute focus blocks tomorrow.',
  'Slightly lower energy in the afternoon, wrapped up with a lighter review session.',
  'Clean progress on core milestones. Exported backup Markdown to local folder.',
];

export function generateSampleYearData(basePrefs: DiaryData['preferences']): DiaryData {
  const rand = mulberry32(20261227);
  const today = getTodayKey();
  const focusSessions: FocusSession[] = [];
  const dailyLogs: Record<string, DailyLog> = {};
  const tasks: Task[] = [];
  const calendarEvents: CalendarEvent[] = [];

  for (let offset = 364; offset >= 0; offset--) {
    const dateKey = addDays(today, -offset);
    // Keep a realistic active cadence (higher recently so streak is visible)
    const activeChance = offset < 12 ? 1 : 0.68;
    if (rand() > activeChance) continue;

    const sessionCount =
      offset < 12
        ? Math.floor(rand() * 3) + 2
        : Math.floor(rand() * 4) + 1;

    let hourCursor = 9;
    for (let s = 0; s < sessionCount; s++) {
      const duration = [25, 30, 45, 50, 60][Math.floor(rand() * 5)];
      const startTime = `${String(hourCursor).padStart(2, '0')}:00`;
      const endTotal = hourCursor * 60 + duration;
      const endH = Math.min(23, Math.floor(endTotal / 60));
      const endM = endTotal % 60;
      const endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
      hourCursor = Math.min(20, hourCursor + 2);

      focusSessions.push({
        id: `sample-session-${dateKey}-${s}`,
        date: dateKey,
        startTime,
        endTime,
        durationMinutes: duration,
        targetMinutes: duration,
        note: SAMPLE_ACTIVITIES[(offset + s) % SAMPLE_ACTIVITIES.length],
        completed: true,
      });
    }

    if (offset < 45 || rand() < 0.25) {
      dailyLogs[dateKey] = {
        date: dateKey,
        focusGoalMinutes: basePrefs.defaultDailyFocusGoalMinutes || 120,
        didToday: [
          {
            id: `sample-did-${dateKey}-1`,
            text: SAMPLE_ACTIVITIES[offset % SAMPLE_ACTIVITIES.length],
            createdAt: '11:30',
          },
          ...(rand() > 0.4
            ? [
                {
                  id: `sample-did-${dateKey}-2`,
                  text: SAMPLE_ACTIVITIES[(offset + 3) % SAMPLE_ACTIVITIES.length],
                  createdAt: '16:15',
                },
              ]
            : []),
        ],
        notes: SAMPLE_NOTES[offset % SAMPLE_NOTES.length],
      };
    }
  }

  const nowIso = new Date().toISOString();
  tasks.push(
    {
      id: 'sample-task-1',
      title: 'Push local DevLog backup folder to private GitHub repo',
      notes: 'Double check .gitignore before committing diary-data.json.',
      completed: false,
      important: true,
      isMyDay: true,
      dueDate: today,
      assignedToMe: true,
      assigneeLabel: 'Me',
      tags: ['github', 'backup'],
      createdAt: nowIso,
    },
    {
      id: 'sample-task-2',
      title: 'Complete two 45-minute deep focus blocks on algorithms',
      notes: 'Focus on sliding window and graph traversal edge cases.',
      completed: false,
      important: true,
      isMyDay: true,
      dueDate: today,
      assignedToMe: true,
      assigneeLabel: 'Me',
      tags: ['leetcode'],
      createdAt: nowIso,
    },
    {
      id: 'sample-task-3',
      title: 'Import next month schedule via .ics calendar file',
      notes: 'Export .ics from existing calendar app and load offline.',
      completed: false,
      important: false,
      isMyDay: false,
      dueDate: addDays(today, 2),
      assignedToMe: false,
      tags: ['calendar'],
      createdAt: nowIso,
    },
    {
      id: 'sample-task-4',
      title: 'Write weekly reflection inside daily notes',
      notes: 'Review focus streak and adjust daily goal minutes if needed.',
      completed: false,
      important: false,
      isMyDay: true,
      dueDate: addDays(today, 1),
      assignedToMe: true,
      assigneeLabel: 'Me',
      tags: ['journal'],
      createdAt: nowIso,
    },
    {
      id: 'sample-task-5',
      title: 'Archive completed sprint notes into monthly summary',
      notes: 'Export Markdown log before starting the next sprint.',
      completed: true,
      important: false,
      isMyDay: true,
      dueDate: today,
      assignedToMe: true,
      assigneeLabel: 'Me',
      tags: ['notes'],
      createdAt: nowIso,
      completedAt: nowIso,
    },
  );

  calendarEvents.push(
    {
      id: 'sample-event-1',
      title: 'Weekly Focus Review',
      date: today,
      startTime: '17:00',
      endTime: '17:30',
      allDay: false,
      description: 'Review completed focus sessions, streak, and Markdown log.',
      source: 'manual',
    },
    {
      id: 'sample-event-2',
      title: 'Deep Work Planning',
      date: addDays(today, 1),
      startTime: '09:00',
      endTime: '09:30',
      allDay: false,
      description: 'Set daily focus minute targets for the week.',
      source: 'manual',
    },
    {
      id: 'sample-event-3',
      title: 'Monthly Backup Check',
      date: addDays(today, 4),
      allDay: true,
      description: 'Sync DevLog local folder and confirm Git commit.',
      source: 'manual',
    },
  );

  return {
    version: 1,
    tasks,
    focusSessions,
    dailyLogs,
    calendarEvents,
    preferences: {
      ...basePrefs,
      hasSampleData: true,
    },
  };
}

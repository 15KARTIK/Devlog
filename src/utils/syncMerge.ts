import type {
  CalendarEvent,
  DailyLog,
  DiaryData,
  DidTodayItem,
  FocusSession,
  Task,
} from '../types';
import {
  getCustomQuotes,
  getPinnedQuotes,
  MAX_PINNED_QUOTES,
} from './dailyMotivation';
import {createEmptyDiaryData} from './folderStorage';

export interface MergeSummary {
  tasksAdded: number;
  tasksUpdated: number;
  sessionsAdded: number;
  logsMerged: number;
  eventsAdded: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function normalizeDiaryData(raw: Partial<DiaryData>): DiaryData {
  const defaults = createEmptyDiaryData();
  return {
    version: 1,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    focusSessions: Array.isArray(raw.focusSessions) ? raw.focusSessions : [],
    dailyLogs:
      raw.dailyLogs && typeof raw.dailyLogs === 'object' ? raw.dailyLogs : {},
    calendarEvents: Array.isArray(raw.calendarEvents) ? raw.calendarEvents : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    habitLogs:
      raw.habitLogs && typeof raw.habitLogs === 'object' ? raw.habitLogs : {},
    habitSlips:
      raw.habitSlips && typeof raw.habitSlips === 'object' ? raw.habitSlips : {},
    revisions: Array.isArray(raw.revisions) ? raw.revisions : [],
    weeklyReviews:
      raw.weeklyReviews && typeof raw.weeklyReviews === 'object'
        ? raw.weeklyReviews
        : {},
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    distractions: Array.isArray(raw.distractions) ? raw.distractions : [],
    preferences: {
      ...defaults.preferences,
      ...(raw.preferences || {}),
    },
  };
}

export function mergeDiaryData(
  local: DiaryData,
  incomingRaw: Partial<DiaryData>,
): {merged: DiaryData; summary: MergeSummary} {
  const incoming = normalizeDiaryData(incomingRaw);
  const summary: MergeSummary = {
    tasksAdded: 0,
    tasksUpdated: 0,
    sessionsAdded: 0,
    logsMerged: 0,
    eventsAdded: 0,
  };

  // Merge tasks by id, keeping the most recently updated/completed version
  const taskMap = new Map<string, Task>();
  local.tasks.forEach((t) => taskMap.set(t.id, t));
  incoming.tasks.forEach((inc) => {
    const existing = taskMap.get(inc.id);
    if (!existing) {
      taskMap.set(inc.id, inc);
      summary.tasksAdded += 1;
    } else {
      const localStamp = existing.completedAt || existing.createdAt || '';
      const incStamp = inc.completedAt || inc.createdAt || '';
      if (incStamp > localStamp) {
        taskMap.set(inc.id, inc);
        summary.tasksUpdated += 1;
      }
    }
  });
  const mergedTasks = Array.from(taskMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  // Merge focus sessions by id or duplicate signature
  const sessionIds = new Set<string>();
  const sessionSigs = new Set<string>();
  const mergedSessions: FocusSession[] = [];

  const addSessionIfNew = (s: FocusSession, countAsAdded: boolean) => {
    const sig = `${s.date}|${s.startTime}|${s.durationMinutes}|${s.note}`;
    if (sessionIds.has(s.id) || sessionSigs.has(sig)) return;
    sessionIds.add(s.id);
    sessionSigs.add(sig);
    mergedSessions.push(s);
    if (countAsAdded) summary.sessionsAdded += 1;
  };

  local.focusSessions.forEach((s) => addSessionIfNew(s, false));
  incoming.focusSessions.forEach((s) => addSessionIfNew(s, true));
  mergedSessions.sort((a, b) =>
    `${b.date}T${b.startTime}`.localeCompare(`${a.date}T${a.startTime}`),
  );

  // Merge daily logs per dateKey without losing accomplishments or notes
  const allLogDates = new Set<string>([
    ...Object.keys(local.dailyLogs),
    ...Object.keys(incoming.dailyLogs),
  ]);
  const mergedLogs: Record<string, DailyLog> = {};

  allLogDates.forEach((dateKey) => {
    const loc = local.dailyLogs[dateKey];
    const inc = incoming.dailyLogs[dateKey];
    if (loc && !inc) {
      mergedLogs[dateKey] = loc;
      return;
    }
    if (!loc && inc) {
      mergedLogs[dateKey] = inc;
      summary.logsMerged += 1;
      return;
    }
    if (loc && inc) {
      // Combine didToday items deduplicating by id or text+time
      const seenIds = new Set<string>();
      const seenSigs = new Set<string>();
      const combinedDid: DidTodayItem[] = [];
      let changed = false;

      loc.didToday.forEach((item) => {
        seenIds.add(item.id);
        seenSigs.add(`${item.createdAt}|${item.text}`);
        combinedDid.push(item);
      });
      inc.didToday.forEach((item) => {
        const sig = `${item.createdAt}|${item.text}`;
        if (!seenIds.has(item.id) && !seenSigs.has(sig)) {
          seenIds.add(item.id);
          seenSigs.add(sig);
          combinedDid.push(item);
          changed = true;
        }
      });
      combinedDid.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      const locNotes = (loc.notes || '').trim();
      const incNotes = (inc.notes || '').trim();
      let notes = loc.notes;
      if (!locNotes && incNotes) {
        notes = incNotes;
        changed = true;
      } else if (locNotes && incNotes && !locNotes.includes(incNotes)) {
        if (incNotes.includes(locNotes)) {
          notes = incNotes;
          changed = true;
        } else {
          notes = `${locNotes}\n\n---\n${incNotes}`;
          changed = true;
        }
      }

      const focusGoalMinutes =
        loc.focusGoalMinutes ||
        inc.focusGoalMinutes ||
        local.preferences.defaultDailyFocusGoalMinutes;

      const combinedHourly: Record<string, string> = {
        ...(inc.hourlyLogs || {}),
        ...(loc.hourlyLogs || {}),
      };
      const hasHourly = Object.keys(combinedHourly).length > 0;
      if (inc.hourlyLogs && !loc.hourlyLogs) {
        changed = true;
      }

      const locP = loc.topPriorities || [];
      const incP = inc.topPriorities || [];
      const mergedPriorities: NonNullable<DailyLog['topPriorities']> = [];
      for (let i = 0; i < 3; i++) {
        const lp = locP[i];
        const ip = incP[i];
        if (lp && lp.text.trim()) {
          mergedPriorities.push(lp);
        } else if (ip && ip.text.trim()) {
          mergedPriorities.push(ip);
          changed = true;
        } else {
          mergedPriorities.push({text: '', completed: false});
        }
      }
      const hasPriorities = mergedPriorities.some((p) => p.text.trim().length > 0);

      mergedLogs[dateKey] = {
        date: dateKey,
        didToday: combinedDid,
        notes,
        focusGoalMinutes,
        ...(hasHourly ? {hourlyLogs: combinedHourly} : {}),
        ...(hasPriorities ? {topPriorities: mergedPriorities} : {}),
      };
      if (changed) summary.logsMerged += 1;
    }
  });

  // Merge calendar events by uid/id/signature
  const eventKeys = new Set<string>();
  const mergedEvents: CalendarEvent[] = [];
  const addEventIfNew = (e: CalendarEvent, countAsAdded: boolean) => {
    const key = e.uid
      ? `uid:${e.uid}`
      : `sig:${e.date}|${e.title}|${e.startTime || ''}`;
    if (eventKeys.has(key)) return;
    eventKeys.add(key);
    mergedEvents.push(e);
    if (countAsAdded) summary.eventsAdded += 1;
  };
  local.calendarEvents.forEach((e) => addEventIfNew(e, false));
  incoming.calendarEvents.forEach((e) => addEventIfNew(e, true));

  // Merge habits by id
  const habitMap = new Map<string, NonNullable<DiaryData['habits']>[number]>();
  (local.habits || []).forEach((h) => habitMap.set(h.id, h));
  (incoming.habits || []).forEach((h) => {
    if (!habitMap.has(h.id)) habitMap.set(h.id, h);
  });

  // Merge habitLogs per dateKey as union
  const mergedHabitLogs: Record<string, string[]> = {};
  const allHabitDates = new Set<string>([
    ...Object.keys(local.habitLogs || {}),
    ...Object.keys(incoming.habitLogs || {}),
  ]);
  allHabitDates.forEach((dk) => {
    const union = new Set<string>([
      ...((local.habitLogs || {})[dk] || []),
      ...((incoming.habitLogs || {})[dk] || []),
    ]);
    if (union.size > 0) mergedHabitLogs[dk] = Array.from(union);
  });

  // Merge habitSlips per dateKey as union (excluding any id marked maintained)
  const mergedHabitSlips: Record<string, string[]> = {};
  const allSlipDates = new Set<string>([
    ...Object.keys(local.habitSlips || {}),
    ...Object.keys(incoming.habitSlips || {}),
  ]);
  allSlipDates.forEach((dk) => {
    const maintained = new Set<string>(mergedHabitLogs[dk] || []);
    const union = new Set<string>([
      ...((local.habitSlips || {})[dk] || []),
      ...((incoming.habitSlips || {})[dk] || []),
    ]);
    maintained.forEach((id) => union.delete(id));
    if (union.size > 0) mergedHabitSlips[dk] = Array.from(union);
  });

  // Merge revisions by id (prefer higher stage / later lastReviewedDate)
  const revMap = new Map<string, NonNullable<DiaryData['revisions']>[number]>();
  (local.revisions || []).forEach((r) => revMap.set(r.id, r));
  (incoming.revisions || []).forEach((r) => {
    const existing = revMap.get(r.id);
    if (
      !existing ||
      r.stage > existing.stage ||
      (r.lastReviewedDate || '') > (existing.lastReviewedDate || '')
    ) {
      revMap.set(r.id, r);
    }
  });

  // Merge weeklyReviews by weekStart (keep newest updatedAt)
  const mergedReviews: Record<
    string,
    NonNullable<DiaryData['weeklyReviews']>[string]
  > = {...(local.weeklyReviews || {})};
  Object.entries(incoming.weeklyReviews || {}).forEach(([wk, rev]) => {
    const existing = mergedReviews[wk];
    if (!existing || (rev.updatedAt || '') > (existing.updatedAt || '')) {
      mergedReviews[wk] = rev;
    }
  });

  // Merge goals by id
  const goalMap = new Map<string, NonNullable<DiaryData['goals']>[number]>();
  (local.goals || []).forEach((g) => goalMap.set(g.id, g));
  (incoming.goals || []).forEach((g) => {
    if (!goalMap.has(g.id)) goalMap.set(g.id, g);
  });

  // Merge distractions by id
  const distMap = new Map<
    string,
    NonNullable<DiaryData['distractions']>[number]
  >();
  (local.distractions || []).forEach((d) => distMap.set(d.id, d));
  (incoming.distractions || []).forEach((d) => {
    if (!distMap.has(d.id)) distMap.set(d.id, d);
  });

  const merged: DiaryData = {
    version: 1,
    tasks: mergedTasks,
    focusSessions: mergedSessions,
    dailyLogs: mergedLogs,
    calendarEvents: mergedEvents,
    habits: Array.from(habitMap.values()),
    habitLogs: mergedHabitLogs,
    habitSlips: mergedHabitSlips,
    revisions: Array.from(revMap.values()),
    weeklyReviews: mergedReviews,
    goals: Array.from(goalMap.values()),
    distractions: Array.from(distMap.values()),
    preferences: {
      ...local.preferences,
      hasSampleData:
        Boolean(local.preferences.hasSampleData) ||
        Boolean(incoming.preferences.hasSampleData),
      pinnedQuotes: getPinnedQuotes({
        pinnedQuote: undefined,
        pinnedQuotes: [
          ...getPinnedQuotes(local.preferences),
          ...getPinnedQuotes(incoming.preferences),
        ],
      }).slice(0, MAX_PINNED_QUOTES),
      customQuotes: getCustomQuotes({
        customQuotes: [
          ...getCustomQuotes(local.preferences),
          ...getCustomQuotes(incoming.preferences),
        ],
      }),
    },
  };

  return {merged, summary};
}

export async function encodeCompactSyncCode(data: DiaryData): Promise<string> {
  const payload = JSON.stringify({
    version: 1,
    tasks: data.tasks,
    focusSessions: data.focusSessions,
    dailyLogs: data.dailyLogs,
    calendarEvents: data.calendarEvents,
    habits: data.habits || [],
    habitLogs: data.habitLogs || {},
    habitSlips: data.habitSlips || {},
    revisions: data.revisions || [],
    weeklyReviews: data.weeklyReviews || {},
    goals: data.goals || [],
    distractions: data.distractions || [],
    preferences: {
      defaultFocusDuration: data.preferences.defaultFocusDuration,
      defaultDailyFocusGoalMinutes:
        data.preferences.defaultDailyFocusGoalMinutes,
      defaultDailySessionTarget: data.preferences.defaultDailySessionTarget,
      soundEnabled: data.preferences.soundEnabled,
      autoBreakEnabled: data.preferences.autoBreakEnabled,
      breakDurationMinutes: data.preferences.breakDurationMinutes,
      pinnedQuotes: getPinnedQuotes(data.preferences),
      customQuotes: getCustomQuotes(data.preferences),
    },
  });

  const utf8 = new TextEncoder().encode(payload);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(utf8);
      writer.close();
      const compressedBuffer = await new Response(cs.readable).arrayBuffer();
      return `DEVLOG1:${bytesToBase64(new Uint8Array(compressedBuffer))}`;
    } catch {
      // Fallback below
    }
  }

  return `DEVLOG0:${bytesToBase64(utf8)}`;
}

export async function decodeCompactSyncCode(raw: string): Promise<DiaryData> {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Sync code is empty.');
  }

  if (trimmed.startsWith('DEVLOG1:')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decompress DEVLOG1 codes. Use a .json file instead.');
    }
    const bytes = base64ToBytes(trimmed.slice('DEVLOG1:'.length));
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes as BufferSource);
    writer.close();
    const jsonText = await new Response(ds.readable).text();
    return normalizeDiaryData(JSON.parse(jsonText) as Partial<DiaryData>);
  }

  if (trimmed.startsWith('DEVLOG0:')) {
    const bytes = base64ToBytes(trimmed.slice('DEVLOG0:'.length));
    const jsonText = new TextDecoder().decode(bytes);
    return normalizeDiaryData(JSON.parse(jsonText) as Partial<DiaryData>);
  }

  // Also accept raw pasted JSON directly
  return normalizeDiaryData(JSON.parse(trimmed) as Partial<DiaryData>);
}

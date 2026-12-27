import type {
  CalendarEvent,
  DailyLog,
  DiaryData,
  DidTodayItem,
  FocusSession,
  Task,
} from '../types';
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

      mergedLogs[dateKey] = {
        date: dateKey,
        didToday: combinedDid,
        notes,
        focusGoalMinutes,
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

  const merged: DiaryData = {
    version: 1,
    tasks: mergedTasks,
    focusSessions: mergedSessions,
    dailyLogs: mergedLogs,
    calendarEvents: mergedEvents,
    preferences: {
      ...local.preferences,
      hasSampleData:
        Boolean(local.preferences.hasSampleData) ||
        Boolean(incoming.preferences.hasSampleData),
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
    preferences: {
      defaultFocusDuration: data.preferences.defaultFocusDuration,
      defaultDailyFocusGoalMinutes:
        data.preferences.defaultDailyFocusGoalMinutes,
      defaultDailySessionTarget: data.preferences.defaultDailySessionTarget,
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

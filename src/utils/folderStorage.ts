import type {DiaryData} from '../types';
import {generateIcsContent} from './ics';
import {
  generateDayMarkdown,
  generateFolderReadme,
  getActiveDatesForExport,
} from './markdown';

export const LOCAL_STORAGE_KEY = 'devlog_offline_diary_v1';
const HANDLE_DB_NAME = 'devlog_fs_handles';
const HANDLE_STORE_NAME = 'handles';
const HANDLE_KEY = 'diary-folder';

export interface FileSystemDirectoryHandleLike {
  name: string;
  getFileHandle: (
    name: string,
    options?: {create?: boolean},
  ) => Promise<{
    getFile: () => Promise<File>;
    createWritable: () => Promise<{
      write: (content: string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
  getDirectoryHandle: (
    name: string,
    options?: {create?: boolean},
  ) => Promise<FileSystemDirectoryHandleLike>;
  queryPermission?: (opts: {mode: 'read' | 'readwrite'}) => Promise<PermissionState>;
  requestPermission?: (opts: {mode: 'read' | 'readwrite'}) => Promise<PermissionState>;
}

export function isFolderPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as {showDirectoryPicker?: unknown})
      .showDirectoryPicker === 'function'
  );
}

export function createEmptyDiaryData(): DiaryData {
  return {
    version: 1,
    tasks: [],
    focusSessions: [],
    dailyLogs: {},
    calendarEvents: [],
    habits: [],
    habitLogs: {},
    habitSlips: {},
    revisions: [],
    weeklyReviews: {},
    goals: [],
    distractions: [],
    preferences: {
      theme: 'dark',
      defaultFocusDuration: 25,
      defaultDailyFocusGoalMinutes: 120,
      defaultDailySessionTarget: 4,
      hasSampleData: false,
      soundEnabled: true,
      autoBreakEnabled: true,
      breakDurationMinutes: 5,
    },
  };
}

export function loadFromLocalStorage(): DiaryData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createEmptyDiaryData();
    const parsed = JSON.parse(raw) as Partial<DiaryData>;
    const defaults = createEmptyDiaryData();
    return {
      version: 1,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      focusSessions: Array.isArray(parsed.focusSessions)
        ? parsed.focusSessions
        : [],
      dailyLogs:
        parsed.dailyLogs && typeof parsed.dailyLogs === 'object'
          ? parsed.dailyLogs
          : {},
      calendarEvents: Array.isArray(parsed.calendarEvents)
        ? parsed.calendarEvents
        : [],
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      habitLogs:
        parsed.habitLogs && typeof parsed.habitLogs === 'object'
          ? parsed.habitLogs
          : {},
      habitSlips:
        parsed.habitSlips && typeof parsed.habitSlips === 'object'
          ? parsed.habitSlips
          : {},
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : [],
      weeklyReviews:
        parsed.weeklyReviews && typeof parsed.weeklyReviews === 'object'
          ? parsed.weeklyReviews
          : {},
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      distractions: Array.isArray(parsed.distractions)
        ? parsed.distractions
        : [],
      preferences: {
        ...defaults.preferences,
        ...(parsed.preferences || {}),
      },
    };
  } catch {
    return createEmptyDiaryData();
  }
}

export function saveToLocalStorage(data: DiaryData): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues quietly
  }
}

function openHandleDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(HANDLE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE_NAME)) {
        db.createObjectStore(HANDLE_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveFolderHandleToIDB(
  handle: FileSystemDirectoryHandleLike,
): Promise<void> {
  try {
    const db = await openHandleDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).put(handle, HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB errors
  }
}

export async function getStoredFolderHandle(): Promise<FileSystemDirectoryHandleLike | null> {
  try {
    const db = await openHandleDB();
    return await new Promise<FileSystemDirectoryHandleLike | null>(
      (resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE_NAME, 'readonly');
        const req = tx.objectStore(HANDLE_STORE_NAME).get(HANDLE_KEY);
        req.onsuccess = () =>
          resolve((req.result as FileSystemDirectoryHandleLike) || null);
        req.onerror = () => reject(req.error);
      },
    );
  } catch {
    return null;
  }
}

export async function clearStoredFolderHandle(): Promise<void> {
  try {
    const db = await openHandleDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).delete(HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function pickLocalFolder(): Promise<FileSystemDirectoryHandleLike> {
  const picker = (
    window as unknown as {
      showDirectoryPicker: (options?: {
        id?: string;
        mode?: 'read' | 'readwrite';
      }) => Promise<FileSystemDirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  return picker({id: 'devlog-diary-folder', mode: 'readwrite'});
}

export async function ensureReadWritePermission(
  handle: FileSystemDirectoryHandleLike,
  requestIfNeeded: boolean,
): Promise<boolean> {
  if (!handle.queryPermission) return true;
  const current = await handle.queryPermission({mode: 'readwrite'});
  if (current === 'granted') return true;
  if (requestIfNeeded && handle.requestPermission) {
    const requested = await handle.requestPermission({mode: 'readwrite'});
    return requested === 'granted';
  }
  return false;
}

async function writeTextFile(
  dir: FileSystemDirectoryHandleLike,
  filename: string,
  content: string,
): Promise<void> {
  const fileHandle = await dir.getFileHandle(filename, {create: true});
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function readDiaryFromFolder(
  dir: FileSystemDirectoryHandleLike,
): Promise<DiaryData | null> {
  try {
    const fileHandle = await dir.getFileHandle('diary-data.json');
    const file = await fileHandle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text) as DiaryData;
    if (!parsed || typeof parsed !== 'object') return null;
    const defaults = createEmptyDiaryData();
    return {
      version: 1,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      focusSessions: Array.isArray(parsed.focusSessions)
        ? parsed.focusSessions
        : [],
      dailyLogs:
        parsed.dailyLogs && typeof parsed.dailyLogs === 'object'
          ? parsed.dailyLogs
          : {},
      calendarEvents: Array.isArray(parsed.calendarEvents)
        ? parsed.calendarEvents
        : [],
      preferences: {
        ...defaults.preferences,
        ...(parsed.preferences || {}),
        folderName: dir.name,
      },
    };
  } catch {
    return null;
  }
}

export async function syncDiaryToFolder(
  dir: FileSystemDirectoryHandleLike,
  data: DiaryData,
  specificDayKey?: string,
): Promise<number> {
  // Always write structured snapshot, calendar export, and README
  await writeTextFile(dir, 'diary-data.json', JSON.stringify(data, null, 2));
  await writeTextFile(dir, 'README.md', generateFolderReadme());
  await writeTextFile(
    dir,
    'calendar.ics',
    generateIcsContent(data.calendarEvents, data.focusSessions, true),
  );

  // Write human-readable daily markdown logs into daily-logs/
  const logsDir = await dir.getDirectoryHandle('daily-logs', {create: true});
  const datesToWrite = specificDayKey
    ? [specificDayKey]
    : getActiveDatesForExport(data);

  for (const dateKey of datesToWrite) {
    const md = generateDayMarkdown(dateKey, data);
    await writeTextFile(logsDir, `${dateKey}.md`, md);
  }

  return datesToWrite.length;
}

export function triggerDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

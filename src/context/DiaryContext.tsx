import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  ActiveTimerState,
  CalendarEvent,
  DailyLog,
  DaySummary,
  DiaryData,
  FocusSession,
  SidebarView,
  StreakStats,
  Task,
  UserPreferences,
} from '../types';
import {
  buildDaySummaryMap,
  computeStreaks,
  formatTimeHHMM,
  getDaySummary,
  getTodayKey,
  toDateKey,
} from '../utils/dateUtils';
import {
  clearStoredFolderHandle,
  createEmptyDiaryData,
  ensureReadWritePermission,
  type FileSystemDirectoryHandleLike,
  getStoredFolderHandle,
  isFolderPickerSupported,
  loadFromLocalStorage,
  pickLocalFolder,
  readDiaryFromFolder,
  saveFolderHandleToIDB,
  saveToLocalStorage,
  syncDiaryToFolder,
  triggerDownload,
} from '../utils/folderStorage';
import {generateIcsContent, parseIcsContent} from '../utils/ics';
import {
  generateDayMarkdown,
  generateFullDiaryMarkdown,
} from '../utils/markdown';
import {generateSampleYearData} from '../utils/sampleData';
import {mergeDiaryData, type MergeSummary} from '../utils/syncMerge';
import {getTaskMyDayDate, taskMatchesList} from '../utils/taskRules';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'default' | 'success' | 'error';
}

interface DiaryContextValue {
  data: DiaryData;
  activeView: SidebarView;
  setActiveView: (view: SidebarView) => void;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  desktopSidebarOpen: boolean;
  setDesktopSidebarOpen: (open: boolean) => void;

  // Derived analytics
  summaryMap: Map<string, DaySummary>;
  streaks: StreakStats;
  getSummaryForDate: (dateKey: string) => DaySummary;
  listCounts: {
    myDay: number;
    important: number;
    planned: number;
    tasks: number;
    assigned: number;
  };

  // Theme & Preferences
  toggleTheme: () => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;

  // Tasks
  addTask: (input: Partial<Task> & {title: string}) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTaskComplete: (id: string) => void;
  deleteTask: (id: string) => void;

  // Daily Logs ("What I did today", notes, focus target)
  addDidTodayItem: (dateKey: string, text: string) => void;
  deleteDidTodayItem: (dateKey: string, itemId: string) => void;
  updateDayNotes: (dateKey: string, notes: string) => void;
  updateDayFocusGoal: (dateKey: string, goalMinutes: number) => void;

  // Focus Sessions & Live Timer
  timer: ActiveTimerState;
  setTimerDuration: (minutes: number) => void;
  setTimerLinkedTask: (taskId?: string) => void;
  setTimerNote: (note: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  finishAndLogTimer: () => void;
  addManualFocusSession: (input: {
    date: string;
    durationMinutes: number;
    taskId?: string;
    note?: string;
  }) => void;
  moveFocusSessionDate: (id: string, newDate: string) => void;
  deleteFocusSession: (id: string) => void;

  // Calendar Events & Offline .ics
  addCalendarEvent: (input: Omit<CalendarEvent, 'id'>) => void;
  deleteCalendarEvent: (id: string) => void;
  importIcsText: (icsText: string) => {added: number; skipped: number};
  exportIcsFile: (includeFocusSessions?: boolean) => void;

  // Local Folder & Exports
  folderSupported: boolean;
  folderHandle: FileSystemDirectoryHandleLike | null;
  folderNeedsReconnect: boolean;
  storedFolderName: string | null;
  isSyncingFolder: boolean;
  connectLocalFolder: () => Promise<void>;
  reconnectStoredFolder: () => Promise<void>;
  disconnectLocalFolder: () => Promise<void>;
  syncNowToFolder: () => Promise<void>;
  exportDayMarkdown: (dateKey: string) => void;
  exportFullMarkdown: () => void;
  exportJsonBackup: () => void;
  importJsonBackup: (jsonText: string) => boolean;
  mergeIncomingData: (incoming: Partial<DiaryData>) => MergeSummary;

  // Sample Preview & Reset
  loadSampleData: () => void;
  clearAllData: () => void;

  // Toast notifications
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const DiaryContext = createContext<DiaryContextValue | null>(null);

export const DiaryProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [data, setData] = useState<DiaryData>(() => loadFromLocalStorage());
  const [activeView, setActiveView] = useState<SidebarView>('my-day');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpenState] = useState<boolean>(
    () => {
      try {
        const stored = localStorage.getItem('devlog_sidebar_open');
        return stored === null ? true : stored === 'true';
      } catch {
        return true;
      }
    },
  );
  const setDesktopSidebarOpen = useCallback((open: boolean) => {
    setDesktopSidebarOpenState(open);
    try {
      localStorage.setItem('devlog_sidebar_open', String(open));
    } catch {
      // ignore
    }
  }, []);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Local folder state
  const folderSupported = isFolderPickerSupported();
  const [folderHandle, setFolderHandle] =
    useState<FileSystemDirectoryHandleLike | null>(null);
  const [storedHandleCandidate, setStoredHandleCandidate] =
    useState<FileSystemDirectoryHandleLike | null>(null);
  const [isSyncingFolder, setIsSyncingFolder] = useState(false);

  // Live Focus Timer state (persists across view changes)
  const [timer, setTimer] = useState<ActiveTimerState>(() => ({
    status: 'idle',
    durationMinutes: data.preferences.defaultFocusDuration || 25,
    remainingSeconds: (data.preferences.defaultFocusDuration || 25) * 60,
    endTimestamp: null,
    startedAtIso: null,
    linkedTaskId: undefined,
    sessionNote: '',
  }));

  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'default') => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), {id, text, tone}]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Keep <html> dark class and theme-color synced
  useEffect(() => {
    const root = document.documentElement;
    if (data.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        data.preferences.theme === 'dark' ? '#0d1117' : '#ffffff',
      );
    }
  }, [data.preferences.theme]);

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [searchOpen]);

  // Check IndexedDB for previously linked folder handle on boot
  useEffect(() => {
    if (!folderSupported) return;
    getStoredFolderHandle().then(async (handle) => {
      if (!handle) return;
      const hasPerm = await ensureReadWritePermission(handle, false);
      if (hasPerm) {
        setFolderHandle(handle);
        setStoredHandleCandidate(null);
      } else {
        setStoredHandleCandidate(handle);
      }
    });
  }, [folderSupported]);

  // Persist to localStorage whenever data changes
  useEffect(() => {
    saveToLocalStorage(data);
  }, [data]);

  // Debounced auto-sync to connected local folder
  const dataRef = useRef(data);
  dataRef.current = data;
  const syncTimerRef = useRef<number | null>(null);
  const initialMountRef = useRef(true);

  useEffect(() => {
    if (initialMountRef.current) {
      initialMountRef.current = false;
      return;
    }
    if (!folderHandle) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(async () => {
      try {
        setIsSyncingFolder(true);
        await syncDiaryToFolder(folderHandle, dataRef.current, selectedDate);
        setData((prev) => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            folderName: folderHandle.name,
            lastSavedAt: new Date().toISOString(),
          },
        }));
      } catch {
        // Handle silently if permission was revoked
      } finally {
        setIsSyncingFolder(false);
      }
    }, 900);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [data.tasks, data.focusSessions, data.dailyLogs, data.calendarEvents, folderHandle, selectedDate]);

  // Derived helpers
  const summaryMap = useMemo(() => buildDaySummaryMap(data), [data]);
  const streaks = useMemo(() => computeStreaks(data), [data]);

  const getSummaryForDate = useCallback(
    (dateKey: string): DaySummary => {
      const existing = summaryMap.get(dateKey);
      if (existing) return existing;
      return getDaySummary(
        dateKey,
        data.focusSessions,
        data.dailyLogs,
        data.tasks,
        data.calendarEvents,
        data.preferences.defaultDailyFocusGoalMinutes || 120,
      );
    },
    [summaryMap, data],
  );

  const listCounts = useMemo(() => {
    const today = getTodayKey();
    const open = data.tasks.filter((t) => !t.completed);
    return {
      myDay: open.filter(
        (t) => taskMatchesList(t, 'my-day') && getTaskMyDayDate(t) === today,
      ).length,
      important: open.filter((t) => taskMatchesList(t, 'important')).length,
      planned: open.filter((t) => taskMatchesList(t, 'planned')).length,
      tasks: open.filter((t) => taskMatchesList(t, 'tasks')).length,
      assigned: open.filter((t) => taskMatchesList(t, 'assigned')).length,
    };
  }, [data.tasks]);

  // Preferences
  const toggleTheme = useCallback(() => {
    setData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        theme: prev.preferences.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        ...patch,
      },
    }));
  }, []);

  // Tasks
  const addTask = useCallback(
    (input: Partial<Task> & {title: string}): Task => {
      const inferredScope =
        input.listScope ||
        (input.important
          ? 'important'
          : input.isMyDay
            ? 'my-day'
            : input.dueDate
              ? 'planned'
              : input.assignedToMe
                ? 'assigned'
                : 'tasks');
      const newTask: Task = {
        id: crypto.randomUUID(),
        title: input.title.trim(),
        notes: input.notes || '',
        completed: Boolean(input.completed),
        important: inferredScope === 'important' || Boolean(input.important),
        isMyDay: inferredScope === 'my-day',
        myDayDate:
          inferredScope === 'my-day'
            ? input.myDayDate || getTodayKey()
            : undefined,
        dueDate: input.dueDate || undefined,
        deadlineNote: input.deadlineNote?.trim() || undefined,
        listScope: inferredScope,
        assignedToMe:
          inferredScope === 'assigned' || inferredScope === 'important',
        assigneeLabel:
          inferredScope === 'assigned' || inferredScope === 'important'
            ? input.assigneeLabel || 'Me'
            : undefined,
        tags: input.tags || [],
        createdAt: new Date().toISOString(),
        completedAt: input.completed ? new Date().toISOString() : undefined,
      };
      setData((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      return newTask;
    },
    [],
  );

  const updateTask = useCallback((id: string, patch: Partial<Task>) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? {...t, ...patch} : t)),
    }));
  }, []);

  const toggleTaskComplete = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const completed = !t.completed;
        return {
          ...t,
          completed,
          completedAt: completed ? new Date().toISOString() : undefined,
        };
      }),
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  // Daily Logs
  const ensureLog = (
    logs: Record<string, DailyLog>,
    dateKey: string,
    defaultGoal: number,
  ): DailyLog =>
    logs[dateKey] || {
      date: dateKey,
      didToday: [],
      notes: '',
      focusGoalMinutes: defaultGoal,
    };

  const addDidTodayItem = useCallback((dateKey: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setData((prev) => {
      const existing = ensureLog(
        prev.dailyLogs,
        dateKey,
        prev.preferences.defaultDailyFocusGoalMinutes || 120,
      );
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existing,
            didToday: [
              ...existing.didToday,
              {
                id: crypto.randomUUID(),
                text: clean,
                createdAt: formatTimeHHMM(new Date()),
              },
            ],
          },
        },
      };
    });
  }, []);

  const deleteDidTodayItem = useCallback((dateKey: string, itemId: string) => {
    setData((prev) => {
      const existing = prev.dailyLogs[dateKey];
      if (!existing) return prev;
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existing,
            didToday: existing.didToday.filter((i) => i.id !== itemId),
          },
        },
      };
    });
  }, []);

  const updateDayNotes = useCallback((dateKey: string, notes: string) => {
    setData((prev) => {
      const existing = ensureLog(
        prev.dailyLogs,
        dateKey,
        prev.preferences.defaultDailyFocusGoalMinutes || 120,
      );
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...existing,
            notes,
          },
        },
      };
    });
  }, []);

  const updateDayFocusGoal = useCallback(
    (dateKey: string, goalMinutes: number) => {
      const safeGoal = Math.max(10, Math.min(720, Math.round(goalMinutes)));
      setData((prev) => {
        const existing = ensureLog(
          prev.dailyLogs,
          dateKey,
          prev.preferences.defaultDailyFocusGoalMinutes || 120,
        );
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...existing,
              focusGoalMinutes: safeGoal,
            },
          },
        };
      });
    },
    [],
  );

  // Focus Session Logging
  const logCompletedSession = useCallback(
    (
      durationMinutes: number,
      targetMinutes: number,
      startedAtIso: string | null,
      linkedTaskId?: string,
      note?: string,
    ) => {
      const endDate = new Date();
      const startDate = startedAtIso
        ? new Date(startedAtIso)
        : new Date(endDate.getTime() - durationMinutes * 60000);
      const sessionDateKey = toDateKey(startDate);
      const task = linkedTaskId
        ? dataRef.current.tasks.find((t) => t.id === linkedTaskId)
        : undefined;

      const session: FocusSession = {
        id: crypto.randomUUID(),
        date: sessionDateKey,
        startTime: formatTimeHHMM(startDate),
        endTime: formatTimeHHMM(endDate),
        durationMinutes: Math.max(1, Math.round(durationMinutes)),
        targetMinutes: Math.max(1, Math.round(targetMinutes)),
        taskId: task?.id,
        taskTitle: task?.title,
        note: (note || '').trim(),
        completed: true,
      };

      setData((prev) => ({
        ...prev,
        focusSessions: [session, ...prev.focusSessions],
      }));
      pushToast(
        sessionDateKey === getTodayKey()
          ? `Logged ${session.durationMinutes}m focus session`
          : `Logged ${session.durationMinutes}m focus session on ${sessionDateKey}`,
        'success',
      );
    },
    [pushToast],
  );

  // Live timer ticking using exact endTimestamp delta
  useEffect(() => {
    if (timer.status !== 'running' || !timer.endTimestamp) return;
    const interval = window.setInterval(() => {
      const remaining = Math.ceil((timer.endTimestamp! - Date.now()) / 1000);
      if (remaining <= 0) {
        window.clearInterval(interval);
        const snap = timer;
        logCompletedSession(
          snap.durationMinutes,
          snap.durationMinutes,
          snap.startedAtIso,
          snap.linkedTaskId,
          snap.sessionNote,
        );
        setTimer((prev) => ({
          ...prev,
          status: 'idle',
          remainingSeconds: prev.durationMinutes * 60,
          endTimestamp: null,
          startedAtIso: null,
          sessionNote: '',
        }));
      } else {
        setTimer((prev) => ({...prev, remainingSeconds: remaining}));
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [timer.status, timer.endTimestamp, timer.durationMinutes, timer.startedAtIso, timer.linkedTaskId, timer.sessionNote, logCompletedSession]);

  const setTimerDuration = useCallback((minutes: number) => {
    const safe = Math.max(1, Math.min(240, Math.round(minutes)));
    setTimer((prev) => ({
      ...prev,
      status: 'idle',
      durationMinutes: safe,
      remainingSeconds: safe * 60,
      endTimestamp: null,
      startedAtIso: null,
    }));
    setData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        defaultFocusDuration: safe,
      },
    }));
  }, []);

  const setTimerLinkedTask = useCallback((taskId?: string) => {
    setTimer((prev) => ({...prev, linkedTaskId: taskId}));
  }, []);

  const setTimerNote = useCallback((note: string) => {
    setTimer((prev) => ({...prev, sessionNote: note}));
  }, []);

  const startTimer = useCallback(() => {
    setTimer((prev) => {
      const secs =
        prev.remainingSeconds > 0
          ? prev.remainingSeconds
          : prev.durationMinutes * 60;
      return {
        ...prev,
        status: 'running',
        remainingSeconds: secs,
        endTimestamp: Date.now() + secs * 1000,
        startedAtIso: prev.startedAtIso || new Date().toISOString(),
      };
    });
  }, []);

  const pauseTimer = useCallback(() => {
    setTimer((prev) => {
      if (prev.status !== 'running' || !prev.endTimestamp) return prev;
      const remaining = Math.max(
        1,
        Math.ceil((prev.endTimestamp - Date.now()) / 1000),
      );
      return {
        ...prev,
        status: 'paused',
        remainingSeconds: remaining,
        endTimestamp: null,
      };
    });
  }, []);

  const resetTimer = useCallback(() => {
    setTimer((prev) => ({
      ...prev,
      status: 'idle',
      remainingSeconds: prev.durationMinutes * 60,
      endTimestamp: null,
      startedAtIso: null,
    }));
  }, []);

  const finishAndLogTimer = useCallback(() => {
    const elapsedSeconds =
      timer.durationMinutes * 60 - timer.remainingSeconds;
    const minutesToLog =
      elapsedSeconds >= 60
        ? Math.round(elapsedSeconds / 60)
        : timer.durationMinutes;
    logCompletedSession(
      minutesToLog,
      timer.durationMinutes,
      timer.startedAtIso,
      timer.linkedTaskId,
      timer.sessionNote,
    );
    setTimer((prev) => ({
      ...prev,
      status: 'idle',
      remainingSeconds: prev.durationMinutes * 60,
      endTimestamp: null,
      startedAtIso: null,
      sessionNote: '',
    }));
  }, [timer, logCompletedSession]);

  const addManualFocusSession = useCallback(
    (input: {
      date: string;
      durationMinutes: number;
      taskId?: string;
      note?: string;
    }) => {
      const end = new Date();
      const start = new Date(end.getTime() - input.durationMinutes * 60000);
      const task = input.taskId
        ? dataRef.current.tasks.find((t) => t.id === input.taskId)
        : undefined;
      const session: FocusSession = {
        id: crypto.randomUUID(),
        date: input.date,
        startTime: formatTimeHHMM(start),
        endTime: formatTimeHHMM(end),
        durationMinutes: Math.max(1, Math.round(input.durationMinutes)),
        targetMinutes: Math.max(1, Math.round(input.durationMinutes)),
        taskId: task?.id,
        taskTitle: task?.title,
        note: (input.note || '').trim(),
        completed: true,
      };
      setData((prev) => ({
        ...prev,
        focusSessions: [session, ...prev.focusSessions],
      }));
      pushToast(`Added ${session.durationMinutes}m focus session`, 'success');
    },
    [pushToast],
  );

  const moveFocusSessionDate = useCallback(
    (id: string, newDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return;
      setData((prev) => ({
        ...prev,
        focusSessions: prev.focusSessions.map((s) =>
          s.id === id ? {...s, date: newDate} : s,
        ),
      }));
      pushToast(`Moved focus session to ${newDate}`, 'success');
    },
    [pushToast],
  );

  const deleteFocusSession = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      focusSessions: prev.focusSessions.filter((s) => s.id !== id),
    }));
  }, []);

  // Calendar Events & Offline .ics
  const addCalendarEvent = useCallback((input: Omit<CalendarEvent, 'id'>) => {
    const newEvent: CalendarEvent = {
      ...input,
      id: crypto.randomUUID(),
    };
    setData((prev) => ({
      ...prev,
      calendarEvents: [...prev.calendarEvents, newEvent],
    }));
    pushToast(`Added event "${newEvent.title}"`, 'success');
  }, [pushToast]);

  const deleteCalendarEvent = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
    }));
  }, []);

  const importIcsText = useCallback(
    (icsText: string): {added: number; skipped: number} => {
      const parsed = parseIcsContent(icsText);
      let added = 0;
      let skipped = 0;
      setData((prev) => {
        const existingKeys = new Set(
          prev.calendarEvents.map((e) =>
            e.uid
              ? `uid:${e.uid}`
              : `sig:${e.date}|${e.title}|${e.startTime || ''}`,
          ),
        );
        const toAdd: CalendarEvent[] = [];
        for (const ev of parsed) {
          const key = ev.uid
            ? `uid:${ev.uid}`
            : `sig:${ev.date}|${ev.title}|${ev.startTime || ''}`;
          if (existingKeys.has(key)) {
            skipped += 1;
          } else {
            existingKeys.add(key);
            toAdd.push(ev);
            added += 1;
          }
        }
        return {
          ...prev,
          calendarEvents: [...prev.calendarEvents, ...toAdd],
          preferences: {
            ...prev.preferences,
            lastIcsSyncAt: new Date().toISOString(),
          },
        };
      });
      pushToast(
        `Imported ${added} event${added === 1 ? '' : 's'}${skipped > 0 ? ` (${skipped} duplicates skipped)` : ''}`,
        'success',
      );
      return {added, skipped};
    },
    [pushToast],
  );

  const exportIcsFile = useCallback(
    (includeFocusSessions = true) => {
      const content = generateIcsContent(
        data.calendarEvents,
        data.focusSessions,
        includeFocusSessions,
      );
      triggerDownload(
        `devlog-calendar-${getTodayKey()}.ics`,
        content,
        'text/calendar;charset=utf-8',
      );
      pushToast('Exported .ics calendar file', 'success');
    },
    [data.calendarEvents, data.focusSessions, pushToast],
  );

  // Local Folder Operations
  const connectLocalFolder = useCallback(async () => {
    if (!folderSupported) {
      pushToast(
        'Direct folder access requires Chrome or Edge. Use Export / Backup instead.',
        'error',
      );
      return;
    }
    try {
      const handle = await pickLocalFolder();
      setIsSyncingFolder(true);
      await saveFolderHandleToIDB(handle);
      const existingData = await readDiaryFromFolder(handle);
      const hasCurrentLocalData =
        dataRef.current.tasks.length > 0 ||
        dataRef.current.focusSessions.length > 0 ||
        Object.keys(dataRef.current.dailyLogs).length > 0;

      setFolderHandle(handle);
      setStoredHandleCandidate(null);

      if (existingData && !hasCurrentLocalData) {
        setData({
          ...existingData,
          preferences: {
            ...existingData.preferences,
            folderName: handle.name,
            lastSavedAt: new Date().toISOString(),
          },
        });
        pushToast(`Loaded diary from folder "${handle.name}"`, 'success');
      } else {
        const count = await syncDiaryToFolder(handle, dataRef.current);
        setData((prev) => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            folderName: handle.name,
            lastSavedAt: new Date().toISOString(),
          },
        }));
        pushToast(
          `Connected "${handle.name}" (${count} Markdown log${count === 1 ? '' : 's'} synced)`,
          'success',
        );
      }
    } catch (err) {
      const errorObj = err as {name?: string};
      if (errorObj?.name === 'AbortError') return;
      pushToast(
        'Could not open folder picker here. Run locally in Chrome/Edge or use Markdown/JSON exports.',
        'error',
      );
    } finally {
      setIsSyncingFolder(false);
    }
  }, [folderSupported, pushToast]);

  const reconnectStoredFolder = useCallback(async () => {
    if (!storedHandleCandidate) {
      await connectLocalFolder();
      return;
    }
    try {
      const granted = await ensureReadWritePermission(
        storedHandleCandidate,
        true,
      );
      if (!granted) {
        pushToast('Folder permission was declined.', 'error');
        return;
      }
      setFolderHandle(storedHandleCandidate);
      setStoredHandleCandidate(null);
      await syncDiaryToFolder(storedHandleCandidate, dataRef.current);
      setData((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          folderName: storedHandleCandidate.name,
          lastSavedAt: new Date().toISOString(),
        },
      }));
      pushToast(`Reconnected "${storedHandleCandidate.name}"`, 'success');
    } catch {
      await connectLocalFolder();
    }
  }, [storedHandleCandidate, connectLocalFolder, pushToast]);

  const disconnectLocalFolder = useCallback(async () => {
    await clearStoredFolderHandle();
    setFolderHandle(null);
    setStoredHandleCandidate(null);
    setData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        folderName: undefined,
      },
    }));
    pushToast('Disconnected local folder (data stays saved in browser)', 'default');
  }, [pushToast]);

  const syncNowToFolder = useCallback(async () => {
    if (!folderHandle) {
      await connectLocalFolder();
      return;
    }
    try {
      setIsSyncingFolder(true);
      const count = await syncDiaryToFolder(folderHandle, dataRef.current);
      setData((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          lastSavedAt: new Date().toISOString(),
        },
      }));
      pushToast(
        `Saved diary & ${count} Markdown file${count === 1 ? '' : 's'} to "${folderHandle.name}"`,
        'success',
      );
    } catch {
      pushToast('Folder write failed. Please reconnect the folder.', 'error');
    } finally {
      setIsSyncingFolder(false);
    }
  }, [folderHandle, connectLocalFolder, pushToast]);

  // Exports & Imports
  const exportDayMarkdown = useCallback(
    (dateKey: string) => {
      const md = generateDayMarkdown(dateKey, data);
      triggerDownload(
        `${dateKey}.md`,
        md,
        'text/markdown;charset=utf-8',
      );
      pushToast(`Exported ${dateKey}.md`, 'success');
    },
    [data, pushToast],
  );

  const exportFullMarkdown = useCallback(() => {
    const md = generateFullDiaryMarkdown(data);
    triggerDownload(
      `devlog-diary-${getTodayKey()}.md`,
      md,
      'text/markdown;charset=utf-8',
    );
    pushToast('Exported complete diary Markdown file', 'success');
  }, [data, pushToast]);

  const exportJsonBackup = useCallback(() => {
    triggerDownload(
      `devlog-backup-${getTodayKey()}.json`,
      JSON.stringify(data, null, 2),
      'application/json;charset=utf-8',
    );
    pushToast('Exported JSON backup', 'success');
  }, [data, pushToast]);

  const importJsonBackup = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<DiaryData>;
        const defaults = createEmptyDiaryData();
        const next: DiaryData = {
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
            theme: dataRef.current.preferences.theme,
            folderName: folderHandle?.name || parsed.preferences?.folderName,
            clearPasswordHash:
              dataRef.current.preferences.clearPasswordHash ||
              parsed.preferences?.clearPasswordHash,
            clearPasswordSalt:
              dataRef.current.preferences.clearPasswordSalt ||
              parsed.preferences?.clearPasswordSalt,
          },
        };
        setData(next);
        pushToast('Imported backup data successfully', 'success');
        return true;
      } catch {
        pushToast('Invalid backup JSON file.', 'error');
        return false;
      }
    },
    [folderHandle, pushToast],
  );

  const mergeIncomingData = useCallback(
    (incoming: Partial<DiaryData>): MergeSummary => {
      const {merged, summary} = mergeDiaryData(dataRef.current, incoming);
      setData(merged);
      const total =
        summary.tasksAdded +
        summary.tasksUpdated +
        summary.sessionsAdded +
        summary.logsMerged +
        summary.eventsAdded;
      pushToast(
        total === 0
          ? 'Already in sync — no new items found'
          : `Merged: +${summary.tasksAdded} tasks, +${summary.sessionsAdded} sessions, ${summary.logsMerged} logs, +${summary.eventsAdded} events`,
        'success',
      );
      return summary;
    },
    [pushToast],
  );

  const loadSampleData = useCallback(() => {
    const sample = generateSampleYearData(dataRef.current.preferences);
    setData(sample);
    pushToast(
      'Loaded sample year preview. You can clear it anytime in Backup & Export.',
      'success',
    );
  }, [pushToast]);

  const clearAllData = useCallback(() => {
    const fresh = createEmptyDiaryData();
    fresh.preferences.theme = dataRef.current.preferences.theme;
    fresh.preferences.folderName = folderHandle?.name;
    fresh.preferences.defaultDailyFocusGoalMinutes =
      dataRef.current.preferences.defaultDailyFocusGoalMinutes;
    fresh.preferences.defaultFocusDuration =
      dataRef.current.preferences.defaultFocusDuration;
    fresh.preferences.clearPasswordHash =
      dataRef.current.preferences.clearPasswordHash;
    fresh.preferences.clearPasswordSalt =
      dataRef.current.preferences.clearPasswordSalt;
    setData(fresh);
    pushToast('Cleared all local diary entries', 'default');
  }, [folderHandle, pushToast]);

  const value: DiaryContextValue = {
    data,
    activeView,
    setActiveView,
    selectedDate,
    setSelectedDate,
    searchOpen,
    setSearchOpen,
    sidebarOpen,
    setSidebarOpen,
    desktopSidebarOpen,
    setDesktopSidebarOpen,
    summaryMap,
    streaks,
    getSummaryForDate,
    listCounts,
    toggleTheme,
    updatePreferences,
    addTask,
    updateTask,
    toggleTaskComplete,
    deleteTask,
    addDidTodayItem,
    deleteDidTodayItem,
    updateDayNotes,
    updateDayFocusGoal,
    timer,
    setTimerDuration,
    setTimerLinkedTask,
    setTimerNote,
    startTimer,
    pauseTimer,
    resetTimer,
    finishAndLogTimer,
    addManualFocusSession,
    moveFocusSessionDate,
    deleteFocusSession,
    addCalendarEvent,
    deleteCalendarEvent,
    importIcsText,
    exportIcsFile,
    folderSupported,
    folderHandle,
    folderNeedsReconnect: Boolean(storedHandleCandidate && !folderHandle),
    storedFolderName:
      folderHandle?.name ||
      storedHandleCandidate?.name ||
      data.preferences.folderName ||
      null,
    isSyncingFolder,
    connectLocalFolder,
    reconnectStoredFolder,
    disconnectLocalFolder,
    syncNowToFolder,
    exportDayMarkdown,
    exportFullMarkdown,
    exportJsonBackup,
    importJsonBackup,
    mergeIncomingData,
    loadSampleData,
    clearAllData,
    toasts,
    pushToast,
    dismissToast,
  };

  return (
    <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>
  );
};

export function useDiary(): DiaryContextValue {
  const ctx = useContext(DiaryContext);
  if (!ctx) throw new Error('useDiary must be used inside DiaryProvider');
  return ctx;
}

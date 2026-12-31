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
  DistractionItem,
  FocusSession,
  GoalCountdown,
  HabitItem,
  RevisionItem,
  SidebarView,
  StreakStats,
  Task,
  UserPreferences,
  WeeklyReview,
} from '../types';
import {
  addDays,
  buildDaySummaryMap,
  computeStreaks,
  EDIT_LOCK_DAYS,
  formatTimeHHMM,
  getDaySummary,
  getTodayKey,
  isDateLocked,
  toDateKey,
} from '../utils/dateUtils';
import {playChime} from '../utils/sound';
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
import {
  getCompletedTaskDateKey,
  getTaskListScope,
  getTaskMyDayDate,
  taskMatchesList,
} from '../utils/taskRules';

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
    revisionsDue: number;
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
  updateDayHourlyLog: (dateKey: string, hourKey: string, text: string) => void;
  updateDayPriority: (
    dateKey: string,
    slotIndex: 0 | 1 | 2,
    text: string,
  ) => void;
  toggleDayPriority: (dateKey: string, slotIndex: 0 | 1 | 2) => void;

  // Focus Sessions & Live Timer
  timer: ActiveTimerState;
  setTimerMode: (
    mode: 'focus' | 'break' | 'stopwatch',
    customMinutes?: number,
    autoStart?: boolean,
  ) => void;
  setTimerDuration: (minutes: number) => void;
  setTimerLinkedTask: (taskId?: string) => void;
  setTimerSubject: (subject: string) => void;
  setTimerNote: (note: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  finishAndLogTimer: () => void;
  addManualFocusSession: (input: {
    date: string;
    durationMinutes: number;
    subject?: string;
    category?: 'focus' | 'life';
    taskId?: string;
    note?: string;
  }) => void;
  moveFocusSessionDate: (id: string, newDate: string) => void;
  updateFocusSessionSubject: (id: string, subject: string) => void;
  toggleFocusSessionCategory: (id: string) => void;
  deleteFocusSession: (id: string) => void;

  // Habits, Revisions, Weekly Reviews, Goals & Distractions
  addHabit: (name: string) => void;
  deleteHabit: (id: string) => void;
  toggleHabitForDate: (habitId: string, dateKey: string) => void;
  toggleHabitSlipForDate: (habitId: string, dateKey: string) => void;
  addRevision: (input: {
    topic: string;
    subject?: string;
    note?: string;
    learnedDate?: string;
  }) => void;
  markRevisionDone: (id: string) => void;
  deleteRevision: (id: string) => void;
  saveWeeklyReview: (input: {
    weekStart: string;
    wentWell: string;
    distracted: string;
    nextGoal: string;
    learnings?: string;
  }) => void;
  markWeeklyLearningsRevised: (weekStart: string) => void;
  addGoal: (input: {title: string; targetDate: string; note?: string}) => void;
  deleteGoal: (id: string) => void;
  addDistraction: (text: string) => void;
  deleteDistraction: (id: string) => void;
  moveDistractionToToday: (id: string) => void;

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
    mode: 'focus',
    status: 'idle',
    durationMinutes: data.preferences.defaultFocusDuration || 25,
    remainingSeconds: (data.preferences.defaultFocusDuration || 25) * 60,
    endTimestamp: null,
    startedAtIso: null,
    linkedTaskId: undefined,
    subject: '',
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

  const notifyLocked = useCallback(
    (dateKey: string) => {
      pushToast(
        `${dateKey} is over ${EDIT_LOCK_DAYS} days old and locked (read-only).`,
        'error',
      );
    },
    [pushToast],
  );

  const isTaskLocked = useCallback((task: Task): boolean => {
    if (getTaskListScope(task) === 'my-day') {
      return isDateLocked(getTaskMyDayDate(task));
    }
    const completedKey = getCompletedTaskDateKey(task);
    return completedKey ? isDateLocked(completedKey) : false;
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
  }, [
    data.tasks,
    data.focusSessions,
    data.dailyLogs,
    data.calendarEvents,
    data.habits,
    data.habitLogs,
    data.habitSlips,
    data.revisions,
    data.weeklyReviews,
    data.goals,
    data.distractions,
    folderHandle,
    selectedDate,
  ]);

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
    const topicRevisionsDue = (data.revisions || []).filter(
      (r) => r.stage < 4 && r.nextReviewDate <= today,
    ).length;
    const weeklyLearningsDue = Object.values(data.weeklyReviews || {}).filter(
      (r) =>
        Boolean(r.learnings && r.learnings.trim().length > 0) &&
        !r.learningsRevisedAt &&
        addDays(r.weekStart, 7) <= today,
    ).length;
    const revisionsDue = topicRevisionsDue + weeklyLearningsDue;
    return {
      myDay: open.filter(
        (t) => taskMatchesList(t, 'my-day') && getTaskMyDayDate(t) === today,
      ).length,
      important: open.filter((t) => taskMatchesList(t, 'important')).length,
      planned: open.filter((t) => taskMatchesList(t, 'planned')).length,
      tasks: open.filter((t) => taskMatchesList(t, 'tasks')).length,
      assigned: open.filter((t) => taskMatchesList(t, 'assigned')).length,
      revisionsDue,
    };
  }, [data.tasks, data.revisions, data.weeklyReviews]);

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

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (existing && isTaskLocked(existing)) {
        notifyLocked(
          getTaskListScope(existing) === 'my-day'
            ? getTaskMyDayDate(existing)
            : getCompletedTaskDateKey(existing) || '',
        );
        return;
      }
      if (patch.myDayDate && isDateLocked(patch.myDayDate)) {
        notifyLocked(patch.myDayDate);
        return;
      }
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? {...t, ...patch} : t)),
      }));
    },
    [isTaskLocked, notifyLocked],
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (existing && isTaskLocked(existing)) {
        notifyLocked(
          getTaskListScope(existing) === 'my-day'
            ? getTaskMyDayDate(existing)
            : getCompletedTaskDateKey(existing) || '',
        );
        return;
      }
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
    },
    [isTaskLocked, notifyLocked],
  );

  const deleteTask = useCallback(
    (id: string) => {
      const existing = dataRef.current.tasks.find((t) => t.id === id);
      if (existing && isTaskLocked(existing)) {
        notifyLocked(
          getTaskListScope(existing) === 'my-day'
            ? getTaskMyDayDate(existing)
            : getCompletedTaskDateKey(existing) || '',
        );
        return;
      }
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
    },
    [isTaskLocked, notifyLocked],
  );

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

  const addDidTodayItem = useCallback(
    (dateKey: string, text: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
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
    },
    [notifyLocked],
  );

  const deleteDidTodayItem = useCallback(
    (dateKey: string, itemId: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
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
    },
    [notifyLocked],
  );

  const updateDayNotes = useCallback(
    (dateKey: string, notes: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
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
    },
    [notifyLocked],
  );

  const updateDayFocusGoal = useCallback(
    (dateKey: string, goalMinutes: number) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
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
    [notifyLocked],
  );

  const updateDayHourlyLog = useCallback(
    (dateKey: string, hourKey: string, text: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
      setData((prev) => {
        const existing = ensureLog(
          prev.dailyLogs,
          dateKey,
          prev.preferences.defaultDailyFocusGoalMinutes || 120,
        );
        const nextHourly: Record<string, string> = {
          ...(existing.hourlyLogs || {}),
        };
        if (text.trim().length === 0) {
          delete nextHourly[hourKey];
        } else {
          nextHourly[hourKey] = text;
        }
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...existing,
              hourlyLogs: nextHourly,
            },
          },
        };
      });
    },
    [notifyLocked],
  );

  const updateDayPriority = useCallback(
    (dateKey: string, slotIndex: 0 | 1 | 2, text: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
      setData((prev) => {
        const existing = ensureLog(
          prev.dailyLogs,
          dateKey,
          prev.preferences.defaultDailyFocusGoalMinutes || 120,
        );
        const current = existing.topPriorities || [];
        const nextPriorities = [0, 1, 2].map((idx) => {
          const item = current[idx] || {text: '', completed: false};
          if (idx === slotIndex) {
            return {
              text,
              completed: text.trim().length > 0 ? item.completed : false,
            };
          }
          return item;
        });
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...existing,
              topPriorities: nextPriorities,
            },
          },
        };
      });
    },
    [notifyLocked],
  );

  const toggleDayPriority = useCallback(
    (dateKey: string, slotIndex: 0 | 1 | 2) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
      setData((prev) => {
        const existing = prev.dailyLogs[dateKey];
        if (!existing) return prev;
        const current = existing.topPriorities || [];
        const target = current[slotIndex];
        if (!target || !target.text.trim()) return prev;
        const nextPriorities = [0, 1, 2].map((idx) => {
          const item = current[idx] || {text: '', completed: false};
          return idx === slotIndex
            ? {...item, completed: !item.completed}
            : item;
        });
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...existing,
              topPriorities: nextPriorities,
            },
          },
        };
      });
    },
    [notifyLocked],
  );

  // Focus Session Logging
  const logCompletedSession = useCallback(
    (
      durationMinutes: number,
      targetMinutes: number,
      startedAtIso: string | null,
      linkedTaskId?: string,
      note?: string,
      subject?: string,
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
        subject: (subject || '').trim() || undefined,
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

  // Live timer ticking using exact endTimestamp delta (counts down for focus/break, up for stopwatch)
  useEffect(() => {
    if (timer.status !== 'running' || !timer.endTimestamp) return;
    const interval = window.setInterval(() => {
      if (timer.mode === 'stopwatch') {
        const elapsed = Math.max(
          0,
          Math.floor((Date.now() - timer.endTimestamp!) / 1000),
        );
        setTimer((prev) => ({...prev, remainingSeconds: elapsed}));
        return;
      }
      const remaining = Math.ceil((timer.endTimestamp! - Date.now()) / 1000);
      if (remaining <= 0) {
        window.clearInterval(interval);
        const snap = timer;
        const prefs = dataRef.current.preferences;
        const soundOn = prefs.soundEnabled !== false;

        if (snap.mode === 'focus') {
          logCompletedSession(
            snap.durationMinutes,
            snap.durationMinutes,
            snap.startedAtIso,
            snap.linkedTaskId,
            snap.sessionNote,
            snap.subject,
          );
          if (soundOn) playChime('focus-done');

          if (prefs.autoBreakEnabled) {
            const breakMins = Math.max(
              1,
              Math.min(60, prefs.breakDurationMinutes || 5),
            );
            setTimer((prev) => ({
              ...prev,
              mode: 'break',
              status: 'running',
              durationMinutes: breakMins,
              remainingSeconds: breakMins * 60,
              endTimestamp: Date.now() + breakMins * 60 * 1000,
              startedAtIso: new Date().toISOString(),
              sessionNote: '',
            }));
            pushToast(`Break started (${breakMins}m) — rest your eyes`, 'default');
          } else {
            setTimer((prev) => ({
              ...prev,
              status: 'idle',
              remainingSeconds: prev.durationMinutes * 60,
              endTimestamp: null,
              startedAtIso: null,
              sessionNote: '',
            }));
          }
        } else {
          // Break finished -> switch smoothly back to idle Focus mode
          if (soundOn) playChime('break-done');
          const focusMins = prefs.defaultFocusDuration || 25;
          setTimer((prev) => ({
            ...prev,
            mode: 'focus',
            status: 'idle',
            durationMinutes: focusMins,
            remainingSeconds: focusMins * 60,
            endTimestamp: null,
            startedAtIso: null,
          }));
          pushToast('Break complete — ready to focus again', 'success');
        }
      } else {
        setTimer((prev) => ({...prev, remainingSeconds: remaining}));
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [
    timer.mode,
    timer.status,
    timer.endTimestamp,
    timer.durationMinutes,
    timer.startedAtIso,
    timer.linkedTaskId,
    timer.subject,
    timer.sessionNote,
    logCompletedSession,
    pushToast,
  ]);

  const setTimerMode = useCallback(
    (
      mode: 'focus' | 'break' | 'stopwatch',
      customMinutes?: number,
      autoStart = false,
    ) => {
      if (mode === 'stopwatch') {
        setTimer((prev) => ({
          ...prev,
          mode: 'stopwatch',
          status: autoStart ? 'running' : 'idle',
          durationMinutes: 0,
          remainingSeconds: 0,
          endTimestamp: autoStart ? Date.now() : null,
          startedAtIso: autoStart ? new Date().toISOString() : null,
        }));
        return;
      }
      const prefs = dataRef.current.preferences;
      const mins = customMinutes
        ? Math.max(1, Math.min(240, Math.round(customMinutes)))
        : mode === 'break'
          ? Math.max(1, Math.min(60, prefs.breakDurationMinutes || 5))
          : Math.max(1, Math.min(240, prefs.defaultFocusDuration || 25));
      setTimer((prev) => ({
        ...prev,
        mode,
        status: autoStart ? 'running' : 'idle',
        durationMinutes: mins,
        remainingSeconds: mins * 60,
        endTimestamp: autoStart ? Date.now() + mins * 60 * 1000 : null,
        startedAtIso: autoStart ? new Date().toISOString() : null,
      }));
    },
    [],
  );

  const setTimerDuration = useCallback((minutes: number) => {
    const safe = Math.max(1, Math.min(240, Math.round(minutes)));
    setTimer((prev) => {
      if (prev.mode === 'break') {
        const safeBreak = Math.max(1, Math.min(60, safe));
        setData((d) => ({
          ...d,
          preferences: {...d.preferences, breakDurationMinutes: safeBreak},
        }));
        return {
          ...prev,
          status: 'idle',
          durationMinutes: safeBreak,
          remainingSeconds: safeBreak * 60,
          endTimestamp: null,
          startedAtIso: null,
        };
      }
      setData((d) => ({
        ...d,
        preferences: {...d.preferences, defaultFocusDuration: safe},
      }));
      return {
        ...prev,
        status: 'idle',
        durationMinutes: safe,
        remainingSeconds: safe * 60,
        endTimestamp: null,
        startedAtIso: null,
      };
    });
  }, []);

  const setTimerLinkedTask = useCallback((taskId?: string) => {
    setTimer((prev) => ({...prev, linkedTaskId: taskId}));
  }, []);

  const setTimerSubject = useCallback((subject: string) => {
    setTimer((prev) => ({...prev, subject}));
  }, []);

  const setTimerNote = useCallback((note: string) => {
    setTimer((prev) => ({...prev, sessionNote: note}));
  }, []);

  const startTimer = useCallback(() => {
    setTimer((prev) => {
      if (prev.mode === 'stopwatch') {
        const elapsed = Math.max(0, prev.remainingSeconds);
        return {
          ...prev,
          status: 'running',
          remainingSeconds: elapsed,
          endTimestamp: Date.now() - elapsed * 1000,
          startedAtIso: prev.startedAtIso || new Date().toISOString(),
        };
      }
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
      if (prev.mode === 'stopwatch') {
        const elapsed = Math.max(
          0,
          Math.floor((Date.now() - prev.endTimestamp) / 1000),
        );
        return {
          ...prev,
          status: 'paused',
          remainingSeconds: elapsed,
          endTimestamp: null,
        };
      }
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
      remainingSeconds: prev.mode === 'stopwatch' ? 0 : prev.durationMinutes * 60,
      endTimestamp: null,
      startedAtIso: null,
    }));
  }, []);

  const finishAndLogTimer = useCallback(() => {
    if (timer.mode === 'break') {
      const focusMins = dataRef.current.preferences.defaultFocusDuration || 25;
      setTimer((prev) => ({
        ...prev,
        mode: 'focus',
        status: 'idle',
        durationMinutes: focusMins,
        remainingSeconds: focusMins * 60,
        endTimestamp: null,
        startedAtIso: null,
      }));
      return;
    }
    if (timer.mode === 'stopwatch') {
      const elapsedSeconds =
        timer.status === 'running' && timer.endTimestamp
          ? Math.max(0, Math.floor((Date.now() - timer.endTimestamp) / 1000))
          : Math.max(0, timer.remainingSeconds);
      if (elapsedSeconds < 1) {
        pushToast('Start the stopwatch first to record focus time', 'default');
        return;
      }
      const minutesToLog = Math.max(1, Math.round(elapsedSeconds / 60));
      logCompletedSession(
        minutesToLog,
        minutesToLog,
        timer.startedAtIso,
        timer.linkedTaskId,
        timer.sessionNote,
        timer.subject,
      );
      if (dataRef.current.preferences.soundEnabled !== false) {
        playChime('focus-done');
      }
      setTimer((prev) => ({
        ...prev,
        status: 'idle',
        remainingSeconds: 0,
        endTimestamp: null,
        startedAtIso: null,
        sessionNote: '',
      }));
      return;
    }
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
      timer.subject,
    );
    setTimer((prev) => ({
      ...prev,
      status: 'idle',
      remainingSeconds: prev.durationMinutes * 60,
      endTimestamp: null,
      startedAtIso: null,
      sessionNote: '',
    }));
  }, [timer, logCompletedSession, pushToast]);

  const addManualFocusSession = useCallback(
    (input: {
      date: string;
      durationMinutes: number;
      subject?: string;
      category?: 'focus' | 'life';
      taskId?: string;
      note?: string;
    }) => {
      if (isDateLocked(input.date)) {
        notifyLocked(input.date);
        return;
      }
      const end = new Date();
      const start = new Date(end.getTime() - input.durationMinutes * 60000);
      const task = input.taskId
        ? dataRef.current.tasks.find((t) => t.id === input.taskId)
        : undefined;
      const category = input.category === 'life' ? 'life' : 'focus';
      const session: FocusSession = {
        id: crypto.randomUUID(),
        date: input.date,
        startTime: formatTimeHHMM(start),
        endTime: formatTimeHHMM(end),
        durationMinutes: Math.max(1, Math.round(input.durationMinutes)),
        targetMinutes: Math.max(1, Math.round(input.durationMinutes)),
        subject: (input.subject || '').trim() || undefined,
        category,
        taskId: category === 'focus' ? task?.id : undefined,
        taskTitle: category === 'focus' ? task?.title : undefined,
        note: (input.note || '').trim(),
        completed: true,
      };
      setData((prev) => ({
        ...prev,
        focusSessions: [session, ...prev.focusSessions],
      }));
      pushToast(
        category === 'life'
          ? `Logged ${session.durationMinutes}m life activity (not counted in Focus Score)`
          : `Added ${session.durationMinutes}m focus session`,
        'success',
      );
    },
    [pushToast, notifyLocked],
  );

  const moveFocusSessionDate = useCallback(
    (id: string, newDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return;
      const existing = dataRef.current.focusSessions.find((s) => s.id === id);
      if (existing && isDateLocked(existing.date)) {
        notifyLocked(existing.date);
        return;
      }
      if (isDateLocked(newDate)) {
        notifyLocked(newDate);
        return;
      }
      setData((prev) => ({
        ...prev,
        focusSessions: prev.focusSessions.map((s) =>
          s.id === id ? {...s, date: newDate} : s,
        ),
      }));
      pushToast(`Moved focus session to ${newDate}`, 'success');
    },
    [pushToast, notifyLocked],
  );

  const updateFocusSessionSubject = useCallback(
    (id: string, subject: string) => {
      const existing = dataRef.current.focusSessions.find((s) => s.id === id);
      if (!existing) return;
      if (isDateLocked(existing.date)) {
        notifyLocked(existing.date);
        return;
      }
      const clean = subject.trim();
      setData((prev) => ({
        ...prev,
        focusSessions: prev.focusSessions.map((s) =>
          s.id === id ? {...s, subject: clean || undefined} : s,
        ),
      }));
      pushToast(
        clean ? `Tagged session as "${clean}"` : 'Cleared subject tag',
        'success',
      );
    },
    [notifyLocked, pushToast],
  );

  const toggleFocusSessionCategory = useCallback(
    (id: string) => {
      const existing = dataRef.current.focusSessions.find((s) => s.id === id);
      if (!existing) return;
      if (isDateLocked(existing.date)) {
        notifyLocked(existing.date);
        return;
      }
      const nextCategory: 'focus' | 'life' =
        existing.category === 'life' ? 'focus' : 'life';
      setData((prev) => ({
        ...prev,
        focusSessions: prev.focusSessions.map((s) =>
          s.id === id ? {...s, category: nextCategory} : s,
        ),
      }));
      pushToast(
        nextCategory === 'life'
          ? 'Moved to Life / Activity (excluded from Focus Score)'
          : 'Moved to Focus / Study (counted in Focus Score)',
        'success',
      );
    },
    [notifyLocked, pushToast],
  );

  const deleteFocusSession = useCallback(
    (id: string) => {
      const existing = dataRef.current.focusSessions.find((s) => s.id === id);
      if (existing && isDateLocked(existing.date)) {
        notifyLocked(existing.date);
        return;
      }
      setData((prev) => ({
        ...prev,
        focusSessions: prev.focusSessions.filter((s) => s.id !== id),
      }));
    },
    [notifyLocked],
  );

  // Habits (Life Basics with mini streaks)
  const addHabit = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const habit: HabitItem = {
      id: crypto.randomUUID(),
      name: trimmed,
      createdAt: getTodayKey(),
    };
    setData((prev) => ({
      ...prev,
      habits: [...(prev.habits || []), habit],
    }));
  }, []);

  const deleteHabit = useCallback((id: string) => {
    setData((prev) => {
      const nextLogs: Record<string, string[]> = {};
      Object.entries(prev.habitLogs || {}).forEach(([dk, ids]) => {
        const filtered = ids.filter((hid) => hid !== id);
        if (filtered.length > 0) nextLogs[dk] = filtered;
      });
      const nextSlips: Record<string, string[]> = {};
      Object.entries(prev.habitSlips || {}).forEach(([dk, ids]) => {
        const filtered = ids.filter((hid) => hid !== id);
        if (filtered.length > 0) nextSlips[dk] = filtered;
      });
      return {
        ...prev,
        habits: (prev.habits || []).filter((h) => h.id !== id),
        habitLogs: nextLogs,
        habitSlips: nextSlips,
      };
    });
  }, []);

  const toggleHabitForDate = useCallback(
    (habitId: string, dateKey: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
      setData((prev) => {
        const existing = (prev.habitLogs || {})[dateKey] || [];
        const has = existing.includes(habitId);
        const nextIds = has
          ? existing.filter((id) => id !== habitId)
          : [...existing, habitId];
        const existingSlips = (prev.habitSlips || {})[dateKey] || [];
        const nextSlips = has
          ? existingSlips
          : existingSlips.filter((id) => id !== habitId);
        return {
          ...prev,
          habitLogs: {
            ...(prev.habitLogs || {}),
            [dateKey]: nextIds,
          },
          habitSlips: {
            ...(prev.habitSlips || {}),
            [dateKey]: nextSlips,
          },
        };
      });
    },
    [notifyLocked],
  );

  const toggleHabitSlipForDate = useCallback(
    (habitId: string, dateKey: string) => {
      if (isDateLocked(dateKey)) {
        notifyLocked(dateKey);
        return;
      }
      setData((prev) => {
        const existingSlips = (prev.habitSlips || {})[dateKey] || [];
        const has = existingSlips.includes(habitId);
        const nextSlips = has
          ? existingSlips.filter((id) => id !== habitId)
          : [...existingSlips, habitId];
        const existingLogs = (prev.habitLogs || {})[dateKey] || [];
        const nextLogs = has
          ? existingLogs
          : existingLogs.filter((id) => id !== habitId);
        return {
          ...prev,
          habitLogs: {
            ...(prev.habitLogs || {}),
            [dateKey]: nextLogs,
          },
          habitSlips: {
            ...(prev.habitSlips || {}),
            [dateKey]: nextSlips,
          },
        };
      });
    },
    [notifyLocked],
  );

  // Spaced-Repetition Revision Queue (1, 3, 7, 21 days)
  const addRevision = useCallback(
    (input: {
      topic: string;
      subject?: string;
      note?: string;
      learnedDate?: string;
    }) => {
      const topic = input.topic.trim();
      if (!topic) return;
      const learned = input.learnedDate || getTodayKey();
      const item: RevisionItem = {
        id: crypto.randomUUID(),
        topic,
        subject: input.subject?.trim() || undefined,
        note: input.note?.trim() || undefined,
        learnedDate: learned,
        stage: 0,
        nextReviewDate: addDays(learned, 1),
      };
      setData((prev) => ({
        ...prev,
        revisions: [item, ...(prev.revisions || [])],
      }));
      pushToast(`Added "${topic}" — review tomorrow`, 'success');
    },
    [pushToast],
  );

  const markRevisionDone = useCallback(
    (id: string) => {
      const INTERVALS = [1, 3, 7, 21];
      const today = getTodayKey();
      setData((prev) => ({
        ...prev,
        revisions: (prev.revisions || []).map((r) => {
          if (r.id !== id) return r;
          const nextStage = r.stage + 1;
          if (nextStage >= INTERVALS.length) {
            return {
              ...r,
              stage: 4,
              lastReviewedDate: today,
            };
          }
          const daysAhead = INTERVALS[nextStage];
          return {
            ...r,
            stage: nextStage,
            lastReviewedDate: today,
            nextReviewDate: addDays(today, daysAhead),
          };
        }),
      }));
      pushToast('Revision logged — next review scheduled', 'success');
    },
    [pushToast],
  );

  const deleteRevision = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      revisions: (prev.revisions || []).filter((r) => r.id !== id),
    }));
  }, []);

  // Weekly Review
  const saveWeeklyReview = useCallback(
    (input: {
      weekStart: string;
      wentWell: string;
      distracted: string;
      nextGoal: string;
      learnings?: string;
    }) => {
      const weekEnd = addDays(input.weekStart, 6);
      if (isDateLocked(weekEnd)) {
        notifyLocked(weekEnd);
        return;
      }
      setData((prev) => {
        const existing = (prev.weeklyReviews || {})[input.weekStart];
        const nextLearnings = input.learnings ?? existing?.learnings ?? '';
        const learningsChanged =
          (existing?.learnings || '').trim() !== nextLearnings.trim();
        const review: WeeklyReview = {
          weekStart: input.weekStart,
          wentWell: input.wentWell,
          distracted: input.distracted,
          nextGoal: input.nextGoal,
          learnings: nextLearnings,
          learningsRevisedAt: learningsChanged
            ? undefined
            : existing?.learningsRevisedAt,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          weeklyReviews: {
            ...(prev.weeklyReviews || {}),
            [input.weekStart]: review,
          },
        };
      });
    },
    [notifyLocked],
  );

  const markWeeklyLearningsRevised = useCallback(
    (weekStart: string) => {
      setData((prev) => {
        const existing = (prev.weeklyReviews || {})[weekStart];
        if (!existing) return prev;
        return {
          ...prev,
          weeklyReviews: {
            ...(prev.weeklyReviews || {}),
            [weekStart]: {
              ...existing,
              learningsRevisedAt: getTodayKey(),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
      pushToast('Marked weekly learnings as revised', 'success');
    },
    [pushToast],
  );

  // Big Goals / Exam Countdowns
  const addGoal = useCallback(
    (input: {title: string; targetDate: string; note?: string}) => {
      const title = input.title.trim();
      if (!title || !input.targetDate) return;
      const goal: GoalCountdown = {
        id: crypto.randomUUID(),
        title,
        targetDate: input.targetDate,
        note: input.note?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        goals: [...(prev.goals || []), goal].sort((a, b) =>
          a.targetDate.localeCompare(b.targetDate),
        ),
      }));
      pushToast(`Added goal countdown: ${title}`, 'success');
    },
    [pushToast],
  );

  const deleteGoal = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      goals: (prev.goals || []).filter((g) => g.id !== id),
    }));
  }, []);

  // Focus Distraction Dump
  const addDistraction = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const now = new Date();
    const item: DistractionItem = {
      id: crypto.randomUUID(),
      text: trimmed,
      createdAt: formatTimeHHMM(now),
      date: getTodayKey(),
    };
    setData((prev) => ({
      ...prev,
      distractions: [item, ...(prev.distractions || [])],
    }));
  }, []);

  const deleteDistraction = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      distractions: (prev.distractions || []).filter((d) => d.id !== id),
    }));
  }, []);

  const moveDistractionToToday = useCallback(
    (id: string) => {
      const item = (dataRef.current.distractions || []).find((d) => d.id === id);
      if (!item) return;
      addTask({
        title: item.text,
        listScope: 'my-day',
        isMyDay: true,
        myDayDate: getTodayKey(),
      });
      setData((prev) => ({
        ...prev,
        distractions: (prev.distractions || []).filter((d) => d.id !== id),
      }));
      pushToast('Moved thought to My Day', 'success');
    },
    [addTask, pushToast],
  );

  // Calendar Events & Offline .ics
  const addCalendarEvent = useCallback(
    (input: Omit<CalendarEvent, 'id'>) => {
      if (isDateLocked(input.date)) {
        notifyLocked(input.date);
        return;
      }
      const newEvent: CalendarEvent = {
        ...input,
        id: crypto.randomUUID(),
      };
      setData((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, newEvent],
      }));
      pushToast(`Added event "${newEvent.title}"`, 'success');
    },
    [pushToast, notifyLocked],
  );

  const deleteCalendarEvent = useCallback(
    (id: string) => {
      const existing = dataRef.current.calendarEvents.find((e) => e.id === id);
      if (existing && isDateLocked(existing.date)) {
        notifyLocked(existing.date);
        return;
      }
      setData((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
      }));
    },
    [notifyLocked],
  );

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
    updateDayHourlyLog,
    updateDayPriority,
    toggleDayPriority,
    timer,
    setTimerMode,
    setTimerDuration,
    setTimerLinkedTask,
    setTimerSubject,
    setTimerNote,
    startTimer,
    pauseTimer,
    resetTimer,
    finishAndLogTimer,
    addManualFocusSession,
    moveFocusSessionDate,
    updateFocusSessionSubject,
    toggleFocusSessionCategory,
    deleteFocusSession,
    addHabit,
    deleteHabit,
    toggleHabitForDate,
    toggleHabitSlipForDate,
    addRevision,
    markRevisionDone,
    deleteRevision,
    saveWeeklyReview,
    markWeeklyLearningsRevised,
    addGoal,
    deleteGoal,
    addDistraction,
    deleteDistraction,
    moveDistractionToToday,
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

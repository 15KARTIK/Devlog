export type SidebarView =
  | 'my-day'
  | 'important'
  | 'planned'
  | 'tasks'
  | 'assigned'
  | 'focus'
  | 'calendar'
  | 'analytics'
  | 'backup';

export type TaskListView = Extract<
  SidebarView,
  'my-day' | 'important' | 'planned' | 'tasks' | 'assigned'
>;

export interface Task {
  id: string;
  title: string;
  notes: string;
  completed: boolean;
  important: boolean;
  isMyDay: boolean;
  myDayDate?: string; // YYYY-MM-DD (used for per-day My Day tasks)
  dueDate?: string; // YYYY-MM-DD
  deadlineNote?: string;
  listScope?: TaskListView;
  assignedToMe: boolean;
  assigneeLabel?: string;
  tags: string[];
  createdAt: string; // ISO string
  completedAt?: string; // ISO string
}

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  targetMinutes: number;
  taskId?: string;
  taskTitle?: string;
  note: string;
  completed: boolean;
}

export interface DidTodayItem {
  id: string;
  text: string;
  createdAt: string; // HH:mm
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  didToday: DidTodayItem[];
  notes: string;
  focusGoalMinutes: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  allDay: boolean;
  description: string;
  source: 'manual' | 'ics-import';
  uid?: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  defaultFocusDuration: number; // minutes
  defaultDailyFocusGoalMinutes: number; // minutes
  defaultDailySessionTarget: number; // sessions
  folderName?: string;
  lastSavedAt?: string;
  lastIcsSyncAt?: string;
  hasSampleData?: boolean;
  clearPasswordHash?: string;
  clearPasswordSalt?: string;
}

export interface DiaryData {
  version: number;
  tasks: Task[];
  focusSessions: FocusSession[];
  dailyLogs: Record<string, DailyLog>;
  calendarEvents: CalendarEvent[];
  preferences: UserPreferences;
}

export interface DaySummary {
  date: string;
  focusMinutes: number;
  sessionCount: number;
  focusGoalMinutes: number;
  productivityScore: number; // 0-100 derived strictly from focusMinutes / focusGoalMinutes
  didTodayCount: number;
  completedTasksCount: number;
  eventCount: number;
  hasNote: boolean;
  isActive: boolean;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalFocusMinutes: number;
  totalSessions: number;
  averageScore: number;
}

export interface ActiveTimerState {
  status: 'idle' | 'running' | 'paused';
  durationMinutes: number;
  remainingSeconds: number;
  endTimestamp: number | null;
  startedAtIso: string | null;
  linkedTaskId?: string;
  sessionNote: string;
}

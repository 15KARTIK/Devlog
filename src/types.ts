export type SidebarView =
  | 'my-day'
  | 'important'
  | 'planned'
  | 'tasks'
  | 'assigned'
  | 'focus'
  | 'study'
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
  subject?: string;
  category?: 'focus' | 'life'; // defaults to 'focus'; 'life' never counts toward Focus Score or streaks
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

export interface TopPriorityItem {
  text: string;
  completed: boolean;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  didToday: DidTodayItem[];
  notes: string;
  focusGoalMinutes: number;
  hourlyLogs?: Record<string, string>; // '00'..'23' -> quick hourly note
  topPriorities?: TopPriorityItem[]; // up to 3 must-do slots for the day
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

export interface HabitItem {
  id: string;
  name: string;
  createdAt: string; // YYYY-MM-DD
}

export interface RevisionItem {
  id: string;
  topic: string;
  subject?: string;
  note?: string;
  learnedDate: string; // YYYY-MM-DD
  stage: number; // 0 -> 1d, 1 -> 3d, 2 -> 7d, 3 -> 21d, 4 -> mastered
  nextReviewDate: string; // YYYY-MM-DD
  lastReviewedDate?: string;
}

export interface WeeklyReview {
  weekStart: string; // Monday YYYY-MM-DD
  wentWell: string;
  distracted: string;
  nextGoal: string;
  learnings?: string; // Interesting topics learned this week (Instagram, Twitter, articles, etc.)
  learningsRevisedAt?: string; // YYYY-MM-DD when last week's learnings were revised
  updatedAt: string; // ISO
}

export interface GoalCountdown {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  note?: string;
  createdAt: string; // ISO
}

export interface DistractionItem {
  id: string;
  text: string;
  createdAt: string; // HH:mm
  date: string; // YYYY-MM-DD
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
  soundEnabled?: boolean;
  autoBreakEnabled?: boolean;
  breakDurationMinutes?: number;
  pinnedQuote?: string; // legacy single pinned thought (migrated on read)
  pinnedQuotes?: string[];
  customQuotes?: string[]; // user-created thoughts permanently kept in the rotation pool
}

export interface DiaryData {
  version: number;
  tasks: Task[];
  focusSessions: FocusSession[];
  dailyLogs: Record<string, DailyLog>;
  calendarEvents: CalendarEvent[];
  habits?: HabitItem[];
  habitLogs?: Record<string, string[]>; // dateKey -> habit ids maintained (good)
  habitSlips?: Record<string, string[]>; // dateKey -> habit ids slipped (bad)
  revisions?: RevisionItem[];
  weeklyReviews?: Record<string, WeeklyReview>; // Monday YYYY-MM-DD -> review
  goals?: GoalCountdown[];
  distractions?: DistractionItem[];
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
  mode: 'focus' | 'break' | 'stopwatch';
  status: 'idle' | 'running' | 'paused';
  durationMinutes: number;
  remainingSeconds: number;
  endTimestamp: number | null;
  startedAtIso: string | null;
  linkedTaskId?: string;
  subject: string;
  sessionNote: string;
}

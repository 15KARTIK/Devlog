import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Lock,
  Play,
  Plus,
  Star,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import type {Task, TaskListView as TaskListViewType} from '../types';
import {
  addDays,
  EDIT_LOCK_DAYS,
  formatHumanDate,
  getTodayKey,
  isDateLocked,
  parseDateKey,
} from '../utils/dateUtils';
import {
  getDeadlineInfo,
  getListLabel,
  getTaskListScope,
  getTaskMyDayDate,
  taskMatchesList,
} from '../utils/taskRules';
import {DailyLogPanel} from './DailyLogPanel';

interface TaskListViewProps {
  listType: TaskListViewType;
}

const LIST_META: Record<
  TaskListViewType,
  {title: string; subtitle: string; emptyTitle: string; emptyHint: string}
> = {
  'my-day': {
    title: 'My Day',
    subtitle:
      'Focus on what you want to finish today. Items added here stay only in My Day.',
    emptyTitle: 'Nothing added to My Day yet',
    emptyHint: 'Add what you want to do today above, or run a focus session.',
  },
  important: {
    title: 'Important',
    subtitle:
      'High-priority items with deadlines. Also shown in Assigned to me.',
    emptyTitle: 'No important items yet',
    emptyHint: 'Add an important task and its deadline above.',
  },
  planned: {
    title: 'Planned',
    subtitle:
      'Standalone schedule with deadlines. Items added here stay only in Planned.',
    emptyTitle: 'No planned items yet',
    emptyHint: 'Add a planned item with a deadline above.',
  },
  tasks: {
    title: 'Tasks',
    subtitle:
      'Standalone task list. Items added here stay only in Tasks.',
    emptyTitle: 'Your Tasks list is empty',
    emptyHint: 'Add a task above to keep it strictly in this section.',
  },
  assigned: {
    title: 'Assigned to me',
    subtitle:
      'Personal items assigned to you, including all items from Important.',
    emptyTitle: 'No assigned items yet',
    emptyHint:
      'Add an item here or in Important to track it under Assigned to me.',
  },
};

export const TaskListView: React.FC<TaskListViewProps> = ({listType}) => {
  const {
    data,
    selectedDate,
    setSelectedDate,
    addTask,
    updateTask,
    toggleTaskComplete,
    deleteTask,
    addHabit,
    deleteHabit,
    toggleHabitForDate,
    toggleHabitSlipForDate,
    setTimerLinkedTask,
    setActiveView,
    updateDayPriority,
    toggleDayPriority,
    pushToast,
  } = useDiary();

  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newDeadlineNote, setNewDeadlineNote] = useState('');
  const [newHabitName, setNewHabitName] = useState('');
  const [statusFilter, setStatusFilter] = useState<'open' | 'completed' | 'all'>(
    'open',
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');

  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  const meta = LIST_META[listType];
  const hasDeadlines = listType === 'important' || listType === 'planned';
  const isMyDay = listType === 'my-day';
  const isViewingToday = selectedDate === today;
  const isLockedDay = isMyDay && isDateLocked(selectedDate);
  const activeDayLabel = isViewingToday
    ? `Today · ${formatHumanDate(selectedDate, false)}`
    : selectedDate === yesterday
      ? `Yesterday · ${formatHumanDate(selectedDate, false)}`
      : selectedDate === tomorrow
        ? `Tomorrow · ${formatHumanDate(selectedDate, false)}`
        : formatHumanDate(selectedDate, true);

  const filteredTasks = useMemo(() => {
    let list = data.tasks.filter((t) => {
      if (!taskMatchesList(t, listType)) return false;
      if (isMyDay) {
        return getTaskMyDayDate(t) === selectedDate;
      }
      return true;
    });

    if (statusFilter === 'open') list = list.filter((t) => !t.completed);
    else if (statusFilter === 'completed')
      list = list.filter((t) => t.completed);

    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [data.tasks, listType, isMyDay, selectedDate, statusFilter]);

  const selectedTask: Task | null = useMemo(
    () => data.tasks.find((t) => t.id === selectedTaskId) || null,
    [data.tasks, selectedTaskId],
  );

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedDay) return;
    const title = newTitle.trim();
    if (!title) return;

    addTask({
      title,
      listScope: listType,
      isMyDay: listType === 'my-day',
      myDayDate: listType === 'my-day' ? selectedDate : undefined,
      important: listType === 'important',
      assignedToMe: listType === 'assigned' || listType === 'important',
      dueDate: hasDeadlines ? newDueDate || undefined : undefined,
      deadlineNote: hasDeadlines ? newDeadlineNote.trim() || undefined : undefined,
    });
    setNewTitle('');
    setNewDueDate('');
    setNewDeadlineNote('');
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    const tag = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!tag || selectedTask.tags.includes(tag)) {
      setTagInput('');
      return;
    }
    updateTask(selectedTask.id, {tags: [...selectedTask.tags, tag]});
    setTagInput('');
  };

  const handleStartFocusOnTask = (taskId: string) => {
    setTimerLinkedTask(taskId);
    setActiveView('focus');
  };

  const habits = data.habits || [];
  const habitLogs = data.habitLogs || {};
  const habitSlips = data.habitSlips || {};
  const completedHabitsForDay = habitLogs[selectedDate] || [];
  const slippedHabitsForDay = habitSlips[selectedDate] || [];
  const upcomingGoals = useMemo(() => {
    const todayDate = parseDateKey(today);
    return (data.goals || [])
      .map((g) => {
        const diff = Math.round(
          (parseDateKey(g.targetDate).getTime() - todayDate.getTime()) /
            (1000 * 60 * 60 * 24),
        );
        return {...g, daysLeft: diff};
      })
      .filter((g) => g.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 3);
  }, [data.goals, today]);

  const computeHabitStreak = (habitId: string): number => {
    let count = 0;
    let cursor = selectedDate;
    // Allow streak to continue from yesterday if selectedDate isn't checked yet
    if (!((habitLogs[cursor] || []).includes(habitId))) {
      cursor = addDays(cursor, -1);
    }
    while ((habitLogs[cursor] || []).includes(habitId)) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    addHabit(newHabitName);
    setNewHabitName('');
  };

  const SUGGESTED_HABITS = ['Exercise', 'Read', 'Sleep on time', 'Revision', 'No doomscrolling'];

  const dayPriorities = [0, 1, 2].map((idx) => {
    const item = data.dailyLogs[selectedDate]?.topPriorities?.[idx];
    return item || {text: '', completed: false};
  });
  const setPriorityCount = dayPriorities.filter((p) => p.text.trim().length > 0).length;
  const donePriorityCount = dayPriorities.filter(
    (p) => p.text.trim().length > 0 && p.completed,
  ).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-8">
      <div
        className={`grid gap-6 ${
          isMyDay
            ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px]'
            : 'grid-cols-1'
        }`}
      >
        {/* Main Task Column */}
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                {meta.title}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {isMyDay
                  ? isViewingToday
                    ? 'Tasks saved here belong only to today. Step back to review past days.'
                    : `Viewing tasks and log saved for ${formatHumanDate(selectedDate, true)}.`
                  : meta.subtitle}
              </p>
            </div>

            {/* Segmented Filter Control */}
            <div className="flex items-center gap-1 rounded-md border border-line bg-surface p-0.5">
              {(['open', 'completed', 'all'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStatusFilter(mode)}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    statusFilter === mode
                      ? 'bg-canvas text-ink shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Per-Day Switcher (My Day) */}
          {isMyDay && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(addDays(selectedDate, -1));
                    setSelectedTaskId(null);
                  }}
                  className="flex h-8 items-center gap-1 rounded-md border border-line bg-canvas px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
                  aria-label="Previous day"
                  title="Go to previous day"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev Day</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(addDays(selectedDate, 1));
                    setSelectedTaskId(null);
                  }}
                  className="flex h-8 items-center gap-1 rounded-md border border-line bg-canvas px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
                  aria-label="Next day"
                  title="Go to next day"
                >
                  <span>Next Day</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium tabular-nums text-ink">
                  {activeDayLabel}
                </span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedDate(e.target.value);
                      setSelectedTaskId(null);
                    }
                  }}
                  className="rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-muted focus:border-accent focus:outline-none"
                  aria-label="Jump to date"
                />
                {!isViewingToday && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(today);
                      setSelectedTaskId(null);
                    }}
                    className="h-7 rounded-md bg-accent px-2.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
                  >
                    Today
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Locked 30-Day Archive Notice (My Day) */}
          {isLockedDay && (
            <div className="flex items-center gap-2 rounded-lg border border-amber/35 bg-amber/10 px-3.5 py-2 text-xs text-amber">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Locked archive — days older than {EDIT_LOCK_DAYS} days are
                read-only and cannot be changed.
              </span>
            </div>
          )}

          {/* Upcoming Goal Countdown Strip (My Day - only when goals exist) */}
          {isMyDay && upcomingGoals.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveView('study')}
              className="flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-line bg-surface px-4 py-2.5 text-left text-xs transition-colors hover:bg-surface-hover"
            >
              <span className="flex items-center gap-1.5 font-medium text-muted">
                <Target className="h-3.5 w-3.5 text-accent" />
                <span>Goals</span>
              </span>
              {upcomingGoals.map((g) => (
                <span key={g.id} className="flex items-center gap-1.5">
                  <span className="text-ink font-medium">{g.title}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      g.daysLeft <= 3 ? 'text-danger' : g.daysLeft <= 10 ? 'text-amber' : 'text-heat-3'
                    }`}
                  >
                    {g.daysLeft === 0 ? 'Today' : `${g.daysLeft}d left`}
                  </span>
                </span>
              ))}
            </button>
          )}

          {/* Top 3 Priorities ("Must-Dos") — My Day */}
          {isMyDay && (!isLockedDay || setPriorityCount > 0) && (
            <section className="rounded-lg border border-line bg-surface p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-accent" />
                  <h2 className="text-xs font-semibold text-ink">
                    Top 3 Priorities
                  </h2>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-faint">
                    Must-Dos
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  {donePriorityCount}/{setPriorityCount || 3} done
                </span>
              </div>
              <div className="space-y-1.5">
                {dayPriorities.map((p, idx) => {
                  const slot = idx as 0 | 1 | 2;
                  const hasText = p.text.trim().length > 0;
                  return (
                    <div
                      key={slot}
                      className={`group flex items-center gap-2.5 rounded-md border border-line bg-canvas px-2.5 py-1.5 transition-colors ${
                        p.completed && hasText ? 'opacity-70' : ''
                      }`}
                    >
                      <span className="w-3.5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-faint">
                        {idx + 1}.
                      </span>
                      <button
                        type="button"
                        disabled={isLockedDay || !hasText}
                        onClick={() => toggleDayPriority(selectedDate, slot)}
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          p.completed && hasText
                            ? 'border-heat-3 bg-heat-3 text-white'
                            : hasText && !isLockedDay
                              ? 'border-faint hover:border-heat-3'
                              : 'border-line opacity-50'
                        } disabled:cursor-not-allowed`}
                        aria-label={
                          p.completed
                            ? `Mark priority ${idx + 1} incomplete`
                            : `Mark priority ${idx + 1} done`
                        }
                      >
                        {p.completed && hasText && (
                          <Check className="h-2.5 w-2.5" />
                        )}
                      </button>
                      <input
                        type="text"
                        readOnly={isLockedDay}
                        value={p.text}
                        onChange={(e) =>
                          updateDayPriority(selectedDate, slot, e.target.value)
                        }
                        placeholder={
                          isLockedDay
                            ? '—'
                            : idx === 0
                              ? '#1 most important thing today...'
                              : idx === 1
                                ? 'Second must-do...'
                                : 'Third must-do...'
                        }
                        className={`min-w-0 flex-1 bg-transparent text-sm focus:outline-none ${
                          p.completed && hasText
                            ? 'text-faint line-through'
                            : 'text-ink placeholder:text-faint'
                        }`}
                      />
                      {!isLockedDay && hasText && (
                        <button
                          type="button"
                          onClick={() => updateDayPriority(selectedDate, slot, '')}
                          className="rounded p-0.5 text-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                          title="Clear priority"
                          aria-label={`Clear priority ${idx + 1}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Quick Add Task Bar */}
          {!isLockedDay && (
            <form
              onSubmit={handleQuickAdd}
              className="space-y-2 rounded-lg border border-line bg-surface p-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Plus className="ml-1 h-4 w-4 shrink-0 text-muted" />
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    isMyDay
                      ? isViewingToday
                        ? 'Add to Today...'
                        : `Add task for ${formatHumanDate(selectedDate, false)}...`
                      : `Add to ${meta.title}...`
                  }
                  className="min-w-[180px] flex-1 bg-transparent py-1 text-sm text-ink placeholder:text-faint focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newTitle.trim()}
                  className="rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Add
                </button>
              </div>

              {hasDeadlines && (
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
                  <CalendarClock className="ml-1 h-3.5 w-3.5 shrink-0 text-amber" />
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                    aria-label="Deadline date"
                  />
                  <input
                    type="text"
                    value={newDeadlineNote}
                    onChange={(e) => setNewDeadlineNote(e.target.value)}
                    placeholder="Deadline note (e.g., Submit before 6 PM)"
                    className="min-w-[180px] flex-1 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                </div>
              )}
            </form>
          )}

          {/* Task Rows */}
          {filteredTasks.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink">
                {isMyDay
                  ? statusFilter === 'completed'
                    ? `No completed tasks for ${formatHumanDate(selectedDate, false)}`
                    : statusFilter === 'open'
                      ? `No open tasks for ${formatHumanDate(selectedDate, false)}`
                      : `No tasks recorded for ${formatHumanDate(selectedDate, false)}`
                  : meta.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted">
                {isMyDay
                  ? isViewingToday
                    ? meta.emptyHint
                    : 'Use Prev Day or Next Day to browse other days, or switch the filter to All.'
                  : meta.emptyHint}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {filteredTasks.map((task) => {
                const isSelected = task.id === selectedTaskId;
                const scope = getTaskListScope(task);
                const showDeadlineLine =
                  scope === 'important' ||
                  scope === 'planned' ||
                  Boolean(task.dueDate || task.deadlineNote);
                const deadline = getDeadlineInfo(
                  task.dueDate,
                  task.deadlineNote,
                );

                return (
                  <div
                    key={task.id}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-hover ${
                      isSelected ? 'bg-subtle' : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isLockedDay}
                      onClick={() => toggleTaskComplete(task.id)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        task.completed
                          ? 'border-heat-3 bg-heat-3 text-white'
                          : 'border-faint hover:border-accent'
                      }`}
                      aria-label={
                        isLockedDay
                          ? 'Locked (over 30 days old)'
                          : task.completed
                            ? `Mark "${task.title}" incomplete`
                            : `Complete "${task.title}"`
                      }
                    >
                      {task.completed && <Check className="h-3 w-3" />}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTaskId(isSelected ? null : task.id)
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`block truncate text-sm ${
                          task.completed
                            ? 'text-faint line-through'
                            : 'font-medium text-ink'
                        }`}
                      >
                        {task.title}
                      </span>

                      {showDeadlineLine && (
                        <div
                          className={`mt-1 flex items-center gap-1.5 font-mono text-xs tabular-nums ${
                            task.completed
                              ? 'text-faint'
                              : deadline.tone === 'overdue'
                                ? 'text-danger'
                                : deadline.tone === 'soon'
                                  ? 'text-amber'
                                  : deadline.tone === 'none'
                                    ? 'text-faint'
                                    : 'text-muted'
                          }`}
                        >
                          <CalendarClock className="h-3 w-3 shrink-0" />
                          <span className="truncate">{deadline.text}</span>
                        </div>
                      )}

                      {(listType === 'assigned' && scope === 'important') ||
                      task.tags.length > 0 ? (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          {listType === 'assigned' && scope === 'important' && (
                            <span className="text-amber">From Important</span>
                          )}
                          {listType === 'assigned' &&
                            scope === 'important' &&
                            task.tags.length > 0 && (
                              <span aria-hidden="true">·</span>
                            )}
                          {task.tags.length > 0 && (
                            <span className="font-mono text-faint">
                              {task.tags.join(', ')}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {isMyDay &&
                        !isLockedDay &&
                        !task.completed &&
                        selectedDate < today && (
                        <button
                          type="button"
                          onClick={() => {
                            updateTask(task.id, {myDayDate: today});
                            pushToast(`Moved "${task.title}" to Today`, 'success');
                          }}
                          className="flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-surface-hover whitespace-nowrap"
                          title="Move this unfinished task to Today"
                        >
                          <span>Today</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                      {!task.completed && !isLockedDay && (
                        <button
                          type="button"
                          onClick={() => handleStartFocusOnTask(task.id)}
                          className="rounded p-1.5 text-faint transition-colors hover:bg-canvas hover:text-accent"
                          title="Focus on this task"
                          aria-label={`Focus on "${task.title}"`}
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {scope === 'important' && (
                        <span
                          className="p-1.5 text-amber"
                          title="Important"
                          aria-label="Important"
                        >
                          <Star className="h-4 w-4" fill="currentColor" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Selected Task Editor */}
          {selectedTask && (
            <div className="rounded-lg border border-line bg-surface p-5">
              <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
                <div className="min-w-0 flex-1">
                  <input
                    type="text"
                    readOnly={isLockedDay}
                    value={selectedTask.title}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {title: e.target.value})
                    }
                    className="w-full bg-transparent text-base font-semibold text-ink focus:outline-none"
                    aria-label="Edit task title"
                  />
                  <p className="mt-0.5 font-mono text-[11px] text-faint">
                    Section: {getListLabel(getTaskListScope(selectedTask))}
                    {isLockedDay
                      ? ' · Read-only (30d+ locked)'
                      : getTaskListScope(selectedTask) === 'important'
                        ? ' (also shown in Assigned to me)'
                        : ' (isolated to this section)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTaskId(null)}
                  className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink"
                  aria-label="Close task details"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-3">
                  {getTaskListScope(selectedTask) === 'my-day' && (
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs text-muted">
                        <CalendarDays className="h-3.5 w-3.5" />
                        <span>Assigned Day</span>
                      </label>
                      <input
                        type="date"
                        disabled={isLockedDay}
                        value={getTaskMyDayDate(selectedTask)}
                        onChange={(e) => {
                          if (e.target.value) {
                            updateTask(selectedTask.id, {
                              myDayDate: e.target.value,
                            });
                            setSelectedDate(e.target.value);
                          }
                        }}
                        className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  )}

                  {(getTaskListScope(selectedTask) === 'important' ||
                    getTaskListScope(selectedTask) === 'planned') && (
                    <>
                      <div>
                        <label className="mb-1 flex items-center gap-1.5 text-xs text-muted">
                          <CalendarDays className="h-3.5 w-3.5" />
                          <span>Deadline Date</span>
                        </label>
                        <input
                          type="date"
                          value={selectedTask.dueDate || ''}
                          onChange={(e) =>
                            updateTask(selectedTask.id, {
                              dueDate: e.target.value || undefined,
                            })
                          }
                          className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-muted">
                          Deadline Line / Note
                        </label>
                        <input
                          type="text"
                          value={selectedTask.deadlineNote || ''}
                          onChange={(e) =>
                            updateTask(selectedTask.id, {
                              deadlineNote: e.target.value,
                            })
                          }
                          placeholder="e.g., Finish before Friday 5 PM"
                          className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="mb-1 block text-xs text-muted">Tags</label>
                    <form onSubmit={handleAddTag} className="flex gap-2">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        placeholder="Add tag..."
                        className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-md border border-line bg-canvas px-3 py-1.5 text-xs text-ink hover:bg-surface-hover"
                      >
                        Add
                      </button>
                    </form>
                    {selectedTask.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
                        {selectedTask.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              updateTask(selectedTask.id, {
                                tags: selectedTask.tags.filter((t) => t !== tag),
                              })
                            }
                            className="font-mono hover:text-danger"
                            title="Click to remove tag"
                          >
                            #{tag} ×
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-muted">Notes</label>
                  <textarea
                    rows={5}
                    readOnly={isLockedDay}
                    value={selectedTask.notes}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {notes: e.target.value})
                    }
                    placeholder="Add context, links, or next steps..."
                    className="w-full resize-y rounded-md border border-line bg-canvas p-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
                  />
                </div>
              </div>

              {!isLockedDay && (
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => handleStartFocusOnTask(selectedTask.id)}
                    className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Start Focus Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteTask(selectedTask.id);
                      setSelectedTaskId(null);
                    }}
                    className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-danger hover:bg-canvas whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Task</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected Day's Log & Daily Habits Side Panel on My Day */}
        {isMyDay && (
          <div className="min-w-0 space-y-5">
            {/* Daily Life Habits Card */}
            <section className="rounded-lg border border-line bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <span>Daily Habits</span>
                    {isLockedDay && (
                      <Lock
                        className="h-3 w-3 text-amber"
                        aria-label="Locked (over 30 days old)"
                      />
                    )}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-muted">
                    <span className="text-heat-3">✓ Maintained</span>
                    <span className="mx-1.5 text-faint">·</span>
                    <span className="text-danger">✕ Slipped</span>
                    {isLockedDay && (
                      <span className="ml-1.5 text-amber">· Read-only</span>
                    )}
                  </p>
                </div>
                {habits.length > 0 && (
                  <span className="font-mono text-xs tabular-nums text-faint">
                    {habits.filter((h) => completedHabitsForDay.includes(h.id)).length}
                    /{habits.length}
                  </span>
                )}
              </div>

              {habits.length > 0 ? (
                <ul className="mt-3 divide-y divide-line">
                  {habits.map((h) => {
                    const done = completedHabitsForDay.includes(h.id);
                    const slipped = slippedHabitsForDay.includes(h.id);
                    const streak = computeHabitStreak(h.id);
                    return (
                      <li
                        key={h.id}
                        className="group flex items-center justify-between gap-2 py-2"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <button
                            type="button"
                            disabled={isLockedDay}
                            onClick={() => toggleHabitForDate(h.id, selectedDate)}
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              done
                                ? 'border-heat-3 bg-heat-3 text-white'
                                : 'border-faint hover:border-heat-3'
                            }`}
                            title={
                              isLockedDay
                                ? 'Locked (over 30 days old)'
                                : 'Maintained / Good (e.g., did not slip)'
                            }
                            aria-label={`Mark ${h.name} as maintained`}
                            aria-pressed={done}
                          >
                            {done && <Check className="h-3 w-3" />}
                          </button>
                          <span
                            className={`truncate text-sm ${
                              done
                                ? 'text-heat-3'
                                : slipped
                                  ? 'text-danger line-through'
                                  : 'text-ink'
                            }`}
                          >
                            {h.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {streak > 0 && (
                            <span className="flex items-center gap-0.5 font-mono text-[11px] tabular-nums text-amber">
                              <Flame className="h-3 w-3" />
                              {streak}d
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={isLockedDay}
                            onClick={() => toggleHabitSlipForDate(h.id, selectedDate)}
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              slipped
                                ? 'border-danger bg-danger text-white'
                                : 'border-faint hover:border-danger'
                            }`}
                            title={
                              isLockedDay
                                ? 'Locked (over 30 days old)'
                                : 'Slipped / Did this bad habit today'
                            }
                            aria-label={`Mark ${h.name} as slipped`}
                            aria-pressed={slipped}
                          >
                            {slipped && <X className="h-3 w-3" />}
                          </button>
                          {!isLockedDay && (
                            <button
                              type="button"
                              onClick={() => deleteHabit(h.id)}
                              className="rounded p-1 text-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                              aria-label={`Remove habit ${h.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {SUGGESTED_HABITS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => addHabit(name)}
                      className="rounded border border-line bg-canvas px-2 py-1 text-[11px] text-muted transition-colors hover:border-accent hover:text-ink"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleAddHabit}
                className="mt-3 flex items-center gap-2 border-t border-line pt-3"
              >
                <input
                  type="text"
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  placeholder="Add custom habit..."
                  className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newHabitName.trim()}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:bg-surface-hover disabled:opacity-40"
                  aria-label="Add habit"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            </section>

            <DailyLogPanel dateKey={selectedDate} compact />
          </div>
        )}
      </div>
    </div>
  );
};

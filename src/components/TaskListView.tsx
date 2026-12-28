import React, {useMemo, useState} from 'react';
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Play,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import type {Task, TaskListView as TaskListViewType} from '../types';
import {getDailyMotivation} from '../utils/dailyMotivation';
import {addDays, formatHumanDate, getTodayKey} from '../utils/dateUtils';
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
    setTimerLinkedTask,
    setActiveView,
  } = useDiary();

  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newDeadlineNote, setNewDeadlineNote] = useState('');
  const [statusFilter, setStatusFilter] = useState<'open' | 'completed' | 'all'>(
    'open',
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [thoughtOffset, setThoughtOffset] = useState(0);

  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  const meta = LIST_META[listType];
  const hasDeadlines = listType === 'important' || listType === 'planned';
  const isMyDay = listType === 'my-day';
  const isViewingToday = selectedDate === today;
  const activeDayLabel = isViewingToday
    ? `Today · ${formatHumanDate(selectedDate, false)}`
    : selectedDate === yesterday
      ? `Yesterday · ${formatHumanDate(selectedDate, false)}`
      : selectedDate === tomorrow
        ? `Tomorrow · ${formatHumanDate(selectedDate, false)}`
        : formatHumanDate(selectedDate, true);

  const dailyMotivation = useMemo(
    () => getDailyMotivation(data, thoughtOffset),
    [data, thoughtOffset],
  );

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

          {/* Daily Motivation / Yesterday's Reflection Banner (My Day - Today only) */}
          {isMyDay && isViewingToday && (
            <div className="flex items-start justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-heat-3">
                  {dailyMotivation.context}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink">
                  {dailyMotivation.line}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setThoughtOffset((o) => o + 1)}
                className="mt-0.5 shrink-0 rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-ink"
                title="Show another thought"
                aria-label="Show another motivational line"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Quick Add Task Bar */}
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
                      onClick={() => toggleTaskComplete(task.id)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        task.completed
                          ? 'border-heat-3 bg-heat-3 text-white'
                          : 'border-faint hover:border-accent'
                      }`}
                      aria-label={
                        task.completed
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
                      {!task.completed && (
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
                    value={selectedTask.title}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {title: e.target.value})
                    }
                    className="w-full bg-transparent text-base font-semibold text-ink focus:outline-none"
                    aria-label="Edit task title"
                  />
                  <p className="mt-0.5 font-mono text-[11px] text-faint">
                    Section: {getListLabel(getTaskListScope(selectedTask))}
                    {getTaskListScope(selectedTask) === 'important'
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
                        value={getTaskMyDayDate(selectedTask)}
                        onChange={(e) => {
                          if (e.target.value) {
                            updateTask(selectedTask.id, {
                              myDayDate: e.target.value,
                            });
                            setSelectedDate(e.target.value);
                          }
                        }}
                        className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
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
                    value={selectedTask.notes}
                    onChange={(e) =>
                      updateTask(selectedTask.id, {notes: e.target.value})
                    }
                    placeholder="Add context, links, or next steps..."
                    className="w-full resize-y rounded-md border border-line bg-canvas p-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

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
            </div>
          )}
        </div>

        {/* Selected Day's Log Side Panel on My Day */}
        {isMyDay && (
          <div className="min-w-0">
            <DailyLogPanel dateKey={selectedDate} compact />
          </div>
        )}
      </div>
    </div>
  );
};

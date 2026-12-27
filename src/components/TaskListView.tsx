import React, {useMemo, useState} from 'react';
import {
  CalendarDays,
  Check,
  Play,
  Plus,
  RefreshCw,
  Star,
  Sun,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import type {Task, TaskListView as TaskListViewType} from '../types';
import {getDailyMotivation} from '../utils/dailyMotivation';
import {formatHumanDate, getTodayKey} from '../utils/dateUtils';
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
    subtitle: 'Plan your priorities, track focus, and log what you accomplished.',
    emptyTitle: 'Nothing planned for today yet',
    emptyHint: 'Add a task above to start your day, or run a focus session.',
  },
  important: {
    title: 'Important',
    subtitle: 'Starred high-priority tasks across your lists.',
    emptyTitle: 'No important tasks yet',
    emptyHint: 'Star any task to keep it pinned here.',
  },
  planned: {
    title: 'Planned',
    subtitle: 'Tasks scheduled with a due date.',
    emptyTitle: 'No scheduled tasks',
    emptyHint: 'Assign a due date to any task to track it in Planned.',
  },
  tasks: {
    title: 'Tasks',
    subtitle: 'Every task stored locally in your workspace.',
    emptyTitle: 'Your task list is empty',
    emptyHint: 'Create your first task above to get started.',
  },
  assigned: {
    title: 'Assigned to me',
    subtitle: 'Items explicitly owned by you.',
    emptyTitle: 'No assigned tasks',
    emptyHint: 'Mark tasks as assigned to you to track personal commitments.',
  },
};

export const TaskListView: React.FC<TaskListViewProps> = ({listType}) => {
  const {
    data,
    addTask,
    updateTask,
    toggleTaskComplete,
    deleteTask,
    setTimerLinkedTask,
    setActiveView,
  } = useDiary();

  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'open' | 'completed' | 'all'>(
    'open',
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [thoughtOffset, setThoughtOffset] = useState(0);

  const today = getTodayKey();
  const meta = LIST_META[listType];
  const dailyMotivation = useMemo(
    () => getDailyMotivation(data, thoughtOffset),
    [data, thoughtOffset],
  );

  const filteredTasks = useMemo(() => {
    let list = data.tasks;
    switch (listType) {
      case 'my-day':
        list = list.filter((t) => t.isMyDay);
        break;
      case 'important':
        list = list.filter((t) => t.important);
        break;
      case 'planned':
        list = list.filter((t) => Boolean(t.dueDate));
        break;
      case 'assigned':
        list = list.filter((t) => t.assignedToMe);
        break;
      case 'tasks':
      default:
        break;
    }

    if (statusFilter === 'open') list = list.filter((t) => !t.completed);
    else if (statusFilter === 'completed')
      list = list.filter((t) => t.completed);

    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.important !== b.important) return a.important ? -1 : 1;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [data.tasks, listType, statusFilter]);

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
      isMyDay: listType === 'my-day',
      important: listType === 'important',
      assignedToMe: listType === 'assigned',
      dueDate:
        newDueDate || (listType === 'planned' ? today : undefined),
    });
    setNewTitle('');
    setNewDueDate('');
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

  const isMyDay = listType === 'my-day';

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-8">
      <div
        className={`grid gap-6 ${
          isMyDay ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px]' : 'grid-cols-1'
        }`}
      >
        {/* Main Task Column */}
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                {meta.title}
              </h1>
              <p className="mt-1 text-sm text-muted">{meta.subtitle}</p>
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

          {/* Daily Motivation / Yesterday's Reflection Banner (My Day) */}
          {isMyDay && (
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
            className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-2"
          >
            <Plus className="ml-1.5 h-4 w-4 shrink-0 text-muted" />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={`Add a task to ${meta.title}...`}
              className="min-w-[180px] flex-1 bg-transparent py-1.5 text-sm text-ink placeholder:text-faint focus:outline-none"
            />
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs text-muted focus:border-accent focus:outline-none"
              aria-label="Due date"
            />
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Add Task
            </button>
          </form>

          {/* Task Rows */}
          {filteredTasks.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink">{meta.emptyTitle}</p>
              <p className="mt-1 text-xs text-muted">{meta.emptyHint}</p>
            </div>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {filteredTasks.map((task) => {
                const isSelected = task.id === selectedTaskId;
                const isOverdue =
                  !task.completed && task.dueDate && task.dueDate < today;
                return (
                  <div
                    key={task.id}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover ${
                      isSelected ? 'bg-subtle' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task.id)}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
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
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        {task.isMyDay && listType !== 'my-day' && (
                          <span>My Day</span>
                        )}
                        {task.dueDate && (
                          <>
                            {task.isMyDay && listType !== 'my-day' && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span
                              className={`font-mono tabular-nums ${
                                isOverdue ? 'text-danger' : ''
                              }`}
                            >
                              {task.dueDate === today
                                ? 'Today'
                                : formatHumanDate(task.dueDate, false)}
                            </span>
                          </>
                        )}
                        {task.assignedToMe && listType !== 'assigned' && (
                          <>
                            {(task.dueDate ||
                              (task.isMyDay && listType !== 'my-day')) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span>Assigned to me</span>
                          </>
                        )}
                        {task.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-faint">
                              {task.tags.join(', ')}
                            </span>
                          </>
                        )}
                      </div>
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
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(task.id, {important: !task.important})
                        }
                        className={`rounded p-1.5 transition-colors hover:bg-canvas ${
                          task.important
                            ? 'text-amber'
                            : 'text-faint hover:text-ink'
                        }`}
                        aria-label={
                          task.important
                            ? 'Remove from important'
                            : 'Mark as important'
                        }
                      >
                        <Star
                          className="h-4 w-4"
                          fill={task.important ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Selected Task Editor (inline clean card below list) */}
          {selectedTask && (
            <div className="rounded-lg border border-line bg-surface p-5">
              <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
                <input
                  type="text"
                  value={selectedTask.title}
                  onChange={(e) =>
                    updateTask(selectedTask.id, {title: e.target.value})
                  }
                  className="w-full bg-transparent text-base font-semibold text-ink focus:outline-none"
                  aria-label="Edit task title"
                />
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
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateTask(selectedTask.id, {
                          isMyDay: !selectedTask.isMyDay,
                        })
                      }
                      className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedTask.isMyDay
                          ? 'border-accent bg-accent/10 text-accent'
                          : 'border-line bg-canvas text-muted hover:text-ink'
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      <span>My Day</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateTask(selectedTask.id, {
                          assignedToMe: !selectedTask.assignedToMe,
                          assigneeLabel: !selectedTask.assignedToMe
                            ? 'Me'
                            : undefined,
                        })
                      }
                      className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedTask.assignedToMe
                          ? 'border-accent bg-accent/10 text-accent'
                          : 'border-line bg-canvas text-muted hover:text-ink'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Assigned to me</span>
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1.5 text-xs text-muted">
                      <CalendarDays className="h-3.5 w-3.5" />
                      <span>Due Date</span>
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

        {/* Today's Log Side Panel on My Day */}
        {isMyDay && (
          <div className="min-w-0">
            <DailyLogPanel dateKey={today} compact />
          </div>
        )}
      </div>
    </div>
  );
};

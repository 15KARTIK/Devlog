import type {Task, TaskListView} from '../types';
import {
  formatHumanDate,
  getTodayKey,
  parseDateKey,
  toDateKey,
} from './dateUtils';

/**
 * Resolves the owning section for a task.
 * Falls back cleanly for tasks created before `listScope` was introduced.
 */
export function getTaskListScope(task: Task): TaskListView {
  if (task.listScope) return task.listScope;
  if (task.important) return 'important';
  if (task.isMyDay) return 'my-day';
  if (task.dueDate) return 'planned';
  if (task.assignedToMe) return 'assigned';
  return 'tasks';
}

/**
 * Resolves the calendar date (YYYY-MM-DD) a My Day task belongs to.
 * For older tasks created before `myDayDate` existed, pins them to their
 * creation date so existing data never shifts or disappears across days.
 */
export function getTaskMyDayDate(task: Task): string {
  if (task.myDayDate && /^\d{4}-\d{2}-\d{2}$/.test(task.myDayDate)) {
    return task.myDayDate;
  }
  if (task.createdAt) {
    const created = new Date(task.createdAt);
    if (!Number.isNaN(created.getTime())) {
      return toDateKey(created);
    }
  }
  if (task.completed && task.completedAt) {
    const completed = new Date(task.completedAt);
    if (!Number.isNaN(completed.getTime())) {
      return toDateKey(completed);
    }
  }
  return getTodayKey();
}

/**
 * Resolves the calendar date (YYYY-MM-DD) a completed task belongs to.
 * For My Day tasks, strictly uses `myDayDate` so completing a task after
 * midnight (or from a past day view) never shifts it to the next day.
 * For other lists (Important, Planned, Tasks, Assigned), uses `completedAt`.
 */
export function getCompletedTaskDateKey(task: Task): string | null {
  if (!task.completed) return null;
  if (getTaskListScope(task) === 'my-day') {
    return getTaskMyDayDate(task);
  }
  if (task.completedAt) {
    const dt = new Date(task.completedAt);
    if (!Number.isNaN(dt.getTime())) {
      return toDateKey(dt);
    }
  }
  return null;
}

/**
 * Exact section isolation rules:
 * - My Day: only items belonging to My Day
 * - Important: only items belonging to Important
 * - Planned: only items belonging to Planned
 * - Tasks: only items belonging to Tasks
 * - Assigned to me: items belonging to Assigned to me + mirrored from Important
 */
export function taskMatchesList(task: Task, listType: TaskListView): boolean {
  const scope = getTaskListScope(task);
  if (listType === 'assigned') {
    return scope === 'assigned' || scope === 'important';
  }
  return scope === listType;
}

export function getListLabel(scope: TaskListView): string {
  switch (scope) {
    case 'my-day':
      return 'My Day';
    case 'important':
      return 'Important';
    case 'planned':
      return 'Planned';
    case 'tasks':
      return 'Tasks';
    case 'assigned':
      return 'Assigned to me';
  }
}

export interface DeadlineInfo {
  text: string;
  tone: 'overdue' | 'soon' | 'normal' | 'none';
}

export function getDeadlineInfo(
  dueDate?: string,
  deadlineNote?: string,
): DeadlineInfo {
  const note = deadlineNote?.trim();
  if (!dueDate) {
    if (note) {
      return {text: `Deadline: ${note}`, tone: 'normal'};
    }
    return {text: 'No deadline set', tone: 'none'};
  }

  const today = parseDateKey(getTodayKey());
  const target = parseDateKey(dueDate);
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  let prefix: string;
  let tone: DeadlineInfo['tone'];
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    prefix = `Overdue by ${abs} day${abs === 1 ? '' : 's'} (${formatHumanDate(dueDate, false)})`;
    tone = 'overdue';
  } else if (diffDays === 0) {
    prefix = 'Deadline: Today';
    tone = 'soon';
  } else if (diffDays === 1) {
    prefix = `Deadline: Tomorrow · 1 day left`;
    tone = 'soon';
  } else {
    prefix = `Deadline: ${formatHumanDate(dueDate, false)} · ${diffDays} days left`;
    tone = 'normal';
  }

  return {
    text: note ? `${prefix} — ${note}` : prefix,
    tone,
  };
}

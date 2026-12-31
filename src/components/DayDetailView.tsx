import React, {useEffect, useState} from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  Lock,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {
  addDays,
  EDIT_LOCK_DAYS,
  formatHourLabel,
  formatLongDate,
  formatMinutes,
  getTodayKey,
  isCountedFocusSession,
  isDateLocked,
} from '../utils/dateUtils';
import {
  getCompletedTaskDateKey,
  getTaskListScope,
  getTaskMyDayDate,
} from '../utils/taskRules';

interface DayDetailViewProps {
  dateKey: string;
  onChangeDate: (nextDateKey: string) => void;
  onClose: () => void;
}

export const DayDetailView: React.FC<DayDetailViewProps> = ({
  dateKey,
  onChangeDate,
  onClose,
}) => {
  const {
    data,
    getSummaryForDate,
    addDidTodayItem,
    deleteDidTodayItem,
    updateDayNotes,
    updateDayFocusGoal,
    updateDayHourlyLog,
    updateDayPriority,
    toggleDayPriority,
    toggleFocusSessionCategory,
    deleteFocusSession,
    toggleTaskComplete,
    deleteCalendarEvent,
    exportDayMarkdown,
  } = useDiary();

  const [didInput, setDidInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const summary = getSummaryForDate(dateKey);
  const log = data.dailyLogs[dateKey];
  const sessions = data.focusSessions.filter(
    (s) => s.date === dateKey && s.completed,
  );
  const focusSessions = sessions.filter(isCountedFocusSession);
  const lifeSessions = sessions.filter((s) => s.category === 'life');
  const lifeMinutes = lifeSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0,
  );
  const hourlyLogs = log?.hourlyLogs || {};
  const recordedHours = Object.entries(hourlyLogs)
    .filter(([, text]) => text && text.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  const events = data.calendarEvents.filter((e) => e.date === dateKey);
  const completedTasks = data.tasks.filter(
    (t) => getCompletedTaskDateKey(t) === dateKey,
  );
  const dueTasks = data.tasks.filter((t) => {
    if (t.completed) return false;
    if (getTaskListScope(t) === 'my-day') {
      return getTaskMyDayDate(t) === dateKey;
    }
    return t.dueDate === dateKey;
  });
  const isToday = dateKey === getTodayKey();
  const isLocked = isDateLocked(dateKey);

  const handleAddDid = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || !didInput.trim()) return;
    addDidTodayItem(dateKey, didInput);
    setDidInput('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(goalDraft);
    if (Number.isFinite(num) && num >= 10) {
      updateDayFocusGoal(dateKey, num);
    }
    setEditingGoal(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-detail-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-line bg-canvas text-ink shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeDate(addDays(dateKey, -1))}
              className="rounded-md border border-line bg-canvas p-1.5 text-muted hover:text-ink"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeDate(addDays(dateKey, 1))}
              className="rounded-md border border-line bg-canvas p-1.5 text-muted hover:text-ink"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="ml-1 min-w-0">
              <h2
                id="day-detail-title"
                className="flex items-center gap-2 truncate text-base font-semibold text-ink"
              >
                <span className="truncate">{formatLongDate(dateKey)}</span>
                {isLocked && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber">
                    <Lock className="h-2.5 w-2.5" />
                    Locked ({EDIT_LOCK_DAYS}d+)
                  </span>
                )}
              </h2>
              <p className="font-mono text-xs tabular-nums text-muted">
                {isToday ? 'Today · ' : ''}
                {dateKey}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => exportDayMarkdown(dateKey)}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5 text-muted" />
              <span>Export .md</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-line bg-canvas p-1.5 text-muted hover:text-ink"
              aria-label="Close day view"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Complete Day Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLocked && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber/35 bg-amber/10 px-3.5 py-2 text-xs text-amber">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Locked archive — this day is over {EDIT_LOCK_DAYS} days old and
                cannot be edited.
              </span>
            </div>
          )}

          {/* Focus-based Productivity Score Strip */}
          <div className="mb-6 rounded-lg border border-line bg-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
                  {summary.productivityScore}
                </span>
                <span className="font-mono text-xs text-faint">
                  / 100 productivity score
                </span>
              </div>

              {isLocked ? (
                <span className="font-mono text-xs tabular-nums text-muted">
                  {formatMinutes(summary.focusMinutes)} /{' '}
                  {formatMinutes(summary.focusGoalMinutes)} focus goal
                </span>
              ) : !editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(summary.focusGoalMinutes));
                    setEditingGoal(true);
                  }}
                  className="font-mono text-xs tabular-nums text-muted underline-offset-4 hover:text-ink hover:underline"
                >
                  {formatMinutes(summary.focusMinutes)} /{' '}
                  {formatMinutes(summary.focusGoalMinutes)} focus goal
                </button>
              ) : (
                <form
                  onSubmit={handleSaveGoal}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="number"
                    min={10}
                    max={720}
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    className="w-16 rounded border border-line bg-canvas px-2 py-0.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                    autoFocus
                  />
                  <span className="text-xs text-faint">min</span>
                  <button
                    type="submit"
                    className="rounded bg-accent p-1 text-white hover:bg-accent-hover"
                    aria-label="Save goal"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                </form>
              )}
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-heat-3 transition-[width] duration-200"
                style={{width: `${summary.productivityScore}%`}}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-muted">
              <span>
                {summary.sessionCount} focus session
                {summary.sessionCount === 1 ? '' : 's'}
              </span>
              {lifeMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber">
                    {formatMinutes(lifeMinutes)} life
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {summary.didTodayCount} accomplishment
                {summary.didTodayCount === 1 ? '' : 's'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {completedTasks.length} completed task
                {completedTasks.length === 1 ? '' : 's'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {events.length} calendar event
                {events.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Left Column: Top 3 Priorities + What I Did + Daily Notes */}
            <div className="space-y-5">
              {(log?.topPriorities || []).some(
                (p) => p.text.trim().length > 0,
              ) && (
                <section className="rounded-lg border border-line bg-surface p-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <Target className="h-4 w-4 text-accent" />
                      <span>Top 3 Priorities</span>
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-faint">
                      {
                        (log?.topPriorities || []).filter(
                          (p) => p.text.trim().length > 0 && p.completed,
                        ).length
                      }
                      /
                      {
                        (log?.topPriorities || []).filter(
                          (p) => p.text.trim().length > 0,
                        ).length
                      }
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {[0, 1, 2].map((idx) => {
                      const slot = idx as 0 | 1 | 2;
                      const item = log?.topPriorities?.[slot] || {
                        text: '',
                        completed: false,
                      };
                      const hasText = item.text.trim().length > 0;
                      if (!hasText && isLocked) return null;
                      return (
                        <div
                          key={slot}
                          className="flex items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1.5"
                        >
                          <span className="w-3.5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-faint">
                            {idx + 1}.
                          </span>
                          <button
                            type="button"
                            disabled={isLocked || !hasText}
                            onClick={() => toggleDayPriority(dateKey, slot)}
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              item.completed && hasText
                                ? 'border-heat-3 bg-heat-3 text-white'
                                : hasText && !isLocked
                                  ? 'border-faint hover:border-heat-3'
                                  : 'border-line opacity-50'
                            } disabled:cursor-not-allowed`}
                            aria-label={`Toggle priority ${idx + 1}`}
                          >
                            {item.completed && hasText && (
                              <Check className="h-2.5 w-2.5" />
                            )}
                          </button>
                          <input
                            type="text"
                            readOnly={isLocked}
                            value={item.text}
                            onChange={(e) =>
                              updateDayPriority(dateKey, slot, e.target.value)
                            }
                            placeholder={`Priority ${idx + 1}...`}
                            className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none ${
                              item.completed && hasText
                                ? 'text-faint line-through'
                                : 'text-ink placeholder:text-faint'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    What I did {isToday ? 'today' : 'this day'}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-faint">
                    {log?.didToday.length || 0}
                  </span>
                </div>

                {!isLocked && (
                  <form onSubmit={handleAddDid} className="flex gap-2">
                    <input
                      type="text"
                      value={didInput}
                      onChange={(e) => setDidInput(e.target.value)}
                      placeholder="Add something you accomplished..."
                      className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!didInput.trim()}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:bg-surface-hover disabled:opacity-40"
                      aria-label="Add accomplishment"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </form>
                )}

                {log && log.didToday.length > 0 ? (
                  <ul className="mt-3 divide-y divide-line">
                    {log.didToday.map((item) => (
                      <li
                        key={item.id}
                        className="group flex items-start justify-between gap-2 py-2 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="mr-2 font-mono text-xs tabular-nums text-faint">
                            {item.createdAt}
                          </span>
                          <span className="text-ink">{item.text}</span>
                        </div>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => deleteDidTodayItem(dateKey, item.id)}
                            className="rounded p-1 text-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                            aria-label="Remove entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-faint">
                    Nothing recorded in “What I did” for this day yet.
                  </p>
                )}
              </section>

              <section className="rounded-lg border border-line bg-surface p-4">
                <label
                  htmlFor={`day-modal-notes-${dateKey}`}
                  className="mb-2 block text-sm font-semibold text-ink"
                >
                  Daily Notes
                </label>
                <textarea
                  id={`day-modal-notes-${dateKey}`}
                  rows={6}
                  readOnly={isLocked}
                  value={log?.notes || ''}
                  onChange={(e) => updateDayNotes(dateKey, e.target.value)}
                  placeholder={
                    isLocked
                      ? 'No notes recorded for this locked day.'
                      : 'Write reflections, blockers, ideas, or Markdown notes for this day...'
                  }
                  className="w-full resize-y rounded-md border border-line bg-canvas p-3 text-sm leading-relaxed text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
                />
              </section>

              {(recordedHours.length > 0 || !isLocked) && (
                <section className="rounded-lg border border-line bg-surface p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <Clock className="h-4 w-4 text-muted" />
                      <span>Hourly Check-In</span>
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-faint">
                      {recordedHours.length}h
                    </span>
                  </div>
                  {recordedHours.length === 0 ? (
                    <p className="text-xs text-faint">
                      No hourly entries logged for this day yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {recordedHours.map(([hourKey, text]) => (
                        <div key={hourKey} className="flex items-center gap-2">
                          <span className="w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-faint">
                            {formatHourLabel(Number(hourKey))}
                          </span>
                          {isLocked ? (
                            <span className="min-w-0 flex-1 rounded border border-line bg-canvas/70 px-2.5 py-1 text-xs text-ink">
                              {text}
                            </span>
                          ) : (
                            <input
                              type="text"
                              value={hourlyLogs[hourKey] || ''}
                              onChange={(e) =>
                                updateDayHourlyLog(
                                  dateKey,
                                  hourKey,
                                  e.target.value,
                                )
                              }
                              className="min-w-0 flex-1 rounded border border-line bg-canvas px-2.5 py-1 text-xs text-ink focus:border-accent focus:outline-none"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right Column: Focus Sessions, Tasks, Calendar Events */}
            <div className="space-y-5">
              {/* Focus Sessions */}
              <section className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    Focus Sessions
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-faint">
                    {focusSessions.length}
                  </span>
                </div>
                {focusSessions.length === 0 ? (
                  <p className="text-xs text-faint">
                    No focus sessions logged on this day.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {focusSessions.map((s) => (
                      <li
                        key={s.id}
                        className="group flex items-start justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold tabular-nums text-heat-3">
                              {s.durationMinutes}m
                            </span>
                            <span className="font-mono tabular-nums text-faint">
                              {s.startTime}–{s.endTime}
                            </span>
                            {s.subject && (
                              <span className="font-mono text-[11px] text-accent">
                                {s.subject}
                              </span>
                            )}
                          </div>
                          {s.taskTitle && (
                            <p className="mt-0.5 font-medium text-ink">
                              {s.taskTitle}
                            </p>
                          )}
                          {s.note && (
                            <p className="mt-0.5 text-muted">{s.note}</p>
                          )}
                        </div>
                        {!isLocked && (
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => toggleFocusSessionCategory(s.id)}
                              className="flex items-center gap-0.5 rounded px-1.5 py-1 font-mono text-[10px] text-faint hover:bg-surface-hover hover:text-amber"
                              title="Move to Life / Activity (excluded from Focus Score)"
                              aria-label="Move session to Life activity"
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                              <span>Life</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteFocusSession(s.id)}
                              className="rounded p-1 text-faint hover:text-danger"
                              aria-label="Delete session"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Life & Activities */}
              {lifeSessions.length > 0 && (
                <section className="rounded-lg border border-line bg-surface p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink">
                      Life & Activities
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-amber">
                      {formatMinutes(lifeMinutes)}
                    </span>
                  </div>
                  <ul className="divide-y divide-line">
                    {lifeSessions.map((s) => (
                      <li
                        key={s.id}
                        className="group flex items-start justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold tabular-nums text-muted">
                              {s.durationMinutes}m
                            </span>
                            <span className="font-mono tabular-nums text-faint">
                              {s.startTime}–{s.endTime}
                            </span>
                            {s.subject && (
                              <span className="font-mono text-[11px] text-amber">
                                {s.subject}
                              </span>
                            )}
                          </div>
                          {s.note && (
                            <p className="mt-0.5 text-muted">{s.note}</p>
                          )}
                        </div>
                        {!isLocked && (
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => toggleFocusSessionCategory(s.id)}
                              className="flex items-center gap-0.5 rounded px-1.5 py-1 font-mono text-[10px] text-faint hover:bg-surface-hover hover:text-heat-3"
                              title="Count in Focus Score & streak"
                              aria-label="Move activity to Focus session"
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                              <span>Focus</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteFocusSession(s.id)}
                              className="rounded p-1 text-faint hover:text-danger"
                              aria-label="Delete life activity"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Completed & Planned Tasks */}
              <section className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    Tasks for This Day
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-faint">
                    {completedTasks.length + dueTasks.length}
                  </span>
                </div>
                {completedTasks.length === 0 && dueTasks.length === 0 ? (
                  <p className="text-xs text-faint">
                    No tasks completed or due on this day.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {completedTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center gap-2.5 py-2 text-sm"
                      >
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => toggleTaskComplete(t.id)}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-heat-3 bg-heat-3 text-white disabled:cursor-not-allowed disabled:opacity-60"
                          aria-label={
                            isLocked
                              ? 'Locked (over 30 days old)'
                              : `Mark "${t.title}" incomplete`
                          }
                        >
                          <Check className="h-2.5 w-2.5" />
                        </button>
                        <span className="min-w-0 flex-1 truncate text-faint line-through">
                          {t.title}
                        </span>
                      </li>
                    ))}
                    {dueTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center gap-2.5 py-2 text-sm"
                      >
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => toggleTaskComplete(t.id)}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-faint hover:border-accent disabled:cursor-not-allowed disabled:opacity-60"
                          aria-label={
                            isLocked
                              ? 'Locked (over 30 days old)'
                              : `Complete "${t.title}"`
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-ink">
                          {t.title}
                        </span>
                        <span className="font-mono text-[11px] text-faint">
                          due
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Calendar Events */}
              <section className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <CalendarDays className="h-4 w-4 text-muted" />
                    <span>Calendar Events</span>
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-faint">
                    {events.length}
                  </span>
                </div>
                {events.length === 0 ? (
                  <p className="text-xs text-faint">
                    No calendar events on this day.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {events.map((ev) => (
                      <li
                        key={ev.id}
                        className="group flex items-start justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-ink">{ev.title}</p>
                          <p className="font-mono text-faint">
                            {ev.allDay
                              ? 'All day'
                              : `${ev.startTime || ''}${ev.endTime ? `–${ev.endTime}` : ''}`}{' '}
                            ·{' '}
                            {ev.source === 'ics-import'
                              ? '.ics import'
                              : 'manual'}
                          </p>
                          {ev.description && (
                            <p className="mt-0.5 text-muted">
                              {ev.description}
                            </p>
                          )}
                        </div>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => deleteCalendarEvent(ev.id)}
                            className="rounded p-1 text-faint opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
                            aria-label={`Delete event ${ev.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

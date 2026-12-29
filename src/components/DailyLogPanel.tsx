import React, {useState} from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  FileDown,
  Lock,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {
  addDays,
  EDIT_LOCK_DAYS,
  formatHumanDate,
  formatMinutes,
  getTodayKey,
  isDateLocked,
} from '../utils/dateUtils';

interface DailyLogPanelProps {
  dateKey: string;
  compact?: boolean;
}

export const DailyLogPanel: React.FC<DailyLogPanelProps> = ({
  dateKey,
  compact = false,
}) => {
  const {
    data,
    getSummaryForDate,
    addDidTodayItem,
    deleteDidTodayItem,
    updateDayNotes,
    updateDayFocusGoal,
    moveFocusSessionDate,
    deleteFocusSession,
    exportDayMarkdown,
    setActiveView,
  } = useDiary();

  const [didInput, setDidInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');

  const summary = getSummaryForDate(dateKey);
  const log = data.dailyLogs[dateKey];
  const sessions = data.focusSessions.filter(
    (s) => s.date === dateKey && s.completed,
  );
  const events = data.calendarEvents.filter((e) => e.date === dateKey);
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
    <section className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-5">
      {/* Header & Focus-Based Productivity Score */}
      <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <span>{isToday ? 'Today’s Log' : formatHumanDate(dateKey)}</span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber">
                <Lock className="h-2.5 w-2.5" />
                Locked ({EDIT_LOCK_DAYS}d+)
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {isLocked
              ? `Read-only archive (over ${EDIT_LOCK_DAYS} days old).`
              : 'Score updates from completed focus minutes vs. your daily target.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportDayMarkdown(dateKey)}
          className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap shrink-0"
        >
          <FileDown className="h-3.5 w-3.5 text-muted" />
          <span>.md</span>
        </button>
      </div>

      {/* Productivity Score Bar */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              {summary.productivityScore}
            </span>
            <span className="font-mono text-xs text-faint">/ 100 score</span>
          </div>

          {isLocked ? (
            <span className="font-mono text-xs tabular-nums text-muted whitespace-nowrap">
              {formatMinutes(summary.focusMinutes)} /{' '}
              {formatMinutes(summary.focusGoalMinutes)} goal
            </span>
          ) : !editingGoal ? (
            <button
              type="button"
              onClick={() => {
                setGoalDraft(String(summary.focusGoalMinutes));
                setEditingGoal(true);
              }}
              className="font-mono text-xs tabular-nums text-muted underline-offset-4 hover:text-ink hover:underline whitespace-nowrap"
            >
              {formatMinutes(summary.focusMinutes)} /{' '}
              {formatMinutes(summary.focusGoalMinutes)} goal
            </button>
          ) : (
            <form onSubmit={handleSaveGoal} className="flex items-center gap-1.5">
              <input
                type="number"
                min={10}
                max={720}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                className="w-16 rounded border border-line bg-canvas px-2 py-0.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                aria-label="Daily focus goal minutes"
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

        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span className="font-mono tabular-nums">
            {summary.sessionCount} focus session
            {summary.sessionCount === 1 ? '' : 's'} · {summary.completedTasksCount}{' '}
            task{summary.completedTasksCount === 1 ? '' : 's'} done
          </span>
          {isToday && (
            <button
              type="button"
              onClick={() => setActiveView('focus')}
              className="flex items-center gap-1 font-medium text-accent hover:text-accent-hover whitespace-nowrap"
            >
              <Play className="h-3 w-3" />
              <span>Start Focus</span>
            </button>
          )}
        </div>
      </div>

      {/* What I Did Today */}
      <div className="border-t border-line pt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-ink">
            What I did {isToday ? 'today' : 'this day'}
          </h3>
          <span className="font-mono text-xs tabular-nums text-faint">
            {log?.didToday.length || 0}
          </span>
        </div>

        {!isLocked && (
          <form onSubmit={handleAddDid} className="flex items-center gap-2">
            <input
              type="text"
              value={didInput}
              onChange={(e) => setDidInput(e.target.value)}
              placeholder="Record an accomplishment..."
              className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!didInput.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-ink transition-colors hover:bg-surface-hover disabled:opacity-40"
              aria-label="Add daily accomplishment"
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
            No accomplishments logged yet for this day.
          </p>
        )}
      </div>

      {/* Calendar Events for this day */}
      {events.length > 0 && (
        <div className="border-t border-line pt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink">
            <CalendarDays className="h-3.5 w-3.5 text-muted" />
            <span>Calendar Events</span>
          </div>
          <ul className="divide-y divide-line">
            {events.map((ev) => (
              <li key={ev.id} className="py-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{ev.title}</span>
                  <span className="font-mono tabular-nums text-faint whitespace-nowrap">
                    {ev.allDay
                      ? 'All day'
                      : `${ev.startTime || ''}${ev.endTime ? `–${ev.endTime}` : ''}`}
                  </span>
                </div>
                {ev.description && (
                  <p className="mt-0.5 text-muted">{ev.description}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Daily Notes */}
      <div className="border-t border-line pt-4">
        <label
          htmlFor={`notes-${dateKey}`}
          className="mb-2 block text-xs font-semibold text-ink"
        >
          Daily Notes
        </label>
        <textarea
          id={`notes-${dateKey}`}
          rows={compact ? 4 : 5}
          readOnly={isLocked}
          value={log?.notes || ''}
          onChange={(e) => updateDayNotes(dateKey, e.target.value)}
          placeholder={
            isLocked
              ? 'No notes recorded for this locked day.'
              : 'Write reflections, blockers, ideas, or Markdown notes...'
          }
          className="w-full resize-y rounded-md border border-line bg-canvas p-3 font-sans text-sm leading-relaxed text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
        />
      </div>

      {/* Completed Focus Sessions on this Day */}
      {sessions.length > 0 && (
        <div className="border-t border-line pt-4">
          <h3 className="mb-2 text-xs font-semibold text-ink">
            Focus Sessions
          </h3>
          <ul className="divide-y divide-line">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="group flex items-start justify-between gap-2 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium tabular-nums text-heat-3">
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
                    {s.taskTitle && (
                      <span className="truncate text-ink">{s.taskTitle}</span>
                    )}
                  </div>
                  {s.note && (
                    <p className="mt-0.5 text-muted">{s.note}</p>
                  )}
                </div>
                {!isLocked && (
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    {!isDateLocked(addDays(s.date, -1)) && (
                      <button
                        type="button"
                        onClick={() =>
                          moveFocusSessionDate(s.id, addDays(s.date, -1))
                        }
                        className="rounded p-1 text-faint hover:text-accent"
                        title="Move to previous day"
                        aria-label="Move focus session to previous day"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteFocusSession(s.id)}
                      className="rounded p-1 text-faint hover:text-danger"
                      title="Delete session"
                      aria-label="Delete focus session"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

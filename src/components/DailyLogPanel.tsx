import React, {useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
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
  formatHourLabel,
  formatHumanDate,
  formatMinutes,
  getTodayKey,
  isCountedFocusSession,
  isDateLocked,
} from '../utils/dateUtils';

const DAY_HOURS = Array.from({length: 18}, (_, i) => i + 6); // 6 AM - 11 PM
const ALL_HOURS = Array.from({length: 24}, (_, i) => i);
const LIFE_TAG_SUGGESTIONS = [
  'Exercise',
  'Walk',
  'Sports',
  'Music',
  'Hobby',
  'Family',
  'Rest',
];
const FOCUS_TAG_SUGGESTIONS = ['Coding', 'DSA', 'Study', 'Reading', 'Revision'];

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
    updateDayHourlyLog,
    addManualFocusSession,
    toggleFocusSessionCategory,
    moveFocusSessionDate,
    deleteFocusSession,
    exportDayMarkdown,
    setActiveView,
  } = useDiary();

  const [didInput, setDidInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [quickCategory, setQuickCategory] = useState<'focus' | 'life'>('life');
  const [quickMinutes, setQuickMinutes] = useState('30');
  const [quickTag, setQuickTag] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [hourlyOpen, setHourlyOpen] = useState(false);
  const [showAllHours, setShowAllHours] = useState(false);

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
  const loggedHourCount = Object.values(hourlyLogs).filter(
    (val) => val && val.trim().length > 0,
  ).length;
  const hasEarlyHourLogs = [0, 1, 2, 3, 4, 5].some((h) => {
    const k = String(h).padStart(2, '0');
    return Boolean(hourlyLogs[k] && hourlyLogs[k].trim().length > 0);
  });
  const visibleHours = showAllHours ? ALL_HOURS : DAY_HOURS;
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

  const handleQuickLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const mins = Number(quickMinutes);
    if (!Number.isFinite(mins) || mins < 1) return;
    addManualFocusSession({
      date: dateKey,
      durationMinutes: mins,
      subject: quickTag.trim() || undefined,
      note: quickNote.trim(),
      category: quickCategory,
    });
    setQuickNote('');
    setQuickTag('');
    setShowQuickLog(false);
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

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="font-mono tabular-nums">
            {summary.sessionCount} focus session
            {summary.sessionCount === 1 ? '' : 's'}
            {lifeMinutes > 0 && (
              <span className="text-amber">
                {' '}
                · {formatMinutes(lifeMinutes)} life
              </span>
            )}{' '}
            · {summary.completedTasksCount} task
            {summary.completedTasksCount === 1 ? '' : 's'} done
          </span>
          <div className="flex items-center gap-3">
            {!isLocked && (
              <button
                type="button"
                onClick={() => setShowQuickLog((prev) => !prev)}
                className="flex items-center gap-1 font-medium text-muted transition-colors hover:text-ink whitespace-nowrap"
              >
                <Plus className="h-3 w-3" />
                <span>{showQuickLog ? 'Close Log' : 'Log Time'}</span>
              </button>
            )}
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

        {/* Inline Quick Log Time (Focus vs Life Activity) */}
        {showQuickLog && !isLocked && (
          <form
            onSubmit={handleQuickLogSubmit}
            className="mt-3 space-y-2.5 rounded-md border border-line bg-canvas p-3"
          >
            <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setQuickCategory('focus')}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  quickCategory === 'focus'
                    ? 'bg-canvas text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Focus / Study
              </button>
              <button
                type="button"
                onClick={() => setQuickCategory('life')}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  quickCategory === 'life'
                    ? 'bg-canvas text-amber'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Life / Activity
              </button>
            </div>
            <p className="text-[11px] text-faint">
              {quickCategory === 'focus'
                ? 'Adds to today’s Focus Score & study streak.'
                : 'Logged separately — won’t affect Focus Score or streak.'}
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={480}
                value={quickMinutes}
                onChange={(e) => setQuickMinutes(e.target.value)}
                className="w-16 rounded-md border border-line bg-surface px-2 py-1.5 font-mono text-xs tabular-nums text-ink focus:border-accent focus:outline-none"
                aria-label="Duration in minutes"
              />
              <span className="text-xs text-muted">min</span>
              <input
                type="text"
                list={
                  quickCategory === 'life'
                    ? `life-tags-${dateKey}`
                    : `focus-tags-${dateKey}`
                }
                value={quickTag}
                onChange={(e) => setQuickTag(e.target.value)}
                placeholder={
                  quickCategory === 'life'
                    ? 'e.g., Exercise, Walk'
                    : 'e.g., Coding, DSA'
                }
                className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <datalist id={`life-tags-${dateKey}`}>
                {LIFE_TAG_SUGGESTIONS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
              <datalist id={`focus-tags-${dateKey}`}>
                {FOCUS_TAG_SUGGESTIONS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder={
                  quickCategory === 'life'
                    ? 'Short note (optional, e.g., evening run)'
                    : 'Short note (optional)'
                }
                className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
              >
                {quickCategory === 'life' ? 'Add Life' : 'Add Focus'}
              </button>
            </div>
          </form>
        )}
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

      {/* Collapsible Quick Hourly Check-In */}
      <div className="border-t border-line pt-4">
        <button
          type="button"
          onClick={() => setHourlyOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Clock className="h-3.5 w-3.5 text-muted" />
            <span>Hourly Check-In</span>
            <span className="font-mono text-[11px] font-normal text-faint">
              {loggedHourCount > 0 ? `${loggedHourCount}h logged` : 'optional'}
            </span>
          </span>
          {hourlyOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-muted" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-muted" />
          )}
        </button>

        {hourlyOpen && (
          <div className="mt-3 space-y-1.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] text-faint">
                Jot what you did each hour (study, gym, rest, etc.).
              </p>
              <button
                type="button"
                onClick={() => setShowAllHours((prev) => !prev)}
                className="shrink-0 font-mono text-[11px] text-accent hover:underline whitespace-nowrap"
              >
                {showAllHours
                  ? '6 AM–11 PM'
                  : hasEarlyHourLogs
                    ? 'Show all 24h*'
                    : 'All 24h'}
              </button>
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
              {visibleHours.map((h) => {
                const hourKey = String(h).padStart(2, '0');
                return (
                  <div key={hourKey} className="flex items-center gap-2">
                    <label
                      htmlFor={`hour-${dateKey}-${hourKey}`}
                      className="w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-faint"
                    >
                      {formatHourLabel(h)}
                    </label>
                    <input
                      id={`hour-${dateKey}-${hourKey}`}
                      type="text"
                      readOnly={isLocked}
                      value={hourlyLogs[hourKey] || ''}
                      onChange={(e) =>
                        updateDayHourlyLog(dateKey, hourKey, e.target.value)
                      }
                      placeholder={isLocked ? '—' : ''}
                      className="min-w-0 flex-1 rounded border border-line bg-canvas px-2.5 py-1 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
                    />
                  </div>
                );
              })}
            </div>
          </div>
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
      {focusSessions.length > 0 && (
        <div className="border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">Focus Sessions</h3>
            <span className="font-mono text-[11px] tabular-nums text-faint">
              {formatMinutes(summary.focusMinutes)}
            </span>
          </div>
          <ul className="divide-y divide-line">
            {focusSessions.map((s) => (
              <li
                key={s.id}
                className="group flex items-start justify-between gap-2 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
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
                  {s.note && <p className="mt-0.5 text-muted">{s.note}</p>}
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

      {/* Life & Extracurricular Activities on this Day */}
      {lifeSessions.length > 0 && (
        <div className="border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <span>Life & Activities</span>
              <span className="font-mono text-[10px] font-normal text-faint">
                not in Focus Score
              </span>
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-amber">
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
                    <span className="font-mono font-medium tabular-nums text-muted">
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
                  {s.note && <p className="mt-0.5 text-muted">{s.note}</p>}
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
                    {!isDateLocked(addDays(s.date, -1)) && (
                      <button
                        type="button"
                        onClick={() =>
                          moveFocusSessionDate(s.id, addDays(s.date, -1))
                        }
                        className="rounded p-1 text-faint hover:text-accent"
                        title="Move to previous day"
                        aria-label="Move activity to previous day"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteFocusSession(s.id)}
                      className="rounded p-1 text-faint hover:text-danger"
                      title="Delete activity"
                      aria-label="Delete life activity"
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

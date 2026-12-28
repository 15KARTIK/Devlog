import React, {useState} from 'react';
import {
  ArrowLeft,
  Check,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {
  addDays,
  formatClock,
  formatMinutes,
  getTodayKey,
} from '../utils/dateUtils';

const PRESETS = [15, 25, 45, 60];

export const FocusClockView: React.FC = () => {
  const {
    data,
    timer,
    setTimerDuration,
    setTimerLinkedTask,
    setTimerNote,
    startTimer,
    pauseTimer,
    resetTimer,
    finishAndLogTimer,
    addManualFocusSession,
    moveFocusSessionDate,
    deleteFocusSession,
    getSummaryForDate,
    updateDayFocusGoal,
    updatePreferences,
  } = useDiary();

  const today = getTodayKey();
  const summary = getSummaryForDate(today);
  const todaySessions = data.focusSessions.filter(
    (s) => s.date === today && s.completed,
  );
  const openTasks = data.tasks.filter((t) => !t.completed);

  const [customMinutes, setCustomMinutes] = useState(
    String(timer.durationMinutes),
  );
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualDate, setManualDate] = useState(today);
  const [manualNote, setManualNote] = useState('');
  const [goalInput, setGoalInput] = useState(String(summary.focusGoalMinutes));
  const [editingGoal, setEditingGoal] = useState(false);

  const totalSeconds = Math.max(1, timer.durationMinutes * 60);
  const progress = Math.min(
    1,
    Math.max(0, (totalSeconds - timer.remainingSeconds) / totalSeconds),
  );

  // SVG Ring geometry
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const handleApplyCustomDuration = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(customMinutes);
    if (Number.isFinite(num) && num >= 1 && num <= 240) {
      setTimerDuration(num);
    }
  };

  const handleManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(manualMinutes);
    if (!Number.isFinite(num) || num < 1) return;
    addManualFocusSession({
      date: manualDate || today,
      durationMinutes: num,
      taskId: timer.linkedTaskId,
      note: manualNote,
    });
    setManualNote('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(goalInput);
    if (Number.isFinite(num) && num >= 10) {
      updateDayFocusGoal(today, num);
      updatePreferences({defaultDailyFocusGoalMinutes: Math.min(720, Math.round(num))});
    }
    setEditingGoal(false);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Focus Clock
        </h1>
        <p className="mt-1 text-sm text-muted">
          Set your session length and daily focus target. Every completed session
          updates your productivity score and streak automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Primary Clock Panel */}
        <section className="flex flex-col items-center rounded-lg border border-line bg-surface px-6 py-8">
          {/* Duration Presets */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={timer.status === 'running'}
                onClick={() => {
                  setTimerDuration(mins);
                  setCustomMinutes(String(mins));
                }}
                className={`rounded-md border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors disabled:opacity-50 whitespace-nowrap ${
                  timer.durationMinutes === mins
                    ? 'border-accent bg-accent/10 font-medium text-accent'
                    : 'border-line bg-canvas text-muted hover:text-ink'
                }`}
              >
                {mins}m
              </button>
            ))}

            <form
              onSubmit={handleApplyCustomDuration}
              className="ml-1 flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={240}
                disabled={timer.status === 'running'}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                className="w-16 rounded-md border border-line bg-canvas px-2 py-1.5 font-mono text-xs tabular-nums text-ink focus:border-accent focus:outline-none disabled:opacity-50"
                aria-label="Custom focus minutes"
              />
              <button
                type="submit"
                disabled={timer.status === 'running'}
                className="rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-muted hover:text-ink disabled:opacity-50 whitespace-nowrap"
              >
                Set
              </button>
            </form>
          </div>

          {/* Circular Progress Clock */}
          <div className="relative my-8 flex h-64 w-64 items-center justify-center">
            <svg
              className="-rotate-90"
              width="256"
              height="256"
              viewBox="0 0 256 256"
              aria-hidden="true"
            >
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                stroke="var(--border-line)"
                strokeWidth="8"
              />
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                stroke="var(--heat-level-3)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight text-ink">
                {formatClock(timer.remainingSeconds)}
              </span>
              <span className="mt-2 text-xs text-muted">
                {timer.status === 'running'
                  ? 'Focus in progress'
                  : timer.status === 'paused'
                    ? 'Paused'
                    : `${timer.durationMinutes} min target`}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {timer.status === 'running' ? (
              <button
                type="button"
                onClick={pauseTimer}
                className="flex items-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
              >
                <Pause className="h-4 w-4" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startTimer}
                className="flex items-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
              >
                <Play className="h-4 w-4" />
                <span>{timer.status === 'paused' ? 'Resume' : 'Start Focus'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={resetTimer}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-muted" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={finishAndLogTimer}
              className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
            >
              <Check className="h-4 w-4 text-heat-3" />
              <span>Finish & Log</span>
            </button>
          </div>

          {/* Linked Task & Note */}
          <div className="mt-7 grid w-full max-w-md grid-cols-1 gap-3">
            <div>
              <label
                htmlFor="focus-task-select"
                className="mb-1 block text-xs text-muted"
              >
                Link to a task (optional)
              </label>
              <select
                id="focus-task-select"
                value={timer.linkedTaskId || ''}
                onChange={(e) =>
                  setTimerLinkedTask(e.target.value || undefined)
                }
                className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">No linked task</option>
                {openTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="focus-note-input"
                className="mb-1 block text-xs text-muted"
              >
                Session note
              </label>
              <input
                id="focus-note-input"
                type="text"
                value={timer.sessionNote}
                onChange={(e) => setTimerNote(e.target.value)}
                placeholder="What are you focusing on?"
                className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Daily Focus Score & Manual Entry Side Panel */}
        <div className="space-y-5">
          <section className="rounded-lg border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">
                Today’s Focus Score
              </h2>
              {!editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput(String(summary.focusGoalMinutes));
                    setEditingGoal(true);
                  }}
                  className="text-xs font-medium text-accent hover:text-accent-hover whitespace-nowrap"
                >
                  Edit Target
                </button>
              ) : null}
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
                {summary.productivityScore}
              </span>
              <span className="font-mono text-xs text-faint">/ 100</span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-heat-3 transition-[width] duration-200"
                style={{width: `${summary.productivityScore}%`}}
              />
            </div>

            <p className="mt-2.5 font-mono text-xs tabular-nums text-muted">
              {formatMinutes(summary.focusMinutes)} completed of{' '}
              {formatMinutes(summary.focusGoalMinutes)} target ·{' '}
              {summary.sessionCount} session
              {summary.sessionCount === 1 ? '' : 's'}
            </p>

            {editingGoal && (
              <form
                onSubmit={handleSaveGoal}
                className="mt-3 flex items-center gap-2 border-t border-line pt-3"
              >
                <input
                  type="number"
                  min={10}
                  max={720}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="w-24 rounded-md border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  aria-label="Daily focus goal minutes"
                />
                <span className="text-xs text-muted">min / day</span>
                <button
                  type="submit"
                  className="ml-auto rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
                >
                  Save
                </button>
              </form>
            )}
          </section>

          {/* Manual Focus Session Log */}
          <section className="rounded-lg border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">
              Log Completed Session
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Add an offline focus block you already finished.
            </p>
            <form onSubmit={handleManualLog} className="mt-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={480}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                  className="w-20 rounded-md border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs tabular-nums text-ink focus:border-accent focus:outline-none"
                  aria-label="Session duration in minutes"
                />
                <span className="text-xs text-muted">min</span>
                <input
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="ml-auto rounded-md border border-line bg-canvas px-2 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  aria-label="Session date"
                />
              </div>
              <input
                type="text"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="Note (e.g., solved DP problems)"
                className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-line bg-canvas py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Session</span>
              </button>
            </form>
          </section>

          {/* Today's History */}
          <section className="rounded-lg border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">
                Today’s Sessions
              </h2>
              <span className="font-mono text-xs tabular-nums text-faint">
                {todaySessions.length}
              </span>
            </div>

            {todaySessions.length === 0 ? (
              <p className="mt-3 text-xs text-faint">
                No sessions logged today yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {todaySessions.map((s) => (
                  <li
                    key={s.id}
                    className="group flex items-start justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold tabular-nums text-heat-3">
                          {s.durationMinutes}m
                        </span>
                        <span className="font-mono tabular-nums text-faint">
                          {s.startTime}–{s.endTime}
                        </span>
                      </div>
                      {s.taskTitle && (
                        <p className="mt-0.5 truncate font-medium text-ink">
                          {s.taskTitle}
                        </p>
                      )}
                      {s.note && <p className="mt-0.5 text-muted">{s.note}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() =>
                          moveFocusSessionDate(s.id, addDays(s.date, -1))
                        }
                        className="rounded p-1 text-faint hover:text-accent"
                        title="Move to previous day"
                        aria-label="Move session to previous day"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFocusSession(s.id)}
                        className="rounded p-1 text-faint hover:text-danger"
                        title="Delete session"
                        aria-label="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

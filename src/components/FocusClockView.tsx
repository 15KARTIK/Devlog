import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Coffee,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {
  addDays,
  EDIT_LOCK_DAYS,
  formatClock,
  formatMinutes,
  getEarliestEditableDateKey,
  getTodayKey,
  isDateLocked,
} from '../utils/dateUtils';
import {playChime} from '../utils/sound';

const FOCUS_PRESETS = [15, 25, 45, 60];
const BREAK_PRESETS = [5, 10, 15, 20];
const DEFAULT_SUBJECTS = ['DSA', 'Study', 'Coding', 'Reading', 'Revision'];
const LIFE_ACTIVITIES = [
  'Exercise',
  'Walk',
  'Sports',
  'Music',
  'Hobby',
  'Family',
  'Rest',
];

export const FocusClockView: React.FC = () => {
  const {
    data,
    timer,
    setTimerMode,
    setTimerDuration,
    setTimerLinkedTask,
    setTimerSubject,
    setTimerNote,
    startTimer,
    pauseTimer,
    resetTimer,
    finishAndLogTimer,
    addManualFocusSession,
    toggleFocusSessionCategory,
    moveFocusSessionDate,
    deleteFocusSession,
    addDistraction,
    deleteDistraction,
    moveDistractionToToday,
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
  const distractions = data.distractions || [];

  const soundEnabled = data.preferences.soundEnabled !== false;
  const autoBreakEnabled = Boolean(data.preferences.autoBreakEnabled);
  const breakDurationMinutes = data.preferences.breakDurationMinutes || 5;

  const subjectSuggestions = useMemo(() => {
    const set = new Set<string>(DEFAULT_SUBJECTS);
    data.focusSessions.forEach((s) => {
      if (s.subject && s.subject.trim()) set.add(s.subject.trim());
    });
    return Array.from(set).slice(0, 8);
  }, [data.focusSessions]);

  const [customMinutes, setCustomMinutes] = useState(
    String(timer.durationMinutes),
  );
  const [manualCategory, setManualCategory] = useState<'focus' | 'life'>(
    'focus',
  );
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualDate, setManualDate] = useState(today);
  const [manualSubject, setManualSubject] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [distractionInput, setDistractionInput] = useState('');
  const [goalInput, setGoalInput] = useState(String(summary.focusGoalMinutes));
  const [editingGoal, setEditingGoal] = useState(false);

  const isBreak = timer.mode === 'break';
  const isStopwatch = timer.mode === 'stopwatch';
  const presets = isBreak ? BREAK_PRESETS : FOCUS_PRESETS;
  const totalSeconds = Math.max(1, timer.durationMinutes * 60);
  const progress = isStopwatch
    ? 1
    : Math.min(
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
    const max = isBreak ? 60 : 240;
    if (Number.isFinite(num) && num >= 1 && num <= max) {
      if (isStopwatch) {
        setTimerMode('focus', num);
      } else {
        setTimerDuration(num);
      }
    }
  };

  const handleSwitchMode = (mode: 'focus' | 'break') => {
    setTimerMode(mode);
    setCustomMinutes(
      String(
        mode === 'break'
          ? breakDurationMinutes
          : data.preferences.defaultFocusDuration || 25,
      ),
    );
  };

  const handleManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(manualMinutes);
    if (!Number.isFinite(num) || num < 1) return;
    if (isDateLocked(manualDate || today)) return;
    addManualFocusSession({
      date: manualDate || today,
      durationMinutes: num,
      subject: manualSubject.trim() || undefined,
      taskId: manualCategory === 'focus' ? timer.linkedTaskId : undefined,
      note: manualNote,
      category: manualCategory,
    });
    setManualNote('');
  };

  const handleAddDistraction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!distractionInput.trim()) return;
    addDistraction(distractionInput);
    setDistractionInput('');
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(goalInput);
    if (Number.isFinite(num) && num >= 10) {
      updateDayFocusGoal(today, num);
      updatePreferences({
        defaultDailyFocusGoalMinutes: Math.min(720, Math.round(num)),
      });
    }
    setEditingGoal(false);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Focus Clock
          </h1>
          <p className="mt-1 text-sm text-muted">
            Study in focused blocks with automatic breaks, gentle offline chimes,
            subject tracking, and a distraction dump.
          </p>
        </div>

        {/* Chime & Auto-Break Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              updatePreferences({soundEnabled: next});
              if (next) playChime('focus-done');
            }}
            className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              soundEnabled
                ? 'border-line bg-surface text-ink'
                : 'border-line bg-canvas text-muted'
            }`}
            title="Toggle completion chime sound"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-heat-3" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-faint" />
            )}
            <span>Chime {soundEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              updatePreferences({autoBreakEnabled: !autoBreakEnabled})
            }
            className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              autoBreakEnabled
                ? 'border-amber/40 bg-amber/10 text-amber'
                : 'border-line bg-canvas text-muted hover:text-ink'
            }`}
            title="Automatically start break timer after a focus session"
          >
            <Coffee className="h-3.5 w-3.5" />
            <span>Auto Break ({breakDurationMinutes}m)</span>
          </button>

          {autoBreakEnabled && (
            <div className="flex items-center rounded-md border border-line bg-surface p-0.5">
              {[5, 10, 15].map((bm) => (
                <button
                  key={bm}
                  type="button"
                  onClick={() => updatePreferences({breakDurationMinutes: bm})}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                    breakDurationMinutes === bm
                      ? 'bg-canvas text-ink'
                      : 'text-faint hover:text-ink'
                  }`}
                >
                  {bm}m
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
        {/* Primary Clock Panel */}
        <section className="flex flex-col items-center rounded-lg border border-line bg-surface px-6 py-7">
          {/* Focus / Break Mode Toggle */}
          <div className="mb-5 flex items-center gap-1 rounded-md border border-line bg-canvas p-0.5">
            <button
              type="button"
              disabled={timer.status === 'running'}
              onClick={() => handleSwitchMode('focus')}
              className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap ${
                !isBreak
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Focus Session
            </button>
            <button
              type="button"
              disabled={timer.status === 'running'}
              onClick={() => handleSwitchMode('break')}
              className={`flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap ${
                isBreak
                  ? 'bg-surface text-amber shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>Break</span>
            </button>
          </div>

          {/* Duration Presets */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {presets.map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={timer.status === 'running'}
                onClick={() => {
                  if (isStopwatch) {
                    setTimerMode('focus', mins);
                  } else {
                    setTimerDuration(mins);
                  }
                  setCustomMinutes(String(mins));
                }}
                className={`rounded-md border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors disabled:opacity-50 whitespace-nowrap ${
                  !isStopwatch && timer.durationMinutes === mins
                    ? isBreak
                      ? 'border-amber bg-amber/10 font-medium text-amber'
                      : 'border-accent bg-accent/10 font-medium text-accent'
                    : 'border-line bg-canvas text-muted hover:text-ink'
                }`}
              >
                {mins}m
              </button>
            ))}

            {!isBreak && (
              <button
                type="button"
                disabled={timer.status === 'running'}
                onClick={() => setTimerMode('stopwatch', undefined, true)}
                className={`flex items-center gap-1 rounded-md border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors disabled:opacity-50 whitespace-nowrap ${
                  isStopwatch
                    ? 'border-heat-3 bg-heat-3/15 font-medium text-heat-3'
                    : 'border-heat-3/50 bg-canvas text-heat-3 hover:border-heat-3 hover:bg-heat-3/10'
                }`}
                title="Start an open-ended stopwatch from 0:00 and log exact minutes when you stop"
              >
                <Play className="h-3 w-3" />
                <span>Start 0:00</span>
              </button>
            )}

            {!isStopwatch && (
              <form
                onSubmit={handleApplyCustomDuration}
                className="ml-1 flex items-center gap-1"
              >
                <input
                  type="number"
                  min={1}
                  max={isBreak ? 60 : 240}
                  disabled={timer.status === 'running'}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  className="w-16 rounded-md border border-line bg-canvas px-2 py-1.5 font-mono text-xs tabular-nums text-ink focus:border-accent focus:outline-none disabled:opacity-50"
                  aria-label="Custom minutes"
                />
                <button
                  type="submit"
                  disabled={timer.status === 'running'}
                  className="rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-muted hover:text-ink disabled:opacity-50 whitespace-nowrap"
                >
                  Set
                </button>
              </form>
            )}
          </div>

          {/* Circular Progress Clock */}
          <div className="relative my-7 flex h-64 w-64 items-center justify-center">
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
                stroke={isBreak ? 'var(--color-amber-main, #d29922)' : 'var(--heat-level-3)'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className={
                  isStopwatch && timer.status === 'running'
                    ? 'opacity-90 transition-opacity duration-300'
                    : isStopwatch
                      ? 'opacity-40 transition-opacity duration-300'
                      : 'transition-[stroke-dashoffset] duration-300'
                }
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight text-ink">
                {formatClock(timer.remainingSeconds)}
              </span>
              <span className="mt-2 text-xs text-muted">
                {timer.status === 'running'
                  ? isBreak
                    ? 'Break in progress'
                    : isStopwatch
                      ? timer.subject
                        ? `Counting up · ${timer.subject}`
                        : 'Counting up · stop to log'
                      : timer.subject
                        ? `Focusing · ${timer.subject}`
                        : 'Focus in progress'
                  : timer.status === 'paused'
                    ? 'Paused'
                    : isBreak
                      ? `${timer.durationMinutes} min break`
                      : isStopwatch
                        ? 'Stopwatch · start from 0:00'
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
                <span>
                  {timer.status === 'paused'
                    ? 'Resume'
                    : isBreak
                      ? 'Start Break'
                      : 'Start Focus'}
                </span>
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
              <span>
                {isBreak
                  ? 'End Break'
                  : isStopwatch
                    ? 'Stop & Log'
                    : 'Finish & Log'}
              </span>
            </button>
          </div>

          {/* Subject, Linked Task & Note */}
          {!isBreak && (
            <div className="mt-7 grid w-full max-w-md grid-cols-1 gap-3">
              <div>
                <label
                  htmlFor="focus-subject-input"
                  className="mb-1 block text-xs text-muted"
                >
                  Subject / Topic (optional)
                </label>
                <input
                  id="focus-subject-input"
                  type="text"
                  list="subject-suggestions"
                  value={timer.subject}
                  onChange={(e) => setTimerSubject(e.target.value)}
                  placeholder="e.g., DSA, Math, College, Reading..."
                  className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
                <datalist id="subject-suggestions">
                  {subjectSuggestions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {subjectSuggestions.slice(0, 6).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setTimerSubject(timer.subject === s ? '' : s)
                      }
                      className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                        timer.subject === s
                          ? 'border-accent bg-accent/10 text-accent'
                          : 'border-line bg-canvas text-muted hover:text-ink'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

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
          )}
        </section>

        {/* Side Column */}
        <div className="space-y-5">
          {/* Today's Focus Score */}
          <section className="rounded-lg border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-ink">
                Today’s Score
              </span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
                {summary.productivityScore}
                <span className="text-xs font-normal text-faint"> / 100</span>
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-heat-3 transition-[width] duration-200"
                style={{width: `${summary.productivityScore}%`}}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-muted">
              <span className="font-mono tabular-nums">
                {formatMinutes(summary.focusMinutes)} /{' '}
                {formatMinutes(summary.focusGoalMinutes)}
              </span>
              {!editingGoal ? (
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput(String(summary.focusGoalMinutes));
                    setEditingGoal(true);
                  }}
                  className="text-accent hover:underline"
                >
                  Edit goal
                </button>
              ) : null}
            </div>
            {editingGoal && (
              <form
                onSubmit={handleSaveGoal}
                className="mt-3 flex items-center gap-2"
              >
                <input
                  type="number"
                  min={10}
                  max={720}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="w-20 rounded border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  aria-label="Daily focus goal in minutes"
                  autoFocus
                />
                <span className="text-xs text-faint">min</span>
                <button
                  type="submit"
                  className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-hover"
                >
                  Save
                </button>
              </form>
            )}
          </section>

          {/* Distraction Dump */}
          <section className="rounded-lg border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">
                Distraction Dump
              </h2>
              <span className="font-mono text-xs tabular-nums text-faint">
                {distractions.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Park stray thoughts here mid-study and handle them later.
            </p>
            <form
              onSubmit={handleAddDistraction}
              className="mt-3 flex items-center gap-2"
            >
              <input
                type="text"
                value={distractionInput}
                onChange={(e) => setDistractionInput(e.target.value)}
                placeholder="Quick thought to check later..."
                className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={!distractionInput.trim()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:bg-surface-hover disabled:opacity-40"
                aria-label="Save distraction note"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
            {distractions.length > 0 && (
              <ul className="mt-3 divide-y divide-line">
                {distractions.slice(0, 6).map((d) => (
                  <li
                    key={d.id}
                    className="group flex items-start justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="mr-1.5 font-mono text-[10px] tabular-nums text-faint">
                        {d.createdAt}
                      </span>
                      <span className="text-ink">{d.text}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => moveDistractionToToday(d.id)}
                        className="rounded p-1 text-faint hover:text-accent"
                        title="Move to My Day as a task"
                        aria-label="Move to My Day"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDistraction(d.id)}
                        className="rounded p-1 text-faint hover:text-danger"
                        title="Dismiss"
                        aria-label="Dismiss distraction"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Manual Focus / Life Session Log */}
          <section className="rounded-lg border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold text-ink">
              Log Completed Session
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Choose whether this time counts in your Focus Score or logs as a
              separate life activity.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-0.5">
              <button
                type="button"
                onClick={() => setManualCategory('focus')}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  manualCategory === 'focus'
                    ? 'bg-surface text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Focus / Study
              </button>
              <button
                type="button"
                onClick={() => setManualCategory('life')}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  manualCategory === 'life'
                    ? 'bg-surface text-amber'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Life / Activity
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-faint">
              {manualCategory === 'focus'
                ? 'Counts toward Focus Score, heatmap, and study streak.'
                : 'Tracked separately — won’t inflate Focus Score or streak.'}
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
                  min={getEarliestEditableDateKey(today)}
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="ml-auto rounded-md border border-line bg-canvas px-2 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                  aria-label="Session date"
                />
              </div>
              {isDateLocked(manualDate || today) && (
                <p className="text-[11px] text-amber">
                  Locked: dates over {EDIT_LOCK_DAYS} days old cannot be edited.
                </p>
              )}
              <input
                type="text"
                list={
                  manualCategory === 'life'
                    ? 'life-activity-suggestions'
                    : 'subject-suggestions'
                }
                value={manualSubject}
                onChange={(e) => setManualSubject(e.target.value)}
                placeholder={
                  manualCategory === 'life'
                    ? 'Activity (e.g., Exercise, Walk, Music)'
                    : 'Subject (optional, e.g., DSA)'
                }
                className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <datalist id="life-activity-suggestions">
                {LIFE_ACTIVITIES.map((act) => (
                  <option key={act} value={act} />
                ))}
              </datalist>
              <input
                type="text"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder={
                  manualCategory === 'life'
                    ? 'Note (e.g., 5km evening run)'
                    : 'Note (e.g., solved DP problems)'
                }
                className="w-full rounded-md border border-line bg-canvas px-3 py-1.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={isDateLocked(manualDate || today)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-line bg-canvas py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {manualCategory === 'life'
                    ? 'Add Life Activity'
                    : 'Add Focus Session'}
                </span>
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
                {todaySessions.map((s) => {
                  const isLife = s.category === 'life';
                  return (
                    <li
                      key={s.id}
                      className="group flex items-start justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              isLife ? 'text-muted' : 'text-heat-3'
                            }`}
                          >
                            {s.durationMinutes}m
                          </span>
                          {isLife && (
                            <span className="rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber">
                              Life
                            </span>
                          )}
                          <span className="font-mono tabular-nums text-faint">
                            {s.startTime}–{s.endTime}
                          </span>
                          {s.subject && (
                            <span
                              className={`font-mono text-[11px] ${
                                isLife ? 'text-muted' : 'text-accent'
                              }`}
                            >
                              {s.subject}
                            </span>
                          )}
                        </div>
                        {s.taskTitle && (
                          <p className="mt-0.5 truncate font-medium text-ink">
                            {s.taskTitle}
                          </p>
                        )}
                        {s.note && (
                          <p className="mt-0.5 text-muted">{s.note}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => toggleFocusSessionCategory(s.id)}
                          className="flex items-center gap-0.5 rounded px-1.5 py-1 font-mono text-[10px] text-faint hover:bg-surface-hover hover:text-ink"
                          title={
                            isLife
                              ? 'Count in Focus Score & streak'
                              : 'Move to Life / Activity (excluded from Focus Score)'
                          }
                          aria-label={
                            isLife
                              ? 'Move to Focus session'
                              : 'Move to Life activity'
                          }
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          <span>{isLife ? 'Focus' : 'Life'}</span>
                        </button>
                        {!isDateLocked(addDays(s.date, -1)) && (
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
                        )}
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
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

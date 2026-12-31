import React, {useEffect, useMemo, useState} from 'react';
import {
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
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
  formatHumanDate,
  formatMinutes,
  getTodayKey,
  isDateLocked,
  parseDateKey,
  toDateKey,
} from '../utils/dateUtils';
import {getCompletedTaskDateKey} from '../utils/taskRules';

const STAGE_LABELS = ['Day 1', 'Day 3', 'Day 7', 'Day 21', 'Mastered'];

function getMondayKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toDateKey(d);
}

function formatGoalCountdown(targetDateKey: string, nowMs: number): {
  isPastDay: boolean;
  isStartedToday: boolean;
  daysLeft: number;
  timerText: string;
} {
  const targetStart = parseDateKey(targetDateKey);
  targetStart.setHours(0, 0, 0, 0);
  const diffMs = targetStart.getTime() - nowMs;

  if (diffMs <= 0) {
    const todayStart = parseDateKey(getTodayKey());
    todayStart.setHours(0, 0, 0, 0);
    const dayDiff = Math.round(
      (targetStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24),
    );
    return {
      isPastDay: dayDiff < 0,
      isStartedToday: dayDiff === 0,
      daysLeft: dayDiff,
      timerText: dayDiff === 0 ? 'Today' : `${Math.abs(dayDiff)}d ago`,
    };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const hhmmss = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return {
    isPastDay: false,
    isStartedToday: false,
    daysLeft: Math.ceil(diffMs / (1000 * 60 * 60 * 24)),
    timerText: days > 0 ? `${days}d ${hhmmss}` : hhmmss,
  };
}

export const StudyHubView: React.FC = () => {
  const {
    data,
    addRevision,
    markRevisionDone,
    deleteRevision,
    addGoal,
    deleteGoal,
    saveWeeklyReview,
    markWeeklyLearningsRevised,
    toggleHabitForDate,
    toggleHabitSlipForDate,
  } = useDiary();

  const today = getTodayKey();
  const thisMonday = getMondayKey(today);

  // Revision form state
  const [revTopic, setRevTopic] = useState('');
  const [revSubject, setRevSubject] = useState('');
  const [revNote, setRevNote] = useState('');

  // Goal countdown form state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [goalNote, setGoalNote] = useState('');

  // Weekly review state
  const [weekStart, setWeekStart] = useState(thisMonday);
  const savedReview = (data.weeklyReviews || {})[weekStart];
  const [wentWell, setWentWell] = useState(savedReview?.wentWell || '');
  const [distracted, setDistracted] = useState(savedReview?.distracted || '');
  const [nextGoal, setNextGoal] = useState(savedReview?.nextGoal || '');
  const [learnings, setLearnings] = useState(savedReview?.learnings || '');
  const [reviewSavedHint, setReviewSavedHint] = useState(false);

  useEffect(() => {
    const r = (data.weeklyReviews || {})[weekStart];
    setWentWell(r?.wentWell || '');
    setDistracted(r?.distracted || '');
    setNextGoal(r?.nextGoal || '');
    setLearnings(r?.learnings || '');
    setReviewSavedHint(false);
  }, [weekStart, data.weeklyReviews]);

  const weekEnd = addDays(weekStart, 6);
  const isWeekLocked = isDateLocked(weekEnd);
  const weekStats = useMemo(() => {
    const sessions = data.focusSessions.filter(
      (s) => s.completed && s.date >= weekStart && s.date <= weekEnd,
    );
    const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const tasksDone = data.tasks.filter((t) => {
      const dk = getCompletedTaskDateKey(t);
      return dk !== null && dk >= weekStart && dk <= weekEnd;
    }).length;
    const byDay = new Map<string, number>();
    sessions.forEach((s) => {
      byDay.set(s.date, (byDay.get(s.date) || 0) + s.durationMinutes);
    });
    let bestDay = '';
    let bestMins = 0;
    byDay.forEach((mins, dk) => {
      if (mins > bestMins) {
        bestMins = mins;
        bestDay = dk;
      }
    });
    return {
      totalMinutes,
      sessionCount: sessions.length,
      tasksDone,
      bestDay,
      bestMins,
    };
  }, [data.focusSessions, data.tasks, weekStart, weekEnd]);

  const revisions = data.revisions || [];
  const dueRevisions = useMemo(
    () =>
      revisions
        .filter((r) => r.stage < 4 && r.nextReviewDate <= today)
        .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate)),
    [revisions, today],
  );
  const upcomingRevisions = useMemo(
    () =>
      revisions
        .filter((r) => r.stage < 4 && r.nextReviewDate > today)
        .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate)),
    [revisions, today],
  );
  const masteredRevisions = useMemo(
    () => revisions.filter((r) => r.stage >= 4),
    [revisions],
  );

  // Weekly learnings due for revision 7 days after the week starts (or scheduled upcoming)
  const pendingWeeklyLearnings = useMemo(() => {
    return Object.values(data.weeklyReviews || {})
      .filter(
        (r) =>
          Boolean(r.learnings && r.learnings.trim().length > 0) &&
          !r.learningsRevisedAt &&
          addDays(r.weekStart, 7) <= today,
      )
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  }, [data.weeklyReviews, today]);

  const upcomingWeeklyLearnings = useMemo(() => {
    return Object.values(data.weeklyReviews || {})
      .filter(
        (r) =>
          Boolean(r.learnings && r.learnings.trim().length > 0) &&
          !r.learningsRevisedAt &&
          addDays(r.weekStart, 7) > today,
      )
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  }, [data.weeklyReviews, today]);

  const totalDueCount = dueRevisions.length + pendingWeeklyLearnings.length;
  const lastMonday = addDays(thisMonday, -7);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const rawGoals = data.goals || [];

  useEffect(() => {
    if (rawGoals.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [rawGoals.length]);

  const goals = useMemo(() => {
    return rawGoals
      .map((g) => ({
        ...g,
        countdown: formatGoalCountdown(g.targetDate, nowMs),
      }))
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  }, [rawGoals, nowMs]);

  const handleAddRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revTopic.trim()) return;
    addRevision({
      topic: revTopic,
      subject: revSubject,
      note: revNote,
    });
    setRevTopic('');
    setRevSubject('');
    setRevNote('');
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim() || !goalDate) return;
    addGoal({title: goalTitle, targetDate: goalDate, note: goalNote});
    setGoalTitle('');
    setGoalDate('');
    setGoalNote('');
  };

  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (isWeekLocked) return;
    saveWeeklyReview({weekStart, wentWell, distracted, nextGoal, learnings});
    setReviewSavedHint(true);
    window.setTimeout(() => setReviewSavedHint(false), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Study Hub
        </h1>
        <p className="mt-1 text-sm text-muted">
          Spaced-repetition revisions, exam & big goal countdowns, and your
          weekly review note — all saved locally.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Spaced-Repetition Revision Queue */}
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <BookMarked className="h-4 w-4 text-accent" />
                <span>Revision Queue (1 · 3 · 7 · 21 days)</span>
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Log what you learned today — DevLog schedules quick reviews
                automatically.
              </p>
            </div>
            {totalDueCount > 0 && (
              <span className="font-mono text-xs tabular-nums text-amber whitespace-nowrap">
                {totalDueCount} due
              </span>
            )}
          </div>

          <form onSubmit={handleAddRevision} className="mt-4 space-y-2">
            <input
              type="text"
              value={revTopic}
              onChange={(e) => setRevTopic(e.target.value)}
              placeholder="Topic learned today (e.g., Binary Search on Answer)"
              className="w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={revSubject}
                onChange={(e) => setRevSubject(e.target.value)}
                placeholder="Subject (optional)"
                className="w-36 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <input
                type="text"
                value={revNote}
                onChange={(e) => setRevNote(e.target.value)}
                placeholder="Key hint or formula (optional)"
                className="min-w-[140px] flex-1 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={!revTopic.trim()}
                className="flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </form>

          {/* Due Today */}
          <div className="mt-5 space-y-4">
            <div>
              <h3 className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                Due for Revision ({dueRevisions.length})
              </h3>
              {dueRevisions.length === 0 ? (
                <p className="rounded-md border border-line bg-canvas px-3 py-3 text-xs text-faint">
                  No revisions due right now.
                </p>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas">
                  {dueRevisions.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-start justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink">
                            {r.topic}
                          </span>
                          {r.subject && (
                            <span className="font-mono text-[11px] text-accent">
                              {r.subject}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-amber">
                          {STAGE_LABELS[r.stage] || 'Review'} ·{' '}
                          {r.nextReviewDate < today
                            ? `Overdue (${formatHumanDate(r.nextReviewDate, false)})`
                            : 'Due today'}
                        </p>
                        {r.note && (
                          <p className="mt-0.5 text-xs text-muted">{r.note}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => markRevisionDone(r.id)}
                          className="flex items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-xs font-medium text-heat-3 hover:bg-surface-hover whitespace-nowrap"
                          title="Mark revised & schedule next interval"
                        >
                          <Check className="h-3 w-3" />
                          <span>Revised</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRevision(r.id)}
                          className="rounded p-1 text-faint hover:text-danger"
                          aria-label={`Delete ${r.topic}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {pendingWeeklyLearnings.length > 0 && (
              <div>
                <h3 className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-amber">
                  Weekly Learnings Revision Pending (
                  {pendingWeeklyLearnings.length})
                </h3>
                <ul className="divide-y divide-line overflow-hidden rounded-md border border-amber/40 bg-canvas">
                  {pendingWeeklyLearnings.map((wr) => {
                    const isLastWeek = wr.weekStart === lastMonday;
                    const wrEnd = addDays(wr.weekStart, 6);
                    return (
                      <li
                        key={wr.weekStart}
                        className="flex items-start justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-ink">
                              {isLastWeek
                                ? 'Last week’s learnings'
                                : `Week of ${formatHumanDate(wr.weekStart, false)}`}
                            </span>
                            <span className="rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber">
                              Revision pending
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {formatHumanDate(wr.weekStart, false)} –{' '}
                            {formatHumanDate(wrEnd, false)} · 7-day review
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-ink/90">
                            {wr.learnings?.trim()}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              markWeeklyLearningsRevised(wr.weekStart)
                            }
                            className="flex items-center gap-1 rounded border border-line bg-surface px-2 py-1 text-xs font-medium text-heat-3 hover:bg-surface-hover whitespace-nowrap"
                            title="Mark this week's learnings as revised"
                          >
                            <Check className="h-3 w-3" />
                            <span>Revised</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setWeekStart(wr.weekStart)}
                            className="font-mono text-[10px] text-faint hover:text-accent hover:underline whitespace-nowrap"
                          >
                            Open week
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {(upcomingRevisions.length > 0 ||
              upcomingWeeklyLearnings.length > 0) && (
              <div>
                <h3 className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                  Upcoming (
                  {upcomingRevisions.length + upcomingWeeklyLearnings.length})
                </h3>
                <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas">
                  {upcomingWeeklyLearnings.map((wr) => {
                    const reviewDueDate = addDays(wr.weekStart, 7);
                    return (
                      <li
                        key={`wl-${wr.weekStart}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setWeekStart(wr.weekStart)}
                          className="min-w-0 flex-1 truncate text-left"
                          title="Open this week's learnings"
                        >
                          <span className="font-medium text-ink">
                            Weekly learnings ({formatHumanDate(wr.weekStart, false)})
                          </span>
                          <span className="ml-2 font-mono text-[11px] text-accent">
                            from Weekly Review
                          </span>
                        </button>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-faint whitespace-nowrap">
                          7d review · {formatHumanDate(reviewDueDate, false)}
                        </span>
                      </li>
                    );
                  })}
                  {upcomingRevisions.slice(0, 6).map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1 truncate">
                        <span className="font-medium text-ink">{r.topic}</span>
                        {r.subject && (
                          <span className="ml-2 font-mono text-[11px] text-muted">
                            {r.subject}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-faint">
                          {STAGE_LABELS[r.stage]} ·{' '}
                          {formatHumanDate(r.nextReviewDate, false)}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteRevision(r.id)}
                          className="rounded p-0.5 text-faint hover:text-danger"
                          aria-label={`Delete ${r.topic}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {masteredRevisions.length > 0 && (
              <p className="font-mono text-[11px] text-heat-3">
                {masteredRevisions.length} topic
                {masteredRevisions.length === 1 ? '' : 's'} mastered
              </p>
            )}
          </div>
        </section>

        {/* Big Goals & Exam Countdowns */}
        <section className="rounded-lg border border-line bg-surface p-5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Target className="h-4 w-4 text-accent" />
              <span>Big Goals & Exam Countdowns</span>
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Track important exams, project deadlines, or interviews. The next
              3 also appear quietly at the top of My Day.
            </p>
          </div>

          <form onSubmit={handleAddGoal} className="mt-4 space-y-2">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Goal title (e.g., Semester Finals)"
                className="min-w-[160px] flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <input
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="rounded-md border border-line bg-canvas px-2.5 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                aria-label="Target date"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={goalNote}
                onChange={(e) => setGoalNote(e.target.value)}
                placeholder="Short note (optional)"
                className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={!goalTitle.trim() || !goalDate}
                className="flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Goal</span>
              </button>
            </div>
          </form>

          {goals.length === 0 ? (
            <p className="mt-5 rounded-md border border-line bg-canvas px-3 py-4 text-center text-xs text-faint">
              No exam or milestone countdowns added yet.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas">
              {goals.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {g.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {formatHumanDate(g.targetDate, true)}
                      {g.note ? ` · ${g.note}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <span
                        className={`block font-mono text-base font-semibold leading-none tabular-nums whitespace-nowrap ${
                          g.countdown.isPastDay
                            ? 'text-faint'
                            : g.countdown.isStartedToday
                              ? 'text-heat-3'
                              : g.countdown.daysLeft <= 3
                                ? 'text-danger'
                                : g.countdown.daysLeft <= 10
                                  ? 'text-amber'
                                  : 'text-heat-3'
                        }`}
                      >
                        {g.countdown.timerText}
                      </span>
                      {!g.countdown.isPastDay && (
                        <span className="mt-1 block font-mono text-[10px] text-faint whitespace-nowrap">
                          {g.countdown.isStartedToday
                            ? 'started 12:00 AM'
                            : 'until 12:00 AM'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.id)}
                      className="rounded p-1 text-faint hover:text-danger"
                      aria-label={`Delete goal ${g.title}`}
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

      {/* Weekly Review Note */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span>Weekly Review</span>
              {isWeekLocked && (
                <span className="inline-flex items-center gap-1 rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber">
                  <Lock className="h-2.5 w-2.5" />
                  Locked ({EDIT_LOCK_DAYS}d+)
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {isWeekLocked
                ? `Read-only archive — this week ended over ${EDIT_LOCK_DAYS} days ago.`
                : 'A simple reflection saved to your local diary each week.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:bg-surface-hover"
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs tabular-nums text-ink whitespace-nowrap">
              {formatHumanDate(weekStart, false)} –{' '}
              {formatHumanDate(weekEnd, false)}
            </span>
            <button
              type="button"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas text-ink hover:bg-surface-hover"
              aria-label="Next week"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {weekStart !== thisMonday && (
              <button
                type="button"
                onClick={() => setWeekStart(thisMonday)}
                className="ml-1 h-8 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-accent-hover whitespace-nowrap"
              >
                This Week
              </button>
            )}
          </div>
        </div>

        {/* Auto-computed Weekly Summary Row */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-md border border-line bg-canvas px-3.5 py-2.5">
            <div className="text-[11px] text-muted">Focus Time</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
              {formatMinutes(weekStats.totalMinutes)}
            </div>
          </div>
          <div className="rounded-md border border-line bg-canvas px-3.5 py-2.5">
            <div className="text-[11px] text-muted">Sessions</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
              {weekStats.sessionCount}
            </div>
          </div>
          <div className="rounded-md border border-line bg-canvas px-3.5 py-2.5">
            <div className="text-[11px] text-muted">Tasks Finished</div>
            <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
              {weekStats.tasksDone}
            </div>
          </div>
          <div className="rounded-md border border-line bg-canvas px-3.5 py-2.5">
            <div className="text-[11px] text-muted">Best Day</div>
            <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-heat-3">
              {weekStats.bestDay
                ? `${formatHumanDate(weekStats.bestDay, false)} (${formatMinutes(weekStats.bestMins)})`
                : '—'}
            </div>
          </div>
        </div>

        {/* Weekly Habits Tracker (Mon–Sun) */}
        <div className="mt-5 rounded-md border border-line bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-ink">
                Weekly Habits (Mon – Sun)
              </h3>
              <p className="mt-0.5 text-[11px] text-muted">
                Click to cycle: <span className="text-heat-3">✓ maintained</span>
                {' · '}
                <span className="text-danger">✕ slipped</span>
                {' · '}
                empty.
              </p>
            </div>
            {(data.habits || []).length > 0 && (() => {
              const habits = data.habits || [];
              const logs = data.habitLogs || {};
              const weekDays = Array.from({length: 7}, (_, i) =>
                addDays(weekStart, i),
              );
              const totalPossible = habits.length * 7;
              const totalDone = habits.reduce(
                (acc, h) =>
                  acc +
                  weekDays.filter((dk) => (logs[dk] || []).includes(h.id))
                    .length,
                0,
              );
              const pct =
                totalPossible > 0
                  ? Math.round((totalDone / totalPossible) * 100)
                  : 0;
              return (
                <span className="font-mono text-xs tabular-nums text-heat-3">
                  {totalDone}/{totalPossible} ({pct}%)
                </span>
              );
            })()}
          </div>

          {(data.habits || []).length === 0 ? (
            <p className="mt-3 text-xs text-faint">
              No daily habits added yet. Add habits in My Day to track your
              weekly consistency here.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] text-muted">
                    <th className="py-1.5 pr-3 text-left font-medium">Habit</th>
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
                      (label, idx) => {
                        const dk = addDays(weekStart, idx);
                        const isTodayCol = dk === today;
                        return (
                          <th
                            key={label}
                            className={`w-11 py-1.5 text-center font-mono font-normal ${
                              isTodayCol ? 'text-accent font-semibold' : ''
                            }`}
                            title={dk}
                          >
                            <div>{label}</div>
                            <div className="text-[10px] text-faint">
                              {dk.slice(8)}
                            </div>
                          </th>
                        );
                      },
                    )}
                    <th className="w-14 py-1.5 pl-2 text-right font-mono font-normal">
                      Done
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(data.habits || []).map((h) => {
                    const logs = data.habitLogs || {};
                    const slips = data.habitSlips || {};
                    const weekDays = Array.from({length: 7}, (_, i) =>
                      addDays(weekStart, i),
                    );
                    const doneCount = weekDays.filter((dk) =>
                      (logs[dk] || []).includes(h.id),
                    ).length;
                    return (
                      <tr key={h.id}>
                        <td className="py-2 pr-3 font-medium text-ink">
                          {h.name}
                        </td>
                        {weekDays.map((dk) => {
                          const done = (logs[dk] || []).includes(h.id);
                          const slipped = (slips[dk] || []).includes(h.id);
                          const cellLocked = isDateLocked(dk);
                          const handleCycle = () => {
                            if (cellLocked) return;
                            if (!done && !slipped) {
                              toggleHabitForDate(h.id, dk);
                            } else {
                              toggleHabitSlipForDate(h.id, dk);
                            }
                          };
                          return (
                            <td key={dk} className="py-2 text-center">
                              <button
                                type="button"
                                disabled={cellLocked}
                                onClick={handleCycle}
                                className={`mx-auto flex h-5 w-5 items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                                  done
                                    ? 'border-heat-3 bg-heat-3 text-white'
                                    : slipped
                                      ? 'border-danger bg-danger text-white'
                                      : 'border-line bg-surface hover:border-accent'
                                }`}
                                title={
                                  cellLocked
                                    ? `${h.name} on ${formatHumanDate(dk, false)} — Locked (over ${EDIT_LOCK_DAYS} days old)`
                                    : `${h.name} on ${formatHumanDate(dk, false)} — ${
                                        done
                                          ? 'Maintained (click to mark slipped)'
                                          : slipped
                                            ? 'Slipped (click to clear)'
                                            : 'Empty (click to mark maintained)'
                                      }`
                                }
                                aria-label={
                                  cellLocked
                                    ? `${h.name} on ${dk} locked`
                                    : `Cycle ${h.name} on ${dk}`
                                }
                              >
                                {done && <Check className="h-3 w-3" />}
                                {slipped && <X className="h-3 w-3" />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-2 pl-2 text-right font-mono tabular-nums text-muted">
                          {doneCount}/7
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveReview}
          className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              What went well?
            </label>
            <textarea
              rows={4}
              readOnly={isWeekLocked}
              value={wentWell}
              onChange={(e) => setWentWell(e.target.value)}
              placeholder="Wins, consistency, topics mastered..."
              className="w-full resize-y rounded-md border border-line bg-canvas p-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              What distracted me?
            </label>
            <textarea
              rows={4}
              readOnly={isWeekLocked}
              value={distracted}
              onChange={(e) => setDistracted(e.target.value)}
              placeholder="Phone, late sleep, unclear goals..."
              className="w-full resize-y rounded-md border border-line bg-canvas p-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              Next week’s #1 goal
            </label>
            <textarea
              rows={4}
              readOnly={isWeekLocked}
              value={nextGoal}
              onChange={(e) => setNextGoal(e.target.value)}
              placeholder="One clear focus for next week..."
              className="w-full resize-y rounded-md border border-line bg-canvas p-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
            />
          </div>

          <div className="md:col-span-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-ink">
                Learnings & interesting topics of this week
              </label>
              <span className="font-mono text-[11px] text-faint">
                {savedReview?.learningsRevisedAt
                  ? `✓ Revised ${formatHumanDate(savedReview.learningsRevisedAt, false)}`
                  : `Scheduled for revision: ${formatHumanDate(addDays(weekStart, 7), false)}`}
              </span>
            </div>
            <textarea
              rows={4}
              readOnly={isWeekLocked}
              value={learnings}
              onChange={(e) => setLearnings(e.target.value)}
              placeholder="Concepts, ideas, or useful threads learned from Instagram, Twitter/X, articles, or videos related to your work..."
              className="w-full resize-y rounded-md border border-line bg-canvas p-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none read-only:opacity-75"
            />
            <p className="mt-1 text-[11px] text-faint">
              Saved topics automatically appear in your Revision Queue after 7
              days so you remember to revise last week’s learnings.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 md:col-span-3">
            {reviewSavedHint && (
              <span className="text-xs text-heat-3">Saved locally</span>
            )}
            {isWeekLocked ? (
              <span className="flex items-center gap-1.5 text-xs text-amber">
                <Lock className="h-3.5 w-3.5" />
                Locked (over {EDIT_LOCK_DAYS} days old)
              </span>
            ) : (
              <button
                type="submit"
                className="rounded-md bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover"
              >
                Save Weekly Review
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
};

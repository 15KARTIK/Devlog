import React, {useMemo, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileText,
  Printer,
  Trophy,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {
  addDays,
  computeProductivityScore,
  formatHumanDate,
  formatMinutes,
  getDaysInMonth,
  getTodayKey,
  isCountedFocusSession,
  parseDateKey,
  toDateKey,
} from '../utils/dateUtils';
import {triggerDownload} from '../utils/folderStorage';
import {
  generateReportCardMarkdown,
  type ReportCardExportData,
} from '../utils/markdown';
import {getCompletedTaskDateKey} from '../utils/taskRules';

function getMondayKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDay(); // 0 = Sun, 1 = Mon...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toDateKey(d);
}

function getMonthStartKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function shiftMonthKey(monthStartKey: string, deltaMonths: number): string {
  const d = parseDateKey(monthStartKey);
  d.setMonth(d.getMonth() + deltaMonths);
  d.setDate(1);
  return toDateKey(d);
}

const SUBJECT_BAR_COLORS = [
  '#58a6ff',
  '#39d353',
  '#d29922',
  '#a371f7',
  '#39c5cf',
];

export const ReportCardSection: React.FC = () => {
  const {data, pushToast} = useDiary();
  const today = getTodayKey();
  const [mode, setMode] = useState<'weekly' | 'monthly'>('weekly');
  const [weekAnchor, setWeekAnchor] = useState<string>(() => getMondayKey(today));
  const [monthAnchor, setMonthAnchor] = useState<string>(() =>
    getMonthStartKey(today),
  );

  const isCurrentPeriod =
    mode === 'weekly'
      ? weekAnchor === getMondayKey(today)
      : monthAnchor === getMonthStartKey(today);

  const report = useMemo(() => {
    const dateKeys: string[] = [];
    let periodLabel = '';
    let dateRangeLabel = '';
    let fileSlug = '';

    if (mode === 'weekly') {
      const startKey = getMondayKey(weekAnchor);
      for (let i = 0; i < 7; i++) {
        dateKeys.push(addDays(startKey, i));
      }
      const endKey = dateKeys[6];
      periodLabel = `Week of ${formatHumanDate(startKey, false)}`;
      dateRangeLabel = `${formatHumanDate(startKey, true)} – ${formatHumanDate(endKey, true)}`;
      fileSlug = `devlog-weekly-${startKey}.md`;
    } else {
      const d = parseDateKey(monthAnchor);
      const year = d.getFullYear();
      const month = d.getMonth();
      const totalDays = getDaysInMonth(year, month);
      for (let day = 1; day <= totalDays; day++) {
        dateKeys.push(
          `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        );
      }
      periodLabel = d.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      });
      dateRangeLabel = `${formatHumanDate(dateKeys[0], true)} – ${formatHumanDate(dateKeys[totalDays - 1], true)}`;
      fileSlug = `devlog-monthly-${year}-${String(month + 1).padStart(2, '0')}.md`;
    }

    const dateSet = new Set(dateKeys);
    const defaultGoal = data.preferences.defaultDailyFocusGoalMinutes || 120;

    let focusMinutes = 0;
    let focusSessions = 0;
    let lifeMinutes = 0;
    let lifeSessions = 0;
    const subjectMap = new Map<string, {label: string; minutes: number}>();

    data.focusSessions.forEach((s) => {
      if (!s.completed || !dateSet.has(s.date)) return;
      if (isCountedFocusSession(s)) {
        focusMinutes += s.durationMinutes;
        focusSessions += 1;
        const raw = s.subject?.trim() || 'Untagged';
        const key = raw.toLowerCase();
        const existing = subjectMap.get(key);
        if (existing) {
          existing.minutes += s.durationMinutes;
        } else {
          subjectMap.set(key, {label: raw, minutes: s.durationMinutes});
        }
      } else if (s.category === 'life') {
        lifeMinutes += s.durationMinutes;
        lifeSessions += 1;
      }
    });

    const dailyBars: {
      date: string;
      minutes: number;
      score: number;
      shortLabel: string;
    }[] = [];
    let activeDays = 0;
    let scoreSum = 0;
    let goalHitDays = 0;
    let bestDay: {date: string; minutes: number; score: number} | null = null;
    let prioritiesDone = 0;
    let prioritiesTotal = 0;

    dateKeys.forEach((dk) => {
      const dayMins = data.focusSessions
        .filter((s) => s.date === dk && isCountedFocusSession(s))
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      const log = data.dailyLogs[dk];
      const goal = log?.focusGoalMinutes || defaultGoal;
      const score = computeProductivityScore(dayMins, goal);

      if (dayMins > 0) {
        activeDays += 1;
        scoreSum += score;
        if (score >= 100) goalHitDays += 1;
        if (!bestDay || dayMins > bestDay.minutes) {
          bestDay = {date: dk, minutes: dayMins, score};
        }
      }

      (log?.topPriorities || []).forEach((p) => {
        if (p.text.trim().length > 0) {
          prioritiesTotal += 1;
          if (p.completed) prioritiesDone += 1;
        }
      });

      const d = parseDateKey(dk);
      const shortLabel =
        mode === 'weekly'
          ? d.toLocaleDateString(undefined, {weekday: 'short'}).slice(0, 3)
          : String(d.getDate());
      dailyBars.push({date: dk, minutes: dayMins, score, shortLabel});
    });

    const avgScore = activeDays > 0 ? Math.round(scoreSum / activeDays) : 0;
    const tasksCompleted = data.tasks.filter((t) => {
      const completedKey = getCompletedTaskDateKey(t);
      return Boolean(completedKey && dateSet.has(completedKey));
    }).length;

    const topSubjects = Array.from(subjectMap.values())
      .sort((a, b) => {
        if (a.label === 'Untagged' && b.label !== 'Untagged') return 1;
        if (b.label === 'Untagged' && a.label !== 'Untagged') return -1;
        return b.minutes - a.minutes;
      })
      .slice(0, 5)
      .map((item, idx) => ({
        subject: item.label,
        minutes: item.minutes,
        pct: focusMinutes > 0 ? Math.round((item.minutes / focusMinutes) * 100) : 0,
        color:
          item.label === 'Untagged'
            ? '#6e7681'
            : SUBJECT_BAR_COLORS[idx % SUBJECT_BAR_COLORS.length],
      }));

    const habitLogs = data.habitLogs || {};
    const habitSlips = data.habitSlips || {};
    const habitStats = (data.habits || []).map((h) => {
      let kept = 0;
      let slipped = 0;
      dateKeys.forEach((dk) => {
        if ((habitLogs[dk] || []).includes(h.id)) kept += 1;
        else if ((habitSlips[dk] || []).includes(h.id)) slipped += 1;
      });
      return {id: h.id, name: h.name, kept, slipped};
    });

    const maxBarMinutes = Math.max(
      defaultGoal,
      ...dailyBars.map((b) => b.minutes),
    );

    const bestDayLabel = bestDay
      ? `${formatHumanDate((bestDay as {date: string; minutes: number; score: number}).date, false)} — ${formatMinutes((bestDay as {date: string; minutes: number; score: number}).minutes)} (${(bestDay as {date: string; minutes: number; score: number}).score}/100)`
      : null;

    const exportPayload: ReportCardExportData = {
      periodLabel,
      mode,
      dateRangeLabel,
      totalDays: dateKeys.length,
      activeDays,
      focusMinutes,
      focusSessions,
      lifeMinutes,
      lifeSessions,
      avgScore,
      goalHitDays,
      tasksCompleted,
      prioritiesDone,
      prioritiesTotal,
      bestDayLabel,
      topSubjects: topSubjects.map(({subject, minutes, pct}) => ({
        subject,
        minutes,
        pct,
      })),
      habitStats: habitStats.map(({name, kept, slipped}) => ({
        name,
        kept,
        slipped,
      })),
    };

    return {
      periodLabel,
      dateRangeLabel,
      fileSlug,
      totalDays: dateKeys.length,
      activeDays,
      focusMinutes,
      focusSessions,
      lifeMinutes,
      lifeSessions,
      avgScore,
      goalHitDays,
      tasksCompleted,
      prioritiesDone,
      prioritiesTotal,
      bestDayLabel,
      topSubjects,
      habitStats,
      dailyBars,
      maxBarMinutes,
      exportPayload,
    };
  }, [data, mode, weekAnchor, monthAnchor]);

  const handleStep = (delta: number) => {
    if (mode === 'weekly') {
      setWeekAnchor((prev) => addDays(prev, delta * 7));
    } else {
      setMonthAnchor((prev) => shiftMonthKey(prev, delta));
    }
  };

  const handleJumpCurrent = () => {
    if (mode === 'weekly') setWeekAnchor(getMondayKey(today));
    else setMonthAnchor(getMonthStartKey(today));
  };

  const handleExportMd = () => {
    const md = generateReportCardMarkdown(report.exportPayload);
    triggerDownload(report.fileSlug, md, 'text/markdown;charset=utf-8');
    pushToast(`Exported ${report.fileSlug}`, 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  const activePct = Math.round(
    (report.activeDays / Math.max(1, report.totalDays)) * 100,
  );
  const avgActiveMinutes =
    report.activeDays > 0 ? Math.round(report.focusMinutes / report.activeDays) : 0;

  return (
    <section className="report-card-printable rounded-lg border border-line bg-surface p-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-ink">
              {mode === 'weekly' ? 'Weekly' : 'Monthly'} Report Card —{' '}
              <span className="text-accent">{report.periodLabel}</span>
            </h2>
          </div>
          <p className="mt-0.5 font-mono text-[11px] text-muted">
            {report.dateRangeLabel}
          </p>
        </div>

        <div className="report-card-no-print flex flex-wrap items-center gap-2">
          {/* Weekly / Monthly toggle */}
          <div className="flex items-center gap-0.5 rounded-md border border-line bg-canvas p-0.5">
            {(['weekly', 'monthly'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  mode === m
                    ? 'bg-surface text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Period Nav */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-muted hover:text-ink"
              aria-label={`Previous ${mode === 'weekly' ? 'week' : 'month'}`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            {!isCurrentPeriod && (
              <button
                type="button"
                onClick={handleJumpCurrent}
                className="h-7 rounded-md border border-line bg-canvas px-2 text-[11px] font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
              >
                {mode === 'weekly' ? 'This Week' : 'This Month'}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleStep(1)}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-muted hover:text-ink"
              aria-label={`Next ${mode === 'weekly' ? 'week' : 'month'}`}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Export & Print */}
          <button
            type="button"
            onClick={handleExportMd}
            className="flex h-7 items-center gap-1.5 rounded-md border border-line bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-surface-hover whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 text-muted" />
            <span>.md</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex h-7 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-accent-hover whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Headline Metrics Grid */}
      <div className="mt-4 grid grid-cols-2 divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0">
        <div className="p-3">
          <div className="text-[11px] text-muted">Focus Time</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
            {formatMinutes(report.focusMinutes)}
          </div>
          <div className="font-mono text-[10px] text-faint">
            {report.focusSessions} session{report.focusSessions === 1 ? '' : 's'}
            {avgActiveMinutes > 0 ? ` · ${formatMinutes(avgActiveMinutes)}/day` : ''}
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] text-muted">Avg Score</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
            {report.avgScore}
            <span className="ml-0.5 text-[11px] font-normal text-faint">
              /100
            </span>
          </div>
          <div className="font-mono text-[10px] text-heat-3">
            {report.goalHitDays} goal-hit day{report.goalHitDays === 1 ? '' : 's'}
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] text-muted">Active Days</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
            {report.activeDays}
            <span className="ml-0.5 text-[11px] font-normal text-faint">
              /{report.totalDays}
            </span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full bg-heat-3"
              style={{width: `${activePct}%`}}
            />
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] text-muted">Tasks Done</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
            {report.tasksCompleted}
          </div>
          <div className="font-mono text-[10px] text-faint">completed</div>
        </div>

        <div className="p-3">
          <div className="text-[11px] text-muted">Top 3 Priorities</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
            {report.prioritiesTotal > 0
              ? `${report.prioritiesDone}/${report.prioritiesTotal}`
              : '—'}
          </div>
          <div className="font-mono text-[10px] text-faint">
            {report.prioritiesTotal > 0 ? 'must-dos hit' : 'none set yet'}
          </div>
        </div>

        <div className="p-3">
          <div className="text-[11px] text-muted">Life & Activities</div>
          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-amber">
            {report.lifeMinutes > 0 ? formatMinutes(report.lifeMinutes) : '—'}
          </div>
          <div className="font-mono text-[10px] text-faint">
            {report.lifeSessions > 0
              ? `${report.lifeSessions} entr${report.lifeSessions === 1 ? 'y' : 'ies'} (separate)`
              : 'separate from score'}
          </div>
        </div>
      </div>

      {/* Best Day Highlight */}
      {report.bestDayLabel && (
        <div className="mt-3 flex items-center gap-2 rounded-md border border-line bg-canvas px-3 py-2 text-xs">
          <Trophy className="h-3.5 w-3.5 shrink-0 text-amber" />
          <span className="text-muted">Best day:</span>
          <span className="font-mono font-medium text-ink">
            {report.bestDayLabel}
          </span>
        </div>
      )}

      {/* Daily Activity Strip */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
          <span>
            Daily Focus Rhythm ({mode === 'weekly' ? 'Mon–Sun' : `${report.totalDays} days`})
          </span>
          <span className="font-mono text-faint">
            Peak: {formatMinutes(report.maxBarMinutes)}
          </span>
        </div>
        <div className="flex h-16 items-end gap-1 rounded-md border border-line bg-canvas px-2.5 pb-2 pt-3">
          {report.dailyBars.map((b) => {
            const pct =
              report.maxBarMinutes > 0
                ? (b.minutes / report.maxBarMinutes) * 100
                : 0;
            const showLabel =
              mode === 'weekly' ||
              b.shortLabel === '1' ||
              Number(b.shortLabel) % 5 === 0 ||
              Number(b.shortLabel) === report.totalDays;
            return (
              <div
                key={b.date}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                title={`${b.date}: ${formatMinutes(b.minutes)} (${b.score}/100)`}
              >
                <div
                  className={`w-full rounded-sm transition-all ${
                    b.minutes > 0 ? 'bg-heat-3' : 'bg-subtle'
                  }`}
                  style={{
                    height: b.minutes > 0 ? `${Math.max(12, pct)}%` : '3px',
                  }}
                />
                <span className="h-3 font-mono text-[9px] leading-none text-faint">
                  {showLabel ? b.shortLabel : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom 2-Column Summary: Top Subjects & Habits */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-md border border-line bg-canvas p-3.5">
          <h3 className="mb-2 text-xs font-semibold text-ink">
            Top Focus Subjects
          </h3>
          {report.topSubjects.length === 0 ? (
            <p className="text-xs text-faint">
              No focus sessions recorded in this period.
            </p>
          ) : (
            <div className="space-y-2">
              {report.topSubjects.map((s) => (
                <div key={s.subject} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-ink">
                      {s.subject}
                    </span>
                    <span className="font-mono tabular-nums text-muted whitespace-nowrap">
                      {formatMinutes(s.minutes)} · {s.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(3, s.pct)}%`,
                        backgroundColor: s.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-md border border-line bg-canvas p-3.5">
          <h3 className="mb-2 text-xs font-semibold text-ink">
            Habits Kept vs. Slipped
          </h3>
          {report.habitStats.length === 0 ? (
            <p className="text-xs text-faint">
              No daily habits added yet. Add habits in My Day or Study Hub.
            </p>
          ) : (
            <ul className="divide-y divide-line text-xs">
              {report.habitStats.map((h) => {
                const total = h.kept + h.slipped;
                const keptPct = total > 0 ? Math.round((h.kept / total) * 100) : 0;
                return (
                  <li key={h.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-ink">
                      {h.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-heat-3">✓ {h.kept}</span>
                      <span className="text-danger">✕ {h.slipped}</span>
                      {total > 0 && (
                        <span className="w-8 text-right text-faint">
                          {keptPct}%
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

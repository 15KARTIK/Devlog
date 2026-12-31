import React, {useMemo, useState} from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  Lock,
  Tag,
  Target,
  Trophy,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import type {FocusSession} from '../types';
import {
  addDays,
  buildHeatmapWeeks,
  formatHumanDate,
  formatMinutes,
  formatMonthShort,
  getHeatmapLevelFromMinutes,
  getHeatmapLevelFromScore,
  getTodayKey,
  isCountedFocusSession,
  isDateLocked,
  parseDateKey,
} from '../utils/dateUtils';
import {DayDetailView} from './DayDetailView';
import {ReportCardSection} from './ReportCardSection';

const SUBJECT_COLORS = [
  '#58a6ff', // accent blue
  '#39d353', // green
  '#d29922', // amber
  '#a371f7', // violet
  '#39c5cf', // cyan
  '#f78166', // coral
];
const UNTAGGED_COLOR = '#6e7681';
const DEFAULT_SUBJECT_TAGS = ['Coding', 'DSA', 'Study', 'Reading', 'Revision'];

const HEAT_FILL_VAR: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--heat-level-0)',
  1: 'var(--heat-level-1)',
  2: 'var(--heat-level-2)',
  3: 'var(--heat-level-3)',
  4: 'var(--heat-level-4)',
};

export const AnalyticsView: React.FC = () => {
  const {
    data,
    streaks,
    getSummaryForDate,
    selectedDate,
    setSelectedDate,
    updateFocusSessionSubject,
    toggleFocusSessionCategory,
  } = useDiary();

  const [dayModalOpen, setDayModalOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const [heatmapScope, setHeatmapScope] = useState<'rolling' | number>(
    'rolling',
  );
  const [heatmapMetric, setHeatmapMetric] = useState<'minutes' | 'score'>(
    'minutes',
  );
  const [chartDays, setChartDays] = useState<14 | 30 | 90>(30);
  const [hoveredCell, setHoveredCell] = useState<{
    date: string;
    minutes: number;
    score: number;
    sessions: number;
    x: number;
    y: number;
  } | null>(null);

  const today = getTodayKey();
  const weeks = useMemo(
    () => buildHeatmapWeeks(heatmapScope),
    [heatmapScope],
  );

  // Month label positions along top of heatmap
  const monthLabels = useMemo(() => {
    const labels: {label: string; colIndex: number}[] = [];
    let lastMonth = -1;
    weeks.forEach((week, colIndex) => {
      const firstDate = parseDateKey(week[0]);
      const m = firstDate.getMonth();
      if (m !== lastMonth) {
        if (labels.length === 0 || colIndex - labels[labels.length - 1].colIndex >= 3) {
          labels.push({label: formatMonthShort(m), colIndex});
        }
        lastMonth = m;
      }
    });
    return labels;
  }, [weeks]);

  // Series for Focus Bar Chart & Productivity Score Line Chart
  const chartSeries = useMemo(() => {
    const list = [];
    for (let i = chartDays - 1; i >= 0; i--) {
      const key = addDays(today, -i);
      const summary = getSummaryForDate(key);
      list.push(summary);
    }
    return list;
  }, [chartDays, today, getSummaryForDate]);

  const maxMinutes = useMemo(() => {
    const max = Math.max(
      data.preferences.defaultDailyFocusGoalMinutes || 120,
      ...chartSeries.map((d) => d.focusMinutes),
    );
    return Math.ceil(max / 30) * 30;
  }, [chartSeries, data.preferences.defaultDailyFocusGoalMinutes]);

  const rangeFocusMinutes = useMemo(
    () => chartSeries.reduce((sum, d) => sum + d.focusMinutes, 0),
    [chartSeries],
  );
  const rangeActiveDays = useMemo(
    () => chartSeries.filter((d) => d.focusMinutes > 0).length,
    [chartSeries],
  );

  const [subjectRange, setSubjectRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [subjectCategory, setSubjectCategory] = useState<
    'focus' | 'life' | 'all'
  >('focus');
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');

  const allSubjectSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    DEFAULT_SUBJECT_TAGS.forEach((s) => map.set(s.toLowerCase(), s));
    data.focusSessions.forEach((s) => {
      const clean = s.subject?.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    });
    return Array.from(map.values());
  }, [data.focusSessions]);

  const subjectBreakdown = useMemo(() => {
    const cutoff =
      subjectRange === 'all'
        ? ''
        : addDays(today, subjectRange === '7d' ? -6 : -29);
    const map = new Map<
      string,
      {
        label: string;
        labelCounts: Map<string, number>;
        minutes: number;
        sessions: FocusSession[];
      }
    >();
    let lifeMinutesInRange = 0;
    data.focusSessions.forEach((s) => {
      if (!s.completed) return;
      if (cutoff && s.date < cutoff) return;
      const isLife = s.category === 'life';
      if (isLife) lifeMinutesInRange += s.durationMinutes;
      if (subjectCategory === 'focus' && !isCountedFocusSession(s)) return;
      if (subjectCategory === 'life' && !isLife) return;
      const raw = s.subject?.trim() || '';
      const normKey = raw ? raw.toLowerCase() : '__untagged__';
      const displayLabel = raw || 'Untagged';
      const existing = map.get(normKey);
      if (existing) {
        existing.minutes += s.durationMinutes;
        existing.sessions.push(s);
        existing.labelCounts.set(
          displayLabel,
          (existing.labelCounts.get(displayLabel) || 0) + 1,
        );
      } else {
        const labelCounts = new Map<string, number>();
        labelCounts.set(displayLabel, 1);
        map.set(normKey, {
          label: displayLabel,
          labelCounts,
          minutes: s.durationMinutes,
          sessions: [s],
        });
      }
    });
    const list = Array.from(map.entries())
      .map(([normKey, val]) => {
        let bestLabel = val.label;
        let bestCount = 0;
        val.labelCounts.forEach((cnt, lbl) => {
          if (cnt > bestCount) {
            bestCount = cnt;
            bestLabel = lbl;
          }
        });
        const sortedSessions = [...val.sessions].sort((a, b) =>
          b.date === a.date
            ? b.startTime.localeCompare(a.startTime)
            : b.date.localeCompare(a.date),
        );
        return {
          key: normKey,
          subject: bestLabel,
          isUntagged: normKey === '__untagged__',
          minutes: val.minutes,
          sessions: sortedSessions,
          sessionCount: sortedSessions.length,
          avgMinutes: Math.round(val.minutes / sortedSessions.length),
        };
      })
      .sort((a, b) => {
        if (a.isUntagged !== b.isUntagged) return a.isUntagged ? 1 : -1;
        return b.minutes - a.minutes;
      });
    let colorIdx = 0;
    const coloredList = list.map((item) => ({
      ...item,
      color: item.isUntagged
        ? UNTAGGED_COLOR
        : SUBJECT_COLORS[colorIdx++ % SUBJECT_COLORS.length],
    }));
    const total = coloredList.reduce((sum, item) => sum + item.minutes, 0);
    const totalSessions = coloredList.reduce(
      (sum, item) => sum + item.sessionCount,
      0,
    );
    const untaggedCount =
      coloredList.find((item) => item.isUntagged)?.sessionCount || 0;
    const topSubject =
      coloredList.find((item) => !item.isUntagged) || coloredList[0] || null;
    const taggedSubjectCount = coloredList.filter(
      (item) => !item.isUntagged,
    ).length;
    return {
      list: coloredList,
      total,
      totalSessions,
      untaggedCount,
      topSubject,
      taggedSubjectCount,
      lifeMinutesInRange,
    };
  }, [data.focusSessions, subjectRange, subjectCategory, today]);

  const handleSaveSessionTag = (sessionId: string, nextSubject: string) => {
    updateFocusSessionSubject(sessionId, nextSubject);
    setEditingSessionId(null);
    setTagDraft('');
  };

  const openDayLog = (dateKey: string) => {
    setSelectedDate(dateKey);
    setDayModalOpen(true);
  };

  // Heatmap SVG dimensions
  const cellSize = 12;
  const cellGap = 3;
  const step = cellSize + cellGap;
  const leftPad = 28;
  const topPad = 20;
  const heatmapWidth = leftPad + weeks.length * step + 4;
  const heatmapHeight = topPad + 7 * step + 4;

  // Bar & Line chart SVG dimensions
  const chartW = 640;
  const chartH = 200;
  const padL = 40;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const scorePoints = chartSeries
    .map((d, i) => {
      const x =
        padL +
        (chartSeries.length === 1 ? innerW / 2 : (i / (chartSeries.length - 1)) * innerW);
      const y = padT + innerH - (d.productivityScore / 100) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const scoreArea = `${padL},${padT + innerH} ${scorePoints} ${padL + innerW},${padT + innerH}`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 lg:px-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Analytics & Streaks
        </h1>
        <p className="mt-1 text-sm text-muted">
          Daily focus consistency, GitHub-style activity grid, and focus-based
          productivity scores over time.
        </p>
      </div>

      {/* Stat Summary Row (single elevation hairline strip) */}
      <div className="grid grid-cols-2 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Flame className="h-3.5 w-3.5 text-amber" />
            <span>Current Streak</span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {streaks.currentStreak}
            <span className="ml-1 text-xs font-normal text-faint">days</span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Trophy className="h-3.5 w-3.5 text-heat-3" />
            <span>Longest Streak</span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {streaks.longestStreak}
            <span className="ml-1 text-xs font-normal text-faint">days</span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <CalendarDays className="h-3.5 w-3.5 text-accent" />
            <span>Active Days</span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {streaks.totalActiveDays}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5 text-muted" />
            <span>Total Focus</span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatMinutes(streaks.totalFocusMinutes)}
          </div>
        </div>

        <div className="col-span-2 p-4 sm:col-span-1">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Target className="h-3.5 w-3.5 text-heat-3" />
            <span>Avg Score</span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-ink">
            {streaks.averageScore}
            <span className="ml-1 text-xs font-normal text-faint">/ 100</span>
          </div>
        </div>
      </div>

      {/* GitHub / LeetCode Contribution Heatmap */}
      <section className="relative rounded-lg border border-line bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Activity Heatmap
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Click any square to inspect that day’s log and notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric Toggle */}
            <div className="flex items-center rounded-md border border-line bg-canvas p-0.5">
              <button
                type="button"
                onClick={() => setHeatmapMetric('minutes')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  heatmapMetric === 'minutes'
                    ? 'bg-subtle text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Focus Time
              </button>
              <button
                type="button"
                onClick={() => setHeatmapMetric('score')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  heatmapMetric === 'score'
                    ? 'bg-subtle text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Score
              </button>
            </div>

            {/* Year Selector */}
            <div className="flex items-center rounded-md border border-line bg-canvas p-0.5">
              {(
                [
                  {id: 'rolling' as const, label: 'Past year'},
                  {id: currentYear, label: String(currentYear)},
                  {id: currentYear - 1, label: String(currentYear - 1)},
                ]
              ).map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => setHeatmapScope(opt.id)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition-colors whitespace-nowrap ${
                    heatmapScope === opt.id
                      ? 'bg-subtle text-ink'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <svg
            width={heatmapWidth}
            height={heatmapHeight}
            viewBox={`0 0 ${heatmapWidth} ${heatmapHeight}`}
            className="block"
            role="img"
            aria-label="Annual focus contribution heatmap"
          >
            {/* Month Labels */}
            {monthLabels.map((m) => (
              <text
                key={`${m.label}-${m.colIndex}`}
                x={leftPad + m.colIndex * step}
                y={12}
                fontSize="10"
                fill="var(--text-muted)"
                fontFamily="var(--font-mono)"
              >
                {m.label}
              </text>
            ))}

            {/* Weekday labels */}
            {[
              {row: 1, text: 'Mon'},
              {row: 3, text: 'Wed'},
              {row: 5, text: 'Fri'},
            ].map((lbl) => (
              <text
                key={lbl.text}
                x={0}
                y={topPad + lbl.row * step + 10}
                fontSize="10"
                fill="var(--text-faint)"
                fontFamily="var(--font-mono)"
              >
                {lbl.text}
              </text>
            ))}

            {/* Squares */}
            {weeks.map((week, wIdx) =>
              week.map((dateKey, dIdx) => {
                if (dateKey > today) return null;
                if (
                  typeof heatmapScope === 'number' &&
                  Number(dateKey.slice(0, 4)) !== heatmapScope
                ) {
                  return null;
                }
                const summary = getSummaryForDate(dateKey);
                const level =
                  heatmapMetric === 'minutes'
                    ? getHeatmapLevelFromMinutes(summary.focusMinutes)
                    : getHeatmapLevelFromScore(summary.productivityScore);
                const x = leftPad + wIdx * step;
                const y = topPad + dIdx * step;

                return (
                  <rect
                    key={dateKey}
                    x={x}
                    y={y}
                    width={cellSize}
                    height={cellSize}
                    rx={2}
                    ry={2}
                    fill={HEAT_FILL_VAR[level]}
                    stroke="var(--border-line)"
                    strokeWidth={level === 0 ? 0.6 : 0}
                    className="cursor-pointer transition-opacity hover:opacity-80"
                    onClick={() => openDayLog(dateKey)}
                    onMouseEnter={() =>
                      setHoveredCell({
                        date: dateKey,
                        minutes: summary.focusMinutes,
                        score: summary.productivityScore,
                        sessions: summary.sessionCount,
                        x: x + cellSize / 2,
                        y,
                      })
                    }
                    onMouseLeave={() => setHoveredCell(null)}
                  />
                );
              }),
            )}
          </svg>
        </div>

        {/* Bottom Legend & Live Hover Readout */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <div className="min-h-[18px] font-mono tabular-nums">
            {hoveredCell ? (
              <span>
                <strong className="text-ink">
                  {formatHumanDate(hoveredCell.date)}
                </strong>{' '}
                · {formatMinutes(hoveredCell.minutes)} focused · Score{' '}
                {hoveredCell.score}/100 · {hoveredCell.sessions} session
                {hoveredCell.sessions === 1 ? '' : 's'}
              </span>
            ) : (
              <span>
                {heatmapMetric === 'minutes'
                  ? 'Scale: 0m, 1–29m, 30–59m, 60–119m, 120m+'
                  : 'Scale: 0, 1–29, 30–59, 60–89, 90–100 score'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className="inline-block h-3 w-3 rounded-[2px] border border-line"
                style={{backgroundColor: HEAT_FILL_VAR[lvl]}}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </section>

      {/* Weekly & Monthly Report Card */}
      <ReportCardSection />

      {/* Progress Charts Timeframe Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="text-xs text-muted font-mono tabular-nums">
          Last {chartDays} days · {formatMinutes(rangeFocusMinutes)} total ·{' '}
          {rangeActiveDays} active day{rangeActiveDays === 1 ? '' : 's'}
        </div>
        <div className="flex items-center rounded-md border border-line bg-surface p-0.5">
          {([14, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setChartDays(d)}
              className={`rounded px-2.5 py-1 font-mono text-xs transition-colors whitespace-nowrap ${
                chartDays === d
                  ? 'bg-canvas text-ink shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Focus Time Bar Chart */}
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">
              Daily Focus Time
            </h2>
            <span className="font-mono text-[11px] text-faint">
              X: Date (MM-DD) · Y: Focus minutes
            </span>
          </div>
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-auto w-full"
            role="img"
            aria-label="Daily focus time bar chart"
          >
            {[0, 0.5, 1].map((frac) => {
              const y = padT + innerH - frac * innerH;
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    x2={padL + innerW}
                    y1={y}
                    y2={y}
                    stroke="var(--border-line)"
                    strokeDasharray={frac === 0 ? undefined : '3 3'}
                    strokeWidth={0.8}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="var(--text-faint)"
                    fontFamily="var(--font-mono)"
                  >
                    {Math.round(maxMinutes * frac)}
                  </text>
                </g>
              );
            })}

            {chartSeries.map((day, idx) => {
              const slotW = innerW / chartSeries.length;
              const barW = Math.max(2, slotW - 2.5);
              const barH = (day.focusMinutes / maxMinutes) * innerH;
              const x = padL + idx * slotW + (slotW - barW) / 2;
              const y = padT + innerH - barH;
              const showLabel =
                chartSeries.length <= 14
                  ? idx % 2 === 0
                  : chartSeries.length <= 30
                    ? idx % 6 === 0 || idx === chartSeries.length - 1
                    : idx % 18 === 0 || idx === chartSeries.length - 1;

              return (
                <g key={day.date}>
                  <rect
                    x={x}
                    y={barH > 0 ? y : padT + innerH - 1}
                    width={barW}
                    height={Math.max(barH, day.focusMinutes > 0 ? 2 : 0)}
                    rx={2}
                    fill="var(--heat-level-3)"
                    className="cursor-pointer transition-opacity hover:opacity-80"
                    onClick={() => openDayLog(day.date)}
                  >
                    <title>
                      {day.date}: {day.focusMinutes}m ({day.sessionCount}{' '}
                      sessions)
                    </title>
                  </rect>
                  {showLabel && (
                    <text
                      x={x + barW / 2}
                      y={chartH - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-faint)"
                      fontFamily="var(--font-mono)"
                    >
                      {day.date.slice(5)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </section>

        {/* Productivity Score Trend Line Chart */}
        <section className="rounded-lg border border-line bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">
              Productivity Score Trend
            </h2>
            <span className="font-mono text-[11px] text-faint">
              X: Date (MM-DD) · Y: Score (0–100)
            </span>
          </div>
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-auto w-full"
            role="img"
            aria-label="Daily productivity score trend chart"
          >
            {[0, 50, 100].map((val) => {
              const y = padT + innerH - (val / 100) * innerH;
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    x2={padL + innerW}
                    y1={y}
                    y2={y}
                    stroke="var(--border-line)"
                    strokeDasharray={val === 0 ? undefined : '3 3'}
                    strokeWidth={0.8}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="var(--text-faint)"
                    fontFamily="var(--font-mono)"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            <polygon
              points={scoreArea}
              fill="var(--color-accent-main)"
              opacity="0.12"
            />
            <polyline
              fill="none"
              stroke="var(--color-accent-main)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={scorePoints}
            />

            {chartSeries.map((day, idx) => {
              const x =
                padL +
                (chartSeries.length === 1
                  ? innerW / 2
                  : (idx / (chartSeries.length - 1)) * innerW);
              const y =
                padT + innerH - (day.productivityScore / 100) * innerH;
              const showLabel =
                chartSeries.length <= 14
                  ? idx % 2 === 0
                  : chartSeries.length <= 30
                    ? idx % 6 === 0 || idx === chartSeries.length - 1
                    : idx % 18 === 0 || idx === chartSeries.length - 1;
              return (
                <g key={day.date}>
                  {(chartSeries.length <= 30 || day.productivityScore > 0) && (
                    <circle
                      cx={x}
                      cy={y}
                      r={chartSeries.length <= 14 ? 3.5 : 2.2}
                      fill="var(--color-accent-main)"
                      className="cursor-pointer"
                      onClick={() => openDayLog(day.date)}
                    >
                      <title>
                        {day.date}: Score {day.productivityScore}/100 (
                        {day.focusMinutes}m / {day.focusGoalMinutes}m)
                      </title>
                    </circle>
                  )}
                  {showLabel && (
                    <text
                      x={x}
                      y={chartH - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-faint)"
                      fontFamily="var(--font-mono)"
                    >
                      {day.date.slice(5)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </section>
      </div>

      {/* Hours by Subject Breakdown */}
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Hours by Subject
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Click any subject to inspect its sessions, re-tag subjects, or
              move sessions between Focus and Life.
              {subjectCategory === 'focus' &&
                subjectBreakdown.lifeMinutesInRange > 0 && (
                  <span className="ml-1 text-amber">
                    ({formatMinutes(subjectBreakdown.lifeMinutesInRange)} life
                    excluded)
                  </span>
                )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-md border border-line bg-canvas p-0.5">
              {(
                [
                  {key: 'focus', label: 'Focus'},
                  {key: 'life', label: 'Life'},
                  {key: 'all', label: 'All'},
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setSubjectCategory(c.key)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition-colors ${
                    subjectCategory === c.key
                      ? c.key === 'life'
                        ? 'bg-surface text-amber'
                        : 'bg-surface text-ink'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 rounded-md border border-line bg-canvas p-0.5">
              {(['7d', '30d', 'all'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSubjectRange(r)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition-colors ${
                    subjectRange === r
                      ? 'bg-surface text-ink'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {r === 'all' ? 'All' : r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {subjectBreakdown.list.length === 0 ? (
          <p className="mt-4 text-xs text-faint">
            No {subjectCategory === 'life' ? 'life activity' : 'focus'} sessions
            recorded in this period yet.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {/* Compact Summary Row */}
            <div className="grid grid-cols-2 divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-muted">Total Logged</div>
                <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">
                  {formatMinutes(subjectBreakdown.total)}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-muted">Top Subject</div>
                <div className="mt-0.5 truncate font-mono text-base font-semibold text-ink">
                  {subjectBreakdown.topSubject
                    ? subjectBreakdown.topSubject.subject
                    : '—'}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-muted">Tagged Subjects</div>
                <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">
                  {subjectBreakdown.taggedSubjectCount}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="text-[11px] text-muted">Sessions</div>
                <div className="mt-0.5 flex items-baseline gap-1.5 font-mono text-base font-semibold tabular-nums text-ink">
                  <span>{subjectBreakdown.totalSessions}</span>
                  {subjectBreakdown.untaggedCount > 0 && (
                    <span className="text-[11px] font-normal text-amber">
                      ({subjectBreakdown.untaggedCount} untagged)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Stacked Multi-Subject Proportion Bar */}
            <div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-subtle">
                {subjectBreakdown.list.map((row) => {
                  const pct =
                    subjectBreakdown.total > 0
                      ? (row.minutes / subjectBreakdown.total) * 100
                      : 0;
                  return (
                    <button
                      key={row.key}
                      type="button"
                      onClick={() =>
                        setExpandedSubject(
                          expandedSubject === row.key ? null : row.key,
                        )
                      }
                      style={{
                        width: `${Math.max(1.5, pct)}%`,
                        backgroundColor: row.color,
                      }}
                      className="h-full transition-opacity hover:opacity-80"
                      title={`${row.subject}: ${formatMinutes(row.minutes)} (${Math.round(pct)}%)`}
                      aria-label={`Inspect ${row.subject} sessions`}
                    />
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                {subjectBreakdown.list.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() =>
                      setExpandedSubject(
                        expandedSubject === row.key ? null : row.key,
                      )
                    }
                    className="flex items-center gap-1.5 hover:text-ink"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{backgroundColor: row.color}}
                    />
                    <span>{row.subject}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Expandable Subject Rows */}
            <div className="divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas">
              {subjectBreakdown.list.map((row) => {
                const pct =
                  subjectBreakdown.total > 0
                    ? Math.round((row.minutes / subjectBreakdown.total) * 100)
                    : 0;
                const isExpanded = expandedSubject === row.key;
                return (
                  <div key={row.key}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSubject(isExpanded ? null : row.key)
                      }
                      className="flex w-full flex-col gap-1.5 px-4 py-3 text-left transition-colors hover:bg-surface-hover"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                          )}
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{backgroundColor: row.color}}
                          />
                          <span className="truncate font-semibold text-ink">
                            {row.subject}
                          </span>
                          <span className="font-mono text-[11px] text-faint">
                            avg {formatMinutes(row.avgMinutes)}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-muted">
                          <strong className="text-ink">
                            {formatMinutes(row.minutes)}
                          </strong>{' '}
                          · {pct}% ({row.sessionCount} session
                          {row.sessionCount === 1 ? '' : 's'})
                        </span>
                      </div>
                      <div className="ml-5 h-1.5 overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full rounded-full transition-[width] duration-200"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </button>

                    {/* Expanded Session List with Inline Tag / Retag */}
                    {isExpanded && (
                      <div className="border-t border-line bg-surface/60 px-4 py-2.5">
                        <ul className="divide-y divide-line">
                          {row.sessions.map((s) => {
                            const locked = isDateLocked(s.date);
                            const isEditing = editingSessionId === s.id;
                            return (
                              <li
                                key={s.id}
                                className="flex flex-wrap items-start justify-between gap-2 py-2 text-xs"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openDayLog(s.date)}
                                      className="font-mono text-accent hover:underline"
                                      title="Open this day's log"
                                    >
                                      {formatHumanDate(s.date, false)}
                                    </button>
                                    <span
                                      className={`font-mono font-semibold tabular-nums ${
                                        s.category === 'life'
                                          ? 'text-muted'
                                          : 'text-heat-3'
                                      }`}
                                    >
                                      {s.durationMinutes}m
                                    </span>
                                    {s.category === 'life' && (
                                      <span className="rounded border border-amber/35 bg-amber/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber">
                                        Life
                                      </span>
                                    )}
                                    <span className="font-mono tabular-nums text-faint">
                                      {s.startTime}–{s.endTime}
                                    </span>
                                    {locked && (
                                      <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-amber">
                                        <Lock className="h-2.5 w-2.5" />
                                        Locked
                                      </span>
                                    )}
                                  </div>
                                  {(s.taskTitle || s.note) && (
                                    <p className="mt-0.5 text-muted">
                                      {s.taskTitle && (
                                        <span className="font-medium text-ink">
                                          {s.taskTitle}
                                        </span>
                                      )}
                                      {s.taskTitle && s.note ? ' — ' : ''}
                                      {s.note}
                                    </p>
                                  )}
                                </div>

                                {!locked && (
                                  <div className="shrink-0">
                                    {isEditing ? (
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                          handleSaveSessionTag(s.id, tagDraft);
                                        }}
                                        className="flex flex-wrap items-center gap-1"
                                      >
                                        <input
                                          type="text"
                                          list="analytics-subject-list"
                                          value={tagDraft}
                                          onChange={(e) =>
                                            setTagDraft(e.target.value)
                                          }
                                          placeholder="Subject..."
                                          className="w-28 rounded border border-line bg-canvas px-2 py-1 text-xs text-ink focus:border-accent focus:outline-none"
                                          autoFocus
                                        />
                                        <button
                                          type="submit"
                                          className="rounded bg-accent px-2 py-1 text-[11px] font-medium text-white hover:bg-accent-hover"
                                        >
                                          Save
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSessionId(null);
                                            setTagDraft('');
                                          }}
                                          className="rounded px-1.5 py-1 text-[11px] text-muted hover:text-ink"
                                        >
                                          Cancel
                                        </button>
                                      </form>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            toggleFocusSessionCategory(s.id)
                                          }
                                          className={`flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 text-[11px] text-muted transition-colors whitespace-nowrap ${
                                            s.category === 'life'
                                              ? 'hover:border-heat-3 hover:text-heat-3'
                                              : 'hover:border-amber hover:text-amber'
                                          }`}
                                          title={
                                            s.category === 'life'
                                              ? 'Move to Focus (counts in Focus Score & streak)'
                                              : 'Move to Life (excluded from Focus Score & streak)'
                                          }
                                        >
                                          <ArrowLeftRight className="h-3 w-3" />
                                          <span>
                                            {s.category === 'life'
                                              ? 'Move to Focus'
                                              : 'Move to Life'}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingSessionId(s.id);
                                            setTagDraft(s.subject || '');
                                          }}
                                          className="flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 text-[11px] text-muted transition-colors hover:border-accent hover:text-ink whitespace-nowrap"
                                        >
                                          <Tag className="h-3 w-3" />
                                          <span>
                                            {s.subject
                                              ? 'Edit tag'
                                              : 'Tag subject'}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        <datalist id="analytics-subject-list">
                          {allSubjectSuggestions.map((tag) => (
                            <option key={tag} value={tag} />
                          ))}
                        </datalist>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {dayModalOpen && (
        <DayDetailView
          dateKey={selectedDate}
          onChangeDate={(next) => setSelectedDate(next)}
          onClose={() => setDayModalOpen(false)}
        />
      )}
    </div>
  );
};

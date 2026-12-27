import React, {useRef, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {
  formatMinutes,
  formatMonthLong,
  getDaysInMonth,
  getFirstDayOfWeek,
  getHeatmapLevelFromMinutes,
  getTodayKey,
  parseDateKey,
  toDateKey,
} from '../utils/dateUtils';
import {DailyLogPanel} from './DailyLogPanel';
import {DayDetailView} from './DayDetailView';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const LEVEL_BG: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-canvas hover:bg-surface-hover text-muted',
  1: 'bg-heat-1 text-ink',
  2: 'bg-heat-2 text-ink',
  3: 'bg-heat-3 text-white',
  4: 'bg-heat-4 text-white dark:text-canvas',
};

export const YearCalendarView: React.FC = () => {
  const {
    data,
    selectedDate,
    setSelectedDate,
    getSummaryForDate,
    addCalendarEvent,
    deleteCalendarEvent,
    importIcsText,
    exportIcsFile,
  } = useDiary();

  const today = getTodayKey();
  const [year, setYear] = useState<number>(() =>
    parseDateKey(selectedDate).getFullYear(),
  );
  const [showEventForm, setShowEventForm] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(selectedDate);
  const [evAllDay, setEvAllDay] = useState(false);
  const [evStart, setEvStart] = useState('09:00');
  const [evEnd, setEvEnd] = useState('10:00');
  const [evDesc, setEvDesc] = useState('');
  const [dayModalOpen, setDayModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedDayEvents = data.calendarEvents.filter(
    (e) => e.date === selectedDate,
  );

  const handleImportIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    importIcsText(text);
    e.target.value = '';
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    addCalendarEvent({
      title: evTitle.trim(),
      date: evDate || selectedDate,
      allDay: evAllDay,
      startTime: evAllDay ? undefined : evStart,
      endTime: evAllDay ? undefined : evEnd,
      description: evDesc.trim(),
      source: 'manual',
    });
    setEvTitle('');
    setEvDesc('');
    setShowEventForm(false);
    setSelectedDate(evDate || selectedDate);
  };

  const yearActiveDays = (() => {
    let count = 0;
    let totalMins = 0;
    for (let m = 0; m < 12; m++) {
      const days = getDaysInMonth(year, m);
      for (let d = 1; d <= days; d++) {
        const key = toDateKey(new Date(year, m, d));
        const s = getSummaryForDate(key);
        if (s.focusMinutes > 0) {
          count += 1;
          totalMins += s.focusMinutes;
        }
      }
    }
    return {count, totalMins};
  })();

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
      {/* Header & Offline .ics Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Year Calendar
            </h1>
            <div className="flex items-center rounded-md border border-line bg-surface">
              <button
                type="button"
                onClick={() => setYear((y) => y - 1)}
                className="p-1.5 text-muted hover:text-ink"
                aria-label="Previous year"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-sm font-semibold tabular-nums text-ink">
                {year}
              </span>
              <button
                type="button"
                onClick={() => setYear((y) => y + 1)}
                className="p-1.5 text-muted hover:text-ink"
                aria-label="Next year"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <p className="mt-1 font-mono text-xs tabular-nums text-muted">
            {yearActiveDays.count} active day
            {yearActiveDays.count === 1 ? '' : 's'} ·{' '}
            {formatMinutes(yearActiveDays.totalMins)} focused in {year} · Offline
            .ics compatible
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            onChange={handleImportIcs}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-muted" />
            <span>Import .ics</span>
          </button>
          <button
            type="button"
            onClick={() => exportIcsFile(true)}
            className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-muted" />
            <span>Export .ics</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEvDate(selectedDate);
              setShowEventForm((v) => !v);
            }}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* Inline Event Creation Form */}
      {showEventForm && (
        <form
          onSubmit={handleAddEvent}
          className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <input
            type="text"
            value={evTitle}
            onChange={(e) => setEvTitle(e.target.value)}
            placeholder="Event title"
            required
            className="rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none sm:col-span-2"
          />
          <input
            type="date"
            value={evDate}
            onChange={(e) => setEvDate(e.target.value)}
            className="rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
          />
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={evAllDay}
              onChange={(e) => setEvAllDay(e.target.checked)}
              className="rounded border-line accent-accent"
            />
            <span>All-day event</span>
          </label>

          {!evAllDay && (
            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
              <input
                type="time"
                value={evStart}
                onChange={(e) => setEvStart(e.target.value)}
                className="w-full rounded-md border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
              <span className="text-xs text-faint">to</span>
              <input
                type="time"
                value={evEnd}
                onChange={(e) => setEvEnd(e.target.value)}
                className="w-full rounded-md border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <input
            type="text"
            value={evDesc}
            onChange={(e) => setEvDesc(e.target.value)}
            placeholder="Description (optional)"
            className="rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none sm:col-span-2"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEventForm(false)}
              className="rounded-md border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
            >
              Save Event
            </button>
          </div>
        </form>
      )}

      {/* 12-Month Grid + Selected Day Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {Array.from({length: 12}).map((_, monthIndex) => {
            const daysInMonth = getDaysInMonth(year, monthIndex);
            const startOffset = getFirstDayOfWeek(year, monthIndex);
            return (
              <div
                key={monthIndex}
                className="rounded-lg border border-line bg-surface p-3.5"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-ink">
                    {formatMonthLong(monthIndex)}
                  </h2>
                </div>

                <div className="mb-1 grid grid-cols-7 text-center font-mono text-[10px] text-faint">
                  {WEEKDAYS.map((wd, i) => (
                    <span key={i}>{wd}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {Array.from({length: startOffset}).map((__, idx) => (
                    <span key={`empty-${idx}`} className="h-7" />
                  ))}
                  {Array.from({length: daysInMonth}).map((__, dayIdx) => {
                    const dayNum = dayIdx + 1;
                    const key = toDateKey(new Date(year, monthIndex, dayNum));
                    const summary = getSummaryForDate(key);
                    const level = getHeatmapLevelFromMinutes(
                      summary.focusMinutes,
                    );
                    const isSelected = key === selectedDate;
                    const isToday = key === today;
                    const hasExtra =
                      summary.eventCount > 0 ||
                      summary.didTodayCount > 0 ||
                      summary.hasNote;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedDate(key);
                          setDayModalOpen(true);
                        }}
                        title={`${key} · ${formatMinutes(summary.focusMinutes)} focused · Score ${summary.productivityScore}/100${summary.eventCount ? ` · ${summary.eventCount} event(s)` : ''} — click to open full day`}
                        className={`relative flex h-7 items-center justify-center rounded font-mono text-[11px] tabular-nums transition-colors ${LEVEL_BG[level]} ${
                          isSelected
                            ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface'
                            : isToday
                              ? 'ring-1 ring-ink/60'
                              : ''
                        }`}
                      >
                        {dayNum}
                        {hasExtra && (
                          <span
                            className={`absolute bottom-0.5 h-1 w-1 rounded-full ${
                              level >= 3 ? 'bg-white' : 'bg-accent'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Day Inspector */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setDayModalOpen(true)}
            className="w-full rounded-md border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-hover"
          >
            Open Full Day Details ({selectedDate})
          </button>
          <DailyLogPanel dateKey={selectedDate} />

          {selectedDayEvents.length > 0 && (
            <section className="rounded-lg border border-line bg-surface p-4">
              <h3 className="mb-2 text-xs font-semibold text-ink">
                Manage Events ({selectedDayEvents.length})
              </h3>
              <ul className="divide-y divide-line">
                {selectedDayEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-start justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink">{ev.title}</p>
                      <p className="font-mono text-faint">
                        {ev.allDay
                          ? 'All day'
                          : `${ev.startTime || ''}${ev.endTime ? `–${ev.endTime}` : ''}`}{' '}
                        · {ev.source === 'ics-import' ? '.ics import' : 'manual'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCalendarEvent(ev.id)}
                      className="rounded p-1 text-faint hover:text-danger"
                      aria-label={`Delete event ${ev.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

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

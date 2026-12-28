import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  CalendarDays,
  CheckSquare,
  FileText,
  Search,
  Timer,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {formatHumanDate} from '../utils/dateUtils';
import {
  getListLabel,
  getTaskListScope,
  getTaskMyDayDate,
} from '../utils/taskRules';

interface SearchResult {
  id: string;
  group: 'Tasks' | 'Daily Logs' | 'Focus Sessions' | 'Calendar Events';
  title: string;
  subtitle: string;
  onSelect: () => void;
}

export const SearchModal: React.FC = () => {
  const {
    searchOpen,
    setSearchOpen,
    data,
    setActiveView,
    setSelectedDate,
  } = useDiary();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const matches: SearchResult[] = [];

    // Tasks
    data.tasks.forEach((task) => {
      if (
        task.title.toLowerCase().includes(q) ||
        task.notes.toLowerCase().includes(q) ||
        (task.deadlineNote && task.deadlineNote.toLowerCase().includes(q)) ||
        task.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        const scope = getTaskListScope(task);
        const myDayDate = scope === 'my-day' ? getTaskMyDayDate(task) : null;
        matches.push({
          id: `task-${task.id}`,
          group: 'Tasks',
          title: task.title,
          subtitle: [
            getListLabel(scope),
            myDayDate ? formatHumanDate(myDayDate, false) : '',
            task.completed ? 'Completed' : 'Open',
            task.dueDate ? `Deadline ${formatHumanDate(task.dueDate, false)}` : '',
            task.deadlineNote || '',
            task.tags.length > 0 ? task.tags.join(', ') : '',
          ]
            .filter(Boolean)
            .join(' · '),
          onSelect: () => {
            if (myDayDate) {
              setSelectedDate(myDayDate);
            }
            setActiveView(scope);
            setSearchOpen(false);
          },
        });
      }
    });

    // Daily Logs (notes & didToday)
    Object.values(data.dailyLogs).forEach((log) => {
      const noteMatch = log.notes.toLowerCase().includes(q);
      const didMatches = log.didToday.filter((i) =>
        i.text.toLowerCase().includes(q),
      );
      if (noteMatch || didMatches.length > 0) {
        const snippet =
          didMatches[0]?.text ||
          log.notes.trim().slice(0, 90) + (log.notes.length > 90 ? '…' : '');
        matches.push({
          id: `log-${log.date}`,
          group: 'Daily Logs',
          title: formatHumanDate(log.date),
          subtitle: snippet,
          onSelect: () => {
            setSelectedDate(log.date);
            setActiveView('calendar');
            setSearchOpen(false);
          },
        });
      }
    });

    // Focus Sessions
    data.focusSessions.forEach((s) => {
      if (
        s.note.toLowerCase().includes(q) ||
        (s.taskTitle && s.taskTitle.toLowerCase().includes(q))
      ) {
        matches.push({
          id: `focus-${s.id}`,
          group: 'Focus Sessions',
          title: s.taskTitle || s.note || `${s.durationMinutes}m focus session`,
          subtitle: `${formatHumanDate(s.date)} · ${s.startTime}–${s.endTime} · ${s.durationMinutes}m`,
          onSelect: () => {
            setSelectedDate(s.date);
            setActiveView('focus');
            setSearchOpen(false);
          },
        });
      }
    });

    // Calendar Events
    data.calendarEvents.forEach((ev) => {
      if (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `ev-${ev.id}`,
          group: 'Calendar Events',
          title: ev.title,
          subtitle: `${formatHumanDate(ev.date)}${ev.allDay ? ' · All day' : ev.startTime ? ` · ${ev.startTime}` : ''}`,
          onSelect: () => {
            setSelectedDate(ev.date);
            setActiveView('calendar');
            setSearchOpen(false);
          },
        });
      }
    });

    return matches.slice(0, 30);
  }, [query, data, setActiveView, setSelectedDate, setSearchOpen]);

  if (!searchOpen) return null;

  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  const groupIcon = (group: SearchResult['group']) => {
    switch (group) {
      case 'Tasks':
        return <CheckSquare className="h-3.5 w-3.5 shrink-0 text-accent" />;
      case 'Daily Logs':
        return <FileText className="h-3.5 w-3.5 shrink-0 text-heat-3" />;
      case 'Focus Sessions':
        return <Timer className="h-3.5 w-3.5 shrink-0 text-amber" />;
      case 'Calendar Events':
        return <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, daily notes, what you did today, events..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="px-3 py-8 text-center text-sm text-muted">
              Type to search across all tasks, daily logs, focus sessions, and
              calendar events stored locally.
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-muted">
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-3 p-1">
              {Object.entries(grouped).map(([group, items]) => (
                <div key={group}>
                  <div className="px-2.5 pb-1 text-xs font-medium text-faint">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onSelect}
                        className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-surface-hover"
                      >
                        <span className="mt-0.5">
                          {groupIcon(item.group)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">
                            {item.title}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {item.subtitle}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

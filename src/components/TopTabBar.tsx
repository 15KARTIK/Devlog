import React, {useState} from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  FolderClosed,
  FolderOpen,
  FolderSync,
  GraduationCap,
  HardDriveDownload,
  Lock,
  Moon,
  Pin,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Sun,
  Timer,
  UserCheck,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {SidebarView} from '../types';
import {getQuoteByIndex, getRandomQuoteIndex} from '../utils/dailyMotivation';
import {formatClock, formatHumanDate, getTodayKey} from '../utils/dateUtils';

export const TopTabBar: React.FC = () => {
  const {
    data,
    activeView,
    setActiveView,
    selectedDate,
    setSelectedDate,
    listCounts,
    streaks,
    timer,
    setSearchOpen,
    desktopSidebarOpen,
    setDesktopSidebarOpen,
    toggleTheme,
    updatePreferences,
    pushToast,
    folderHandle,
    folderNeedsReconnect,
    storedFolderName,
    isSyncingFolder,
    connectLocalFolder,
    reconnectStoredFolder,
  } = useDiary();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState<number>(() => getRandomQuoteIndex());
  const activeQuote = getQuoteByIndex(quoteIdx);
  const refreshQuote = () => setQuoteIdx((prev) => getRandomQuoteIndex(prev));
  const isQuotePinned = data.preferences.pinnedQuote === activeQuote.line;
  const togglePinQuote = () => {
    if (isQuotePinned) {
      updatePreferences({pinnedQuote: undefined});
      pushToast('Removed pinned quote', 'default');
    } else {
      updatePreferences({pinnedQuote: activeQuote.line});
      pushToast('Pinned quote above every section', 'success');
    }
  };

  const hasPassword = Boolean(
    data.preferences.clearPasswordHash && data.preferences.clearPasswordSalt,
  );
  const isToday = selectedDate === getTodayKey();

  const navigate = (view: SidebarView) => {
    setActiveView(view);
    if (view === 'my-day') {
      setSelectedDate(getTodayKey());
    }
  };

  const tabs: {
    id: SidebarView;
    label: string;
    icon: React.FC<{className?: string}>;
    badge?: string | number;
    badgeTone?: 'muted' | 'green' | 'amber';
    locked?: boolean;
  }[] = [
    {
      id: 'my-day',
      label: 'My Day',
      icon: Sun,
      badge: listCounts.myDay > 0 ? listCounts.myDay : undefined,
      badgeTone: 'muted',
    },
    {
      id: 'important',
      label: 'Important',
      icon: Star,
      badge: listCounts.important > 0 ? listCounts.important : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'planned',
      label: 'Planned',
      icon: CalendarDays,
      badge: listCounts.planned > 0 ? listCounts.planned : undefined,
      badgeTone: 'muted',
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: CheckSquare,
      badge: listCounts.tasks > 0 ? listCounts.tasks : undefined,
      badgeTone: 'muted',
    },
    {
      id: 'assigned',
      label: 'Assigned',
      icon: UserCheck,
      badge: listCounts.assigned > 0 ? listCounts.assigned : undefined,
      badgeTone: 'muted',
    },
    {
      id: 'focus',
      label: timer.mode === 'break' ? 'Break' : 'Focus',
      icon: Timer,
      badge:
        timer.status === 'running'
          ? formatClock(timer.remainingSeconds)
          : undefined,
      badgeTone: timer.mode === 'break' ? 'amber' : 'green',
    },
    {
      id: 'study',
      label: 'Study Hub',
      icon: GraduationCap,
      badge: listCounts.revisionsDue > 0 ? listCounts.revisionsDue : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: CalendarRange,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
    },
    {
      id: 'backup',
      label: 'Folder',
      icon: HardDriveDownload,
      locked: hasPassword,
    },
  ];

  // Collapsed zen bar (1 thin strip to bring tabs back anytime)
  if (!desktopSidebarOpen) {
    return (
      <header className="flex h-9 shrink-0 items-center justify-between border-b border-line bg-surface px-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <BookOpen className="h-3.5 w-3.5 text-heat-3" />
          <span className="font-semibold text-ink">DevLog</span>
          <span className="text-faint">·</span>
          <span className="font-mono tabular-nums">
            {isToday ? 'Today · ' : ''}
            {formatHumanDate(selectedDate, false)}
          </span>
          {timer.status === 'running' && (
            <span className="font-mono tabular-nums text-heat-3">
              · {formatClock(timer.remainingSeconds)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDesktopSidebarOpen(true)}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-ink hover:bg-surface-hover"
            aria-label="Show tab bar"
            title="Show tab bar"
          >
            <ChevronDown className="h-3.5 w-3.5" />
            <span>Tabs</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-surface-hover hover:text-ink"
            aria-label="Toggle theme"
          >
            {data.preferences.theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>
    );
  }

  return (
    <>
      <header className="shrink-0 border-b border-line bg-surface">
        {/* Top Utility Strip (Brand, Date, Inspiring Thought, Search, Streak, Folder, Theme, Collapse) */}
        <div className="flex min-h-11 items-center justify-between gap-3 px-3 py-1.5 lg:px-4">
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('my-day')}
              className="flex items-center gap-1.5 text-ink whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-heat-3" />
              <span className="text-sm font-semibold tracking-tight">
                DevLog
              </span>
            </button>
            <span className="hidden text-faint sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden font-mono text-[11px] tabular-nums text-muted sm:inline whitespace-nowrap">
              {isToday ? 'Today · ' : ''}
              {formatHumanDate(selectedDate)}
            </span>
          </div>

          {/* Center Inspiring Thought Strip (between Date & Search) */}
          <div className="hidden min-w-0 flex-1 items-center justify-center gap-2 px-3 md:flex">
            <Sparkles className="h-4 w-4 shrink-0 text-amber" />
            <p
              className="line-clamp-2 text-center font-serif text-[16px] font-bold italic leading-snug tracking-wide text-ink dark:text-white"
              title={activeQuote.line}
            >
              “{activeQuote.line}”
            </p>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={togglePinQuote}
                className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
                  isQuotePinned
                    ? 'bg-canvas text-ink dark:text-white'
                    : 'text-faint hover:bg-surface-hover hover:text-ink'
                }`}
                title={
                  isQuotePinned
                    ? 'Pinned above every section (click to remove)'
                    : 'Add & pin this quote above every section'
                }
                aria-label={
                  isQuotePinned
                    ? 'Unpin this quote'
                    : 'Pin this quote across all sections'
                }
                aria-pressed={isQuotePinned}
              >
                <Pin
                  className="h-3.5 w-3.5"
                  fill={isQuotePinned ? 'currentColor' : 'none'}
                />
              </button>
              <button
                type="button"
                onClick={refreshQuote}
                className="flex h-6 w-6 items-center justify-center rounded text-faint transition-colors hover:bg-surface-hover hover:text-ink"
                title="New inspiring thought"
                aria-label="Show another inspiring thought"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-7 items-center gap-1.5 rounded-md border border-line bg-canvas px-2 text-xs text-muted transition-colors hover:border-faint hover:text-ink whitespace-nowrap"
              aria-label="Search"
              title="Search (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Search</span>
              <span className="hidden font-mono text-[10px] text-faint lg:inline">
                ⌘K
              </span>
            </button>

            <span
              className="hidden h-7 items-center gap-1 rounded-md border border-line bg-canvas px-2 font-mono text-[11px] tabular-nums text-ink sm:flex whitespace-nowrap"
              title={`Longest streak: ${streaks.longestStreak} days`}
            >
              <Flame className="h-3 w-3 text-amber" />
              <span>{streaks.currentStreak}d</span>
            </span>

            {folderHandle ? (
              <button
                type="button"
                onClick={() => navigate('backup')}
                className="hidden h-7 items-center gap-1.5 rounded-md border border-line bg-canvas px-2 text-[11px] text-ink hover:bg-surface-hover md:flex whitespace-nowrap"
                title={`Local folder: ${folderHandle.name}`}
              >
                {isSyncingFolder ? (
                  <FolderSync className="h-3.5 w-3.5 text-heat-3" />
                ) : (
                  <FolderOpen className="h-3.5 w-3.5 text-heat-3" />
                )}
                <span className="max-w-[96px] truncate font-medium">
                  {folderHandle.name}
                </span>
              </button>
            ) : folderNeedsReconnect ? (
              <button
                type="button"
                onClick={reconnectStoredFolder}
                className="hidden h-7 items-center gap-1.5 rounded-md border border-line bg-canvas px-2 text-[11px] text-amber hover:bg-surface-hover md:flex whitespace-nowrap"
                title={`Reconnect ${storedFolderName || 'folder'}`}
              >
                <FolderClosed className="h-3.5 w-3.5" />
                <span>Reconnect</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={connectLocalFolder}
                className="hidden h-7 items-center gap-1.5 rounded-md border border-line bg-canvas px-2 text-[11px] text-muted hover:text-ink lg:flex whitespace-nowrap"
                title="Link local diary folder"
              >
                <FolderClosed className="h-3.5 w-3.5" />
                <span>Link Folder</span>
              </button>
            )}

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="hidden h-7 items-center gap-1 rounded-md border border-line bg-canvas px-2 text-[11px] font-medium text-ink hover:bg-surface-hover sm:flex whitespace-nowrap"
              >
                <Download className="h-3 w-3" />
                <span>Install</span>
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="hidden h-7 items-center gap-1 rounded-md border border-line bg-canvas px-2 text-[11px] font-medium text-ink hover:bg-surface-hover sm:flex whitespace-nowrap"
              >
                <Download className="h-3 w-3" />
                <span>Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-muted transition-colors hover:bg-surface-hover hover:text-ink"
              aria-label={
                data.preferences.theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              title={
                data.preferences.theme === 'dark' ? 'Light mode' : 'Dark mode'
              }
            >
              {data.preferences.theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDesktopSidebarOpen(false)}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-muted transition-colors hover:bg-surface-hover hover:text-ink"
              aria-label="Hide tabs"
              title="Collapse tab bar for distraction-free focus"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Compact mobile inspiring thought line */}
        <div className="flex items-center justify-between gap-2 border-t border-line/60 px-3 py-1.5 md:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber" />
            <p
              className="line-clamp-2 font-serif text-[13.5px] font-bold italic leading-snug tracking-wide text-ink dark:text-white"
              title={activeQuote.line}
            >
              “{activeQuote.line}”
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={togglePinQuote}
              className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
                isQuotePinned
                  ? 'bg-canvas text-ink dark:text-white'
                  : 'text-faint hover:text-ink'
              }`}
              title={
                isQuotePinned
                  ? 'Unpin this quote'
                  : 'Add & pin this quote above every section'
              }
              aria-label={
                isQuotePinned
                  ? 'Unpin this quote'
                  : 'Pin this quote across all sections'
              }
              aria-pressed={isQuotePinned}
            >
              <Pin
                className="h-3.5 w-3.5"
                fill={isQuotePinned ? 'currentColor' : 'none'}
              />
            </button>
            <button
              type="button"
              onClick={refreshQuote}
              className="flex h-6 w-6 items-center justify-center rounded text-faint hover:text-ink"
              aria-label="Show another inspiring thought"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Chrome-Style Connected Tab Strip */}
        <nav
          className="flex items-end gap-0.5 overflow-x-auto px-2 pt-1 lg:px-3"
          aria-label="Workspace tabs"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id)}
                className={`group relative flex h-9 shrink-0 items-center gap-1.5 rounded-t-md border px-3 text-xs transition-colors whitespace-nowrap ${
                  active
                    ? '-mb-px border-line border-b-canvas bg-canvas font-semibold text-ink'
                    : 'border-transparent bg-transparent font-medium text-muted hover:bg-surface-hover hover:text-ink'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active
                      ? 'text-accent'
                      : 'text-faint group-hover:text-muted'
                  }`}
                />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      tab.badgeTone === 'green'
                        ? 'text-heat-3'
                        : tab.badgeTone === 'amber'
                          ? 'text-amber'
                          : 'text-faint'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {tab.locked && (
                  <Lock
                    className="h-3 w-3 shrink-0 text-faint"
                    aria-label="Password protected"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-line bg-surface p-5 text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold">Install Offline on iOS</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              1. Tap the <strong>Share</strong> button in Safari.
              <br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-md border border-line bg-canvas py-2 text-sm font-medium text-ink hover:bg-surface-hover"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};

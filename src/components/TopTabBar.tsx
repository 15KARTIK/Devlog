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
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Sun,
  Timer,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {SidebarView} from '../types';
import {
  getCustomQuotes,
  getPinnedQuotes,
  getQuoteByIndex,
  getRandomQuoteIndex,
  MAX_PINNED_QUOTES,
} from '../utils/dailyMotivation';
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
  const [showCustomThoughtModal, setShowCustomThoughtModal] = useState(false);
  const [customThoughtDraft, setCustomThoughtDraft] = useState('');
  const customQuotes = getCustomQuotes(data.preferences);
  const pinnedQuotes = getPinnedQuotes(data.preferences);
  const [quoteIdx, setQuoteIdx] = useState<number>(() =>
    getRandomQuoteIndex(undefined, getCustomQuotes(data.preferences)),
  );
  const activeQuote = getQuoteByIndex(quoteIdx, customQuotes);
  const refreshQuote = () =>
    setQuoteIdx((prev) => getRandomQuoteIndex(prev, customQuotes));

  const normalizedActive = activeQuote.line.trim().toLowerCase();
  const isQuotePinned = pinnedQuotes.some(
    (q) => q.toLowerCase() === normalizedActive,
  );
  const isPinLimitReached = pinnedQuotes.length >= MAX_PINNED_QUOTES;

  const savePinnedList = (next: string[]) => {
    updatePreferences({
      pinnedQuote: undefined,
      pinnedQuotes: next.length > 0 ? next : undefined,
    });
  };

  const saveCustomList = (next: string[]) => {
    updatePreferences({
      customQuotes: next.length > 0 ? next : undefined,
    });
  };

  const togglePinQuote = () => {
    if (isQuotePinned) {
      const next = pinnedQuotes.filter(
        (q) => q.toLowerCase() !== normalizedActive,
      );
      savePinnedList(next);
      pushToast(
        activeQuote.isCustom
          ? 'Unpinned — still saved in your thoughts rotation'
          : 'Removed pinned thought',
        'default',
      );
      return;
    }
    if (isPinLimitReached) {
      pushToast(
        `Limit reached (${MAX_PINNED_QUOTES} thoughts max) — remove one first`,
        'default',
      );
      return;
    }
    savePinnedList([...pinnedQuotes, activeQuote.line.trim()]);
    pushToast(
      `Pinned above every section (${pinnedQuotes.length + 1}/${MAX_PINNED_QUOTES})`,
      'success',
    );
  };

  const handleAddCustomThought = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customThoughtDraft
      .trim()
      .replace(/^["“”]+|["“”]+$/g, '')
      .trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    const alreadySaved = customQuotes.some((q) => q.toLowerCase() === key);
    const alreadyPinned = pinnedQuotes.some((q) => q.toLowerCase() === key);
    const nextCustom = alreadySaved ? customQuotes : [...customQuotes, cleaned];
    if (alreadyPinned && alreadySaved) {
      pushToast('That thought is already saved and pinned', 'default');
      return;
    }
    if (!alreadyPinned && pinnedQuotes.length < MAX_PINNED_QUOTES) {
      updatePreferences({
        pinnedQuote: undefined,
        pinnedQuotes: [...pinnedQuotes, cleaned],
        customQuotes: nextCustom,
      });
      setCustomThoughtDraft('');
      pushToast(
        `Saved & pinned (${pinnedQuotes.length + 1}/${MAX_PINNED_QUOTES})`,
        'success',
      );
    } else {
      saveCustomList(nextCustom);
      setCustomThoughtDraft('');
      pushToast(
        alreadySaved
          ? 'Already saved in your thoughts rotation'
          : 'Saved to your thoughts rotation (refresh anytime to see it)',
        'success',
      );
    }
  };

  const removePinnedThought = (idx: number) => {
    const target = pinnedQuotes[idx];
    const next = pinnedQuotes.filter((_, i) => i !== idx);
    savePinnedList(next);
    const isSavedCustom =
      target && customQuotes.some((q) => q.toLowerCase() === target.toLowerCase());
    pushToast(
      isSavedCustom
        ? 'Unpinned — still saved in your thoughts rotation'
        : 'Removed pinned thought',
      'default',
    );
  };

  const togglePinSavedCustom = (thought: string) => {
    const key = thought.toLowerCase();
    const pinnedIdx = pinnedQuotes.findIndex((q) => q.toLowerCase() === key);
    if (pinnedIdx >= 0) {
      removePinnedThought(pinnedIdx);
      return;
    }
    if (pinnedQuotes.length >= MAX_PINNED_QUOTES) {
      pushToast(
        `Limit reached (${MAX_PINNED_QUOTES} thoughts max) — unpin one first`,
        'default',
      );
      return;
    }
    savePinnedList([...pinnedQuotes, thought]);
    pushToast(
      `Pinned above every section (${pinnedQuotes.length + 1}/${MAX_PINNED_QUOTES})`,
      'success',
    );
  };

  const deleteSavedCustomThought = (thought: string) => {
    const key = thought.toLowerCase();
    const nextCustom = customQuotes.filter((q) => q.toLowerCase() !== key);
    const nextPinned = pinnedQuotes.filter((q) => q.toLowerCase() !== key);
    updatePreferences({
      pinnedQuote: undefined,
      pinnedQuotes: nextPinned.length > 0 ? nextPinned : undefined,
      customQuotes: nextCustom.length > 0 ? nextCustom : undefined,
    });
    pushToast('Deleted from your saved thoughts', 'default');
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
                    : isPinLimitReached
                      ? `Limit reached (${MAX_PINNED_QUOTES}/${MAX_PINNED_QUOTES}) — remove one to pin another`
                      : `Pin this thought above every section (${pinnedQuotes.length}/${MAX_PINNED_QUOTES})`
                }
                aria-label={
                  isQuotePinned
                    ? 'Unpin this thought'
                    : 'Pin this thought across all sections'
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
                onClick={() => setShowCustomThoughtModal(true)}
                className="flex h-6 w-6 items-center justify-center rounded text-faint transition-colors hover:bg-surface-hover hover:text-ink"
                title={`Add your own thought (${pinnedQuotes.length}/${MAX_PINNED_QUOTES})`}
                aria-label="Add your own motivational thought"
              >
                <Plus className="h-3.5 w-3.5" />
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
                  ? 'Unpin this thought'
                  : isPinLimitReached
                    ? `Limit reached (${MAX_PINNED_QUOTES}/${MAX_PINNED_QUOTES})`
                    : `Pin this thought above every section (${pinnedQuotes.length}/${MAX_PINNED_QUOTES})`
              }
              aria-label={
                isQuotePinned
                  ? 'Unpin this thought'
                  : 'Pin this thought across all sections'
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
              onClick={() => setShowCustomThoughtModal(true)}
              className="flex h-6 w-6 items-center justify-center rounded text-faint hover:text-ink"
              title="Add your own motivational thought"
              aria-label="Add your own motivational thought"
            >
              <Plus className="h-3.5 w-3.5" />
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

      {showCustomThoughtModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-thought-title"
          onClick={() => setShowCustomThoughtModal(false)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line p-5 pb-4">
              <div>
                <h3
                  id="custom-thought-title"
                  className="text-base font-semibold text-ink"
                >
                  Pinned & Custom Thoughts
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  Write your own thoughts — they stay saved permanently in your
                  rotation and can show up anytime when you hit refresh.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted"
                  title="Pinned slots used"
                >
                  {pinnedQuotes.length}/{MAX_PINNED_QUOTES} pinned
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomThoughtModal(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-canvas text-muted hover:text-ink"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 pt-4">
              <form onSubmit={handleAddCustomThought} className="space-y-2.5">
                <label
                  htmlFor="custom-thought-input"
                  className="block text-xs font-medium text-muted"
                >
                  Write your own motivational thought
                </label>
                <textarea
                  id="custom-thought-input"
                  rows={3}
                  value={customThoughtDraft}
                  onChange={(e) => setCustomThoughtDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleAddCustomThought(e);
                    }
                  }}
                  placeholder="Type a line that motivates you..."
                  className="w-full resize-none rounded-md border border-line bg-canvas px-3.5 py-2.5 font-serif text-[16px] font-bold italic leading-snug tracking-wide text-ink placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:not-italic placeholder:tracking-normal placeholder:text-faint focus:border-accent focus:outline-none dark:text-white"
                  autoFocus
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-faint">
                    {isPinLimitReached
                      ? `All ${MAX_PINNED_QUOTES} pin slots are full — saves straight to your refresh rotation.`
                      : 'Saves permanently to your thoughts list and pins above every tab.'}
                  </span>
                  <button
                    type="submit"
                    disabled={!customThoughtDraft.trim()}
                    className="flex shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>
                      {isPinLimitReached ? 'Save to Rotation' : 'Save & Pin'}
                    </span>
                  </button>
                </div>
              </form>

              <div className="border-t border-line pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Currently Pinned
                  </span>
                  {pinnedQuotes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        savePinnedList([]);
                        pushToast('Unpinned all thoughts', 'default');
                      }}
                      className="text-[11px] text-faint hover:text-danger"
                    >
                      Unpin all
                    </button>
                  )}
                </div>
                {pinnedQuotes.length === 0 ? (
                  <p className="text-xs text-faint">
                    No thoughts pinned yet. Click the pin icon on any daily
                    quote or write your own above.
                  </p>
                ) : (
                  <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas">
                    {pinnedQuotes.map((thought, idx) => (
                      <li
                        key={`${thought}-${idx}`}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <p className="min-w-0 flex-1 font-serif text-[15px] font-bold italic leading-snug tracking-wide text-ink dark:text-white">
                          “{thought}”
                        </p>
                        <button
                          type="button"
                          onClick={() => removePinnedThought(idx)}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-faint transition-colors hover:bg-surface-hover hover:text-danger"
                          title="Unpin (stays saved if it is your custom thought)"
                          aria-label="Unpin thought"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {customQuotes.length > 0 && (
                <div className="border-t border-line pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">
                      Your Saved Thoughts ({customQuotes.length})
                    </span>
                    <span className="text-[11px] text-faint">
                      Included in refresh rotation
                    </span>
                  </div>
                  <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-canvas">
                    {customQuotes.map((thought, idx) => {
                      const isPinnedNow = pinnedQuotes.some(
                        (q) => q.toLowerCase() === thought.toLowerCase(),
                      );
                      return (
                        <li
                          key={`${thought}-saved-${idx}`}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <p className="min-w-0 flex-1 font-serif text-[15px] font-bold italic leading-snug tracking-wide text-ink dark:text-white">
                            “{thought}”
                          </p>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => togglePinSavedCustom(thought)}
                              className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
                                isPinnedNow
                                  ? 'bg-surface text-ink dark:text-white'
                                  : 'text-faint hover:bg-surface-hover hover:text-ink'
                              }`}
                              title={
                                isPinnedNow
                                  ? 'Unpin from top bar'
                                  : 'Pin above every section'
                              }
                              aria-label={
                                isPinnedNow
                                  ? 'Unpin saved thought'
                                  : 'Pin saved thought'
                              }
                            >
                              <Pin
                                className="h-3.5 w-3.5"
                                fill={isPinnedNow ? 'currentColor' : 'none'}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSavedCustomThought(thought)}
                              className="flex h-6 w-6 items-center justify-center rounded text-faint transition-colors hover:bg-surface-hover hover:text-danger"
                              title="Delete permanently from your thoughts"
                              aria-label="Delete saved thought"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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

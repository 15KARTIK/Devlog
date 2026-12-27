import React from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Flame,
  FolderClosed,
  FolderOpen,
  FolderSync,
  HardDriveDownload,
  Lock,
  PanelLeftClose,
  Search,
  Star,
  Sun,
  Timer,
  UserCheck,
  X,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import type {SidebarView} from '../types';
import {formatClock, getTodayKey} from '../utils/dateUtils';

export const Sidebar: React.FC = () => {
  const {
    data,
    activeView,
    setActiveView,
    setSelectedDate,
    listCounts,
    streaks,
    timer,
    setSearchOpen,
    sidebarOpen,
    setSidebarOpen,
    desktopSidebarOpen,
    setDesktopSidebarOpen,
    folderHandle,
    folderNeedsReconnect,
    storedFolderName,
    isSyncingFolder,
    connectLocalFolder,
    reconnectStoredFolder,
  } = useDiary();

  const hasPassword = Boolean(
    data.preferences.clearPasswordHash && data.preferences.clearPasswordSalt,
  );

  const navigate = (view: SidebarView) => {
    setActiveView(view);
    if (view === 'my-day') {
      setSelectedDate(getTodayKey());
    }
    setSidebarOpen(false);
  };

  const taskNavItems: {
    id: SidebarView;
    label: string;
    icon: React.FC<{className?: string}>;
    count: number;
  }[] = [
    {id: 'my-day', label: 'My Day', icon: Sun, count: listCounts.myDay},
    {id: 'important', label: 'Important', icon: Star, count: listCounts.important},
    {id: 'planned', label: 'Planned', icon: CalendarDays, count: listCounts.planned},
    {id: 'tasks', label: 'Tasks', icon: CheckSquare, count: listCounts.tasks},
    {
      id: 'assigned',
      label: 'Assigned to me',
      icon: UserCheck,
      count: listCounts.assigned,
    },
  ];

  const workspaceItems: {
    id: SidebarView;
    label: string;
    icon: React.FC<{className?: string}>;
    trailing?: string;
  }[] = [
    {
      id: 'focus',
      label: 'Focus Clock',
      icon: Timer,
      trailing:
        timer.status === 'running'
          ? formatClock(timer.remainingSeconds)
          : undefined,
    },
    {id: 'calendar', label: 'Year Calendar', icon: CalendarRange},
    {id: 'analytics', label: 'Analytics', icon: BarChart3},
    {id: 'backup', label: 'Folder & Export', icon: HardDriveDownload},
  ];

  const content = (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-line bg-surface">
      {/* Brand Row */}
      <div className="flex h-14 items-center justify-between border-b border-line px-4">
        <button
          type="button"
          onClick={() => navigate('my-day')}
          className="flex items-center gap-2 text-ink whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-4 w-4 text-heat-3" />
          <span className="text-base font-semibold tracking-tight">DevLog</span>
        </button>
        <button
          type="button"
          onClick={() => setDesktopSidebarOpen(false)}
          className="hidden rounded p-1 text-muted hover:bg-surface-hover hover:text-ink lg:flex"
          aria-label="Hide sidebar"
          title="Hide sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Quick Search Button */}
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={() => {
            setSearchOpen(true);
            setSidebarOpen(false);
          }}
          className="flex w-full items-center justify-between rounded-md border border-line bg-canvas px-3 py-2 text-sm text-muted transition-colors hover:border-faint hover:text-ink"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span>Search...</span>
          </span>
          <span className="font-mono text-[11px] text-faint">⌘K</span>
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Workspace">
        <div className="space-y-0.5">
          {taskNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-subtle font-medium text-ink'
                    : 'text-muted hover:bg-surface-hover hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-accent' : 'text-muted'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.count > 0 && (
                  <span className="font-mono text-xs tabular-nums text-faint">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="my-4 border-t border-line" />

        <div className="mb-1.5 px-2.5 text-xs font-medium text-faint">
          Workspace
        </div>
        <div className="space-y-0.5">
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-subtle font-medium text-ink'
                    : 'text-muted hover:bg-surface-hover hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-accent' : 'text-muted'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.trailing && (
                  <span className="font-mono text-xs tabular-nums text-heat-3">
                    {item.trailing}
                  </span>
                )}
                {item.id === 'backup' && hasPassword && !item.trailing && (
                  <Lock
                    className="h-3.5 w-3.5 shrink-0 text-faint"
                    aria-label="Password protected"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Streak Summary & Local Folder Connector */}
      <div className="border-t border-line p-3 space-y-2.5">
        <div className="flex items-center justify-between px-1 text-xs">
          <span className="flex items-center gap-1.5 text-muted">
            <Flame className="h-3.5 w-3.5 text-amber" />
            <span>Streak</span>
          </span>
          <span className="font-mono tabular-nums text-ink">
            {streaks.currentStreak}d
            <span className="text-faint"> · best {streaks.longestStreak}d</span>
          </span>
        </div>

        {folderHandle ? (
          <button
            type="button"
            onClick={() => navigate('backup')}
            className="flex w-full items-center justify-between rounded-md border border-line bg-canvas px-2.5 py-2 text-left text-xs transition-colors hover:bg-surface-hover"
          >
            <span className="flex items-center gap-2 truncate text-ink">
              {isSyncingFolder ? (
                <FolderSync className="h-3.5 w-3.5 shrink-0 text-heat-3" />
              ) : (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-heat-3" />
              )}
              <span className="truncate font-medium">{folderHandle.name}</span>
            </span>
            <span className="ml-2 shrink-0 text-[11px] text-muted">
              {isSyncingFolder ? 'Saving' : 'Synced'}
            </span>
          </button>
        ) : folderNeedsReconnect ? (
          <button
            type="button"
            onClick={reconnectStoredFolder}
            className="flex w-full items-center justify-between rounded-md border border-line bg-canvas px-2.5 py-2 text-left text-xs transition-colors hover:bg-surface-hover"
          >
            <span className="flex items-center gap-2 truncate text-ink">
              <FolderClosed className="h-3.5 w-3.5 shrink-0 text-amber" />
              <span className="truncate font-medium">
                {storedFolderName || 'Local Folder'}
              </span>
            </span>
            <span className="ml-2 shrink-0 text-[11px] text-accent">
              Reconnect
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={connectLocalFolder}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap"
          >
            <FolderClosed className="h-3.5 w-3.5 shrink-0 text-muted" />
            <span>Link Local Folder</span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      {desktopSidebarOpen && (
        <div className="hidden h-full lg:block">{content}</div>
      )}

      {/* Mobile drawer sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {content}
          </div>
        </div>
      )}
    </>
  );
};

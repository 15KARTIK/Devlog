import React, {useState} from 'react';
import {
  Download,
  FileDown,
  Menu,
  Moon,
  Sun,
} from 'lucide-react';
import {useDiary} from '../context/DiaryContext';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {SidebarView} from '../types';
import {formatHumanDate, getTodayKey} from '../utils/dateUtils';

const VIEW_TITLES: Record<SidebarView, string> = {
  'my-day': 'My Day',
  important: 'Important',
  planned: 'Planned',
  tasks: 'Tasks',
  assigned: 'Assigned to me',
  focus: 'Focus Clock',
  calendar: 'Year Calendar',
  analytics: 'Analytics & Streaks',
  backup: 'Folder & Export',
};

export const TopBar: React.FC = () => {
  const {
    activeView,
    selectedDate,
    data,
    toggleTheme,
    exportDayMarkdown,
    setSidebarOpen,
  } = useDiary();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const isToday = selectedDate === getTodayKey();

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-md p-2 text-muted hover:bg-surface hover:text-ink lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="truncate font-semibold text-ink whitespace-nowrap">
              {VIEW_TITLES[activeView]}
            </span>
            <span className="hidden text-faint sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden font-mono text-xs text-muted sm:inline whitespace-nowrap tabular-nums">
              {isToday ? 'Today · ' : ''}
              {formatHumanDate(selectedDate)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="hidden items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover sm:flex whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="hidden items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover sm:flex whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => exportDayMarkdown(selectedDate)}
            className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-hover whitespace-nowrap shrink-0"
            title={`Export ${selectedDate}.md`}
          >
            <FileDown className="h-3.5 w-3.5 text-muted" />
            <span>Export .md</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:bg-surface-hover hover:text-ink shrink-0"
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
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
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

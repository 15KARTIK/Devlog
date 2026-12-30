import React from 'react';
import {Pin, X} from 'lucide-react';
import {AnalyticsView} from './components/AnalyticsView';
import {DayCountdownBox} from './components/DayCountdownBox';
import {ExportBackupView} from './components/ExportBackupView';
import {FocusClockView} from './components/FocusClockView';
import {SearchModal} from './components/SearchModal';
import {StudyHubView} from './components/StudyHubView';
import {TaskListView} from './components/TaskListView';
import {ToastContainer} from './components/Toast';
import {TopTabBar} from './components/TopTabBar';
import {YearCalendarView} from './components/YearCalendarView';
import {DiaryProvider, useDiary} from './context/DiaryContext';
import {getPinnedQuotes} from './utils/dailyMotivation';

const WorkspaceShell: React.FC = () => {
  const {activeView, data, updatePreferences, pushToast} = useDiary();
  const pinnedQuotes = getPinnedQuotes(data.preferences);

  const removePinnedQuote = (index: number) => {
    const next = pinnedQuotes.filter((_, idx) => idx !== index);
    updatePreferences({
      pinnedQuote: undefined,
      pinnedQuotes: next.length > 0 ? next : undefined,
    });
    pushToast('Removed pinned thought', 'default');
  };

  const renderView = () => {
    switch (activeView) {
      case 'my-day':
      case 'important':
      case 'planned':
      case 'tasks':
      case 'assigned':
        return <TaskListView listType={activeView} />;
      case 'focus':
        return <FocusClockView />;
      case 'study':
        return <StudyHubView />;
      case 'calendar':
        return <YearCalendarView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'backup':
        return <ExportBackupView />;
    }
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-ink">
      <TopTabBar />
      {pinnedQuotes.length > 0 && (
        <div className="shrink-0 divide-y divide-line/60 border-b border-line bg-surface/50">
          {pinnedQuotes.map((quote, idx) => (
            <div
              key={`${quote}-${idx}`}
              className="flex items-center justify-between gap-3 px-4 py-1.5 lg:px-8"
            >
              <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
                <Pin
                  className="h-3.5 w-3.5 shrink-0 text-faint"
                  fill="currentColor"
                  aria-hidden="true"
                />
                <p className="text-center font-serif text-[16px] font-bold italic leading-snug tracking-wide text-ink dark:text-white">
                  “{quote}”
                </p>
              </div>
              <button
                type="button"
                onClick={() => removePinnedQuote(idx)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-faint transition-colors hover:bg-surface-hover hover:text-ink"
                title="Remove pinned thought"
                aria-label="Remove pinned thought"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      <main className="flex-1 overflow-y-auto pb-16">{renderView()}</main>
      <SearchModal />
      <DayCountdownBox />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <DiaryProvider>
      <WorkspaceShell />
    </DiaryProvider>
  );
}

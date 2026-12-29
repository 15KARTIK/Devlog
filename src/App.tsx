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

const WorkspaceShell: React.FC = () => {
  const {activeView, data, updatePreferences, pushToast} = useDiary();
  const pinnedQuote = data.preferences.pinnedQuote;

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
      {pinnedQuote && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/50 px-4 py-2 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            <Pin
              className="h-3.5 w-3.5 shrink-0 text-faint"
              fill="currentColor"
              aria-hidden="true"
            />
            <p className="text-center font-serif text-sm font-bold italic leading-snug tracking-wide text-ink dark:text-white">
              “{pinnedQuote}”
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              updatePreferences({pinnedQuote: undefined});
              pushToast('Removed pinned quote', 'default');
            }}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-faint transition-colors hover:bg-surface-hover hover:text-ink"
            title="Remove pinned quote"
            aria-label="Remove pinned quote"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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

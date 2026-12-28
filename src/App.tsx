import React from 'react';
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
  const {activeView} = useDiary();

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

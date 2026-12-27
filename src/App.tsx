import React from 'react';
import {AnalyticsView} from './components/AnalyticsView';
import {ExportBackupView} from './components/ExportBackupView';
import {FocusClockView} from './components/FocusClockView';
import {SearchModal} from './components/SearchModal';
import {Sidebar} from './components/Sidebar';
import {TaskListView} from './components/TaskListView';
import {ToastContainer} from './components/Toast';
import {TopBar} from './components/TopBar';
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
      case 'calendar':
        return <YearCalendarView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'backup':
        return <ExportBackupView />;
    }
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto">{renderView()}</main>
      </div>
      <SearchModal />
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

import React, { useState } from 'react';
import './css/app.css';
import { Navbar, Sidebar, ActiveView } from './components/layout';
import { HomePage } from './components/home';
import { KanbanBoard } from './components/kanban';
import { TimelineView, BudgetTrackerView, PackingChecklistView } from './components/views';
import { LoginPage } from './components/auth';
import { ActivityModal, EditDayModal, TripSettingsModal, ExportModal } from './components/modals';

import { useTheme, useAuthSession, useTripManager } from './hooks';
import { ActivityItem, DayColumn } from './types/trip';

const PROTECTED_VIEWS: ActiveView[] = ['kanban', 'timeline', 'budget', 'packing'];
const SIDEBAR_STORAGE_KEY = 'totoguider_sidebar_collapsed';

export default function App() {
  // Theme management (Dark / Light)
  const { isDarkMode, toggleTheme } = useTheme();

  // Authentication session
  const { authUser, handleLoginSuccess, handleLogout } = useAuthSession();

  // Centralized Trip data and actions
  const tripManager = useTripManager();
  const {
    allTrips,
    currentTrip,
    currentColumns,
    currentActivities,
    currentPacking,
    selectTrip,
    planTripFromHome,
    saveActivity,
    deleteActivity,
    toggleActivityStatus,
    moveActivity,
    quickAddIdea,
    addDay,
    saveDay,
    deleteDay,
    updateTrip,
    deleteTrip,
    togglePacked,
    addPackingItem,
    deletePackingItem,
    resetDefaultPacking,
  } = tripManager;

  // Active navigation view (default: 'home')
  const [activeView, setActiveView] = useState<ActiveView>('home');

  // Left Sidebar expand/collapse state (persisted) & mobile drawer state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Modal Dialog UI state
  const [isActivityModalOpen, setIsActivityModalOpen] = useState<boolean>(false);
  const [editingActivity, setEditingActivity] = useState<ActivityItem | null>(null);
  const [activityDefaultCol, setActivityDefaultCol] = useState<string>('backlog');

  const [isEditDayModalOpen, setIsEditDayModalOpen] = useState<boolean>(false);
  const [editingDayColumn, setEditingDayColumn] = useState<DayColumn | null>(null);

  const [isTripSettingsOpen, setIsTripSettingsOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  // Handlers for Activity Modal
  const handleOpenAddActivity = (columnId: string) => {
    setEditingActivity(null);
    setActivityDefaultCol(columnId);
    setIsActivityModalOpen(true);
  };

  const handleOpenEditActivity = (activity: ActivityItem) => {
    setEditingActivity(activity);
    setActivityDefaultCol(activity.columnId);
    setIsActivityModalOpen(true);
  };

  // Handler for Day Modal
  const handleOpenEditDay = (column: DayColumn) => {
    setEditingDayColumn(column);
    setIsEditDayModalOpen(true);
  };

  // Enforce authentication before entering any protected planning view
  const handleViewChange = (view: ActiveView) => {
    if (!authUser && PROTECTED_VIEWS.includes(view)) {
      setActiveView('login');
      return;
    }
    setActiveView(view);
  };

  const handleSignOut = () => {
    handleLogout();
    setActiveView('home');
  };

  // Home Page Trip Creation
  const handlePlanTrip = (tripData: any) => {
    if (!authUser) {
      setActiveView('login');
      return;
    }
    planTripFromHome(tripData);
    setActiveView('kanban');
  };

  return (
    <div className="app-root">
      {/* Left Collapsible Sidebar */}
      <Sidebar
        currentTrip={currentTrip}
        allTrips={allTrips}
        activeView={activeView}
        onViewChange={handleViewChange}
        onSelectTrip={selectTrip}
        onOpenTripSettings={() => setIsTripSettingsOpen(true)}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
        authUser={authUser}
        onOpenLogin={() => setActiveView('login')}
        onLogout={handleSignOut}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="app-content">
        {/* Contextual Top Bar */}
        <Navbar
          activeView={activeView}
          showTripTabs={Boolean(
            authUser && currentTrip && PROTECTED_VIEWS.includes(activeView)
          )}
          onViewChange={handleViewChange}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />

        {/* Main View Area */}
        <main className="app-main">
        {activeView === 'login' || (!authUser && PROTECTED_VIEWS.includes(activeView)) ? (
          <LoginPage
            onLoginSuccess={(user, token) => {
              handleLoginSuccess(user, token);
              setActiveView('home');
            }}
            onCancel={() => setActiveView('home')}
          />
        ) : activeView === 'home' ? (
          <HomePage
            onPlanTrip={handlePlanTrip}
            savedTrips={allTrips}
            onSelectSavedTrip={(tripId) => {
              if (!authUser) {
                setActiveView('login');
                return;
              }
              selectTrip(tripId);
              setActiveView('kanban');
            }}
            authUser={authUser}
            onOpenLogin={() => setActiveView('login')}
          />
        ) : !currentTrip ? (
          <div className="app-empty-state">
            <div className="app-empty-card">
              <h2>No active trips found</h2>
              <p>Search a destination on Plan Trip to create your Guider itinerary.</p>
              <button
                onClick={() => setActiveView('home')}
                className="app-empty-btn"
              >
                Go to Plan Trip
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeView === 'kanban' && (
              <KanbanBoard
                trip={currentTrip}
                columns={currentColumns}
                activities={currentActivities}
                onAddActivity={handleOpenAddActivity}
                onQuickSaveActivity={saveActivity}
                onEditActivity={handleOpenEditActivity}
                onDeleteActivity={deleteActivity}
                onToggleActivityStatus={toggleActivityStatus}
                onMoveActivity={moveActivity}
                onAddDay={addDay}
                onEditDay={handleOpenEditDay}
                onDeleteDay={deleteDay}
                onQuickAddIdea={quickAddIdea}
              />
            )}

            {activeView === 'timeline' && (
              <TimelineView
                trip={currentTrip}
                columns={currentColumns}
                activities={currentActivities}
                onAddActivity={handleOpenAddActivity}
                onEditActivity={handleOpenEditActivity}
                onToggleStatus={toggleActivityStatus}
              />
            )}

            {activeView === 'budget' && (
              <BudgetTrackerView
                trip={currentTrip}
                columns={currentColumns}
                activities={currentActivities}
              />
            )}

            {activeView === 'packing' && (
              <PackingChecklistView
                trip={currentTrip}
                packingItems={currentPacking}
                onTogglePacked={togglePacked}
                onAddItem={addPackingItem}
                onDeleteItem={deletePackingItem}
                onResetDefault={resetDefaultPacking}
              />
            )}
          </>
        )}
        </main>
      </div>

      {/* Activity Creation & Editing Modal */}
      <ActivityModal
        isOpen={isActivityModalOpen}
        onClose={() => setIsActivityModalOpen(false)}
        onSave={saveActivity}
        initialActivity={editingActivity}
        columns={currentColumns}
        defaultColumnId={activityDefaultCol}
        currency={currentTrip ? currentTrip.currency : 'USD'}
        destinationName={currentTrip ? currentTrip.destination : 'Destination'}
      />

      {/* Day Column Customizer Modal */}
      <EditDayModal
        isOpen={isEditDayModalOpen}
        onClose={() => setIsEditDayModalOpen(false)}
        column={editingDayColumn}
        onSave={saveDay}
      />

      {/* Trip Settings & Export Modals */}
      {currentTrip && (
        <>
          <TripSettingsModal
            isOpen={isTripSettingsOpen}
            onClose={() => setIsTripSettingsOpen(false)}
            trip={currentTrip}
            onUpdateTrip={updateTrip}
            onDeleteTrip={(id) => {
              deleteTrip(id);
              if (allTrips.length <= 1) setActiveView('home');
            }}
          />

          <ExportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            trip={currentTrip}
            columns={currentColumns}
            activities={currentActivities}
          />
        </>
      )}
    </div>
  );
}

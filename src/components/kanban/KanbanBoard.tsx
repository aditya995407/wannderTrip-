import React, { useCallback, useEffect, useRef, useState } from 'react';
import '../../css/kanban/kanbanBoard.css';
import {
  Plus,
  Search,
  Calendar,
  Sun,
  Trash2,
  Edit2,
  Compass,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ActivityItem, DayColumn, Trip } from '../../types/trip';
import { KanbanCard } from './KanbanCard';
import { AddPlaceModal } from '../modals';
import { formatCurrency, formatDateDisplay } from '../../utils/formatters';

interface KanbanBoardProps {
  trip: Trip;
  columns: DayColumn[];
  activities: ActivityItem[];
  onAddActivity: (columnId: string) => void;
  onQuickSaveActivity: (activity: Omit<ActivityItem, 'id' | 'order'>) => void;
  onEditActivity: (activity: ActivityItem) => void;
  onDeleteActivity: (activityId: string) => void;
  onToggleActivityStatus: (activityId: string) => void;
  onMoveActivity: (activityId: string, targetColId: string) => void;
  onAddDay: () => void;
  onEditDay: (column: DayColumn) => void;
  onDeleteDay: (columnId: string) => void;
  onQuickAddIdea: (title: string) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  trip,
  columns,
  activities,
  onAddActivity,
  onQuickSaveActivity,
  onEditActivity,
  onDeleteActivity,
  onToggleActivityStatus,
  onMoveActivity,
  onAddDay,
  onEditDay,
  onDeleteDay,
  onQuickAddIdea,
}) => {
  const [isAddPlaceOpen, setIsAddPlaceOpen] = useState(false);
  const [quickIdeaText, setQuickIdeaText] = useState('');

  // Horizontal board navigation (no visible scrollbar)
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const [navState, setNavState] = useState<{
    canGoBack: boolean;
    canGoForward: boolean;
    backLabel: string;
    forwardLabel: string;
  }>({
    canGoBack: false,
    canGoForward: false,
    backLabel: 'Ideas',
    forwardLabel: 'Next Day',
  });

  const getColumnElements = useCallback((): HTMLElement[] => {
    const container = boardScrollRef.current;
    if (!container) return [];
    return Array.from(
      container.querySelectorAll<HTMLElement>('[data-col-label]')
    );
  }, []);

  const updateNavState = useCallback(() => {
    const container = boardScrollRef.current;
    if (!container) return;

    const maxScrollLeft = Math.max(
      0,
      container.scrollWidth - container.clientWidth
    );
    const currentLeft = container.scrollLeft;
    const canGoBack = currentLeft > 8;
    const canGoForward = currentLeft < maxScrollLeft - 8;

    const colEls = getColumnElements();
    const containerRect = container.getBoundingClientRect();

    let backLabel = 'Back';
    for (let i = colEls.length - 1; i >= 0; i--) {
      const rect = colEls[i].getBoundingClientRect();
      if (rect.left < containerRect.left - 8) {
        backLabel = colEls[i].dataset.colLabel || 'Back';
        break;
      }
    }

    let forwardLabel = 'Forward';
    for (let i = 0; i < colEls.length; i++) {
      const rect = colEls[i].getBoundingClientRect();
      if (rect.right > containerRect.right + 8) {
        forwardLabel = colEls[i].dataset.colLabel || 'Forward';
        break;
      }
    }

    setNavState({
      canGoBack,
      canGoForward,
      backLabel,
      forwardLabel,
    });
  }, [getColumnElements]);

  useEffect(() => {
    const timer = window.setTimeout(updateNavState, 220);
    window.addEventListener('resize', updateNavState);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateNavState);
    };
  }, [updateNavState, columns.length, isAddPlaceOpen]);

  const handleNavigateBoard = (direction: 'prev' | 'next') => {
    const container = boardScrollRef.current;
    if (!container) return;
    const colEls = getColumnElements();
    if (colEls.length === 0) return;

    const containerRect = container.getBoundingClientRect();
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    let targetEl: HTMLElement | null = null;
    if (direction === 'prev') {
      for (let i = colEls.length - 1; i >= 0; i--) {
        if (colEls[i].getBoundingClientRect().left < containerRect.left - 8) {
          targetEl = colEls[i];
          break;
        }
      }
      if (!targetEl) {
        container.scrollTo({ left: 0, behavior });
        return;
      }
      const delta = targetEl.getBoundingClientRect().left - containerRect.left;
      const paddingOffset = 24;
      container.scrollTo({
        left: Math.max(0, container.scrollLeft + delta - paddingOffset),
        behavior,
      });
    } else {
      for (let i = 0; i < colEls.length; i++) {
        if (colEls[i].getBoundingClientRect().right > containerRect.right + 8) {
          targetEl = colEls[i];
          break;
        }
      }
      if (!targetEl) return;
      const delta = targetEl.getBoundingClientRect().right - containerRect.right;
      const paddingOffset = 24;
      container.scrollTo({
        left: container.scrollLeft + delta + paddingOffset,
        behavior,
      });
    }
  };

  // Drag and Drop active target column
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, activityId: string, sourceColId: string) => {
    const payload = JSON.stringify({ type: 'card', activityId, sourceColId });
    e.dataTransfer.setData('text/plain', payload);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    const isSuggested = e.dataTransfer.types.includes('application/x-totoguider-place');
    e.dataTransfer.dropEffect = isSuggested ? 'copy' : 'move';
    if (dragOverColId !== colId) {
      setDragOverColId(colId);
    }
  };

  const handleDragLeave = (e: React.DragEvent, colId: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) {
      return;
    }
    if (dragOverColId === colId) {
      setDragOverColId(null);
    }
  };

  const scrollColumnToBottom = (colId: string) => {
    const container = boardScrollRef.current;
    if (!container) return;
    window.setTimeout(() => {
      const colCards = container.querySelector<HTMLElement>(
        `[data-col-id="${colId}"] .kanban-col-cards`
      );
      if (colCards) {
        colCards.scrollTo({ top: colCards.scrollHeight, behavior: 'smooth' });
      }
    }, 60);
  };

  const handleDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverColId(null);
    try {
      const raw =
        e.dataTransfer.getData('application/x-totoguider-place') ||
        e.dataTransfer.getData('text/plain');
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && data.type === 'suggested' && data.activity) {
        onQuickSaveActivity({
          ...data.activity,
          columnId: targetColId,
        });
        scrollColumnToBottom(targetColId);
      } else if (data && data.activityId) {
        onMoveActivity(data.activityId, targetColId);
        scrollColumnToBottom(targetColId);
      }
    } catch (err) {
      console.error('Drop parse error:', err);
    }
  };

  // Calculate budget statistics
  const totalPlannedSpend = activities.reduce((sum, a) => sum + (a.cost || 0), 0);
  const budgetRatio = trip.budget > 0 ? (totalPlannedSpend / trip.budget) * 100 : 0;
  const remainingBudget = trip.budget - totalPlannedSpend;

  // Group activities by column
  const backlogActivities = activities.filter((a) => a.columnId === 'backlog');

  const getColActivities = (colId: string) => {
    return activities.filter((a) => a.columnId === colId);
  };

  const getColTotalCost = (colId: string) => {
    const colActs = activities.filter((a) => a.columnId === colId);
    return colActs.reduce((sum, a) => sum + (a.cost || 0), 0);
  };

  const handleQuickIdeaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickIdeaText.trim()) return;
    onQuickAddIdea(quickIdeaText.trim());
    setQuickIdeaText('');
  };

  return (
    <div className="kanban-view">
      {/* Top Banner / Trip Details & Budget Bar */}
      <div className="kanban-banner">
        <div className="kanban-banner-inner">
          {/* Trip Info */}
          <div className="kanban-trip-info">
            <div className="kanban-trip-meta">
              <span className="kanban-trip-meta-bold">{trip.flag} {trip.destination}, {trip.country}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-mono">
                {formatDateDisplay(trip.startDate)} – {formatDateDisplay(trip.endDate)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{trip.numberOfDays} Days</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{trip.travelStyle} style</span>
              <span aria-hidden="true">·</span>
              <span>{trip.travelersCount} {trip.travelersCount === 1 ? 'Traveler' : 'Travelers'}</span>
            </div>
            <h1 className="kanban-trip-title">
              {trip.title}
            </h1>
          </div>

          {/* Center Controls: Search & Add Places + Day Navigation */}
          <div className="kanban-banner-controls">
            <button
              type="button"
              onClick={() => setIsAddPlaceOpen((prev) => !prev)}
              aria-expanded={isAddPlaceOpen}
              className={`kanban-add-place-trigger ${isAddPlaceOpen ? 'active' : ''}`}
            >
              <Search size={15} aria-hidden="true" />
              <span>{isAddPlaceOpen ? 'Close Places Panel' : 'Search & Add Places'}</span>
            </button>

            {(navState.canGoBack || navState.canGoForward) && (
              <div className="kanban-day-nav" aria-label="Move between days">
                <button
                  type="button"
                  onClick={() => handleNavigateBoard('prev')}
                  disabled={!navState.canGoBack}
                  className="kanban-nav-btn"
                  title={
                    navState.canGoBack
                      ? `Back to ${navState.backLabel}`
                      : 'Already at the start'
                  }
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span>
                    {navState.canGoBack ? navState.backLabel : 'Start'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateBoard('next')}
                  disabled={!navState.canGoForward}
                  className="kanban-nav-btn"
                  title={
                    navState.canGoForward
                      ? `Move to ${navState.forwardLabel}`
                      : 'Already at the last day'
                  }
                >
                  <span>
                    {navState.canGoForward ? navState.forwardLabel : 'End'}
                  </span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Budget Metric Box */}
          <div className="kanban-budget-card">
            <div>
              <div className="kanban-budget-header-row">
                <span>Total Scheduled Cost</span>
                <span className="kanban-budget-header-total tabular-nums">
                  {formatCurrency(totalPlannedSpend, trip.currency)} / {formatCurrency(trip.budget, trip.currency)}
                </span>
              </div>
              {/* Progress bar */}
              <div className="kanban-budget-progress-track">
                <div
                  className={`kanban-budget-progress-bar ${
                    budgetRatio > 100
                      ? 'rose'
                      : budgetRatio > 80
                      ? 'amber'
                      : 'emerald'
                  }`}
                  style={{ width: `${Math.min(100, budgetRatio)}%` }}
                />
              </div>
            </div>
            <div className="kanban-budget-remaining">
              <span className="kanban-budget-remaining-label">Remaining</span>
              <span
                className={`kanban-budget-remaining-value tabular-nums ${
                  remainingBudget < 0 ? 'overbudget' : ''
                }`}
              >
                {formatCurrency(remainingBudget, trip.currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace: Board (button-navigated, no horizontal scrollbar) + Slide-out Places Panel */}
      <div className="kanban-workspace">
        <div
          ref={boardScrollRef}
          onScroll={updateNavState}
          className="kanban-board-scroll-area"
        >
        <div className="kanban-board-row">
          {/* COLUMN 0: TRIP IDEAS & BACKLOG */}
          <div
            data-col-label="Ideas"
            data-col-id="backlog"
            onDragOver={(e) => handleDragOver(e, 'backlog')}
            onDragLeave={(e) => handleDragLeave(e, 'backlog')}
            onDrop={(e) => handleDrop(e, 'backlog')}
            className={`kanban-col ${dragOverColId === 'backlog' ? 'drag-over' : ''}`}
          >
            {/* Column Header */}
            <div className="kanban-col-header">
              <div className="kanban-col-header-top">
                <div className="kanban-col-header-title-row">
                  <span className="kanban-col-dot" />
                  <h3 className="kanban-col-title">
                    Ideas & Backlog
                  </h3>
                  <span className="kanban-col-count tabular-nums">
                    ({backlogActivities.length})
                  </span>
                </div>
                <button
                  onClick={() => onAddActivity('backlog')}
                  title="Add new idea to backlog"
                  className="kanban-col-btn-icon"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Quick Add Idea Input */}
            <form onSubmit={handleQuickIdeaSubmit} className="kanban-quick-idea-form">
              <div className="kanban-quick-idea-row">
                <input
                  type="text"
                  placeholder="+ Quick add idea..."
                  value={quickIdeaText}
                  onChange={(e) => setQuickIdeaText(e.target.value)}
                  className="kanban-quick-idea-input"
                />
                {quickIdeaText.trim() && (
                  <button
                    type="submit"
                    className="kanban-quick-idea-btn"
                  >
                    Add
                  </button>
                )}
              </div>
            </form>

            {/* Cards List */}
            <div className="kanban-col-cards">
              {backlogActivities.length === 0 ? (
                <div className="kanban-col-empty">
                  <Compass size={24} className="kanban-col-empty-icon" />
                  <p className="kanban-col-empty-text">No unscheduled ideas</p>
                  <p className="kanban-col-empty-sub">
                    Drop wishlist spots here or click '+' to record bucket-list attractions.
                  </p>
                </div>
              ) : (
                backlogActivities.map((act) => (
                  <KanbanCard
                    key={act.id}
                    activity={act}
                    columns={columns}
                    currentColumnId="backlog"
                    onEdit={onEditActivity}
                    onDelete={onDeleteActivity}
                    onToggleStatus={onToggleActivityStatus}
                    onMoveToColumn={onMoveActivity}
                    onDragStart={handleDragStart}
                  />
                ))
              )}
            </div>
          </div>

          {/* DAY COLUMNS (Day 1, Day 2, Day 3...) */}
          {columns.map((column) => {
            const dayActs = getColActivities(column.id);
            const totalCost = getColTotalCost(column.id);
            const isDragOver = dragOverColId === column.id;

            return (
              <div
                key={column.id}
                data-col-label={`Day ${column.dayIndex}`}
                data-col-id={column.id}
                onDragOver={(e) => handleDragOver(e, column.id)}
                onDragLeave={(e) => handleDragLeave(e, column.id)}
                onDrop={(e) => handleDrop(e, column.id)}
                className={`kanban-col ${isDragOver ? 'drag-over' : ''}`}
              >
                {/* Column Header */}
                <div className="kanban-col-header">
                  <div className="kanban-col-header-top">
                    <div>
                      <div className="kanban-col-header-title-row">
                        <span className="kanban-col-dot active" />
                        <h3 className="kanban-col-title">
                          Day {column.dayIndex}
                        </h3>
                        {column.date && (
                          <span className="kanban-col-count tabular-nums">
                            {formatDateDisplay(column.date)}
                          </span>
                        )}
                      </div>
                      <p className="kanban-col-subtitle">
                        {column.title.replace(/^Day \d+:\s*/, '')}
                      </p>
                    </div>

                    {/* Column Action Menu */}
                    <div className="kanban-filter-actions">
                      <button
                        onClick={() => onEditDay(column)}
                        title="Edit day title and date"
                        className="kanban-col-btn-icon"
                      >
                        <Edit2 size={14} />
                      </button>
                      {columns.length > 1 && (
                        <button
                          onClick={() => onDeleteDay(column.id)}
                          title="Remove this day column"
                          className="kanban-col-btn-icon delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Day Theme & Metrics Row */}
                  <div className="kanban-col-meta-row">
                    <div className="kanban-filter-controls">
                      {column.weather ? (
                        <span className="kanban-card-time tabular-nums">
                          <Sun size={12} className="hero-pill-icon" />
                          {column.weather.temp}
                        </span>
                      ) : (
                        <span>{dayActs.length} {dayActs.length === 1 ? 'activity' : 'activities'}</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{dayActs.length} {dayActs.length === 1 ? 'item' : 'items'}</span>
                    </div>

                    <div className="kanban-col-total-cost tabular-nums">
                      {formatCurrency(totalCost, trip.currency)}
                    </div>
                  </div>
                </div>

                {/* Cards List */}
                <div className="kanban-col-cards">
                  {dayActs.length === 0 ? (
                    <div className="kanban-col-empty">
                      <Calendar size={24} className="kanban-col-empty-icon" />
                      <p className="kanban-col-empty-text">No scheduled activities</p>
                      <p className="kanban-col-empty-sub">
                        Use &lsquo;Search &amp; Add Places&rsquo; above to add activities to this day.
                      </p>
                    </div>
                  ) : (
                    dayActs.map((act) => (
                      <KanbanCard
                        key={act.id}
                        activity={act}
                        columns={columns}
                        currentColumnId={column.id}
                        onEdit={onEditActivity}
                        onDelete={onDeleteActivity}
                        onToggleStatus={onToggleActivityStatus}
                        onMoveToColumn={onMoveActivity}
                        onDragStart={handleDragStart}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}

          {/* ADD DAY COLUMN BUTTON */}
          <div className="kanban-add-day-card" data-col-label="Add Day">
            <button
              onClick={onAddDay}
              className="kanban-add-day-card-btn"
            >
              <div className="kanban-add-day-plus-circle">
                <Plus size={16} />
              </div>
              <span className="kanban-add-day-label">Add Next Day Column</span>
              <span className="kanban-add-day-sub">Day {columns.length + 1}</span>
            </button>
          </div>
        </div>
      </div>

      <AddPlaceModal
        isOpen={isAddPlaceOpen}
        onClose={() => setIsAddPlaceOpen(false)}
        trip={trip}
        columns={columns}
        existingActivities={activities}
        onAddActivity={onQuickSaveActivity}
      />
      </div>
    </div>
  );
};

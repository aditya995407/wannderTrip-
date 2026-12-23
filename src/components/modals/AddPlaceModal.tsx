import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  ActivityCategory,
  ActivityItem,
  DayColumn,
  Trip,
} from '../../types/trip';
import {
  getDestinationSuggestions,
  SuggestedActivity,
} from '../../data/destinations/suggestions';
import { formatCurrency } from '../../utils/formatters';

interface AddPlaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: Trip;
  columns: DayColumn[];
  existingActivities: ActivityItem[];
  onAddActivity: (activity: Omit<ActivityItem, 'id' | 'order'>) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  sightseeing: 'Sightseeing',
  dining: 'Dining',
  culture: 'Culture',
  outdoor: 'Outdoor',
  transport: 'Transport',
  stay: 'Stay',
  relaxation: 'Wellness',
  shopping: 'Shopping',
};

const normalizeCategory = (value: string): ActivityCategory => {
  if (value in CATEGORY_LABELS) {
    return value as ActivityCategory;
  }
  return 'sightseeing';
};

export const buildActivityPayload = (
  item: SuggestedActivity,
  columnId: string,
  trip: Trip
): Omit<ActivityItem, 'id' | 'order'> => ({
  columnId,
  title: item.title,
  category: normalizeCategory(String(item.category)),
  timeStart: item.timeStart,
  timeEnd: item.timeEnd,
  duration: item.duration,
  cost: item.cost || 0,
  currency: item.currency || trip.currency,
  locationName: item.locationName || trip.destination,
  locationAddress: item.locationAddress,
  notes: item.notes,
  status: 'planned',
  priority: item.priority || 'recommended',
});

export const AddPlaceModal: React.FC<AddPlaceModalProps> = ({
  isOpen,
  onClose,
  trip,
  columns,
  existingActivities,
  onAddActivity,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [targetColumnId, setTargetColumnId] = useState<string>(
    columns.length > 0 ? columns[0].id : 'backlog'
  );
  const [addedFeedback, setAddedFeedback] = useState<Record<string, string>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    return getDestinationSuggestions(
      trip.destination,
      trip.travelStyle,
      trip.currency
    );
  }, [trip.destination, trip.travelStyle, trip.currency]);

  // Keep target column valid if columns change
  useEffect(() => {
    if (
      targetColumnId !== 'backlog' &&
      !columns.some((c) => c.id === targetColumnId)
    ) {
      setTargetColumnId(columns.length > 0 ? columns[0].id : 'backlog');
    }
  }, [columns, targetColumnId]);

  // Focus search input when panel opens
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Autocomplete API integration hook point:
  // Replace or extend this filtered list with async results from your
  // preferred places autocomplete API when `searchQuery` changes.
  const filteredSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return suggestions;
    return suggestions.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.locationName.toLowerCase().includes(q) ||
        String(item.category).toLowerCase().includes(q) ||
        (item.notes && item.notes.toLowerCase().includes(q))
    );
  }, [suggestions, searchQuery]);

  // Map existing activity titles -> column label for subtle duplicate awareness
  const existingLocationMap = useMemo(() => {
    const map = new Map<string, string>();
    existingActivities.forEach((act) => {
      const key = act.title.trim().toLowerCase();
      if (map.has(key)) return;
      if (act.columnId === 'backlog') {
        map.set(key, 'Ideas');
      } else {
        const col = columns.find((c) => c.id === act.columnId);
        map.set(key, col ? `Day ${col.dayIndex}` : 'Scheduled');
      }
    });
    return map;
  }, [existingActivities, columns]);

  // Item count per column for the day selector chips
  const columnCounts = useMemo(() => {
    const counts: Record<string, number> = { backlog: 0 };
    columns.forEach((c) => {
      counts[c.id] = 0;
    });
    existingActivities.forEach((act) => {
      counts[act.columnId] = (counts[act.columnId] || 0) + 1;
    });
    return counts;
  }, [existingActivities, columns]);

  const targetOptions = useMemo(
    () => [
      { id: 'backlog', label: 'Ideas', count: columnCounts.backlog || 0 },
      ...columns.map((col) => ({
        id: col.id,
        label: `Day ${col.dayIndex}`,
        count: columnCounts[col.id] || 0,
      })),
    ],
    [columns, columnCounts]
  );

  if (!isOpen) return null;

  const currentTargetIndex = Math.max(
    0,
    targetOptions.findIndex((opt) => opt.id === targetColumnId)
  );
  const canStepPrev = currentTargetIndex > 0;
  const canStepNext = currentTargetIndex < targetOptions.length - 1;

  const getDayLabel = (colId: string) => {
    if (colId === 'backlog') return 'Ideas';
    const col = columns.find((c) => c.id === colId);
    return col ? `Day ${col.dayIndex}` : 'Ideas';
  };

  const activeDayLabel = getDayLabel(targetColumnId);

  const markAdded = (rowKey: string, label: string) => {
    setAddedFeedback((prev) => ({ ...prev, [rowKey]: label }));
    window.setTimeout(() => {
      setAddedFeedback((prev) => {
        if (prev[rowKey] !== label) return prev;
        const next = { ...prev };
        delete next[rowKey];
        return next;
      });
    }, 1800);
  };

  const handleAddSuggested = (rowKey: string, item: SuggestedActivity) => {
    onAddActivity(buildActivityPayload(item, targetColumnId, trip));
    markAdded(rowKey, activeDayLabel);
  };

  const handleDragStartSuggested = (
    e: React.DragEvent,
    item: SuggestedActivity
  ) => {
    const payload = JSON.stringify({
      type: 'suggested',
      activity: buildActivityPayload(item, targetColumnId, trip),
    });
    e.dataTransfer.setData('application/x-totoguider-place', payload);
    e.dataTransfer.setData('text/plain', payload);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const trimmedQuery = searchQuery.trim();
  const hasExactMatch =
    trimmedQuery.length > 0 &&
    suggestions.some(
      (item) => item.title.toLowerCase() === trimmedQuery.toLowerCase()
    );

  const customSuggestedItem: SuggestedActivity = {
    title: trimmedQuery,
    category: 'sightseeing',
    cost: 0,
    currency: trip.currency,
    locationName: trimmedQuery,
    priority: 'recommended',
  };

  const handleAddCustomPlace = () => {
    if (!trimmedQuery) return;
    onAddActivity(
      buildActivityPayload(customSuggestedItem, targetColumnId, trip)
    );
    markAdded('__custom__', activeDayLabel);
  };

  return (
    <>
      {/* Mobile / tablet backdrop (hidden on desktop so board stays open & interactive) */}
      <div
        className="add-place-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="add-place-panel"
        aria-label="Search and add places"
      >
        {/* Header */}
        <div className="add-place-header">
          <div>
            <h2 className="add-place-title">Search &amp; Add Places</h2>
            <p className="add-place-subtitle">
              {trip.flag} {trip.destination}
              <span aria-hidden="true"> · </span>
              Drag onto a day or click Add
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="add-place-close-btn"
            aria-label="Close panel"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search Input (Autocomplete API Integration Point) */}
        <div className="add-place-search-section">
          <div className="add-place-search-wrap">
            <Search
              size={15}
              className="add-place-search-icon"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search places in ${trip.destination}...`}
              aria-label="Search any place or activity"
              className="add-place-search-input"
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="add-place-search-clear"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Target Day Stepper (no horizontal scrollbar) */}
          <div className="add-place-target-wrap">
            <span className="add-place-target-label">Adding to</span>
            <div className="add-place-day-stepper">
              <button
                type="button"
                onClick={() => {
                  if (canStepPrev) {
                    setTargetColumnId(targetOptions[currentTargetIndex - 1].id);
                  }
                }}
                disabled={!canStepPrev}
                className="add-place-step-btn"
                aria-label="Previous day"
              >
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <select
                value={targetColumnId}
                onChange={(e) => setTargetColumnId(e.target.value)}
                aria-label="Select target day"
                className="add-place-day-select"
              >
                {targetOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} ({opt.count} {opt.count === 1 ? 'item' : 'items'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (canStepNext) {
                    setTargetColumnId(targetOptions[currentTargetIndex + 1].id);
                  }
                }}
                disabled={!canStepNext}
                className="add-place-step-btn"
                aria-label="Next day"
              >
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Places List */}
        <div className="add-place-list" role="list">
          {/* Custom Place Row */}
          {trimmedQuery && !hasExactMatch && (
            <div
              className="add-place-row add-place-row-custom"
              role="listitem"
              draggable
              onDragStart={(e) =>
                handleDragStartSuggested(e, customSuggestedItem)
              }
            >
              <span
                className="add-place-drag-handle"
                title="Drag onto a day column"
                aria-hidden="true"
              >
                <GripVertical size={14} />
              </span>

              <div className="add-place-info">
                <div className="add-place-item-title">{trimmedQuery}</div>
                <div className="add-place-item-meta">
                  <MapPin size={11} aria-hidden="true" />
                  <span>Custom place</span>
                </div>
              </div>

              <button
                type="button"
                draggable={false}
                onDragStart={(e) => e.stopPropagation()}
                onClick={handleAddCustomPlace}
                className={`add-place-add-btn ${
                  addedFeedback['__custom__'] ? 'added' : ''
                }`}
              >
                {addedFeedback['__custom__'] ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <Plus size={13} aria-hidden="true" />
                    <span>{activeDayLabel}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {filteredSuggestions.length > 0 && (
            <div className="add-place-section-label">
              {trimmedQuery
                ? `Matches (${filteredSuggestions.length})`
                : `Suggested for ${trip.destination} (${filteredSuggestions.length})`}
            </div>
          )}

          {filteredSuggestions.map((item, idx) => {
            const rowKey = `${item.title}-${idx}`;
            const addedTo = addedFeedback[rowKey];
            const existingDay = existingLocationMap.get(
              item.title.trim().toLowerCase()
            );
            const categoryLabel =
              CATEGORY_LABELS[String(item.category)] || 'Sightseeing';

            return (
              <div
                key={rowKey}
                className="add-place-row"
                role="listitem"
                draggable
                onDragStart={(e) => handleDragStartSuggested(e, item)}
              >
                <span
                  className="add-place-drag-handle"
                  title="Drag onto any day column"
                  aria-hidden="true"
                >
                  <GripVertical size={14} />
                </span>

                <div className="add-place-info">
                  <div className="add-place-item-title">{item.title}</div>
                  <div className="add-place-item-meta">
                    <span className="add-place-location">
                      <MapPin size={11} aria-hidden="true" />
                      {item.locationName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{categoryLabel}</span>
                    {item.duration && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.duration}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums add-place-cost">
                      {item.cost > 0
                        ? formatCurrency(
                            item.cost,
                            item.currency || trip.currency
                          )
                        : 'Free'}
                    </span>
                  </div>
                  {existingDay && (
                    <div className="add-place-existing">
                      <Check size={11} aria-hidden="true" />
                      <span>On board · {existingDay}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  draggable={false}
                  onDragStart={(e) => e.stopPropagation()}
                  onClick={() => handleAddSuggested(rowKey, item)}
                  className={`add-place-add-btn ${addedTo ? 'added' : ''}`}
                  title={`Add to ${activeDayLabel}`}
                >
                  {addedTo ? (
                    <>
                      <Check size={13} aria-hidden="true" />
                      <span>Added</span>
                    </>
                  ) : (
                    <>
                      <Plus size={13} aria-hidden="true" />
                      <span>Add</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}

          {filteredSuggestions.length === 0 && !trimmedQuery && (
            <div className="add-place-empty">
              <p>Type a place above to add it to your board.</p>
            </div>
          )}

          {filteredSuggestions.length === 0 && trimmedQuery && (
            <div className="add-place-empty">
              <p>
                No suggestions match &ldquo;{trimmedQuery}&rdquo;. Add it using the
                custom row above.
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

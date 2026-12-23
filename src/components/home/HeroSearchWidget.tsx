import React, { useState, useEffect, useRef } from 'react';
import '../../css/home/heroSearchWidget.css';
import {
  Compass,
  MapPin,
  Calendar,
  ArrowRight,
  Landmark,
  Compass as CompassIcon,
  Tag,
  Gem,
  Palmtree,
  Coffee,
  Heart,
  Minus,
  Plus,
  Users,
} from 'lucide-react';
import { TravelStyle, TravelerType } from '../../types/trip';
import { POPULAR_SEARCH_DESTINATIONS, SearchDestinationItem } from '../../data/destinations';
import { AuthUser } from '../../types/auth';
import { getStoredAuthToken } from '@/src/services/authService';
import { buildApiUrl } from '@/src/utils/api';

interface HeroSearchWidgetProps {
  onPlanTrip: (tripData: {
    destination: string;
    country: string;
    flag: string;
    coverImage: string;
    startDate: string;
    endDate: string;
    numberOfDays: number;
    budget: number;
    currency: string;
    travelersCount: number;
    travelerType: TravelerType;
    travelStyle: TravelStyle;
    title: string;
  }) => void;
  selectedDestinationPreset: SearchDestinationItem | null;
  authUser?: AuthUser | null;
  onOpenLogin?: () => void;
}

interface ApiDestination {
  id: number;
  provider_place_id: string;
  slug: string;
  name: string;
  formatted: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
}

interface DestinationSearchResponse {
  success: boolean;
  destinations?: {
    message?: string;
    result?: ApiDestination[];
  };
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF',
};

const QUICK_DESTINATION_IDS = ['goa', 'jaipur', 'kerala', 'ladakh', 'paris', 'kyoto'];

const TRAVEL_STYLES_LIST: {
  id: TravelStyle;
  label: string;
  desc: string;
  icon: React.ComponentType<{ size?: number }>;
}[] = [
  { id: 'cultural', label: 'Cultural & Heritage', desc: 'Forts, Temples & Palaces', icon: Landmark },
  { id: 'relaxed', label: 'Beach & Leisure', desc: 'Shacks, Lakes & Sunsets', icon: Palmtree },
  { id: 'foodie', label: 'Food & Flavors', desc: 'Street Feasts & Thalis', icon: Coffee },
  { id: 'adventure', label: 'Trekking & Adventure', desc: 'Rafting & Mountain Trails', icon: CompassIcon },
  { id: 'romantic', label: 'Romantic Honeymoon', desc: 'Houseboats & Lake Views', icon: Heart },
  { id: 'budget', label: 'Budget Backpacking', desc: 'Hostels & Local Trains', icon: Tag },
  { id: 'luxury', label: 'Heritage & Luxury', desc: 'Royal Havelis & Resorts', icon: Gem },
];

function computeDays(start: string, end: string): number {
  if (!start || !end) return 1;
  const d1 = new Date(start);
  const d2 = new Date(end);
  const diffDays = Math.ceil((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return diffDays > 0 ? diffDays : 1;
}

export const HeroSearchWidget: React.FC<HeroSearchWidgetProps> = ({
  onPlanTrip,
  selectedDestinationPreset,
  authUser,
  onOpenLogin,
}) => {
  // Destination input & suggestions
  const [destinationInput, setDestinationInput] = useState('');
  const [selectedDestination, setSelectedDestination] = useState<SearchDestinationItem | null>(null);
  const [selectedApiDestination, setSelectedApiDestination] = useState<ApiDestination | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [destinationResults, setDestinationResults] = useState<ApiDestination[]>([]);
  const [isSearchingDestinations, setIsSearchingDestinations] = useState(false);
  const [destinationSearchError, setDestinationSearchError] = useState('');
  const [destinationSearchMessage, setDestinationSearchMessage] = useState('');
  const destinationWrapperRef = useRef<HTMLDivElement>(null);

  // Dates
  const today = new Date();
  const defaultStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
  const defaultEnd = new Date(defaultStart);
  defaultEnd.setDate(defaultEnd.getDate() + 3);

  const [startDate, setStartDate] = useState<string>(defaultStart.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>(defaultEnd.toISOString().split('T')[0]);

  // Style, Budget, Travelers, Trip Name
  const [travelStyle, setTravelStyle] = useState<TravelStyle>('relaxed');
  const [travelerType, setTravelerType] = useState<TravelerType>('couple');
  const [travelersCount, setTravelersCount] = useState<number>(2);
  const [currency, setCurrency] = useState<string>('INR');
  const [budget, setBudget] = useState<number>(28000);
  const [tripTitle, setTripTitle] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const daysCount = computeDays(startDate, endDate);
  const currencySymbol = CURRENCY_SYMBOLS[currency] || currency;
  const perPersonPerDay = Math.round(budget / Math.max(1, daysCount * travelersCount));
  const selectedStyleObj = TRAVEL_STYLES_LIST.find((s) => s.id === travelStyle);

  const quickDestinations = QUICK_DESTINATION_IDS.map((id) =>
    POPULAR_SEARCH_DESTINATIONS.find((d) => d.id === id)
  ).filter((d): d is SearchDestinationItem => Boolean(d));

  // Close destination dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        destinationWrapperRef.current &&
        !destinationWrapperRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle external preset selection (e.g. from trending cards)
  useEffect(() => {
    if (selectedDestinationPreset) {
      handleSelectFromList(selectedDestinationPreset);
    }
  }, [selectedDestinationPreset]);

  // Search destinations via API with fallback to local curated list
  useEffect(() => {
    const query = destinationInput.trim();
    if (!showDropdown || !query) {
      setDestinationResults([]);
      setIsSearchingDestinations(false);
      setDestinationSearchError('');
      setDestinationSearchMessage('');
      return;
    }

    setIsSearchingDestinations(true);
    setDestinationResults([]);
    setDestinationSearchMessage('');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setIsSearchingDestinations(true);
      setDestinationSearchError('');

      try {
        const params = new URLSearchParams({ destination: query });
        const token = getStoredAuthToken();
        const response = await fetch(buildApiUrl(`/api/destination/getalldestination?${params.toString()}`), {
          method: 'GET',
          signal: controller.signal,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (!response.ok) {
          throw new Error('Destination search is unavailable. Please try again.');
        }

        const data = (await response.json()) as DestinationSearchResponse;
        const results = data.success ? data.destinations?.result ?? [] : [];
        setDestinationResults(results);
        setDestinationSearchMessage(results.length === 0 ? data.destinations?.message ?? '' : '');
      } catch {
        if (!controller.signal.aborted) {
          const normalizedQuery = query.toLowerCase();
          const fallbackResults: ApiDestination[] = POPULAR_SEARCH_DESTINATIONS
            .filter(
              (dest) =>
                dest.name.toLowerCase().includes(normalizedQuery) ||
                dest.country.toLowerCase().includes(normalizedQuery) ||
                dest.region.toLowerCase().includes(normalizedQuery)
            )
            .map((dest, index) => ({
              id: -(index + 1),
              provider_place_id: dest.id,
              slug: dest.id,
              name: dest.name.split(' (')[0],
              formatted: `${dest.name}, ${dest.country}`,
              state: dest.region,
              country: dest.country,
              lat: 0,
              lon: 0,
            }));

          setDestinationResults(fallbackResults);
          setDestinationSearchError('');
          setDestinationSearchMessage('');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingDestinations(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [destinationInput, showDropdown]);

  const handleSelectFromList = (dest: SearchDestinationItem) => {
    setSelectedDestination(dest);
    setSelectedApiDestination(null);
    setDestinationInput(`${dest.name}, ${dest.country}`);
    setShowDropdown(false);
    setCurrency(dest.currency);
    setBudget(dest.avgDailyCost * dest.suggestedDays * travelersCount);
    setFormError('');

    if (startDate) {
      const d1 = new Date(startDate);
      d1.setDate(d1.getDate() + dest.suggestedDays - 1);
      setEndDate(d1.toISOString().split('T')[0]);
    }
  };

  const handleSelectApiDestination = (destination: ApiDestination) => {
    const matchingPreset = POPULAR_SEARCH_DESTINATIONS.find((preset) => {
      const presetName = preset.name.split(' (')[0].toLowerCase();
      return presetName === destination.name.toLowerCase();
    });

    setSelectedApiDestination(destination);
    setSelectedDestination(matchingPreset ?? null);
    setDestinationInput(destination.formatted);
    setShowDropdown(false);
    setFormError('');

    if (matchingPreset) {
      setCurrency(matchingPreset.currency);
      setBudget(matchingPreset.avgDailyCost * matchingPreset.suggestedDays * travelersCount);

      if (startDate) {
        const end = new Date(startDate);
        end.setDate(end.getDate() + matchingPreset.suggestedDays - 1);
        setEndDate(end.toISOString().split('T')[0]);
      }
    }
  };

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (val && endDate && new Date(endDate).getTime() < new Date(val).getTime()) {
      const newEnd = new Date(val);
      newEnd.setDate(newEnd.getDate() + Math.max(0, daysCount - 1));
      setEndDate(newEnd.toISOString().split('T')[0]);
    }
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
  };

  const handleTravelerTypeChange = (type: TravelerType) => {
    setTravelerType(type);
    if (type === 'solo') setTravelersCount(1);
    else if (type === 'couple') setTravelersCount(2);
    else if (type === 'friends' && travelersCount < 3) setTravelersCount(4);
    else if (type === 'family' && travelersCount < 3) setTravelersCount(4);
  };

  const handleTravelerCountChange = (next: number) => {
    const clamped = Math.max(1, Math.min(15, next));
    setTravelersCount(clamped);
    if (clamped === 1 && travelerType !== 'solo') setTravelerType('solo');
    else if (clamped === 2 && travelerType === 'solo') setTravelerType('couple');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanedTitle = tripTitle.trim();
    if (!cleanedTitle) {
      setFormError('Please enter a trip name before creating your board.');
      return;
    }

    setFormError('');

    let destName = '';
    let countryName = '';
    let flag = '✈️';
    let coverImg = POPULAR_SEARCH_DESTINATIONS[0].image;

    if (selectedApiDestination) {
      destName = selectedApiDestination.name;
      countryName = selectedApiDestination.country;
      flag = selectedApiDestination.country.toLowerCase() === 'india' ? '🇮🇳' : '🗺️';
      coverImg = selectedDestination?.image ?? coverImg;
    } else if (selectedDestination && destinationInput.includes(selectedDestination.name)) {
      destName = selectedDestination.name;
      countryName = selectedDestination.country;
      flag = selectedDestination.flag;
      coverImg = selectedDestination.image;
    } else {
      const parts = destinationInput.split(',');
      destName = parts[0]?.trim() || 'My Destination';
      countryName = parts[1]?.trim() || 'India';
      flag = countryName.toLowerCase().includes('india') ? '🇮🇳' : '🗺️';
    }

    onPlanTrip({
      destination: destName,
      country: countryName,
      flag,
      coverImage: coverImg,
      startDate,
      endDate,
      numberOfDays: daysCount,
      budget,
      currency,
      travelersCount,
      travelerType,
      travelStyle,
      title: cleanedTitle,
    });
  };

  const displayDestName = destinationInput.trim()
    ? destinationInput.split(',')[0].trim()
    : 'Choose destination';

  return (
    <section className="hero-section">
      <div className="hero-container">
        {/* Header Typography */}
        <div className="hero-header-box">
          <div className="hero-pill-badge">
            <Compass size={14} className="hero-pill-icon" />
            <span>Explore India &amp; Worldwide Itineraries</span>
          </div>
          <h1 className="hero-main-title">
            Where to next? Plan &amp; Schedule Your Dream Trip
          </h1>
          <p className="hero-subtitle">
            Discover top Indian holiday spots like Goa, Jaipur, Kerala, Ladakh, or international gems. Manage every day in an interactive visual Guider board.
          </p>

          {/* Quick Google Sign In Prompt if not logged in */}
          {!authUser && onOpenLogin && (
            <div className="hero-google-prompt">
              <button
                type="button"
                onClick={onOpenLogin}
                className="hero-google-btn"
              >
                <svg className="hero-google-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Sign in with Google to save &amp; open your trips</span>
              </button>
            </div>
          )}
        </div>

        {/* MAIN SEARCH & TRIP FORM WIDGET */}
        <div className="search-form-card">
          <form onSubmit={handleSubmit} className="search-form">
            {/* Row 1: Trip Name + Destination + Dates */}
            <div className="search-row-primary">
              {/* Destination Search */}
              <div className="search-field-destination" ref={destinationWrapperRef}>
                <label htmlFor="trip-destination" className="search-field-label">
                  Destination <span className="search-required-mark" aria-hidden="true">*</span>
                </label>
                <div className="search-input-wrapper">
                  <MapPin size={16} className="search-input-icon" />
                  <input
                    id="trip-destination"
                    type="text"
                    required
                    placeholder="Search Goa, Jaipur, Kerala, Paris, Kyoto..."
                    value={destinationInput}
                    onChange={(e) => {
                      setDestinationInput(e.target.value);
                      setSelectedDestination(null);
                      setSelectedApiDestination(null);
                      setShowDropdown(true);
                    }}
                    onFocus={() => setShowDropdown(true)}
                    className="search-input-text"
                  />
                </div>

                {/* Quick Destination Shortcuts */}
                <div className="search-chips-row">
                  <span className="search-chips-label">Popular:</span>
                  {quickDestinations.map((dest) => {
                    const shortName = dest.name.split(' (')[0];
                    const isCurrent = selectedDestination?.id === dest.id;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => handleSelectFromList(dest)}
                        className={`search-chip-btn ${isCurrent ? 'active' : ''}`}
                      >
                        {shortName}
                      </button>
                    );
                  })}
                </div>

                {/* Autocomplete Dropdown */}
                {showDropdown && destinationInput.trim() && (
                  <div className="search-dropdown">
                    <div className="search-dropdown-list">
                      {destinationResults.map((destination) => (
                        <button
                          type="button"
                          key={destination.id}
                          onClick={() => handleSelectApiDestination(destination)}
                          className="search-dropdown-item"
                        >
                          <span className="search-dropdown-flag">
                            {destination.country.toLowerCase() === 'india' ? '🇮🇳' : '🗺️'}
                          </span>
                          <span className="search-dropdown-info">
                            <span className="search-dropdown-name">
                              {destination.name}
                            </span>
                            <span className="search-dropdown-sub">
                              {destination.formatted}
                            </span>
                          </span>
                        </button>
                      ))}
                      {isSearchingDestinations && (
                        <div className="search-dropdown-custom">Searching destinations…</div>
                      )}
                      {!isSearchingDestinations && destinationSearchError && (
                        <div className="search-dropdown-custom" role="status">
                          {destinationSearchError}
                        </div>
                      )}
                      {!isSearchingDestinations && !destinationSearchError && destinationResults.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDestination(null);
                            setSelectedApiDestination(null);
                            setShowDropdown(false);
                          }}
                          className="search-dropdown-custom"
                        >
                          {destinationSearchMessage && (
                            <span role="status">{destinationSearchMessage} </span>
                          )}
                          Use custom destination: <strong>&ldquo;{destinationInput}&rdquo;</strong>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Start Date */}
              <div className="search-field-date">
                <label htmlFor="trip-start-date" className="search-field-label">
                  Start Date <span className="search-required-mark" aria-hidden="true">*</span>
                </label>
                <div className="search-date-input-wrapper">
                  <Calendar size={15} className="search-date-icon" />
                  <input
                    id="trip-start-date"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => handleStartDateChange(e.target.value)}
                    className="search-date-input"
                  />
                </div>
              </div>

              {/* End Date */}
              <div className="search-field-date">
                <div className="search-field-label-row">
                  <label htmlFor="trip-end-date" className="search-field-label">
                    End Date <span className="search-required-mark" aria-hidden="true">*</span>
                  </label>
                  <span className="search-days-readout">
                    {daysCount} {daysCount === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <div className="search-date-input-wrapper">
                  <Calendar size={15} className="search-date-icon" />
                  <input
                    id="trip-end-date"
                    type="date"
                    required
                    min={startDate}
                    value={endDate}
                    onChange={(e) => handleEndDateChange(e.target.value)}
                    className="search-date-input"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Trip Name (Required) + Travelers Stepper + Currency & Budget */}
            <div className="search-row-secondary">
              {/* Required Trip Name */}
              <div className="search-select-field">
                <label htmlFor="trip-name" className="search-field-label">
                  Trip Name <span className="search-required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="trip-name"
                  type="text"
                  required
                  placeholder={
                    destinationInput.trim()
                      ? `e.g. ${destinationInput.split(',')[0].trim()} Getaway`
                      : 'e.g. Goa Beach Vacation or Jaipur Tour'
                  }
                  value={tripTitle}
                  onChange={(e) => {
                    setTripTitle(e.target.value);
                    if (formError) setFormError('');
                  }}
                  className={`search-text-input ${formError ? 'has-error' : ''}`}
                />
                {formError && (
                  <span className="search-field-error" role="alert">
                    {formError}
                  </span>
                )}
              </div>

              {/* Travelers Group & Interactive Stepper */}
              <div className="search-select-field">
                <label htmlFor="trip-traveler-type" className="search-field-label">
                  Travelers
                </label>
                <div className="search-double-inputs">
                  <select
                    id="trip-traveler-type"
                    value={travelerType}
                    onChange={(e) => handleTravelerTypeChange(e.target.value as TravelerType)}
                    className="search-select"
                  >
                    <option value="solo">Solo Traveler</option>
                    <option value="couple">Couple / Pair</option>
                    <option value="friends">Friends Group</option>
                    <option value="family">Family with Kids</option>
                  </select>
                  <div className="search-stepper" role="group" aria-label="Number of travelers">
                    <button
                      type="button"
                      onClick={() => handleTravelerCountChange(travelersCount - 1)}
                      disabled={travelersCount <= 1}
                      className="search-stepper-btn"
                      aria-label="Decrease travelers"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="search-stepper-value">
                      <Users size={13} aria-hidden="true" />
                      {travelersCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTravelerCountChange(travelersCount + 1)}
                      disabled={travelersCount >= 15}
                      className="search-stepper-btn"
                      aria-label="Increase travelers"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Budget & Currency */}
              <div className="search-select-field">
                <div className="search-field-label-row">
                  <label htmlFor="trip-budget" className="search-field-label">
                    Total Budget
                  </label>
                  <span className="search-budget-hint">
                    ~{currencySymbol}{perPersonPerDay.toLocaleString()} / person / day
                  </span>
                </div>
                <div className="search-double-inputs">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    aria-label="Currency"
                    className="search-select"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="JPY">JPY (¥)</option>
                    <option value="AUD">AUD (A$)</option>
                    <option value="CAD">CAD (C$)</option>
                    <option value="CHF">CHF</option>
                  </select>
                  <div className="search-budget-input-wrapper">
                    <span className="search-budget-symbol" aria-hidden="true">
                      {currencySymbol}
                    </span>
                    <input
                      id="trip-budget"
                      type="number"
                      min="0"
                      step={currency === 'INR' ? '1000' : '50'}
                      value={budget}
                      onChange={(e) => setBudget(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className={`search-budget-input ${currency === 'CHF' ? 'wide-symbol' : ''}`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Row 3: Travel Styles Selector */}
            <div className="search-styles-section">
              <span className="search-field-label">
                Travel Style &amp; Vibe
              </span>
              <div className="search-styles-grid" role="radiogroup" aria-label="Travel style">
                {TRAVEL_STYLES_LIST.map((style) => {
                  const Icon = style.icon;
                  const isSelected = travelStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setTravelStyle(style.id)}
                      className={`search-style-card ${isSelected ? 'selected' : ''}`}
                    >
                      <div className="search-style-title-row">
                        <Icon size={15} />
                        <span className="search-style-title">{style.label}</span>
                      </div>
                      <span className="search-style-desc">
                        {style.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Trip Summary & Submit CTA */}
            <div className="search-submit-bar">
              <div className="search-summary-line" aria-live="polite">
                <span className="search-summary-strong">{displayDestName}</span>
                <span aria-hidden="true">·</span>
                <span>{daysCount} {daysCount === 1 ? 'day' : 'days'}</span>
                <span aria-hidden="true">·</span>
                <span>{travelersCount} {travelersCount === 1 ? 'traveler' : 'travelers'}</span>
                <span aria-hidden="true">·</span>
                <span className="search-summary-num">
                  {currencySymbol}{budget.toLocaleString()}
                </span>
                {selectedStyleObj && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedStyleObj.label}</span>
                  </>
                )}
              </div>
              <button
                type="submit"
                className="search-submit-btn"
              >
                <span>Build Trip &amp; Open Guider Board</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};

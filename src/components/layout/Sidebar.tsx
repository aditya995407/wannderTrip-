import React, { useState, useRef, useEffect } from 'react';
import '../../css/layout/sidebar.css';
import {
  Compass,
  SlidersHorizontal,
  Share2,
  MapPin,
  Sun,
  Moon,
  Map,
  Music,
  Navigation,
  Sofa,
  Mountain,
  Users,
  Hotel,
  Plane,
  LogOut,
  ShieldCheck,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { Trip } from '../../types/trip';
import { AuthUser } from '../../types/auth';
import { ActiveView } from './Navbar';

interface SidebarProps {
  currentTrip: Trip | null;
  allTrips: Trip[];
  activeView: ActiveView;
  onViewChange: (view: ActiveView) => void;
  onSelectTrip: (tripId: string) => void;
  onOpenTripSettings: () => void;
  onOpenExportModal: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  authUser: AuthUser | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const SIDEBAR_NAV_ITEMS: {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  disabled?: boolean;
}[] = [
  { id: 'home', label: 'Plan Trip', icon: Map, disabled: false },
  { id: 'house-parties', label: 'House Parties', icon: Music, disabled: true },
  { id: 'nearby', label: 'Nearby', icon: Navigation, disabled: true },
  { id: 'couch-surfing', label: 'Couchsurfing', icon: Sofa, disabled: true },
  { id: 'trekking', label: 'Trekking', icon: Mountain, disabled: true },
  { id: 'buddy', label: 'Buddy', icon: Users, disabled: true },
  { id: 'hotel', label: 'Hotel', icon: Hotel, disabled: true },
  { id: 'flight', label: 'Flight', icon: Plane, disabled: true },
];

const TRIP_WORKSPACE_VIEWS: ActiveView[] = ['kanban', 'timeline', 'budget', 'packing'];

export const Sidebar: React.FC<SidebarProps> = ({
  currentTrip,
  allTrips,
  activeView,
  onViewChange,
  onSelectTrip,
  onOpenTripSettings,
  onOpenExportModal,
  isDarkMode,
  onToggleTheme,
  authUser,
  onOpenLogin,
  onLogout,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState<boolean>(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavigate = (view: ActiveView) => {
    onViewChange(view);
    onCloseMobile();
  };

  const showTripTools = Boolean(
    authUser && currentTrip && TRIP_WORKSPACE_VIEWS.includes(activeView)
  );

  const isPlanTripActive =
    activeView === 'home' || TRIP_WORKSPACE_VIEWS.includes(activeView);

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isCollapsed ? 'is-collapsed' : ''} ${isMobileOpen ? 'is-mobile-open' : ''}`}
        aria-label="Sidebar navigation"
      >
        {/* Brand & Collapse Controls */}
        <div className="sidebar-header">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNavigate('home');
            }}
            className="sidebar-brand"
            title="TotoGuider"
          >
            <span className="sidebar-brand-icon">
              <Compass size={18} />
            </span>
            {!isCollapsed && <span className="sidebar-brand-text">TotoGuider</span>}
          </a>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="sidebar-collapse-btn"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="sidebar-mobile-close-btn"
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Active Trip Switcher */}
        {showTripTools && !isCollapsed && currentTrip && (
          <div className="sidebar-trip-switcher">
            <MapPin size={14} className="sidebar-trip-icon" />
            <select
              value={currentTrip.id}
              onChange={(e) => onSelectTrip(e.target.value)}
              className="sidebar-trip-select"
              aria-label="Switch active trip"
            >
              {allTrips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.flag} {t.destination} ({t.numberOfDays}d)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Primary Navigation Links */}
        <nav aria-label="Main navigation" className="sidebar-nav">
          {SIDEBAR_NAV_ITEMS.map(({ id, label, icon: Icon, disabled }) => {
            const isActive = id === 'home' && isPlanTripActive;
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                onClick={disabled ? undefined : () => handleNavigate('home')}
                className={`sidebar-nav-item ${isActive ? 'active' : ''} ${disabled ? 'is-disabled' : ''}`}
                title={label}
                aria-label={label}
              >
                <Icon size={18} />
                {!isCollapsed && <span className="sidebar-item-label">{label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions & Account Section */}
        <div className="sidebar-footer">
          {showTripTools && (
            <div className="sidebar-utility-group">
              <button
                type="button"
                onClick={() => {
                  onOpenExportModal();
                  onCloseMobile();
                }}
                className="sidebar-action-item"
                title="Export Itinerary"
                aria-label="Export Itinerary"
              >
                <Share2 size={17} className="sidebar-item-icon" />
                {!isCollapsed && <span className="sidebar-item-label">Export</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTripSettings();
                  onCloseMobile();
                }}
                className="sidebar-action-item"
                title="Trip Settings"
                aria-label="Trip Settings"
              >
                <SlidersHorizontal size={17} className="sidebar-item-icon" />
                {!isCollapsed && <span className="sidebar-item-label">Settings</span>}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className="sidebar-action-item"
            title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle dark/light mode"
          >
            {isDarkMode ? (
              <Sun size={17} className="sidebar-item-icon" />
            ) : (
              <Moon size={17} className="sidebar-item-icon" />
            )}
            {!isCollapsed && (
              <span className="sidebar-item-label">
                {isDarkMode ? 'Light Mode' : 'Dark Mode'}
              </span>
            )}
          </button>

          <div className="sidebar-account-divider" />

          {authUser ? (
            <div className="sidebar-profile-wrap" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setShowProfileMenu((open) => !open)}
                className="sidebar-profile-btn"
                title={authUser.name}
                aria-label="Account menu"
              >
                <img
                  src={authUser.picture}
                  alt={authUser.name}
                  referrerPolicy="no-referrer"
                  className="sidebar-avatar-img"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://lh3.googleusercontent.com/a/default-user=s96-c';
                  }}
                />
                {!isCollapsed && (
                  <>
                    <span className="sidebar-profile-name">{authUser.name.split(' ')[0]}</span>
                    <ChevronDown size={14} className="sidebar-profile-chevron" />
                  </>
                )}
              </button>

              {showProfileMenu && (
                <div className="sidebar-profile-dropdown">
                  <div className="sidebar-dropdown-header">
                    <img
                      src={authUser.picture}
                      alt={authUser.name}
                      referrerPolicy="no-referrer"
                      className="sidebar-dropdown-avatar"
                    />
                    <div className="sidebar-dropdown-user-info">
                      <p className="sidebar-dropdown-name">{authUser.name}</p>
                      <p className="sidebar-dropdown-email">{authUser.email}</p>
                      <div className="sidebar-dropdown-badge">
                        <ShieldCheck size={12} />
                        <span>Google Authenticated</span>
                      </div>
                    </div>
                  </div>

                  <div className="sidebar-dropdown-details">
                    <div className="sidebar-dropdown-row">
                      <span>User ID</span>
                      <span>#{authUser.id}</span>
                    </div>
                    {authUser.google_id && (
                      <div className="sidebar-dropdown-row">
                        <span>Google ID</span>
                        <span className="sidebar-truncate">{authUser.google_id}</span>
                      </div>
                    )}
                  </div>

                  <div className="sidebar-dropdown-footer">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onLogout();
                        onCloseMobile();
                      }}
                      className="sidebar-signout-btn"
                    >
                      <LogOut size={14} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenLogin();
                onCloseMobile();
              }}
              className="sidebar-signin-btn"
              title="Sign In"
              aria-label="Sign In"
            >
              <svg className="sidebar-google-icon" viewBox="0 0 24 24" aria-hidden="true">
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
              {!isCollapsed && <span className="sidebar-item-label">Sign In</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

import React from 'react';
import '../../css/layout/navbar.css';
import {
  CheckSquare,
  Clock,
  LayoutGrid,
  Menu,
  Wallet,
} from 'lucide-react';

export type ActiveView = 'home' | 'kanban' | 'timeline' | 'budget' | 'packing' | 'login';

const VIEW_TITLES: Record<ActiveView, string> = {
  home: 'Plan Trip',
  kanban: 'Guider Board',
  timeline: 'Timeline',
  budget: 'Budget',
  packing: 'Packing',
  login: 'Sign In',
};

const TRIP_TABS: {
  id: ActiveView;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}[] = [
  { id: 'kanban', label: 'Guider Board', icon: LayoutGrid },
  { id: 'timeline', label: 'Timeline', icon: Clock },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'packing', label: 'Packing', icon: CheckSquare },
];

interface NavbarProps {
  activeView: ActiveView;
  showTripTabs: boolean;
  onViewChange: (view: ActiveView) => void;
  onOpenMobileSidebar: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  showTripTabs,
  onViewChange,
  onOpenMobileSidebar,
}) => {
  return (
    <header className={`navbar-header ${showTripTabs ? 'has-tabs' : ''}`}>
      <button
        type="button"
        onClick={onOpenMobileSidebar}
        aria-label="Open navigation menu"
        className="navbar-mobile-menu-btn"
      >
        <Menu size={20} />
      </button>

      {showTripTabs ? (
        <nav aria-label="Trip views" className="navbar-trip-tabs">
          {TRIP_TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onViewChange(id)}
                className={`navbar-trip-tab ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} strokeWidth={isActive ? 2.2 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      ) : (
        <span className="navbar-view-title">{VIEW_TITLES[activeView]}</span>
      )}
    </header>
  );
};

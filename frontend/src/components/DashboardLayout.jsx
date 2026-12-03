import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { CampusCornerBackdrop, NavIcon, PinIcon } from './AppIcons.jsx';
import './Dashboard.css';

const SHORT_TAB_LABELS = {
  Dashboard: 'Home',
  'Explore Shops': 'Explore',
  'Map View': 'Map',
  'Pending Shops': 'Pending',
  'All Shops': 'Shops',
};

function getMobileLabel(item) {
  return SHORT_TAB_LABELS[item] || item;
}

// roleLabel: text in the top bar. menuItems: list of sidebar/bottom-nav names.
// activeTab: currently active tab name.
// onTabChange: function called when a user clicks a nav tab.
function DashboardLayout({ roleLabel, menuItems, activeTab, onTabChange, showHeroBackdrop = false, children }) {
  const { user } = useAuth();
  const isOverview = activeTab === 'Dashboard' || activeTab === 'My Shops';

  return (
    <div className="dash">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <Link to="/" className="dash-logo">
            <span className="dash-logo-pin">
              <PinIcon size={17} />
            </span>
            <span>CampusNear</span>
          </Link>
        </div>

        <nav className="side-menu" aria-label="Dashboard navigation">
          {menuItems.map((item, index) => {
            const isActive = activeTab ? activeTab === item : index === 0;
            return (
              <button
                key={item}
                type="button"
                className={isActive ? 'side-item active' : 'side-item'}
                onClick={() => onTabChange && onTabChange(item)}
              >
                <NavIcon tab={item} size={18} />
                <span>{item}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="dash-main">
        {showHeroBackdrop && isOverview && <CampusCornerBackdrop />}

        <header className="topbar">
          <Link
            to="/"
            className={`mobile-brand ${showHeroBackdrop && isOverview ? 'mobile-brand-on-hero' : ''}`}
          >
            <span className="dash-logo-pin">
              <PinIcon size={16} />
            </span>
            <span>CampusNear</span>
          </Link>
        </header>

        <main className="dash-content">{children}</main>
      </div>

      {/* Mobile Bottom App Navigation */}
      <nav
        className={`mobile-bottom-nav ${menuItems.length > 4 ? 'mobile-bottom-nav-dense' : ''}`}
        aria-label="Mobile navigation"
      >
        {menuItems.map((item, index) => {
          const isActive = activeTab ? activeTab === item : index === 0;
          return (
            <button
              key={item}
              type="button"
              className={isActive ? 'bottom-nav-item active' : 'bottom-nav-item'}
              onClick={() => onTabChange && onTabChange(item)}
            >
              <NavIcon tab={item} size={20} />
              <span>{getMobileLabel(item)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default DashboardLayout;

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.jsx';
import ShopMap from '../components/ShopMap.jsx';
import { CategoryIcon, FolderIcon, SearchIcon, StoreIcon } from '../components/AppIcons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';
import './Owner.css';
import './User.css';

function UserDashboard() {
  const menu = ['Dashboard', 'Explore Shops', 'Map View', 'Profile'];

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [shops, setShops] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(''); // '' = all categories
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // Load categories once
  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => setMessage('Could not load categories.'));
  }, []);

  // Reload shops whenever search or category changes (debounced by 300ms)
  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setMessage('');
      try {
        const params = {};
        if (search.trim()) params.search = search.trim();
        if (category) params.category = category;
        const res = await api.get('/shops', { params });
        setShops(res.data.shops || []);
      } catch (error) {
        setMessage(error.response?.data?.message || 'Could not load shops.');
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, category]);

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  // Google Maps directions helper
  function directionsUrl(shop) {
    if (!shop?.location?.coordinates) return '#';
    const lng = shop.location.coordinates[0];
    const lat = shop.location.coordinates[1];
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }

  // Reusable detail panel (shown in Dashboard, Explore, and Map tabs)
  function renderDetailPanel() {
    if (!selected) return null;
    return (
      <div className="details-panel">
        {selected.images?.[0] && (
          <img
            src={selected.images[0]}
            alt={selected.name}
            className="details-panel-img"
          />
        )}
        <h3>{selected.name}</h3>
        <p><strong>{selected.category?.name}</strong></p>
        <p>{selected.description}</p>
        <p>Address: {selected.address}</p>
        <p>Phone: {selected.phone}</p>
        <p>Hours: {selected.hours}</p>
        <div className="details-buttons">
          <a className="btn-link" href={directionsUrl(selected)} target="_blank" rel="noopener noreferrer">
            Get directions
          </a>
          <a className="btn-link" href={`tel:${selected.phone}`}>Call</a>
          <button className="btn-cancel" onClick={() => setSelected(null)}>Close</button>
        </div>
      </div>
    );
  }

  // Reusable shop card for the grid views
  function renderShopCard(shop) {
    return (
      <div className="discover-card" key={shop._id} onClick={() => setSelected(shop)}>
        {shop.images?.[0] ? (
          <img src={shop.images[0]} alt={shop.name} className="discover-card-img" />
        ) : (
          <div className="discover-card-placeholder">
            <StoreIcon size={28} />
          </div>
        )}
        <div className="discover-card-body">
          <span className="cat-tag">{shop.category?.name}</span>
          <h4>{shop.name}</h4>
          <p>{shop.address}</p>
          <p>{shop.hours}</p>
        </div>
      </div>
    );
  }

  function renderSearchBar() {
    return (
      <div className="search-row">
        <div className="search-pill-wrap">
          <span className="search-pill-icon">
            <SearchIcon size={18} />
          </span>
          <input
            type="text"
            placeholder="Search shops by name or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
    );
  }

  function renderCategoryCircles() {
    return (
      <div className="categories-section">
        <div className="section-header-row">
          <h3>Popular Categories</h3>
          <button
            type="button"
            className="see-all-btn"
            onClick={() => {
              setCategory('');
              setActiveTab('Explore Shops');
            }}
          >
            See all &rarr;
          </button>
        </div>

        <div className="category-circle-row">
          <button
            type="button"
            className={category === '' ? 'cat-circle-item active' : 'cat-circle-item'}
            onClick={() => setCategory('')}
          >
            <span className="cat-circle-icon">
              <StoreIcon size={22} />
            </span>
            <span className="cat-circle-label">All Shops</span>
          </button>

          {categories.map((c) => (
            <button
              key={c._id}
              type="button"
              className={category === c._id ? 'cat-circle-item active' : 'cat-circle-item'}
              onClick={() => setCategory(c._id)}
            >
              <span className="cat-circle-icon">
                <CategoryIcon name={c.name} slug={c.slug} size={22} />
              </span>
              <span className="cat-circle-label">{c.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  function renderShopResults() {
    return (
      <>
        {message && <div className="form-message">{message}</div>}

        {renderDetailPanel()}

        {loading ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading shops...</p>
        ) : shops.length === 0 ? (
          <div className="empty-shop-card">
            <StoreIcon size={36} className="empty-shop-icon" />
            <h3>No shops found</h3>
            <p>Try a different search or category.</p>
            <button
              type="button"
              className="btn-pill-dark"
              onClick={() => {
                if (search || category) {
                  setSearch('');
                  setCategory('');
                } else {
                  setActiveTab('Explore Shops');
                }
              }}
            >
              {search || category ? 'Show All Shops' : 'Explore Shops'}
            </button>
          </div>
        ) : (
          <div className="shop-grid">
            {shops.map((shop) => renderShopCard(shop))}
          </div>
        )}
      </>
    );
  }

  return (
    <DashboardLayout
      roleLabel="User"
      menuItems={menu}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      showHeroBackdrop
    >
      {/* 1. DASHBOARD OVERVIEW TAB */}
      {activeTab === 'Dashboard' && (
        <>
          <div className="user-hero-greeting">
            <h1>Welcome, {user?.name || 'Explorer'}</h1>
            <p className="dash-subtitle">Find what you need around campus</p>
          </div>

          {renderSearchBar()}

          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon-box">
                <StoreIcon size={22} />
              </div>
              <div className="stat-card-body">
                <h2>{shops.length}</h2>
                <p>Approved Listings</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon-box">
                <FolderIcon size={20} />
              </div>
              <div className="stat-card-body">
                <h2>{categories.length}</h2>
                <p>Categories</p>
              </div>
            </div>
          </div>

          {renderCategoryCircles()}
          {renderShopResults()}
        </>
      )}

      {/* 2. EXPLORE SHOPS TAB */}
      {activeTab === 'Explore Shops' && (
        <>
          <h1>Explore Shops</h1>
          <p className="dash-subtitle">Browse all approved campus listings.</p>

          {renderSearchBar()}
          {renderCategoryCircles()}
          {renderShopResults()}
        </>
      )}

      {/* 3. MAP VIEW TAB */}
      {activeTab === 'Map View' && (
        <>
          <h1>Map View</h1>
          <p className="dash-subtitle">Tap any marker for details and directions.</p>

          <div className="chip-row">
            <button className={category === '' ? 'chip active' : 'chip'} onClick={() => setCategory('')}>
              All
            </button>
            {categories.map((c) => (
              <button
                key={c._id}
                className={category === c._id ? 'chip active' : 'chip'}
                onClick={() => setCategory(c._id)}
              >
                {c.name}
              </button>
            ))}
          </div>

          {renderDetailPanel()}

          {shops.length === 0 ? (
            <div className="empty-shop-card">
              <StoreIcon size={36} className="empty-shop-icon" />
              <h3>No shops on the map</h3>
              <p>There are currently no approved shops matching this filter.</p>
            </div>
          ) : (
            <ShopMap shops={shops} onSelect={setSelected} />
          )}
        </>
      )}

      {/* 4. PROFILE TAB */}
      {activeTab === 'Profile' && (
        <>
          <h1>My Profile</h1>
          <p className="dash-subtitle">Your personal CampusNear account details.</p>

          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-avatar">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="profile-info">
                <h3>{user?.name || 'User'}</h3>
                <p>{user?.email || 'No email'}</p>
              </div>
            </div>

            <div className="profile-field">
              <span className="profile-label">Full Name</span>
              <span className="profile-value">{user?.name}</span>
            </div>

            <div className="profile-field">
              <span className="profile-label">Email Address</span>
              <span className="profile-value">{user?.email}</span>
            </div>

            <div className="profile-field">
              <span className="profile-label">Phone</span>
              <span className="profile-value">{user?.phone || 'Not provided'}</span>
            </div>

            <div className="profile-field">
              <span className="profile-label">Account Role</span>
              <span className="badge badge-approved" style={{ textTransform: 'capitalize' }}>
                {user?.role || 'user'}
              </span>
            </div>

            <div className="profile-field">
              <span className="profile-label">Status</span>
              <span className="badge badge-approved">Active</span>
            </div>

            <div className="profile-logout-section">
              <button
                type="button"
                className="btn-profile-logout"
                onClick={handleLogout}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Log Out of Account
              </button>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}

export default UserDashboard;

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { NavIcon, StoreIcon } from '../components/AppIcons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';
import './Owner.css';
import './User.css';
import './Admin.css';

const SHOP_STATUS_TABS = ['pending', 'approved', 'rejected', 'suspended', 'archived', 'all'];

function AdminDashboard() {
  const menu = ['Dashboard', 'Pending Shops', 'All Shops', 'Users', 'Categories', 'Profile'];

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [allShops, setAllShops] = useState([]);
  const [shopFilter, setShopFilter] = useState('pending');
  const [loadingShops, setLoadingShops] = useState(true);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Shop action prompts
  const [asking, setAsking] = useState(null);
  const [reason, setReason] = useState('');
  const [modalImage, setModalImage] = useState(null);

  // Users state
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');

  // Categories state
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [catSubmitting, setCatSubmitting] = useState(false);

  async function loadShops() {
    try {
      const res = await api.get('/admin/shops');
      setAllShops(res.data.shops || []);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load shops.');
    } finally {
      setLoadingShops(false);
    }
  }

  async function loadUsers() {
    setLoadingUsers(true);
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load users list.');
    } finally {
      setLoadingUsers(false);
    }
  }

  async function loadCategories() {
    setLoadingCategories(true);
    try {
      const res = await api.get('/categories');
      setCategories(res.data.categories || []);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load categories.');
    } finally {
      setLoadingCategories(false);
    }
  }

  useEffect(() => {
    loadShops();
  }, []);

  // When switching tabs, load relevant data
  function handleTabChange(tab) {
    setActiveTab(tab);
    setMessage('');
    setSuccess('');
    if (tab === 'Users') {
      loadUsers();
    } else if (tab === 'Categories') {
      loadCategories();
    } else if (tab === 'Pending Shops') {
      setShopFilter('pending');
    }
  }

  function count(status) {
    return allShops.filter((s) => s.status === status).length;
  }

  // Shop decision handler
  async function send(shop, kind, text) {
    setBusyId(shop._id);
    setMessage('');
    setSuccess('');
    try {
      if (kind === 'approve' || kind === 'reject') {
        await api.patch(`/admin/shops/${shop._id}/review`, { decision: kind, reason: text });
      } else {
        await api.patch(`/admin/shops/${shop._id}/status`, { action: kind, reason: text });
      }
      setSuccess(`Done: ${kind} "${shop.name}".`);
      setAsking(null);
      setReason('');
      await loadShops();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not reach the server.');
    } finally {
      setBusyId(null);
    }
  }

  function startAsk(shop, kind) {
    setAsking({ id: shop._id, kind });
    setReason('');
    setMessage('');
    setSuccess('');
  }

  // Delete shop permanently
  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  async function handleDeleteShop(shop) {
    if (!window.confirm(`Are you sure you want to permanently delete "${shop.name}"? This cannot be undone.`)) {
      return;
    }
    setBusyId(shop._id);
    setMessage('');
    setSuccess('');
    try {
      const res = await api.delete(`/admin/shops/${shop._id}`);
      setSuccess(res.data.message || `Shop "${shop.name}" deleted.`);
      setAllShops((prev) => prev.filter((s) => s._id !== shop._id));
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not delete shop.');
    } finally {
      setBusyId(null);
    }
  }

  // User suspend / activate
  async function handleToggleUserStatus(user) {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    setBusyId(user._id);
    setMessage('');
    setSuccess('');
    try {
      await api.patch(`/admin/users/${user._id}/status`, { status: nextStatus });
      setSuccess(`User "${user.name}" status changed to ${nextStatus}.`);
      await loadUsers();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to update user status.');
    } finally {
      setBusyId(null);
    }
  }

  // Create new category
  async function handleCreateCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCatSubmitting(true);
    setMessage('');
    setSuccess('');
    try {
      await api.post('/categories', { name: newCatName.trim() });
      setSuccess(`Category "${newCatName.trim()}" created successfully!`);
      setNewCatName('');
      await loadCategories();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not create category.');
    } finally {
      setCatSubmitting(false);
    }
  }

  // Delete category
  async function handleDeleteCategory(category) {
    if (!window.confirm(`Are you sure you want to delete category "${category.name}"?`)) {
      return;
    }
    setBusyId(category._id);
    setMessage('');
    setSuccess('');
    try {
      const res = await api.delete(`/categories/${category._id}`);
      setSuccess(res.data.message || `Category "${category.name}" deleted.`);
      await loadCategories();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not delete category.');
    } finally {
      setBusyId(null);
    }
  }

  function statusLabel(status) {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  const shopsToDisplay =
    activeTab === 'Pending Shops'
      ? allShops.filter((s) => s.status === 'pending')
      : shopFilter === 'all'
      ? allShops
      : allShops.filter((s) => s.status === shopFilter);

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout
      roleLabel="Admin"
      menuItems={menu}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      {/* ── 1 & 2 & 3. SHOPS & MODERATION VIEWS ── */}
      {(activeTab === 'Dashboard' || activeTab === 'Pending Shops' || activeTab === 'All Shops') && (
        <>
          <h1>Admin Dashboard</h1>
          <p className="dash-subtitle">Review, approve, and moderate business listings across campus.</p>

          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon-box">
                <NavIcon tab="Pending Shops" size={20} />
              </div>
              <div className="stat-card-body">
                <h2>{count('pending')}</h2>
                <p>Pending Review</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-box">
                <StoreIcon size={18} />
              </div>
              <div className="stat-card-body">
                <h2>{count('approved')}</h2>
                <p>Approved / Live</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-box">
                <NavIcon tab="All Shops" size={18} />
              </div>
              <div className="stat-card-body">
                <h2>{count('suspended')}</h2>
                <p>Suspended</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-box">
                <NavIcon tab="Categories" size={18} />
              </div>
              <div className="stat-card-body">
                <h2>{count('rejected')}</h2>
                <p>Rejected</p>
              </div>
            </div>
          </div>

          {message && <div className="form-message">{message}</div>}
          {success && <div className="form-success">{success}</div>}

          {/* Sub-tabs for filtering shops */}
          {activeTab === 'All Shops' && (
            <div className="admin-tabs">
              {SHOP_STATUS_TABS.map((t) => (
                <button
                  key={t}
                  className={shopFilter === t ? 'admin-tab active' : 'admin-tab'}
                  onClick={() => setShopFilter(t)}
                >
                  {statusLabel(t)}
                  {t !== 'all' ? ` (${count(t)})` : ` (${allShops.length})`}
                </button>
              ))}
            </div>
          )}

          {loadingShops ? (
            <p>Loading shops...</p>
          ) : shopsToDisplay.length === 0 ? (
            <div className="panel" style={{ textAlign: 'center', padding: '36px 20px' }}>
              <h3>No shops in this view</h3>
              <p>
                {activeTab === 'Pending Shops' || shopFilter === 'pending'
                  ? 'All pending listings have been reviewed.'
                  : 'No shop listings match this status.'}
              </p>
            </div>
          ) : (
            <div className="shop-list">
              {shopsToDisplay.map((shop) => (
                <div className="shop-card" key={shop._id}>
                  {/* Shop photo — full clarity with click-to-zoom */}
                  {shop.images?.[0] ? (
                    <div
                      className="admin-shop-img-box"
                      title="Click to view full photo"
                      onClick={() => setModalImage({ src: shop.images[0], name: shop.name })}
                    >
                      <img
                        src={shop.images[0]}
                        alt={`Photo of ${shop.name}`}
                        className="admin-shop-img"
                      />
                    </div>
                  ) : (
                    <div className="shop-no-img">No photo uploaded</div>
                  )}

                  <div className="shop-card-top">
                    <h4>{shop.name}</h4>
                    <span className={`badge badge-${shop.status}`}>{statusLabel(shop.status)}</span>
                  </div>
                  <p className="shop-meta"><strong>Category:</strong> {shop.category?.name || 'Unassigned'}</p>
                  <p className="shop-meta"><strong>Description:</strong> {shop.description}</p>
                  <p className="shop-meta"><strong>Address:</strong> {shop.address}</p>
                  <p className="shop-meta"><strong>Contact:</strong> {shop.phone} &middot; <strong>Hours:</strong> {shop.hours}</p>
                  <p className="admin-owner">
                    Owner: {shop.owner?.name} ({shop.owner?.email})
                  </p>
                  {shop.reviewReason && (
                    <div className="shop-reason">Note: {shop.reviewReason}</div>
                  )}

                  {asking && asking.id === shop._id ? (
                    <div className="reason-box">
                      <textarea
                        placeholder={`Reason for ${asking.kind === 'reject' ? 'rejecting' : 'suspending'} (shown to the owner)`}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                      <div className="admin-buttons">
                        <button
                          className="btn-reject"
                          disabled={busyId === shop._id}
                          onClick={() => send(shop, asking.kind, reason)}
                        >
                          Confirm {asking.kind}
                        </button>
                        <button className="btn-neutral" onClick={() => setAsking(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="admin-buttons">
                      {shop.status === 'pending' && (
                        <>
                          <button className="btn-approve" disabled={busyId === shop._id} onClick={() => send(shop, 'approve', '')}>Approve</button>
                          <button className="btn-reject" onClick={() => startAsk(shop, 'reject')}>Reject</button>
                        </>
                      )}
                      {shop.status === 'approved' && (
                        <button className="btn-reject" onClick={() => startAsk(shop, 'suspend')}>Suspend</button>
                      )}
                      {shop.status === 'suspended' && (
                        <button className="btn-approve" disabled={busyId === shop._id} onClick={() => send(shop, 'reactivate', '')}>Reactivate</button>
                      )}
                      {shop.status !== 'archived' && (
                        <button className="btn-neutral" disabled={busyId === shop._id} onClick={() => send(shop, 'archive', '')}>Archive</button>
                      )}
                      <button
                        className="btn-reject"
                        style={{ marginLeft: 'auto' }}
                        disabled={busyId === shop._id}
                        title="Permanently remove this shop from the database"
                        onClick={() => handleDeleteShop(shop)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── 4. USERS MANAGEMENT TAB ── */}
      {activeTab === 'Users' && (
        <>
          <h1>User Management</h1>
          <p className="dash-subtitle">View all registered accounts (Students, Shop Owners, and Admins).</p>

          {message && <div className="form-message">{message}</div>}
          {success && <div className="form-success">{success}</div>}

          <div className="search-row">
            <input
              type="text"
              placeholder="Search by name, email, or role..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>

          {loadingUsers ? (
            <p>Loading users...</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u._id}>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge badge-${u.role === 'admin' ? 'approved' : u.role === 'owner' ? 'pending' : 'neutral'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>{u.phone || '—'}</td>
                      <td>
                        <span className={`badge badge-${u.status === 'active' ? 'approved' : 'rejected'}`}>
                          {u.status}
                        </span>
                      </td>
                      <td>
                        {u.role !== 'admin' && (
                          <button
                            className={u.status === 'active' ? 'btn-reject' : 'btn-approve'}
                            style={{ padding: '3px 10px', fontSize: '0.8rem' }}
                            disabled={busyId === u._id}
                            onClick={() => handleToggleUserStatus(u)}
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── 5. CATEGORIES TAB ── */}
      {activeTab === 'Categories' && (
        <>
          <h1>Category Management</h1>
          <p className="dash-subtitle">Manage business categories used by campus shops.</p>

          {message && <div className="form-message">{message}</div>}
          {success && <div className="form-success">{success}</div>}

          <div className="category-add-card">
            <h4>+ Add New Category</h4>
            <form onSubmit={handleCreateCategory} className="category-form">
              <input
                type="text"
                placeholder="e.g. Bookstore, Print Shop, Gym"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <button type="submit" className="btn-approve" disabled={catSubmitting || !newCatName.trim()}>
                {catSubmitting ? 'Adding...' : 'Add Category'}
              </button>
            </form>
          </div>

          {loadingCategories ? (
            <p>Loading categories...</p>
          ) : (
            <div className="category-grid">
              {categories.map((c) => (
                <div className="category-item-card" key={c._id}>
                  <div>
                    <h5>{c.name}</h5>
                    <span className="category-slug">{c.slug}</span>
                  </div>
                  <button
                    className="btn-cat-delete"
                    title={`Delete ${c.name}`}
                    disabled={busyId === c._id}
                    onClick={() => handleDeleteCategory(c)}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── 6. ADMIN PROFILE TAB ── */}
      {activeTab === 'Profile' && (
        <>
          <h1>Administrator Profile</h1>
          <p className="dash-subtitle">Your personal account details and session control.</p>

          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-avatar">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
              </div>
              <div className="profile-info">
                <h3>{user?.name || 'Administrator'}</h3>
                <p>{user?.email || 'admin@campusnear.com'}</p>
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
              <span className="profile-label">System Role</span>
              <span className="badge badge-approved" style={{ textTransform: 'capitalize' }}>
                {user?.role || 'admin'}
              </span>
            </div>

            <div className="profile-field">
              <span className="profile-label">Access Level</span>
              <span className="badge badge-approved">Full Administrator</span>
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

      {/* Full-size image modal so admin can inspect the shop photo clearly */}
      {modalImage && (
        <div className="img-modal-backdrop" onClick={() => setModalImage(null)}>
          <div className="img-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="img-modal-header">
              <h4>{modalImage.name} — Shop Photo</h4>
              <button
                className="img-modal-close"
                onClick={() => setModalImage(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="img-modal-body">
              <img src={modalImage.src} alt={modalImage.name} />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default AdminDashboard;

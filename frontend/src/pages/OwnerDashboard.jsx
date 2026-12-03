import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.jsx';
import LocationPicker from '../components/LocationPicker.jsx';
import { NavIcon, StoreIcon } from '../components/AppIcons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api.js';
import './Owner.css';
import './User.css';

function OwnerDashboard() {
  const menu = ['My Shops', 'Add Shop', 'Profile'];

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('My Shops');
  const [shops, setShops] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Form states for adding or editing a shop
  const [editingShopId, setEditingShopId] = useState(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [hours, setHours] = useState('');
  const [location, setLocation] = useState(null); // { lat, lng }
  const [errors, setErrors] = useState({});

  // Image upload states
  const [imageFile, setImageFile] = useState(null);       // File object selected by user
  const [imagePreview, setImagePreview] = useState('');   // local object URL for preview
  const [existingImage, setExistingImage] = useState(''); // current image from DB (when editing)
  const fileInputRef = useRef(null);

  // Load categories and owner's existing shops
  async function loadData() {
    setLoading(true);
    try {
      const [catRes, shopRes] = await Promise.all([
        api.get('/categories'),
        api.get('/owner/shops'),
      ]);
      setCategories(catRes.data.categories || []);
      setShops(shopRes.data.shops || []);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load your shop data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function resetForm() {
    setEditingShopId(null);
    setName('');
    setCategory(categories[0]?._id || '');
    setDescription('');
    setPhone('');
    setAddress('');
    setHours('');
    setLocation(null);
    setErrors({});
    // Clear image state
    setImageFile(null);
    setImagePreview('');
    setExistingImage('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function startAddShop() {
    resetForm();
    if (categories.length > 0) setCategory(categories[0]._id);
    setActiveTab('Add Shop');
  }

  function startEditShop(shop) {
    setEditingShopId(shop._id);
    setName(shop.name);
    setCategory(shop.category?._id || shop.category);
    setDescription(shop.description);
    setPhone(shop.phone);
    setAddress(shop.address);
    setHours(shop.hours);
    if (shop.location?.coordinates) {
      setLocation({
        lat: shop.location.coordinates[1],
        lng: shop.location.coordinates[0],
      });
    } else {
      setLocation(null);
    }
    setErrors({});
    // Show the shop's existing image (data-URL from DB)
    setImageFile(null);
    setImagePreview('');
    setExistingImage(shop.images?.[0] || '');
    if (fileInputRef.current) fileInputRef.current.value = '';
    setActiveTab('Add Shop');
  }

  async function handleDeleteShop(shop) {
    if (!window.confirm(`Are you sure you want to delete "${shop.name}"? This listing will be permanently removed.`)) {
      return;
    }
    setMessage('');
    setSuccess('');
    try {
      await api.delete(`/owner/shops/${shop._id}`);
      setSuccess(`Shop "${shop.name}" deleted successfully.`);
      setShops((prev) => prev.filter((s) => s._id !== shop._id));
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not delete shop.');
    }
  }

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  function handleImageChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    // Client-side type check
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrors((prev) => ({ ...prev, image: 'Only JPG, PNG or WebP images are allowed.' }));
      return;
    }
    // Client-side size check (2 MB)
    if (file.size > 2 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, image: 'Image must be smaller than 2 MB.' }));
      return;
    }
    setErrors((prev) => ({ ...prev, image: undefined }));
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setExistingImage(''); // new file replaces existing
  }

  function validate() {
    const newErrors = {};
    if (!name.trim() || name.trim().length < 2) newErrors.name = 'Shop name must be at least 2 characters.';
    if (!category) newErrors.category = 'Please choose a category.';
    if (!description.trim()) newErrors.description = 'Description is required.';
    if (!/^\d{10}$/.test(phone)) newErrors.phone = 'Phone number must be exactly 10 digits.';
    if (!address.trim()) newErrors.address = 'Shop address is required.';
    if (!hours.trim()) newErrors.hours = 'Opening hours are required (e.g. 9:00 AM - 9:00 PM).';
    if (!location || location.lat === undefined || location.lng === undefined) {
      newErrors.location = 'Please tap the map or use your current location to pin your shop.';
    }
    // Image required only for new shops
    if (!editingShopId && !imageFile) {
      newErrors.image = 'Please upload a photo of your shop.';
    }
    return newErrors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    setMessage('');
    setSuccess('');
    if (Object.keys(newErrors).length > 0) return;

    setSubmitting(true);

    // Build FormData so we can send both text fields AND the image file
    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('category', category);
    formData.append('description', description.trim());
    formData.append('phone', phone.trim());
    formData.append('address', address.trim());
    formData.append('hours', hours.trim());
    formData.append('latitude', String(Number(location.lat)));
    formData.append('longitude', String(Number(location.lng)));
    if (imageFile) {
      formData.append('image', imageFile);
    }

    try {
      if (editingShopId) {
        const res = await api.patch(`/owner/shops/${editingShopId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const reviewNote = res.data.sentForReview ? ' (Sent for admin review)' : '';
        setSuccess(`Shop "${name}" updated successfully!${reviewNote}`);
      } else {
        await api.post('/owner/shops', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setSuccess(`Shop "${name}" submitted for admin review!`);
      }
      resetForm();
      setActiveTab('My Shops');
      await loadData();
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to save shop. Please check the fields.');
    } finally {
      setSubmitting(false);
    }
  }

  // The preview image to show: newly chosen file → existing DB image → nothing
  const displayImage = imagePreview || existingImage;

  return (
    <DashboardLayout
      roleLabel="Owner"
      menuItems={menu}
      activeTab={activeTab}
      onTabChange={(tab) => {
        if (tab === 'Add Shop' && !editingShopId && categories.length > 0 && !category) {
          setCategory(categories[0]._id);
        }
        setActiveTab(tab);
      }}
    >
      {/* 1. MY SHOPS TAB */}
      {activeTab === 'My Shops' && (
        <>
          <div className="owner-header-wrap">
            <h1>My Shop Listings</h1>
            <p className="dash-subtitle">Manage your registered businesses and track approval status.</p>
          </div>

          <div className="stat-grid stat-grid-3">
            <div className="stat-card">
              <div className="stat-icon-box">
                <StoreIcon size={20} />
              </div>
              <div className="stat-card-body">
                <h2>{shops.length}</h2>
                <p>Total Listings</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-box">
                <NavIcon tab="My Shops" size={18} />
              </div>
              <div className="stat-card-body">
                <h2>{shops.filter((s) => s.status === 'approved').length}</h2>
                <p>Live / Approved</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-box">
                <NavIcon tab="Pending Shops" size={18} />
              </div>
              <div className="stat-card-body">
                <h2>{shops.filter((s) => s.status === 'pending').length}</h2>
                <p>Pending Review</p>
              </div>
            </div>
          </div>

          {message && <div className="form-message">{message}</div>}
          {success && <div className="form-success">{success}</div>}

          {loading ? (
            <p>Loading your shops...</p>
          ) : shops.length === 0 ? (
            <div className="empty-shop-card">
              <StoreIcon size={36} className="empty-shop-icon" />
              <h3>No shops listed yet</h3>
              <p>Register your business to make it discoverable to campus students.</p>
              <button className="btn-pill-dark" onClick={startAddShop}>
                + Add Your First Shop
              </button>
            </div>
          ) : (
            <div className="shop-list">
              {shops.map((shop) => (
                <div className="shop-card" key={shop._id}>
                  {/* Shop photo thumbnail */}
                  {shop.images?.[0] && (
                    <img
                      src={shop.images[0]}
                      alt={shop.name}
                      className="shop-card-img"
                    />
                  )}
                  <div className="shop-card-top">
                    <h4>{shop.name}</h4>
                    <span className={`badge badge-${shop.status}`}>
                      {shop.status === 'approved' && 'Live / Approved'}
                      {shop.status === 'pending' && 'Pending Review'}
                      {shop.status === 'rejected' && 'Rejected'}
                      {shop.status === 'suspended' && 'Suspended'}
                      {shop.status === 'archived' && 'Archived'}
                    </span>
                  </div>
                  <p className="shop-meta"><strong>Category:</strong> {shop.category?.name || 'Unassigned'}</p>
                  <p className="shop-meta"><strong>Description:</strong> {shop.description}</p>
                  <p className="shop-meta"><strong>Address:</strong> {shop.address}</p>
                  <p className="shop-meta"><strong>Contact:</strong> {shop.phone} &middot; <strong>Hours:</strong> {shop.hours}</p>

                  {shop.location?.coordinates && (
                    <p className="shop-meta">
                      <strong>GPS:</strong> {shop.location.coordinates[1].toFixed(4)}, {shop.location.coordinates[0].toFixed(4)}
                    </p>
                  )}

                  {shop.reviewReason && (
                    <div className="shop-reason">
                      <strong>Admin Note:</strong> {shop.reviewReason}
                    </div>
                  )}

                  <div className="shop-card-actions">
                    {shop.status !== 'suspended' && shop.status !== 'archived' && (
                      <button className="btn-edit" onClick={() => startEditShop(shop)}>
                        Edit Details
                      </button>
                    )}
                    <button className="btn-delete-shop" onClick={() => handleDeleteShop(shop)}>
                      Delete Listing
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* 2. ADD / EDIT SHOP TAB */}
      {activeTab === 'Add Shop' && (
        <>
          <h1>{editingShopId ? 'Edit Shop Listing' : 'Register a New Shop'}</h1>
          <p className="dash-subtitle">
            {editingShopId
              ? 'Update your business information. Major changes (name, category, location, photo) will be submitted for re-review.'
              : 'Fill in your shop details, upload a photo, and pin your location on the map for campus admin review.'}
          </p>

          {message && <div className="form-message">{message}</div>}

          <div className="shop-form-card">
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="shopName">Shop Name</label>
                <input
                  id="shopName"
                  type="text"
                  placeholder="e.g. Campus Corner Cafe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {errors.name && <p className="form-error">{errors.name}</p>}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="category">Category</label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {errors.category && <p className="form-error">{errors.category}</p>}
                </div>

                <div className="form-group">
                  <label htmlFor="phone">Contact Phone (10 digits)</label>
                  <input
                    id="phone"
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  {errors.phone && <p className="form-error">{errors.phone}</p>}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="address">Physical Address</label>
                <input
                  id="address"
                  type="text"
                  placeholder="e.g. Shop #4, College Main Road"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                {errors.address && <p className="form-error">{errors.address}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="hours">Opening Hours</label>
                <input
                  id="hours"
                  type="text"
                  placeholder="e.g. Mon-Sat 9:00 AM - 9:00 PM"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
                {errors.hours && <p className="form-error">{errors.hours}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="description">Shop Description</label>
                <textarea
                  id="description"
                  placeholder="Describe your products, services, student discounts..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                {errors.description && <p className="form-error">{errors.description}</p>}
              </div>

              {/* IMAGE UPLOAD */}
              <div className="form-group">
                <label htmlFor="shopImage">
                  Shop Photo {editingShopId ? '(optional — upload to replace)' : '(required)'}
                </label>

                {/* Preview area */}
                {displayImage ? (
                  <div className="img-preview-wrap">
                    <img src={displayImage} alt="Shop preview" className="img-preview" />
                    <button
                      type="button"
                      className="btn-cancel"
                      style={{ marginTop: '8px' }}
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview('');
                        setExistingImage('');
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                    >
                      Remove photo
                    </button>
                  </div>
                ) : (
                  <div
                    className="img-drop-zone"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--muted)', marginBottom: '4px' }}>
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                    <span>Click to choose a photo</span>
                    <span style={{ fontSize: '12px', color: 'var(--muted)' }}>JPG, PNG or WebP · max 2 MB</span>
                  </div>
                )}

                <input
                  id="shopImage"
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={handleImageChange}
                />
                {errors.image && <p className="form-error">{errors.image}</p>}
              </div>

              <div className="form-group">
                <label>Pin Location on Map</label>
                <LocationPicker
                  value={location}
                  onChange={(lat, lng) => setLocation({ lat, lng })}
                />
                {location && (
                  <p className="form-hint" style={{ color: 'var(--primary)', fontWeight: '500' }}>
                    Selected Coordinates: {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                  </p>
                )}
                {errors.location && <p className="form-error">{errors.location}</p>}
              </div>

              <div className="form-buttons">
                <button type="submit" className="auth-submit" disabled={submitting}>
                  {submitting
                    ? 'Saving...'
                    : editingShopId
                    ? 'Save Changes'
                    : 'Submit for Review'}
                </button>
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => {
                    resetForm();
                    setActiveTab('My Shops');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* 3. PROFILE TAB */}
      {activeTab === 'Profile' && (
        <>
          <h1>Owner Profile</h1>
          <p className="dash-subtitle">Your personal account details.</p>

          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-avatar">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'O'}
              </div>
              <div className="profile-info">
                <h3>{user?.name || 'Owner'}</h3>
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
                {user?.role || 'owner'}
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

export default OwnerDashboard;

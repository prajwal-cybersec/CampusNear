import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { PinIcon } from '../components/AppIcons.jsx';
import './Auth.css';

const HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

function Register() {
  const navigate = useNavigate();
  const { user, loading, register } = useAuth();

  const [role, setRole] = useState('user'); // 'user' or 'owner'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Already logged in -> go to dashboard
  if (!loading && user) {
    return <Navigate to={HOME[user.role] || '/'} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const newErrors = {};
    if (name.trim().length < 2) newErrors.name = 'Name must be at least 2 characters.';
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) newErrors.email = 'Enter a valid email address.';
    if (phone !== '' && !/^\d{10}$/.test(phone)) newErrors.phone = 'Phone must be exactly 10 digits.';
    if (password.length < 8) newErrors.password = 'Password must be at least 8 characters.';
    if (confirmPassword !== password) newErrors.confirmPassword = 'Passwords do not match.';

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setSubmitting(true);
    try {
      const createdUser = await register({
        name: name.trim(),
        email: cleanEmail,
        phone: phone.trim(),
        password,
        role,
      });
      navigate(HOME[createdUser.role] || '/', { replace: true });
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not complete registration.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <span className="dash-logo-pin">
            <PinIcon size={17} />
          </span>
          <span>CampusNear</span>
        </Link>
        <h2>Create Account</h2>

        {message && <div className="form-message">{message}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label>Account type</label>
            <div className="role-options">
              <label className="role-option">
                <input
                  type="radio"
                  name="role"
                  value="user"
                  checked={role === 'user'}
                  onChange={() => setRole('user')}
                />
                User
              </label>
              <label className="role-option">
                <input
                  type="radio"
                  name="role"
                  value="owner"
                  checked={role === 'owner'}
                  onChange={() => setRole('owner')}
                />
                Shop Owner
              </label>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {errors.name && <p className="form-error">{errors.name}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {errors.email && <p className="form-error">{errors.email}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="phone">Phone (optional)</label>
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            {errors.phone && <p className="form-error">{errors.phone}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errors.password && <p className="form-error">{errors.password}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm password</label>
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {errors.confirmPassword && <p className="form-error">{errors.confirmPassword}</p>}
          </div>

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;

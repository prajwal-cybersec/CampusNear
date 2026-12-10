import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { PinIcon } from '../components/AppIcons.jsx';
import './Auth.css';

// Where each role lands after login
const HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // The page the visitor originally wanted (set by ProtectedRoute)
  const wantedPage = location.state?.from;

  // Already logged in: go straight to the right dashboard
  if (!loading && user) {
    return <Navigate to={HOME[user.role] || '/'} replace />;
  }

  function validate() {
    const newErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      newErrors.email = 'Enter a valid email address.';
    }
    if (password.length === 0) {
      newErrors.password = 'Password is required.';
    }
    return newErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    setMessage('');
    if (Object.keys(newErrors).length > 0) return;

    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      localStorage.setItem('campusnear_registered', 'true');
      const home = HOME[loggedIn.role] || '/';
      // Return to the wanted page only if this role is allowed to see it
      const roleFolder = '/' + loggedIn.role + '/';
      const target = wantedPage && wantedPage.startsWith(roleFolder) ? wantedPage : home;
      navigate(target, { replace: true });
    } catch (error) {
      if (error.response?.status === 403 && error.response?.data?.needsVerification) {
        navigate('/verify-email', {
          state: {
            email: email.trim().toLowerCase(),
            from: wantedPage,
            fromLogin: true,
            initialMessage: error.response?.data?.message || 'Please verify your email.',
          },
        });
        return;
      }
      setMessage(error.response?.data?.message || 'Could not reach the server.');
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
        <h2>Login</h2>

        {location.state?.notice && !message && (
          <div className="form-success">{location.state.notice}</div>
        )}
        {message && <div className="form-message">{message}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {errors.email && <p className="form-error">{errors.email}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {errors.password && <p className="form-error">{errors.password}</p>}
            <p className="auth-forgot">
              <Link to="/forgot-password">Forgot password?</Link>
            </p>
          </div>

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? 'Please wait...' : 'Login'}
          </button>
        </form>

        <p className="auth-switch">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
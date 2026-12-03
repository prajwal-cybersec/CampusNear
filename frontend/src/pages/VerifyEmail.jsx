import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PinIcon } from '../components/AppIcons.jsx';
import './Auth.css';

// Where each role lands after verification/login
const HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

function clearPendingLoginVerify() {
  if (localStorage.getItem('campusnear_pending_mode') === 'login') {
    localStorage.removeItem('campusnear_pending_mode');
    localStorage.removeItem('campusnear_pending_email');
    localStorage.removeItem('campusnear_pending_step');
    localStorage.removeItem('campusnear_pending_sent_at');
  }
}

function getInitialLoginCooldown() {
  if (localStorage.getItem('campusnear_pending_mode') !== 'login') return 0;
  const sentAt = Number(localStorage.getItem('campusnear_pending_sent_at') || '0');
  if (!sentAt) return 0;
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  return elapsed >= 0 && elapsed < 60 ? 60 - elapsed : 0;
}

function VerifyEmail() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading, verifyEmail, resendCode } = useAuth();

  const savedLoginEmail =
    localStorage.getItem('campusnear_pending_mode') === 'login'
      ? localStorage.getItem('campusnear_pending_email') || ''
      : '';

  const initialEmail = (
    location.state?.email ||
    searchParams.get('email') ||
    savedLoginEmail ||
    ''
  )
    .trim()
    .toLowerCase();

  const wantedPage = location.state?.from;
  const initialMessage = location.state?.initialMessage || '';

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(getInitialLoginCooldown);

  // Persist pending email in URL & pending flags so switching to Gmail on mobile never loses it
  useEffect(() => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    localStorage.setItem('campusnear_pending_mode', 'login');
    localStorage.setItem('campusnear_pending_email', cleanEmail);
    localStorage.setItem('campusnear_pending_step', 'verify');
    if (searchParams.get('email') !== cleanEmail) {
      setSearchParams({ email: cleanEmail }, { replace: true });
    }
  }, [email, searchParams, setSearchParams]);

  // 60-second countdown for the Resend code button
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Already logged in: go straight to the right dashboard
  if (!loading && user) {
    return <Navigate to={HOME[user.role] || '/'} replace />;
  }

  function handleCodeChange(event) {
    // Allow numbers only, maximum 6 digits
    const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(digitsOnly);
  }

  async function handleVerify(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await verifyEmail(cleanEmail, code);
      clearPendingLoginVerify();
      setMessage('Email verified! Redirecting...');
      localStorage.setItem('campusnear_registered', 'true');
      const home = HOME[loggedIn.role] || '/';
      const roleFolder = '/' + loggedIn.role + '/';
      const target = wantedPage && wantedPage.startsWith(roleFolder) ? wantedPage : home;
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not verify code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError('');
    setMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError('Enter a valid email address first.');
      return;
    }

    setResending(true);
    try {
      const data = await resendCode(cleanEmail);
      localStorage.setItem('campusnear_pending_sent_at', String(Date.now()));
      setCode('');
      setCooldown(60);
      setMessage(
        data?.message || 'If an unverified account exists for this email, a verification code has been sent.'
      );
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Could not resend verification code.';
      setError(errMsg);
      if (err.response?.status === 429 && cooldown === 0) {
        setCooldown(getInitialLoginCooldown() || 60);
      }
    } finally {
      setResending(false);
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
        <h2>Verify your email</h2>

        {message && (
          <div
            style={{
              padding: '10px 12px',
              marginBottom: '14px',
              borderRadius: 'var(--radius)',
              background: '#ecfdf3',
              color: '#166534',
              border: '1px solid #bbf7d0',
              fontSize: '0.88rem',
            }}
          >
            {message}
          </div>
        )}

        {error && <div className="form-message">{error}</div>}

        <form onSubmit={handleVerify} noValidate>
          <div className="form-group">
            <label htmlFor="verify-email">Email</label>
            <input
              id="verify-email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="verify-code">6-digit verification code</label>
            <input
              id="verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={handleCodeChange}
              style={{
                letterSpacing: '0.28em',
                textAlign: 'center',
                fontWeight: 600,
              }}
            />
          </div>

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting ? 'Verifying...' : 'Verify'}
          </button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0}
          style={{
            width: '100%',
            marginTop: '10px',
            padding: '10px 18px',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--surface-soft)',
            color: 'var(--text)',
            fontSize: '0.9rem',
            fontWeight: 600,
            cursor: resending || cooldown > 0 ? 'not-allowed' : 'pointer',
            opacity: resending || cooldown > 0 ? 0.65 : 1,
          }}
        >
          {resending
            ? 'Sending...'
            : cooldown > 0
              ? `Resend code (${cooldown}s)`
              : 'Resend code'}
        </button>

        <p className="auth-switch">
          Back to{' '}
          <Link to="/login" onClick={clearPendingLoginVerify}>
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default VerifyEmail;

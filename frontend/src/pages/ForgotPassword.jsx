import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { PinIcon } from '../components/AppIcons.jsx';
import './Auth.css';

const HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

function ForgotPassword() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  // Step and email live in the URL, so switching to the mail app does not lose them
  const [searchParams, setSearchParams] = useSearchParams();
  const urlStep = searchParams.get('step');
  const urlEmail = searchParams.get('email') || '';
  const step = urlEmail && (urlStep === 'code' || urlStep === 'password') ? urlStep : 'email';

  const [email, setEmail] = useState(urlEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!loading && user) {
    return <Navigate to={HOME[user.role] || '/'} replace />;
  }

  const cleanEmail = email.trim().toLowerCase();

  function goTo(nextStep) {
    setSearchParams(nextStep === 'email' ? {} : { step: nextStep, email: cleanEmail }, {
      replace: true,
    });
  }

  async function run(action) {
    setMessage('');
    setInfo('');
    setSubmitting(true);
    try {
      await action();
    } catch (error) {
      if (error.response?.data?.restart) goTo('email');
      setMessage(error.response?.data?.message || 'Could not reach the server.');
    } finally {
      setSubmitting(false);
    }
  }

  async function sendCode() {
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setMessage('Enter a valid email address.');
      return;
    }
    await run(async () => {
      const res = await api.post('/auth/forgot-password', { email: cleanEmail });
      setCode('');
      setCooldown(60);
      setInfo(res.data.message);
      goTo('code');
    });
  }

  function handleSendCode(event) {
    event.preventDefault();
    sendCode();
  }

  function handleVerify(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setMessage('Enter the 6-digit verification code.');
      return;
    }
    run(async () => {
      await api.post('/auth/verify-reset-code', { email: cleanEmail, code });
      goTo('password');
    });
  }

  function handleReset(event) {
    event.preventDefault();
    if (password.length < 8) {
      setMessage('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }
    run(async () => {
      const res = await api.post('/auth/reset-password', { email: cleanEmail, password });
      navigate('/login', { replace: true, state: { notice: res.data.message } });
    });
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
        <h2>Reset password</h2>

        {info && <div className="form-success">{info}</div>}
        {message && <div className="form-message">{message}</div>}

        {step === 'email' && (
          <form onSubmit={handleSendCode} noValidate>
            <div className="form-group">
              <label htmlFor="reset-email">Email</label>
              <input
                id="reset-email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? 'Sending code...' : 'Send reset code'}
            </button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleVerify} noValidate>
            <div className="form-group">
              <label htmlFor="reset-code">6-digit code sent to {cleanEmail}</label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Verify code'}
            </button>
            <button
              type="button"
              className="auth-link-button"
              onClick={sendCode}
              disabled={submitting || cooldown > 0}
            >
              {cooldown > 0 ? `Resend code (${cooldown}s)` : 'Resend code'}
            </button>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={handleReset} noValidate>
            <div className="form-group">
              <label htmlFor="new-password">New password</label>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="confirm-new-password">Confirm new password</label>
              <PasswordInput
                id="confirm-new-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Change password'}
            </button>
          </form>
        )}

        <p className="auth-switch">
          <Link to="/login">Back to login</Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPassword;
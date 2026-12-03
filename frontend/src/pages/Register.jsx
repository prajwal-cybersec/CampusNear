import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { PinIcon } from '../components/AppIcons.jsx';
import './Auth.css';

const HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

function clearPendingState() {
  localStorage.removeItem('campusnear_pending_mode');
  localStorage.removeItem('campusnear_pending_email');
  localStorage.removeItem('campusnear_pending_step');
  localStorage.removeItem('campusnear_pending_sent_at');
}

function getInitialCooldown() {
  const sentAt = Number(localStorage.getItem('campusnear_pending_sent_at') || '0');
  if (!sentAt) return 0;
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  if (elapsed >= 0 && elapsed < 60) {
    return 60 - elapsed;
  }
  return 0;
}

function Register() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    user,
    loading,
    startRegistration,
    confirmRegistrationEmail,
    resendRegistrationCode,
    register,
  } = useAuth();

  const urlStep = searchParams.get('step');
  const urlEmail = searchParams.get('email');
  const savedMode = localStorage.getItem('campusnear_pending_mode');
  const savedEmail = savedMode === 'register' ? localStorage.getItem('campusnear_pending_email') : '';
  const savedStep = savedMode === 'register' ? localStorage.getItem('campusnear_pending_step') : '';

  const initialEmail = (urlEmail || savedEmail || '').trim().toLowerCase();
  const initialStep =
    (urlStep === 'complete' || savedStep === 'complete') && initialEmail
      ? 'complete'
      : (urlStep === 'verify' || savedStep === 'verify') && initialEmail
        ? 'verify'
        : 'email';

  const [step, setStep] = useState(initialStep); // 'email' | 'verify' | 'complete'
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(() => (initialStep === 'verify' ? getInitialCooldown() : 0));

  const [role, setRole] = useState('user'); // 'user' or 'owner'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  // 60-second resend countdown
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Already logged in -> go to dashboard
  if (!loading && user) {
    return <Navigate to={HOME[user.role] || '/'} replace />;
  }

  function savePendingStep(nextStep, cleanEmail, updateTimestamp = false) {
    localStorage.setItem('campusnear_pending_mode', 'register');
    localStorage.setItem('campusnear_pending_email', cleanEmail);
    localStorage.setItem('campusnear_pending_step', nextStep);
    if (updateTimestamp) {
      localStorage.setItem('campusnear_pending_sent_at', String(Date.now()));
    }
    setSearchParams({ step: nextStep, email: cleanEmail }, { replace: true });
  }

  function handleChangeEmail() {
    clearPendingState();
    setCode('');
    setPassword('');
    setConfirmPassword('');
    setErrors({});
    setMessage('');
    setInfoMessage('');
    setCooldown(0);
    setStep('email');
    setSearchParams({}, { replace: true });
  }

  // Step 1: Send verification code to Gmail before entering password
  async function handleSendCode(event) {
    event.preventDefault();
    setMessage('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setErrors({ email: 'Enter a valid email address.' });
      return;
    }
    setErrors({});

    setSubmitting(true);
    try {
      const data = await startRegistration(cleanEmail);
      setEmail(cleanEmail);
      savePendingStep('verify', cleanEmail, true);
      setCooldown(60);
      setStep('verify');
      setInfoMessage(
        data?.message || 'We sent a 6-digit verification code to your email. It expires in 10 minutes.'
      );
    } catch (error) {
      if (error.response?.status === 429 && error.response?.data?.message?.includes('60 seconds')) {
        setEmail(cleanEmail);
        savePendingStep('verify', cleanEmail, false);
        setCooldown(getInitialCooldown() || 60);
        setStep('verify');
        setMessage(error.response.data.message);
      } else {
        setMessage(error.response?.data?.message || 'Could not reach the server.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Step 2: Confirm 6-digit OTP code from Gmail
  async function handleVerifyCode(event) {
    event.preventDefault();
    setMessage('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^\d{6}$/.test(code)) {
      setErrors({ code: 'Enter the 6-digit verification code.' });
      return;
    }
    setErrors({});

    setSubmitting(true);
    try {
      const data = await confirmRegistrationEmail(cleanEmail, code);
      savePendingStep('complete', cleanEmail, false);
      setCode('');
      setStep('complete');
      setInfoMessage(
        data?.message || 'Email verified! Now enter your details and password to finish.'
      );
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not verify code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setMessage('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    setResending(true);
    try {
      const data = await resendRegistrationCode(cleanEmail);
      localStorage.setItem('campusnear_pending_sent_at', String(Date.now()));
      setCode('');
      setCooldown(60);
      setInfoMessage(
        data?.message || 'A new 6-digit verification code has been sent if eligible.'
      );
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not resend verification code.');
      if (error.response?.status === 429 && cooldown === 0) {
        setCooldown(getInitialCooldown() || 60);
      }
    } finally {
      setResending(false);
    }
  }

  // Step 3: Enter Name, Role, Phone & Password after email is verified
  async function handleCompleteRegistration(event) {
    event.preventDefault();
    setMessage('');
    setInfoMessage('');

    const newErrors = {};
    if (name.trim().length < 2) newErrors.name = 'Name must be at least 2 characters.';
    if (phone !== '' && !/^\d{10}$/.test(phone)) newErrors.phone = 'Phone must be exactly 10 digits.';
    if (password.length < 8) newErrors.password = 'Password must be at least 8 characters.';
    if (confirmPassword !== password) newErrors.confirmPassword = 'Passwords do not match.';

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const cleanEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      const createdUser = await register({ name, email: cleanEmail, phone, password, role });
      clearPendingState();
      navigate(HOME[createdUser.role] || '/', { replace: true });
    } catch (error) {
      if (error.response?.status === 403 && error.response?.data?.needsEmailFirst) {
        clearPendingState();
        setStep('email');
        setSearchParams({}, { replace: true });
      }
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

        {infoMessage && (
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
            {infoMessage}
          </div>
        )}

        {message && <div className="form-message">{message}</div>}

        {/* STEP 1: Verify Gmail first */}
        {step === 'email' && (
          <form onSubmit={handleSendCode} noValidate>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '14px', textAlign: 'center' }}>
              Step 1 of 3: Verify your email before setting a password.
            </p>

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

            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? 'Sending code...' : 'Send verification code'}
            </button>

            <button
              type="button"
              onClick={() => {
                const cleanEmail = email.trim().toLowerCase();
                if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
                  setErrors({ email: 'Enter your email address first.' });
                  return;
                }
                setErrors({});
                setMessage('');
                setEmail(cleanEmail);
                savePendingStep('verify', cleanEmail, false);
                setStep('verify');
              }}
              style={{
                width: '100%',
                marginTop: '10px',
                padding: '9px 16px',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--surface-soft)',
                color: 'var(--text)',
                fontSize: '0.86rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Already have a 6-digit code? Enter it
            </button>
          </form>
        )}

        {/* STEP 2: Enter 6-digit code */}
        {step === 'verify' && (
          <form onSubmit={handleVerifyCode} noValidate>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '12px', textAlign: 'center' }}>
              Step 2 of 3: Enter the code sent to <strong>{email}</strong>
            </p>

            <div className="form-group">
              <label htmlFor="reg-code">6-digit verification code</label>
              <input
                id="reg-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  letterSpacing: '0.28em',
                  textAlign: 'center',
                  fontWeight: 600,
                }}
              />
              {errors.code && <p className="form-error">{errors.code}</p>}
            </div>

            <button type="submit" className="auth-submit" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Verify email'}
            </button>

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

            <p className="auth-switch" style={{ marginTop: '12px' }}>
              <button
                type="button"
                onClick={handleChangeEmail}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  textDecoration: 'underline',
                }}
              >
                Use a different email
              </button>
            </p>
          </form>
        )}

        {/* STEP 3: Enter Name, Role & Password after Gmail is verified */}
        {step === 'complete' && (
          <form onSubmit={handleCompleteRegistration} noValidate>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '12px', textAlign: 'center' }}>
              Step 3 of 3: Verified <strong>{email}</strong>
            </p>

            <div className="form-group">
              <label>Account type</label>
              <div className="role-options">
                <label className="role-option">
                  <input type="radio" name="role" value="user" checked={role === 'user'} onChange={() => setRole('user')} />
                  User
                </label>
                <label className="role-option">
                  <input type="radio" name="role" value="owner" checked={role === 'owner'} onChange={() => setRole('owner')} />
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

            <p className="auth-switch" style={{ marginTop: '12px' }}>
              <button
                type="button"
                onClick={handleChangeEmail}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  textDecoration: 'underline',
                }}
              >
                Use a different email
              </button>
            </p>
          </form>
        )}

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login" onClick={clearPendingState}>
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Register;

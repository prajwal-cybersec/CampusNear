import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import SplashScreen from '../components/SplashScreen.jsx';
import Landing from './Landing.jsx';

/**
 * Detects whether the user is opening CampusNear from a mobile phone, tablet,
 * or an installed PWA. Also supports ?mobile=1 in URL for desktop testing.
 */
function checkMobileContext() {
  if (typeof window === 'undefined') return false;

  // 1. Standalone PWA installation check
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if (isStandalone) return true;

  // 2. URL testing override: ?mobile=1 or ?splash=1
  const params = new URLSearchParams(window.location.search);
  if (params.get('mobile') === '1' || params.get('splash') === '1') return true;

  // 3. Mobile user agent detection
  const isMobileUA =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
  if (isMobileUA) return true;

  // 4. Narrow phone / tablet viewport width
  return window.innerWidth <= 768;
}

const DASHBOARD_HOME = {
  user: '/user/dashboard',
  owner: '/owner/dashboard',
  admin: '/admin/dashboard',
};

function Home() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(checkMobileContext);

  useEffect(() => {
    function handleResize() {
      setIsMobile(checkMobileContext());
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Compute status text for splash animation
  const statusText = useMemo(() => {
    if (loading) return 'Checking credentials...';
    if (user) return `Welcome back, ${user.name}!`;
    const pendingEmail = localStorage.getItem('campusnear_pending_email');
    const pendingStep = localStorage.getItem('campusnear_pending_step');
    if (pendingEmail && pendingStep) return 'Resuming email verification...';
    const hasRegistered = localStorage.getItem('campusnear_registered') === 'true';
    if (hasRegistered) return 'Please log in to continue';
    return 'Welcome! Setting up registration...';
  }, [loading, user]);

  function handleSplashComplete() {
    // 1. If user is already authenticated -> respective dashboard
    if (user) {
      navigate(DASHBOARD_HOME[user.role] || '/user/dashboard', { replace: true });
      return;
    }

    // 2. Resume pending email verification if the phone reloaded or restarted while checking Gmail
    const pendingEmail = localStorage.getItem('campusnear_pending_email');
    const pendingStep = localStorage.getItem('campusnear_pending_step');
    const pendingMode = localStorage.getItem('campusnear_pending_mode');
    if (pendingEmail && pendingStep) {
      if (pendingMode === 'login') {
        navigate(`/verify-email?email=${encodeURIComponent(pendingEmail)}`, { replace: true });
        return;
      }
      if (pendingMode === 'register' && (pendingStep === 'verify' || pendingStep === 'complete')) {
        navigate(`/register?step=${pendingStep}&email=${encodeURIComponent(pendingEmail)}`, {
          replace: true,
        });
        return;
      }
    }

    // 3. If user previously registered on this device -> login
    const hasRegistered = localStorage.getItem('campusnear_registered') === 'true';
    if (hasRegistered) {
      navigate('/login', { replace: true });
      return;
    }

    // 4. Brand new user -> register
    navigate('/register', { replace: true });
  }

  // If opening on mobile / PWA -> Show splash animation and smart route
  if (isMobile) {
    return (
      <SplashScreen
        statusText={statusText}
        onComplete={handleSplashComplete}
      />
    );
  }

  // On standard desktop browser -> Render standard Landing Page
  return <Landing />;
}

export default Home;

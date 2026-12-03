import { useEffect, useState } from 'react';
import './SplashScreen.css';

/**
 * SplashScreen
 * Displays an animated brand pulse when opening on mobile/PWA,
 * then triggers onComplete callback to route to the appropriate screen.
 */
function SplashScreen({ statusText = 'Starting CampusNear...', onComplete }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    // Keep splash visible for 2.0s, then start smooth fade-out transition
    const fadeTimer = setTimeout(() => {
      setFading(true);
    }, 2000);

    const completeTimer = setTimeout(() => {
      if (onComplete) onComplete();
    }, 2350);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <div className={`splash-container ${fading ? 'splash-fade-out' : ''}`}>
      <div className="splash-content">
        {/* Animated pulsing logo with sonar rings */}
        <div className="splash-icon-wrapper">
          <div className="splash-sonar-ring ring-1"></div>
          <div className="splash-sonar-ring ring-2"></div>
          <div className="splash-logo-circle">
            <img src="/icon-192.png" alt="CampusNear" className="splash-app-icon" />
          </div>
        </div>

        <h1 className="splash-title">CampusNear</h1>
        <p className="splash-subtitle">Nearby Campus Businesses</p>

        <div className="splash-loader">
          <div className="splash-dot dot-1"></div>
          <div className="splash-dot dot-2"></div>
          <div className="splash-dot dot-3"></div>
        </div>

        <p className="splash-status">{statusText}</p>
      </div>
    </div>
  );
}

export default SplashScreen;

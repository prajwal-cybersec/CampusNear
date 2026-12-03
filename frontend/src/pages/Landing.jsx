import { Link } from 'react-router-dom';
import './Landing.css';

function Landing() {
  return (
    <div className="landing">
      {/* Header */}
      <header className="header">
        <a href="#home" className="logo">CampusNear</a>
        <nav className="nav-links">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="nav-buttons">
          <Link to="/login" className="btn btn-outline">Login</Link>
          <Link to="/register" className="btn btn-primary">Register</Link>
        </div>
      </header>

      {/* Hero */}
      <section id="home" className="hero">
        <h1>Discover Local Shops Around You</h1>
        <p>
          CampusNear connects people with registered local businesses and
          services. Create an account to search shops, view details, see them
          on a map and get directions.
        </p>
        <div className="hero-buttons">
          <Link to="/register" className="btn btn-primary btn-large">Get Started</Link>
          <Link to="/login" className="btn btn-outline btn-large">Login</Link>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="section">
        <h2>How It Works</h2>
        <div className="two-columns">
          <div className="card">
            <h3>For Users</h3>
            <ol>
              <li>Register a User account.</li>
              <li>Log in to the application.</li>
              <li>Search and filter approved shops.</li>
              <li>View details, map location and directions.</li>
            </ol>
          </div>
          <div className="card">
            <h3>For Shop Owners</h3>
            <ol>
              <li>Register a Shop Owner account.</li>
              <li>Submit your shop details and location.</li>
              <li>Wait for admin approval.</li>
              <li>Manage your listing once it is live.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* For shop owners */}
      <section className="section section-alt">
        <h2>Own a Shop?</h2>
        <p className="section-text">
          Put your business in front of people looking for it. Register, submit
          your shop for review, and track its approval status from your own
          dashboard.
        </p>
        <Link to="/register" className="btn btn-primary btn-large">Register Your Shop</Link>
      </section>

      {/* Features */}
      <section className="section">
        <h2>Platform Features</h2>
        <div className="features">
          <div className="card"><h3>Search</h3><p>Find shops by name quickly.</p></div>
          <div className="card"><h3>Categories</h3><p>Filter shops by the type of business.</p></div>
          <div className="card"><h3>Shop Profiles</h3><p>See description, contact, hours and address.</p></div>
          <div className="card"><h3>Maps</h3><p>View every shop on an interactive map.</p></div>
          <div className="card"><h3>Directions</h3><p>Open directions in your map app.</p></div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="section section-alt">
        <h2>About CampusNear</h2>
        <p className="section-text">
          CampusNear is a college-area business discovery platform, starting
          with DSCE students and local shop owners. Every listing is reviewed
          by an administrator, and there is no fixed distance limit, so all
          approved shops can be discovered.
        </p>
      </section>

      {/* Footer */}
      <footer id="contact" className="footer">
        <p>Contact: support@campusnear.example</p>
        <p>
          <a href="#home">Help</a> | <a href="#home">Privacy Policy</a> |{' '}
          <a href="#home">Terms</a>
        </p>
        <p>&copy; 2026 CampusNear</p>
      </footer>
    </div>
  );
}

export default Landing;
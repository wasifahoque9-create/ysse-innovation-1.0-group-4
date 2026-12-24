
import { useState } from 'react'
import { Link } from 'react-router-dom'

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="premium-navbar">
      <div className="navbar-container">

        {/* Brand */}
        <Link to="/" className="premium-brand" onClick={closeMenu}>
          <div className="premium-brand-icon">L</div>

          <div className="premium-brand-text">
            <span className="premium-brand-name">LearnX</span>
            <span className="premium-brand-subtitle">INTELLIGENCE</span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className={`premium-nav-links ${menuOpen ? 'menu-open' : ''}`}>
          <Link to="/#home" onClick={closeMenu}>Home</Link>
          <Link to="/#features" onClick={closeMenu}>Features</Link>
          <Link to="/#how-it-works" onClick={closeMenu}>How It Works</Link>

          <div className="mobile-nav-actions">
            <Link to="/login" className="mobile-login" onClick={closeMenu}>
              Log In
            </Link>

            <Link to="/register" className="mobile-get-started" onClick={closeMenu}>
              Get Started
              <span>↗</span>
            </Link>
          </div>
        </nav>

        {/* Desktop Actions */}
        <div className="premium-nav-actions">
          <Link to="/login" className="premium-login">
            Log In
          </Link>

          <Link to="/register" className="premium-get-started">
            Get Started
            <span>↗</span>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className={`premium-menu-toggle ${menuOpen ? 'active' : ''}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>

      </div>
    </header>
  )
}

export default Navbar

import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="premium-footer">
      <div className="footer-container">

        <div className="footer-main">

          <div className="footer-brand-column">
            <Link to="/" className="footer-premium-brand">
              <span className="footer-premium-logo">L</span>

              <span className="footer-premium-brand-text">
                <strong>LearnX</strong>
                <small>INTELLIGENCE</small>
              </span>
            </Link>

            <p className="footer-brand-description">
              A smarter way to understand your learning,
              discover knowledge gaps, and build your
              academic potential.
            </p>
          </div>

          <div className="footer-column">
            <h3>Explore</h3>
            <Link to="/">Home</Link>
            <Link to="/#features">Features</Link>
            <Link to="/#how-it-works">How It Works</Link>
          </div>

          <div className="footer-column footer-platform">
            <h3>Our Platform</h3>
            <p>Adaptive Learning</p>
            <p>Knowledge Gap Detection</p>
            <p>Academic Progress</p>
            <p>Personalized Resources</p>
          </div>

        </div>

        <div className="footer-bottom">
          <p>
            © {new Date().getFullYear()} LearnX Intelligence.
            All rights reserved.
          </p>

          <div className="footer-bottom-right">
            <span>Designed for better learning.</span>

            <span className="footer-status">
              <i />
              Learning never stops
            </span>
          </div>
        </div>

      </div>
    </footer>
  )
}

export default Footer
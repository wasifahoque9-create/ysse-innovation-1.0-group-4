
import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import loginIllustration from '../../assets/login-security-3d.png'
import { loginUser } from '../../utils/auth'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()

  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({
    email: location.state?.email || '',
    password: '',
    remember: true,
  })
  const [error, setError] = useState('')

  const update = (event) => {
    const { name, value, checked, type } = event.target

    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))

    setError('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    if (!form.email.trim() || !form.password) {
      setError('Please enter your email address and password.')
      return
    }

    try {
      const user = loginUser({
        email: form.email,
        password: form.password,
      })

      if (user.role === 'teacher') {
        navigate('/teacher/dashboard', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.')
    }
  }

  return (
    <main className="auth-page auth-login-page">
      <div className="auth-orb auth-orb-one" aria-hidden="true" />
      <div className="auth-orb auth-orb-two" aria-hidden="true" />

      <section className="auth-shell">
        <div className="auth-showcase">
          <div className="auth-showcase-content">
            <span className="auth-eyebrow">
              <i /> YOUR PERSONAL LEARNING SPACE
            </span>

            <h1>
              Make every
              <br />
              <em>learning moment</em>
              <br />
              count.
            </h1>

            <p>
              Understand your progress, close your knowledge gaps, and move
              forward with a learning path built around you.
            </p>

            <div className="auth-showcase-stats">
              <div>
                <strong>01</strong>
                <span>Understand</span>
              </div>
              <div>
                <strong>02</strong>
                <span>Improve</span>
              </div>
              <div>
                <strong>03</strong>
                <span>Achieve</span>
              </div>
            </div>
          </div>

          <div className="auth-illustration-wrap" aria-hidden="true">
            <div className="auth-illustration-glow" />
            <img
              className="auth-illustration auth-login-illustration"
              src={loginIllustration}
              alt=""
            />
            <span className="auth-illustration-spark spark-one" />
            <span className="auth-illustration-spark spark-two" />
          </div>

          <span className="auth-showcase-caption">LEARN · ADAPT · GROW</span>
        </div>

        <div className="auth-form-panel">
          <div className="auth-form-heading">
            <span className="auth-form-kicker">WELCOME BACK</span>
            <h2>Sign in to LearnX</h2>
            <p>Your next learning milestone is waiting.</p>
          </div>

          {location.state?.registered && (
            <p className="auth-message" role="status">
              Account created successfully! Please sign in.
            </p>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="login-email">Email address</label>

            <div className="auth-input-wrap">
              <span className="auth-input-icon" aria-hidden="true">✉</span>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={update}
                required
              />
            </div>

            <label htmlFor="login-password">Password</label>

            <div className="auth-input-wrap">
              <span className="auth-input-icon" aria-hidden="true">⌑</span>
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={form.password}
                onChange={update}
                required
              />

              <button
                className="auth-password-toggle"
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'HIDE' : 'SHOW'}
              </button>
            </div>

            <label className="auth-checkbox">
              <input
                type="checkbox"
                name="remember"
                checked={form.remember}
                onChange={update}
              />
              <span>Keep me signed in</span>
            </label>

            {error && (
              <p className="auth-message" role="alert">
                {error}
              </p>
            )}

            <button className="auth-submit" type="submit">
              Sign in <span>↗</span>
            </button>
          </form>

          <div className="auth-divider">
            <span>NEW TO LEARNX?</span>
          </div>

          <div className="auth-signup-card">
            <div className="auth-signup-copy">
              <strong>Your learning journey starts here.</strong>
              <p>
                Create your free learner account and discover a smarter way to
                learn.
              </p>
            </div>

            <Link className="auth-create-account" to="/register">
              Create account <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <p className="auth-legal">
            By continuing, you agree to use LearnX responsibly and respectfully.
          </p>
        </div>
      </section>
    </main>
  )
}

export default Login

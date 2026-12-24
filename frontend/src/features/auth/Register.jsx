
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import registerIllustration from '../../assets/register-learning-3d.png'
import { registerUser } from '../../utils/auth'

function Register() {
  const navigate = useNavigate()

  const [showPassword, setShowPassword] = useState(false)

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
  })

  const [error, setError] = useState('')

  const update = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))

    setError('')
  }

  const isPasswordValid =
    form.password.length >= 8 &&
    /[A-Z]/.test(form.password) &&
    /[a-z]/.test(form.password) &&
    /[^A-Za-z0-9]/.test(form.password)

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    if (!isPasswordValid) {
      setError('Please meet all password requirements.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    try {
      const newUser = registerUser({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
      })

      navigate('/login', {
        state: {
          registered: true,
          email: newUser.email,
          role: newUser.role,
        },
      })
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    }
  }

  return (
    <main className="auth-page auth-register-page">
      <div className="auth-orb auth-orb-one" aria-hidden="true" />
      <div className="auth-orb auth-orb-two" aria-hidden="true" />

      <section className="auth-shell auth-shell-register">
        {/* Left Showcase */}
        <div className="auth-showcase">
          <div className="auth-showcase-content">
            <span className="auth-eyebrow">
              <i /> YOUR NEXT CHAPTER STARTS HERE
            </span>

            <h1>
              Discover how
              <br />
              far you can
              <br />
              <em>go.</em>
            </h1>

            <p>
              Build your learning profile, discover what you know, and get a
              clearer direction for what to learn next.
            </p>

            <div className="auth-showcase-stats">
              <div>
                <strong>01</strong>
                <span>Assess</span>
              </div>

              <div>
                <strong>02</strong>
                <span>Discover</span>
              </div>

              <div>
                <strong>03</strong>
                <span>Grow</span>
              </div>
            </div>
          </div>

          <div className="auth-illustration-wrap" aria-hidden="true">
            <div className="auth-illustration-glow" />

            <img
              className="auth-illustration auth-register-illustration"
              src={registerIllustration}
              alt=""
            />

            <span className="auth-illustration-spark spark-one" />
            <span className="auth-illustration-spark spark-two" />
          </div>

          <span className="auth-showcase-caption">
            YOUR JOURNEY. YOUR PACE.
          </span>
        </div>

        {/* Registration Panel */}
        <div className="auth-form-panel">
          {/* Account Type Dropdown */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              marginBottom: '22px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '7px 10px 7px 12px',
                border: '1px solid #e5eeee',
                borderRadius: '10px',
                background: '#f5f8f8',
              }}
            >
              <span
                style={{
                  fontSize: '9px',
                  fontWeight: 800,
                  letterSpacing: '1px',
                  color: '#718487',
                  whiteSpace: 'nowrap',
                }}
              >
                ACCOUNT TYPE
              </span>

              <select
                id="register-role"
                name="role"
                value={form.role}
                onChange={update}
                aria-label="Choose account type"
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: '#07565b',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: '3px 2px',
                }}
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </div>
          </div>

          <div className="auth-form-heading">
            <span className="auth-form-kicker">
              CREATE YOUR ACCOUNT
            </span>

            <h2>Start with LearnX</h2>

            <p>
              A few details, then your learning journey begins.
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="register-name">Full name</label>

            <div className="auth-input-wrap">
              <span className="auth-input-icon" aria-hidden="true">◉</span>

              <input
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={form.name}
                onChange={update}
                required
              />
            </div>

            <label htmlFor="register-email">Email address</label>

            <div className="auth-input-wrap">
              <span className="auth-input-icon" aria-hidden="true">✉</span>

              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={update}
                required
              />
            </div>

            <label htmlFor="register-password">Password</label>

            <div className="auth-input-wrap">
              <span className="auth-input-icon" aria-hidden="true">⌑</span>

              <input
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a strong password"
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

            <p
              style={{
                margin: '-8px 0 12px 2px',
                fontSize: '10px',
                color: '#849394',
                lineHeight: 1.4,
              }}
            >
              Minimum 8 characters (uppercase, lowercase, and special character required).
            </p>

            <label htmlFor="register-confirm-password">
              Confirm password
            </label>

            <div className="auth-input-wrap">
              <span className="auth-input-icon" aria-hidden="true">⌑</span>

              <input
                id="register-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Enter your password again"
                value={form.confirmPassword}
                onChange={update}
                required
              />
            </div>

            {error && (
              <p className="auth-message" role="alert">
                {error}
              </p>
            )}

            <button className="auth-submit" type="submit">
              Create account <span>↗</span>
            </button>
          </form>

          <p className="auth-existing">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>

          <p className="auth-legal">
            Your learning profile helps LearnX personalize your study experience.
          </p>
        </div>
      </section>
    </main>
  )
}

export default Register

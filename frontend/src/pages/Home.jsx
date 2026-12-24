
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import learningObjects from '../assets/learnx-3d-objects.png'

const features = [
  {
    icon: '◎',
    title: 'Knowledge Gap Detection',
    description:
      'Identify concepts that need more attention through your assessment performance.',
  },
  {
    icon: '↗',
    title: 'Adaptive Assessment',
    description:
      'Answer questions selected around your learning progress and estimated mastery.',
  },
  {
    icon: '✦',
    title: 'Personalized Recommendations',
    description:
      'Discover useful learning resources based on your identified knowledge gaps.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Take an Assessment',
    description:
      'Answer diagnostic questions to establish your initial learning profile.',
  },
  {
    number: '02',
    title: 'Discover Your Gaps',
    description:
      'See which concepts need more attention based on available evidence.',
  },
  {
    number: '03',
    title: 'Learn Adaptively',
    description:
      'Get suitable questions and learning resources for your next step.',
  },
]

function handleTilt(event) {
  if (event.pointerType === 'touch') return

  const element = event.currentTarget
  const bounds = element.getBoundingClientRect()
  const x = (event.clientX - bounds.left) / bounds.width
  const y = (event.clientY - bounds.top) / bounds.height

  element.style.setProperty('--tilt-x', `${(0.5 - y) * 6}deg`)
  element.style.setProperty('--tilt-y', `${(x - 0.5) * 6}deg`)
  element.style.setProperty('--pointer-x', `${x * 100}%`)
  element.style.setProperty('--pointer-y', `${y * 100}%`)
}

function resetTilt(event) {
  const element = event.currentTarget
  element.style.setProperty('--tilt-x', '0deg')
  element.style.setProperty('--tilt-y', '0deg')
  element.style.setProperty('--pointer-x', '50%')
  element.style.setProperty('--pointer-y', '50%')
}

function Home() {
  const pageRef = useRef(null)

  useEffect(() => {
    const page = pageRef.current
    if (!page) return undefined

    const revealItems = page.querySelectorAll('[data-reveal]')
    revealItems.forEach((item) => item.classList.add('reveal-ready'))

    if (!('IntersectionObserver' in window)) {
      revealItems.forEach((item) => item.classList.add('is-visible'))
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' },
    )

    revealItems.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  return (
    <div
      className="home-page home-page-refresh"
      ref={pageRef}
      style={{ '--home-art-background': `url("${learningObjects}")` }}
    >
      <div className="home-background-art" aria-hidden="true" />
      <div className="home-background-glow home-background-glow-one" aria-hidden="true" />
      <div className="home-background-glow home-background-glow-two" aria-hidden="true" />

      <section className="hero-section hero-section-refresh" id="home">
        <div className="hero-content" data-reveal>
          <span className="hero-badge">
            <span className="hero-badge-dot" />
            Personalized Adaptive Learning
          </span>

          <h1>
            Learn Smarter.
            <br />
            <span>Achieve More.</span>
          </h1>

          <p>
            Discover your knowledge gaps, strengthen your understanding,
            and follow a learning journey shaped around your academic needs.
          </p>

          <div className="hero-actions">
            <Link to="/register" className="btn-primary">
              Get Started <span className="button-arrow">↗</span>
            </Link>
            <Link to="/login" className="btn-secondary">
              Sign In
            </Link>
          </div>

          <div className="hero-note">
            <span>Adaptive Learning</span><i />
            <span>Knowledge Insights</span><i />
            <span>Progress Tracking</span>
          </div>
        </div>

        <div className="hero-visual hero-visual-refresh" data-reveal>
          <div className="hero-art-glow" aria-hidden="true" />

          <img
            className="hero-learning-art"
            src={learningObjects}
            alt="Glossy 3D books, notebook, pencil and graduation cap representing learning"
          />

          <span className="hero-orbit orbit-one" aria-hidden="true" />
          <span className="hero-orbit orbit-two" aria-hidden="true" />
        </div>
      </section>

      <section className="features-section features-section-refresh" id="features">
        <div className="section-heading" data-reveal>
          <span>OUR FEATURES</span>
          <h2>A smarter way to learn</h2>
          <p>
            Understand your learning needs and make every study session more meaningful.
          </p>
        </div>

        <div className="feature-grid">
          {features.map((feature, index) => (
            <article
              className="feature-card feature-card-refresh"
              key={feature.title}
              data-reveal
              style={{ '--reveal-delay': `${index * 90}ms` }}
              onPointerMove={handleTilt}
              onPointerLeave={resetTilt}
            >
              <span className="feature-card-shine" aria-hidden="true" />
              <div className="feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="feature-card-mark" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      </section>

      <section className="how-section how-section-refresh" id="how-it-works">
        <div className="section-heading" data-reveal>
          <span>HOW IT WORKS</span>
          <h2>Your learning journey, simplified</h2>
          <p>
            A clear cycle that helps you understand, practice, and improve.
          </p>
        </div>

        <div className="steps-grid">
          {steps.map((step, index) => (
            <article
              className="step-card step-card-refresh"
              key={step.number}
              data-reveal
              style={{ '--reveal-delay': `${index * 90}ms` }}
            >
              <span className="step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <span className="step-decoration" aria-hidden="true" />
            </article>
          ))}
        </div>
      </section>

      <section className="home-cta home-cta-refresh" data-reveal>
        <div className="cta-decoration cta-decoration-one" />
        <div className="cta-decoration cta-decoration-two" />

        <span className="cta-eyebrow">
          YOUR NEXT CHAPTER STARTS HERE
        </span>

        <h2>Ready to improve your learning?</h2>
        <p>Start your personalized learning journey with LearnX.</p>

        <Link to="/register" className="btn-primary">
          Create Your Account <span className="button-arrow">↗</span>
        </Link>
      </section>
    </div>
  )
}

export default Home

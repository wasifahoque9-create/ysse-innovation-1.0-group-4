
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutUser } from '../utils/auth'
import './Dashboard.css'

const STORAGE_KEY = 'learnx_student_workspace_v1'

const initialState = {
  attempts: [],
  completedLessons: [],
}

const questions = [
  {
    id: 1,
    concept: 'Linear Equations',
    prompt: 'Solve the equation: 2x + 4 = 12',
    options: ['2', '4', '6', '8'],
    answer: 1,
    explanation: 'Subtract 4 from both sides: 2x = 8. Divide by 2, so x = 4.',
    difficulty: 'Easy',
  },
  {
    id: 2,
    concept: 'Algebraic Expressions',
    prompt: 'Simplify: 3a + 2a − 4',
    options: ['5a − 4', '5a + 4', 'a − 4', '6a − 4'],
    answer: 0,
    explanation: 'Combine like terms: 3a + 2a = 5a. The expression becomes 5a − 4.',
    difficulty: 'Easy',
  },
  {
    id: 3,
    concept: 'Basic Arithmetic',
    prompt: 'What is 15% of 200?',
    options: ['15', '20', '30', '35'],
    answer: 2,
    explanation: '15% of 200 = 0.15 × 200 = 30.',
    difficulty: 'Easy',
  },
  {
    id: 4,
    concept: 'Number Systems',
    prompt: 'Which of these is an irrational number?',
    options: ['0.5', '√2', '3/4', '0.25'],
    answer: 1,
    explanation: '√2 cannot be expressed as a ratio of two integers, so it is irrational.',
    difficulty: 'Medium',
  },
  {
    id: 5,
    concept: 'Linear Equations',
    prompt: 'If 3x = 21, what is the value of x?',
    options: ['6', '7', '8', '9'],
    answer: 1,
    explanation: 'Divide both sides by 3. Therefore x = 7.',
    difficulty: 'Easy',
  },
]

const courses = [
  {
    id: 'math-foundations',
    title: 'Mathematics Foundations',
    category: 'MATHEMATICS',
    level: 'Beginner',
    progress: 42,
    lessons: 12,
    description: 'Build a strong foundation in arithmetic, algebra and mathematical reasoning.',
    color: 'mint',
  },
  {
    id: 'algebra',
    title: 'Introduction to Algebra',
    category: 'MATHEMATICS',
    level: 'Beginner',
    progress: 25,
    lessons: 8,
    description: 'Understand variables, expressions, equations and how to solve them.',
    color: 'peach',
  },
  {
    id: 'number-theory',
    title: 'Number Systems',
    category: 'MATHEMATICS',
    level: 'Intermediate',
    progress: 10,
    lessons: 6,
    description: 'Explore integers, rational numbers, irrational numbers and their properties.',
    color: 'lavender',
  },
]

const resources = [
  {
    id: 'linear-video',
    type: 'VIDEO LESSON',
    title: 'Understanding Linear Equations',
    concept: 'Linear Equations',
    duration: '12 min',
    description: 'Learn how to solve one-variable equations with guided examples.',
    icon: '▶',
    color: 'mint',
  },
  {
    id: 'algebra-practice',
    type: 'PRACTICE',
    title: 'Algebraic Expressions Practice',
    concept: 'Algebraic Expressions',
    duration: '10 min',
    description: 'Build confidence by simplifying expressions and combining like terms.',
    icon: '✦',
    color: 'peach',
  },
  {
    id: 'arithmetic-review',
    type: 'QUICK REVIEW',
    title: 'Everyday Arithmetic',
    concept: 'Basic Arithmetic',
    duration: '8 min',
    description: 'Review percentages, fractions and everyday calculations.',
    icon: '＋',
    color: 'lavender',
  },
]

const navItems = [
  { id: 'Overview', icon: '⌂' },
  { id: 'My Learning', icon: '▤' },
  { id: 'Assessments', icon: '◎' },
  { id: 'My Progress', icon: '↗' },
  { id: 'Recommendations', icon: '✦' },
]

function readWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    return saved && Array.isArray(saved.attempts) ? saved : initialState
  } catch {
    return initialState
  }
}

function Dashboard() {
  const navigate = useNavigate()
  const user = getCurrentUser()

  const [workspace, setWorkspace] = useState(readWorkspace)
  const [activePage, setActivePage] = useState('Overview')
  const [showProfile, setShowProfile] = useState(false)
  const [assessmentStarted, setAssessmentStarted] = useState(false)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace))
  }, [workspace])

  const concepts = useMemo(() => {
    const names = [
      'Linear Equations',
      'Algebraic Expressions',
      'Basic Arithmetic',
      'Number Systems',
    ]

    return names.map((name) => {
      const records = workspace.attempts
        .flatMap((attempt) => attempt.details || [])
        .filter((item) => item.concept === name)

      const correct = records.filter((item) => item.correct).length
      const total = records.length
      const accuracy = total ? Math.round((correct / total) * 100) : null

      let status = 'Not assessed'
      let tone = 'neutral'

      if (total > 0 && total < 3) {
        status = 'Insufficient evidence'
        tone = 'orange'
      } else if (total >= 3 && accuracy < 60) {
        status = 'Practice recommended'
        tone = 'orange'
      } else if (total >= 3) {
        status = 'Evidence available'
        tone = 'green'
      }

      return { name, total, correct, accuracy, status, tone }
    })
  }, [workspace])

  const totalQuestions = workspace.attempts.reduce(
    (sum, item) => sum + item.total,
    0,
  )

  const totalCorrect = workspace.attempts.reduce(
    (sum, item) => sum + item.score,
    0,
  )

  const overallAccuracy = totalQuestions
    ? Math.round((totalCorrect / totalQuestions) * 100)
    : 0

  const assessedCount = concepts.filter((item) => item.total > 0).length

  const recentActivities = [...workspace.attempts]
    .reverse()
    .slice(0, 5)

  const goTo = (page) => {
    setActivePage(page)
    setAssessmentStarted(false)
    setResult(null)
    setSelectedCourse(null)
    setShowProfile(false)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startAssessment = () => {
    setAnswers({})
    setResult(null)
    setAssessmentStarted(true)
    setActivePage('Assessments')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submitAssessment = () => {
    const details = questions.map((question) => ({
      questionId: question.id,
      concept: question.concept,
      selected: Number(answers[question.id]),
      correct: Number(answers[question.id]) === question.answer,
    }))

    const score = details.filter((item) => item.correct).length

    const attempt = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
      score,
      total: questions.length,
      details,
    }

    setWorkspace((current) => ({
      ...current,
      attempts: [...current.attempts, attempt],
    }))

    setResult(attempt)
    setAssessmentStarted(false)
  }

  const openResource = (resource) => {
    setNotice(
      `${resource.title} selected. Lesson content can be connected to the course module.`,
    )

    setActivePage('My Learning')
    setSelectedCourse(courses[0])

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const completeLesson = (courseId) => {
    setWorkspace((current) => ({
      ...current,
      completedLessons: current.completedLessons.includes(courseId)
        ? current.completedLessons
        : [...current.completedLessons, courseId],
    }))

    setNotice('Lesson marked as completed in this demo workspace.')
  }

  const signOut = () => {
    logoutUser()
    navigate('/login')
  }

  const pageTitle =
    activePage === 'Overview' ? 'My Learning Dashboard' : activePage

  return (
    <div className="lx-dashboard">
      <aside className="lx-sidebar">
        <Link to="/" className="lx-brand">
          <span className="lx-brand-mark">L</span>
          <span>
            <strong>LearnX</strong>
            <small>INTELLIGENCE</small>
          </span>
        </Link>

        {/* Back to Home - moved directly below the brand */}
        <Link to="/" className="lx-back-home">
          <span>←</span>
          <span>Back to Home</span>
        </Link>

        <div className="lx-sidebar-label">WORKSPACE</div>

        <nav
          className="lx-navigation"
          aria-label="Student workspace navigation"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`lx-nav-item ${
                activePage === item.id ? 'active' : ''
              }`}
              onClick={() => goTo(item.id)}
            >
              <span className="lx-nav-icon">{item.icon}</span>
              {item.id}

              {item.id === 'Recommendations' && (
                <span className="lx-nav-dot" />
              )}
            </button>
          ))}
        </nav>

        <div className="lx-sidebar-bottom">
          <div className="lx-help-card">
            <span className="lx-help-icon">✦</span>
            <strong>Keep growing!</strong>
            <p>Small steps every day lead to big progress.</p>
          </div>

          <button
            className={`lx-nav-item ${
              activePage === 'Settings' ? 'active' : ''
            }`}
            onClick={() => goTo('Settings')}
          >
            <span className="lx-nav-icon">⚙</span>
            Settings
          </button>
        </div>
      </aside>

      <main className="lx-main">
        <header className="lx-topbar">
          <div>
            <span className="lx-topbar-context">STUDENT WORKSPACE</span>
            <p>{pageTitle}</p>
          </div>

          <div className="lx-topbar-actions">
            <button
              className="lx-icon-button"
              aria-label="Notifications"
              onClick={() =>
                setNotice('You are all caught up. No new notifications.')
              }
            >
              ♧
            </button>

            <button
              className="lx-profile"
              onClick={() => setShowProfile((value) => !value)}
            >
              <span className="lx-avatar">
                {(user?.name || 'Student').charAt(0).toUpperCase()}
              </span>

              <span className="lx-profile-info">
                <strong>{user?.name || 'Student'}</strong>
                <small>{user?.email || 'Demo learner account'}</small>
              </span>

              <span>⌄</span>
            </button>

            {showProfile && (
              <div className="lx-profile-menu">
                <strong>{user?.name || 'Demo Student'}</strong>
                <small>{user?.email || 'Demo workspace'}</small>

                <button onClick={() => goTo('Settings')}>
                  Account settings
                </button>

                <button onClick={signOut}>Sign out</button>
              </div>
            )}
          </div>
        </header>

        <div className="lx-content">
          {notice && (
            <div className="lx-notice" role="status">
              {notice}
              <button
                onClick={() => setNotice('')}
                aria-label="Dismiss"
              >
                ×
              </button>
            </div>
          )}

          {activePage === 'Overview' && (
            <>
              <section className="lx-welcome">
                <div>
                  <span className="lx-eyebrow">
                    YOUR PERSONAL LEARNING SPACE
                  </span>

                  <h1>
                    Learn smarter.
                    <br />
                    <em>Grow stronger.</em>
                  </h1>

                  <p>
                    Understand your learning, discover concept gaps and find
                    your next best step.
                  </p>
                </div>

                <div className="lx-welcome-art" aria-hidden="true">
                  <div className="lx-art-circle circle-one" />
                  <div className="lx-art-circle circle-two" />

                  <div className="lx-art-card">
                    <span>✦</span>
                    <strong>Learn</strong>
                    <small>Adapt · Grow</small>
                  </div>
                </div>
              </section>

              <section className="lx-section-heading">
                <div>
                  <span className="lx-eyebrow">YOUR OVERVIEW</span>
                  <h2>Learning at a glance</h2>
                </div>

                <span className="lx-sample-label">
                  LOCAL DEMO WORKSPACE
                </span>
              </section>

              <section className="lx-stat-grid">
                <Stat
                  icon="◉"
                  tone="mint"
                  label="Overall accuracy"
                  value={`${overallAccuracy}%`}
                  note={
                    totalQuestions
                      ? `${totalCorrect} correct answers`
                      : 'Complete an assessment to begin'
                  }
                />

                <Stat
                  icon="▤"
                  tone="peach"
                  label="Questions answered"
                  value={String(totalQuestions).padStart(2, '0')}
                  note="Saved in this browser"
                />

                <Stat
                  icon="✦"
                  tone="lavender"
                  label="Concepts with evidence"
                  value={`${assessedCount}/04`}
                  note="Evidence records available"
                />

                <Stat
                  icon="✓"
                  tone="yellow"
                  label="Assessments completed"
                  value={String(workspace.attempts.length).padStart(2, '0')}
                  note="Your assessment history"
                />
              </section>

              <section className="lx-main-grid">
                <article className="lx-panel lx-mastery-panel">
                  <div className="lx-panel-heading">
                    <div>
                      <span className="lx-eyebrow">LEARNING EVIDENCE</span>
                      <h2>Concept performance</h2>
                      <p>Accuracy is shown only when responses exist.</p>
                    </div>

                    <span className="lx-mini-badge">DEMO ENGINE</span>
                  </div>

                  <div className="lx-mastery-list">
                    {concepts.map((item) => (
                      <div className="lx-mastery-item" key={item.name}>
                        <div className="lx-mastery-info">
                          <strong>{item.name}</strong>

                          <span className={`lx-status ${item.tone}`}>
                            {item.status}
                          </span>
                        </div>

                        <div className="lx-mastery-bar-row">
                          <div className="lx-progress-track">
                            <div
                              className={item.tone}
                              style={{
                                width: `${item.accuracy ?? 0}%`,
                              }}
                            />
                          </div>

                          <strong>
                            {item.accuracy === null
                              ? '—'
                              : `${item.accuracy}%`}
                          </strong>
                        </div>

                        <div className="lx-evidence-count">
                          {item.total} response
                          {item.total === 1 ? '' : 's'} recorded
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="lx-evidence-note">
                    ⓘ This is practice accuracy from locally stored demo
                    assessments, not BKT mastery. A live BKT estimate requires
                    the backend intelligence service.
                  </div>
                </article>

                <article className="lx-panel lx-gap-panel">
                  <div className="lx-panel-heading">
                    <div>
                      <span className="lx-eyebrow">EVIDENCE ANALYSIS</span>
                      <h2>Knowledge gap signals</h2>
                      <p>Concepts that may need attention.</p>
                    </div>

                    <span className="lx-focus-icon">✦</span>
                  </div>

                  {concepts
                    .filter(
                      (item) =>
                        item.total === 0 ||
                        (item.total >= 3 && item.accuracy < 60),
                    )
                    .slice(0, 3)
                    .map((item, index) => (
                      <div className="lx-gap-highlight" key={item.name}>
                        <span className="lx-gap-number">
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        <div>
                          <strong>{item.name}</strong>
                          <p>
                            {item.total === 0
                              ? 'Not assessed · Evidence needed'
                              : 'Practice recommended · Review this concept'}
                          </p>
                        </div>
                      </div>
                    ))}

                  {!concepts.some(
                    (item) =>
                      item.total === 0 ||
                      (item.total >= 3 && item.accuracy < 60),
                  ) && (
                    <div className="lx-empty-state">
                      <span>✦</span>
                      <strong>No priority signals yet</strong>
                      <p>
                        Complete more questions to build a reliable learning
                        picture.
                      </p>
                    </div>
                  )}

                  <div className="lx-gap-footer">
                    A concept is not labelled weak based on limited evidence.
                    More responses are needed before identifying a reliable
                    learning gap.
                  </div>
                </article>
              </section>

              <section className="lx-next-step">
                <div className="lx-next-copy">
                  <span className="lx-eyebrow">YOUR ADAPTIVE NEXT STEP</span>

                  <h2>Let's understand what you know.</h2>

                  <p>
                    Take a short diagnostic assessment. Your answers will be
                    saved and used to update your learning progress.
                  </p>

                  <button
                    className="lx-primary-button"
                    onClick={startAssessment}
                  >
                    Start diagnostic <span>→</span>
                  </button>

                  <small>
                    Five-question demo assessment · Results saved locally
                  </small>
                </div>

                <div className="lx-question-preview">
                  <div className="lx-question-top">
                    <span>ASSESSMENT PREVIEW</span>
                    <span className="lx-question-level">EASY</span>
                  </div>

                  <div className="lx-question-number">QUESTION 01</div>

                  <h3>{questions[0].prompt}</h3>

                  <div className="lx-equation">2x + 4 = 12</div>

                  <div className="lx-answer-options">
                    <span>A. 2</span>
                    <span>B. 4</span>
                    <span>C. 6</span>
                    <span>D. 8</span>
                  </div>

                  <div className="lx-question-footer">
                    <span>Concept · Linear Equations</span>
                    <span>Preview</span>
                  </div>
                </div>
              </section>

              <SectionHeading
                eyebrow="PERSONALISED LEARNING"
                title="Recommended resources"
                subtitle="Suggested materials for your Mathematics pilot unit."
                action="Explore all"
                onAction={() => goTo('Recommendations')}
              />

              <ResourceGrid
                resources={resources.slice(0, 2)}
                onOpen={openResource}
              />

              <ActivityPanel activities={recentActivities} />
            </>
          )}

          {activePage === 'My Learning' && (
            <PageIntro
              eyebrow="YOUR LEARNING SPACE"
              title="My Learning"
              subtitle="Continue your courses and keep building your knowledge."
            >
              {selectedCourse ? (
                <CourseDetail
                  course={selectedCourse}
                  completed={workspace.completedLessons.includes(
                    selectedCourse.id,
                  )}
                  onBack={() => setSelectedCourse(null)}
                  onComplete={() => completeLesson(selectedCourse.id)}
                />
              ) : (
                <div className="lx-course-grid">
                  {courses.map((course) => (
                    <article className="lx-course-card" key={course.id}>
                      <div className={`lx-course-art ${course.color}`}>
                        <span>✦</span>
                        <small>{course.category}</small>
                      </div>

                      <div className="lx-course-body">
                        <div className="lx-course-meta">
                          <span>{course.level}</span>
                          <span>{course.lessons} lessons</span>
                        </div>

                        <h3>{course.title}</h3>
                        <p>{course.description}</p>

                        <div className="lx-course-progress">
                          <div className="lx-progress-track">
                            <div
                              style={{
                                width: `${
                                  workspace.completedLessons.includes(
                                    course.id,
                                  )
                                    ? 100
                                    : course.progress
                                }%`,
                              }}
                            />
                          </div>

                          <strong>
                            {workspace.completedLessons.includes(course.id)
                              ? 100
                              : course.progress}
                            %
                          </strong>
                        </div>

                        <button
                          className="lx-card-action"
                          onClick={() => setSelectedCourse(course)}
                        >
                          View course <span>→</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </PageIntro>
          )}

          {activePage === 'Assessments' && (
            <PageIntro
              eyebrow="MEASURE YOUR UNDERSTANDING"
              title="Assessments"
              subtitle="Answer concept-based questions and review your results."
            >
              {assessmentStarted ? (
                <div className="lx-assessment-shell">
                  <div className="lx-assessment-heading">
                    <div>
                      <span className="lx-eyebrow">
                        MATHEMATICS · DIAGNOSTIC
                      </span>
                      <h2>Knowledge check</h2>
                      <p>Choose one answer for each question.</p>
                    </div>

                    <span className="lx-mini-badge">
                      {Object.keys(answers).length}/{questions.length}
                    </span>
                  </div>

                  <div className="lx-assessment-progress">
                    <div
                      style={{
                        width: `${
                          (Object.keys(answers).length / questions.length) *
                          100
                        }%`,
                      }}
                    />
                  </div>

                  {questions.map((question, index) => (
                    <section
                      className="lx-question-card"
                      key={question.id}
                    >
                      <div className="lx-question-card-top">
                        <span>
                          QUESTION {String(index + 1).padStart(2, '0')}
                        </span>
                        <span>
                          {question.concept} · {question.difficulty}
                        </span>
                      </div>

                      <h3>{question.prompt}</h3>

                      <div className="lx-option-grid">
                        {question.options.map((option, optionIndex) => (
                          <button
                            key={option}
                            className={`lx-option ${
                              answers[question.id] === String(optionIndex)
                                ? 'selected'
                                : ''
                            }`}
                            onClick={() =>
                              setAnswers((current) => ({
                                ...current,
                                [question.id]: String(optionIndex),
                              }))
                            }
                          >
                            <span>
                              {String.fromCharCode(65 + optionIndex)}
                            </span>
                            {option}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}

                  <div className="lx-assessment-actions">
                    <button
                      className="lx-secondary-button"
                      onClick={() => goTo('Overview')}
                    >
                      Save & exit
                    </button>

                    <button
                      className="lx-primary-button"
                      disabled={
                        Object.keys(answers).length !== questions.length
                      }
                      onClick={submitAssessment}
                    >
                      Submit assessment <span>→</span>
                    </button>
                  </div>
                </div>
              ) : result ? (
                <div className="lx-result-card">
                  <div className="lx-result-icon">✓</div>

                  <span className="lx-eyebrow">ASSESSMENT COMPLETED</span>

                  <h2>
                    {result.score} / {result.total}
                  </h2>

                  <p>
                    You answered {result.score} out of {result.total} questions
                    correctly (
                    {Math.round((result.score / result.total) * 100)}%).
                  </p>

                  <div className="lx-result-review">
                    {result.details.map((detail) => {
                      const question = questions.find(
                        (item) => item.id === detail.questionId,
                      )

                      return (
                        <div key={detail.questionId}>
                          <span
                            className={
                              detail.correct ? 'correct' : 'incorrect'
                            }
                          >
                            {detail.correct ? '✓' : '×'}
                          </span>

                          <div>
                            <strong>{question.concept}</strong>
                            <p>{question.explanation}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="lx-assessment-actions">
                    <button
                      className="lx-secondary-button"
                      onClick={() => goTo('My Progress')}
                    >
                      View my progress
                    </button>

                    <button
                      className="lx-primary-button"
                      onClick={startAssessment}
                    >
                      Try again <span>→</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="lx-assessment-hero">
                    <div>
                      <span className="lx-eyebrow">READY WHEN YOU ARE</span>

                      <h2>Discover what you know.</h2>

                      <p>
                        Take a short Mathematics diagnostic to record your
                        answers and see concept-level practice accuracy.
                      </p>

                      <button
                        className="lx-primary-button"
                        onClick={startAssessment}
                      >
                        Start diagnostic <span>→</span>
                      </button>
                    </div>

                    <div className="lx-assessment-hero-mark">
                      ◎
                      <small>5 QUESTIONS</small>
                    </div>
                  </div>

                  <div className="lx-panel lx-history-panel">
                    <div className="lx-panel-heading">
                      <div>
                        <span className="lx-eyebrow">YOUR RECORDS</span>
                        <h2>Assessment history</h2>
                      </div>
                    </div>

                    <ActivityPanel
                      activities={recentActivities}
                      emptyText="No assessments yet. Complete your first diagnostic to see your history."
                    />
                  </div>
                </>
              )}
            </PageIntro>
          )}

          {activePage === 'My Progress' && (
            <PageIntro
              eyebrow="YOUR LEARNING ANALYTICS"
              title="My Progress"
              subtitle="Track your recorded performance across concepts and assessments."
            >
              <div className="lx-stat-grid">
                <Stat
                  icon="◎"
                  tone="mint"
                  label="Overall accuracy"
                  value={`${overallAccuracy}%`}
                  note="Across all saved answers"
                />

                <Stat
                  icon="▤"
                  tone="peach"
                  label="Questions answered"
                  value={totalQuestions}
                  note="Recorded attempts"
                />

                <Stat
                  icon="✦"
                  tone="lavender"
                  label="Concepts with evidence"
                  value={`${assessedCount}/4`}
                  note="At least one response"
                />

                <Stat
                  icon="✓"
                  tone="yellow"
                  label="Assessments"
                  value={workspace.attempts.length}
                  note="Completed sessions"
                />
              </div>

              <article className="lx-panel lx-progress-detail">
                <div className="lx-panel-heading">
                  <div>
                    <span className="lx-eyebrow">CONCEPT BREAKDOWN</span>
                    <h2>Practice accuracy by concept</h2>
                    <p>Accuracy is not the same as BKT knowledge mastery.</p>
                  </div>
                </div>

                {concepts.map((item) => (
                  <div className="lx-progress-concept" key={item.name}>
                    <div className="lx-mastery-info">
                      <strong>{item.name}</strong>
                      <span className={`lx-status ${item.tone}`}>
                        {item.status}
                      </span>
                    </div>

                    <div className="lx-mastery-bar-row">
                      <div className="lx-progress-track">
                        <div
                          className={item.tone}
                          style={{
                            width: `${item.accuracy ?? 0}%`,
                          }}
                        />
                      </div>

                      <strong>
                        {item.accuracy === null
                          ? '—'
                          : `${item.accuracy}%`}
                      </strong>
                    </div>

                    <small>
                      {item.correct} correct of {item.total} responses
                    </small>
                  </div>
                ))}
              </article>

              <ActivityPanel
                activities={recentActivities}
                emptyText="Your assessment history will appear here after your first attempt."
              />
            </PageIntro>
          )}

          {activePage === 'Recommendations' && (
            <PageIntro
              eyebrow="YOUR NEXT BEST STEP"
              title="Recommended for you"
              subtitle="Learning resources mapped to concepts in your pilot course."
            >
              <div className="lx-recommend-explainer">
                <span>✦</span>

                <div>
                  <strong>How recommendations work</strong>
                  <p>
                    In this demo, resources are mapped to concepts manually.
                    Live personalized recommendations will use validated
                    mastery and knowledge-gap signals from the backend.
                  </p>
                </div>
              </div>

              <ResourceGrid
                resources={resources}
                onOpen={openResource}
              />
            </PageIntro>
          )}

          {activePage === 'Settings' && (
            <PageIntro
              eyebrow="YOUR ACCOUNT"
              title="Settings"
              subtitle="Manage your local student workspace."
            >
              <div className="lx-panel lx-settings-panel">
                <span className="lx-eyebrow">PROFILE INFORMATION</span>

                <h2>{user?.name || 'Demo Student'}</h2>

                <p>
                  {user?.email || 'No registered email in this browser session.'}
                </p>

                <div className="lx-settings-row">
                  <div>
                    <strong>Workspace data</strong>
                    <small>
                      Assessment attempts and completed lessons are stored in
                      this browser.
                    </small>
                  </div>

                  <button
                    className="lx-secondary-button"
                    onClick={() => {
                      if (
                        window.confirm(
                          'Clear all locally saved LearnX demo progress?',
                        )
                      ) {
                        setWorkspace(initialState)
                        setResult(null)
                        setNotice('Local demo progress cleared.')
                      }
                    }}
                  >
                    Reset demo progress
                  </button>
                </div>

                <div className="lx-settings-row">
                  <div>
                    <strong>Session</strong>
                    <small>Sign out of your current local session.</small>
                  </div>

                  <button
                    className="lx-secondary-button"
                    onClick={signOut}
                  >
                    Sign out
                  </button>
                </div>
              </div>
            </PageIntro>
          )}

          <footer className="lx-dashboard-footer">
            <span>© 2026 LearnX Intelligence</span>
            <span>Learn · Adapt · Grow</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

function Stat({ icon, tone, label, value, note }) {
  return (
    <article className="lx-stat-card">
      <div className="lx-stat-top">
        <span className={`lx-stat-icon ${tone}`}>{icon}</span>
        <span className="lx-stat-caption">{label}</span>
      </div>

      <strong className="lx-stat-value">{value}</strong>

      <div className="lx-stat-foot">
        <span>{note}</span>
      </div>
    </article>
  )
}

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
  onAction,
}) {
  return (
    <section className="lx-section-heading lx-recommend-heading">
      <div>
        <span className="lx-eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>

      {action && (
        <button className="lx-text-button" onClick={onAction}>
          {action} <span>→</span>
        </button>
      )}
    </section>
  )
}

function PageIntro({ eyebrow, title, subtitle, children }) {
  return (
    <>
      <section className="lx-page-intro">
        <span className="lx-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </section>

      {children}
    </>
  )
}

function ResourceGrid({ resources: items, onOpen }) {
  return (
    <section className="lx-recommend-grid">
      {items.map((item) => (
        <article className="lx-recommend-card" key={item.id}>
          <div className={`lx-recommend-visual ${item.color}`}>
            <span className="lx-recommend-symbol">{item.icon}</span>
            <span className="lx-recommend-orbit orbit-a" />
            <span className="lx-recommend-orbit orbit-b" />
            <span className="lx-recommend-tag">{item.type}</span>
          </div>

          <div className="lx-recommend-body">
            <span className="lx-eyebrow">{item.concept}</span>
            <h3>{item.title}</h3>
            <p>{item.description}</p>

            <div className="lx-recommend-footer">
              <span>◷ {item.duration}</span>

              <button onClick={() => onOpen(item)}>
                Explore <span>→</span>
              </button>
            </div>
          </div>
        </article>
      ))}
    </section>
  )
}

function ActivityPanel({
  activities,
  emptyText = 'No recent learning activity yet.',
}) {
  return (
    <section className="lx-panel lx-activity-panel">
      <div className="lx-panel-heading">
        <div>
          <span className="lx-eyebrow">YOUR JOURNEY</span>
          <h2>Recent learning activity</h2>
        </div>
      </div>

      {activities.length ? (
        <div className="lx-activity-list">
          {activities.map((activity) => (
            <div className="lx-activity-row" key={activity.id}>
              <span className="lx-activity-icon">◎</span>

              <div className="lx-activity-name">
                <strong>Mathematics diagnostic</strong>
                <small>
                  {new Date(activity.date).toLocaleString()} ·{' '}
                  {activity.total} questions
                </small>
              </div>

              <strong className="lx-activity-score">
                {activity.score}/{activity.total}
              </strong>

              <span className="lx-activity-date">
                {Math.round((activity.score / activity.total) * 100)}%
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="lx-empty-state">
          <span>◷</span>
          <strong>No activity recorded yet</strong>
          <p>{emptyText}</p>
        </div>
      )}
    </section>
  )
}

function CourseDetail({
  course,
  completed,
  onBack,
  onComplete,
}) {
  return (
    <article className="lx-panel lx-course-detail">
      <button className="lx-text-button" onClick={onBack}>
        ← Back to courses
      </button>

      <div className={`lx-course-art ${course.color}`}>
        <span>✦</span>
        <small>{course.category}</small>
      </div>

      <span className="lx-eyebrow">{course.level} COURSE</span>

      <h2>{course.title}</h2>
      <p>{course.description}</p>

      <div className="lx-course-lesson">
        <span className="lx-lesson-number">01</span>

        <div>
          <strong>Introduction and learning objectives</strong>
          <small>Lesson overview · 8 min</small>
        </div>

        <span className="lx-status green">
          {completed ? 'Completed' : 'Available'}
        </span>
      </div>

      <div className="lx-course-lesson">
        <span className="lx-lesson-number">02</span>

        <div>
          <strong>Core concepts and worked examples</strong>
          <small>Guided lesson · 12 min</small>
        </div>

        <span className="lx-status orange">Coming next</span>
      </div>

      <button
        className="lx-primary-button"
        onClick={onComplete}
        disabled={completed}
      >
        {completed
          ? 'Lesson completed ✓'
          : 'Mark introduction complete →'}
      </button>

      <p className="lx-course-disclaimer">
        Demo course structure. Full lesson content can be connected to the LMS
        module.
      </p>
    </article>
  )
}

export default Dashboard

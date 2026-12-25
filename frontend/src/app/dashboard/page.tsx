'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import '../dashboard-theme.css'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Library,
  LogOut,
  Route as RouteIcon,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
  Settings,
} from 'lucide-react'
import { useAuth } from '@/context/AuthProvider'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import {
  assessmentsApi,
  coursesApi,
  masteryApi,
  predictionsApi,
  recommendationsApi,
  resourcesApi,
  sessionsApi,
  type AssessmentDto,
  type ApprovedResourceDto,
  type CourseDto,
  type DeliveredQuestionDto,
  type PerformancePredictionDto,
  type RecommendationDto,
  type SessionResultsDto,
  type StudentConceptMasteryDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'

type DashboardData = {
  courses: CourseDto[]
  assessments: AssessmentDto[]
  mastery: StudentConceptMasteryDto[]
  recommendations: RecommendationDto[]
  resources: ApprovedResourceDto[]
  prediction: PerformancePredictionDto | null
}

const EMPTY_DATA: DashboardData = {
  courses: [],
  assessments: [],
  mastery: [],
  recommendations: [],
  resources: [],
  prediction: null,
}

const percent = (value: number | null | undefined) =>
  value == null || !Number.isFinite(value) ? '—' : `${Math.round(value)}%`

function StudentDashboard() {
  const { user, logout } = useAuth()

  const [data, setData] = useState<DashboardData>(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [active, setActive] = useState('Overview')
  const [selectedAssessment, setSelectedAssessment] = useState('')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [question, setQuestion] = useState<DeliveredQuestionDto | null>(null)
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [starting, setStarting] = useState(false)
  const [feedback, setFeedback] = useState<{
    correct: boolean
    reviewStatus: "PENDING" | "CORRECT" | "INCORRECT"
    explanation: string
    progress: string
  } | null>(null)
  const [result, setResult] = useState<SessionResultsDto | null>(null)
  const [questionStartedAt, setQuestionStartedAt] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    const results = await Promise.allSettled([
      coursesApi.list(),
      assessmentsApi.list(),
      masteryApi.list(),
      recommendationsApi.list(),
      resourcesApi.list(),
      predictionsApi.performance(),
    ])

    const failed = results.filter((item) => item.status === 'rejected').length

    setData({
      courses: results[0].status === 'fulfilled' ? results[0].value.courses : [],
      assessments: results[1].status === 'fulfilled' ? results[1].value.assessments : [],
      mastery: results[2].status === 'fulfilled' ? results[2].value.mastery : [],
      recommendations: results[3].status === 'fulfilled' ? results[3].value.recommendations : [],
      resources: results[4].status === 'fulfilled' ? results[4].value.resources : [],
      prediction: results[5].status === 'fulfilled' ? results[5].value.prediction : null,
    })

    if (failed === results.length) {
      setError('Dashboard data could not be loaded. Please refresh and try again.')
    } else if (failed > 0) {
      setError('Some information is temporarily unavailable. Available data is shown.')
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const assessed = useMemo(
    () => data.mastery.filter((item) => item.attemptCount > 0),
    [data.mastery],
  )

  const attempts = useMemo(
    () => data.mastery.reduce((sum, item) => sum + item.attemptCount, 0),
    [data.mastery],
  )

  const confident = useMemo(
    () => data.mastery.filter((item) => item.confidenceStatus === 'HIGHER_CONFIDENCE').length,
    [data.mastery],
  )

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Student'

  const startAssessment = async (assessmentId?: string) => {
    const id = assessmentId || selectedAssessment

    if (!id) {
      setError('Please select an available assessment first.')
      return
    }

    setStarting(true)
    setError('')
    setNotice('')
    setFeedback(null)
    setResult(null)
    setQuestion(null)
    setAnswer('')

    try {
      const created = await assessmentsApi.createSession(id)
      setSessionId(created.session.id)

      const next = await sessionsApi.nextQuestion(created.session.id)

      setQuestion(next.question)
      setQuestionStartedAt(new Date().getTime())
      setActive('Assessments')

      document.getElementById('assessments')?.scrollIntoView({
        behavior: 'smooth',
      })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to start this assessment.')
      setSessionId(null)
    } finally {
      setStarting(false)
    }
  }

  const submitAnswer = async () => {
    if (!sessionId || !question || !answer.trim()) return

    setSubmitting(true)
    setError('')

    try {
      const response = await sessionsApi.submitAnswer(sessionId, {
        questionId: question.id,
        selectedOption: answer.trim(),
        responseTimeMs: questionStartedAt
          ? Math.max(0, Date.now() - questionStartedAt)
          : undefined,
      })

      setFeedback({
        correct: response.isCorrect,
        reviewStatus: response.reviewStatus,
        explanation: response.explanation,
        progress: `${response.progress.attemptedCount} / ${response.progress.maxItems}`,
      })

      setAnswer('')

      if (
        response.sessionStatus === 'COMPLETED' ||
        response.progress.remainingCount <= 0
      ) {
        const finalResult = await sessionsApi.results(sessionId)
        setResult(finalResult)
        setQuestion(null)
        setQuestionStartedAt(null)
        await load()
      } else {
        const next = await sessionsApi.nextQuestion(sessionId)
        setQuestion(next.question)
        setQuestionStartedAt(Date.now())
      }
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Unable to submit your answer. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const resetAssessmentView = () => {
    setSessionId(null)
    setQuestion(null)
    setAnswer('')
    setFeedback(null)
    setResult(null)
    setQuestionStartedAt(null)
  }

  const nav = [
    { label: 'Overview', icon: <Activity size={17} />, href: '#overview' },
    { label: 'My Learning', icon: <BookOpen size={17} />, href: '#learning' },
    { label: 'Assessments', icon: <Target size={17} />, href: '#assessments' },
    { label: 'My Progress', icon: <TrendingUp size={17} />, href: '#progress' },
    { label: 'Learning Path', icon: <RouteIcon size={17} />, href: '/dashboard/learning-path' },
    { label: 'Recommendations', icon: <Sparkles size={17} />, href: '#recommendations' },
    { label: 'Settings', icon: <Settings size={17} />, href: '/dashboard/settings' },
  ]

  return (
    <div className="lx-dashboard">
      <aside className="lx-sidebar">
        <Link href="/" className="lx-brand">
          <span className="lx-brand-mark">L</span>
          <span>
            <b>LearnX</b>
            <small>INTELLIGENCE</small>
          </span>
        </Link>

        <Link href="/" className="lx-back-home">
          <span>←</span> Back to home
        </Link>

        <p className="lx-sidebar-label">STUDENT WORKSPACE</p>

        <nav className="lx-navigation">
          {nav.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => setActive(item.label)}
              className={`lx-nav-item ${active === item.label ? 'active' : ''}`}
            >
              <span className="lx-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              <ChevronRight size={15} />
            </a>
          ))}
        </nav>

        <div className="lx-help-card">
          <span className="lx-help-icon">
            <Sparkles size={18} />
          </span>
          <b>Keep learning.</b>
          <p>
            Every attempt helps build a clearer picture of what you know.
          </p>
        </div>

        <div className="lx-sidebar-bottom">
          <button className="lx-logout" onClick={() => void logout()}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <main className="lx-main">
        <header className="lx-topbar">
          <div className="lx-topbar-context">
            <h1
              style={{
                fontSize: 'clamp(1.8rem, 3vw, 2.25rem)',
                lineHeight: 1.2,
                fontWeight: 750,
                letterSpacing: '-0.035em',
              }}
            >
              Welcome back, {firstName}!
            </h1>
          </div>
        </header>

        {error && (
          <div className="lx-notice" role="alert">
            <XCircle size={17} />
            {error}
            <button onClick={() => setError('')} aria-label="Dismiss">×</button>
          </div>
        )}

        {notice && (
          <div className="lx-notice" role="status">
            <CheckCircle2 size={17} />
            {notice}
            <button onClick={() => setNotice('')} aria-label="Dismiss">×</button>
          </div>
        )}

        {loading ? (
          <div className="lx-empty-state">
            <Activity size={22} />
            Loading your learning data…
          </div>
        ) : (
          <div className="lx-content" id="overview">
            <section className="lx-welcome">
              <div>
                <span className="lx-eyebrow">YOUR LEARNING JOURNEY</span>
                <h2>
                  Small steps lead to
                  <br />
                  <em>big understanding.</em>
                </h2>
                <p>
                  Explore your courses, practice with real assessments and use
                  learning insights to decide what to focus on next.
                </p>
                <a href="#learning" className="lx-primary-button">
                  Continue learning <ArrowRight size={16} />
                </a>
              </div>

              <div className="lx-welcome-art">
                <div className="circle-one" />
                <div className="circle-two" />
                <div className="lx-art-circle">
                  <GraduationCap size={42} />
                </div>
                <div className="lx-art-card">
                  <Sparkles size={15} />
                  <b>Learning in progress</b>
                  <small>Learn · Practice · Grow</small>
                </div>
              </div>
            </section>

            <section className="lx-stat-grid">
              <Stat icon={<BookOpen />} label="Available Courses" value={data.courses.length} note="Courses available to you" tone="mint" />
              <Stat icon={<Brain />} label="Assessed Concepts" value={assessed.length} note="Concepts with attempts" tone="lavender" />
              <Stat icon={<Activity />} label="Recorded Attempts" value={attempts} note="Backend-recorded attempts" tone="peach" />
              <Stat icon={<CheckCircle2 />} label="Higher Confidence" value={confident} note="Higher-confidence estimates" tone="gold" />
            </section>

            <section className="lx-main-grid" id="progress">
              <article className="lx-panel">
                <PanelHeading
                  eyebrow="YOUR LEARNING"
                  title="Concept mastery"
                  icon={<Brain />}
                  desc="Concept-level estimates from your recorded assessment activity."
                />

                {data.mastery.length ? (
                  <div className="lx-mastery-list">
                    {data.mastery.slice(0, 8).map((item) => (
                      <div className="lx-mastery-bar-row" key={item.conceptId}>
                        <div className="lx-mastery-info">
                          <div>
                            <b>{item.title}</b>
                            <small>{item.code} · {item.attemptCount} attempts</small>
                          </div>
                          <strong>{percent(item.pKnown * 100)}</strong>
                        </div>
                        <div className="lx-progress-track">
                          <span style={{ width: `${Math.max(0, Math.min(100, item.pKnown * 100))}%` }} />
                        </div>
                        <small className="lx-evidence-note">
                          {item.isInsufficientEvidence
                            ? 'Insufficient evidence'
                            : item.confidenceStatus.replaceAll('_', ' ').toLowerCase()}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No mastery data yet" text="Complete an assessment to start building your concept mastery record." />
                )}
              </article>

              <article className="lx-panel">
                <PanelHeading
                  eyebrow="PERFORMANCE"
                  title="Performance baseline"
                  icon={<TrendingUp />}
                  desc="Prediction based on your recorded assessment history."
                />

                {!data.prediction || data.prediction.evidenceStatus === 'NOT_ASSESSED' ? (
                  <EmptyState title="No estimate yet" text="Complete an assessment to generate a performance estimate." />
                ) : (
                  <div className="lx-result-card">
                    <span>Predicted performance</span>
                    <strong>{percent(data.prediction.predictedPercentage)}</strong>
                    <p>{data.prediction.disclaimer}</p>
                    <div className="lx-progress-detail">
                      <span>Available records</span>
                      <b>{data.prediction.recordCount}</b>
                    </div>
                    <div className="lx-progress-detail">
                      <span>Prediction method</span>
                      <b>{data.prediction.method || 'Backend model'}</b>
                    </div>
                  </div>
                )}
              </article>
            </section>

            <section className="lx-panel" id="learning">
              <SectionHeading
                eyebrow="YOUR CURRICULUM"
                title="Available courses"
                desc="Courses returned by your LearnX backend."
                action={<Link href="/courses">View all <ArrowUpRight size={15} /></Link>}
              />

              {data.courses.length ? (
                <div className="lx-course-grid">
                  {data.courses.slice(0, 6).map((course, index) => (
                    <Link className="lx-course-card" href={`/courses/${course.id}`} key={course.id}>
                      <div className={`lx-course-art tone-${index % 3}`}>
                        <BookOpen size={25} />
                      </div>
                      <div className="lx-course-body">
                        <span className="lx-mini-badge">{course.subject}</span>
                        <h3>{course.title}</h3>
                        <p>{course.description || 'Course description not available.'}</p>
                        <div className="lx-course-meta">
                          <span>{course.classLevel}</span>
                          <span>{course.curriculum}</span>
                        </div>
                        <b className="lx-card-action">Open course <ArrowUpRight size={15} /></b>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState title="No courses available" text="There are currently no courses available to display." />
              )}
            </section>

            <section className="lx-panel" id="assessments">
              <SectionHeading
                eyebrow="CHECK YOUR UNDERSTANDING"
                title="Assessments"
                desc="Start an assessment delivered by the LearnX backend. Questions and grading are provided by the server."
              />

              {result ? (
                <div className="lx-assessment-shell">
                  <div className="lx-result-review">
                    <span className="lx-result-icon"><CheckCircle2 size={26} /></span>
                    <div>
                      <span className="lx-eyebrow">ASSESSMENT COMPLETED</span>
                      <h3>{result.assessment.title}</h3>
                      <strong>{percent(result.summary.scorePercentage)}</strong>
                      <p>{result.summary.correctCount} correct out of {result.summary.attemptedCount} attempted questions.</p>
                    </div>
                  </div>
                  <button className="lx-primary-button" onClick={resetAssessmentView}>
                    Back to assessments <ArrowRight size={15} />
                  </button>
                </div>
              ) : question ? (
                <div className="lx-assessment-shell">
                  <div className="lx-assessment-heading">
                    <div>
                      <span className="lx-eyebrow">LIVE ASSESSMENT</span>
                      <h3>{data.assessments.find((item) => item.id === selectedAssessment)?.title || 'Assessment in progress'}</h3>
                    </div>
                    <span className="lx-question-level">{question.difficulty}</span>
                  </div>

                  <div className="lx-assessment-progress">
                    <span>Question delivered by LearnX</span>
                    <span>{feedback?.progress || 'In progress'}</span>
                  </div>

                  <div className="lx-question-card">
                    <div className="lx-question-card-top">
                      <span className="lx-question-number">QUESTION</span>
                      <span className="lx-question-level">{question.questionType.replaceAll('_', ' ')}</span>
                    </div>

                    <h3>{question.stem}</h3>

                    {question.questionType === 'MCQ' ? (
                      <div className="lx-answer-options">
                        {question.options.map((option) => (
                          <button
                            key={option.id}
                            className={`lx-option ${answer === option.id ? 'selected' : ''}`}
                            onClick={() => setAnswer(option.id)}
                            disabled={submitting}
                          >
                            <span>{option.id}</span>
                            {option.text}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <textarea
                        className="lx-short-answer"
                        value={answer}
                        onChange={(event) => setAnswer(event.target.value)}
                        placeholder="Write your answer..."
                        rows={3}
                      />
                    )}

                    {feedback && (
                      <div
                        className={`lx-feedback ${
                          feedback.reviewStatus === 'PENDING'
                            ? 'pending'
                            : feedback.correct
                              ? 'correct'
                              : 'incorrect'
                        }`}
                      >
                        {feedback.reviewStatus === 'PENDING' ? (
                          <span className="size-17 text-amber-700">⏳</span>
                        ) : feedback.correct ? (
                          <CheckCircle2 size={17} />
                        ) : (
                          <XCircle size={17} />
                        )}
                        <span>
                          {feedback.reviewStatus === 'PENDING'
                            ? 'Answer recorded — pending teacher review.'
                            : feedback.explanation ||
                              (feedback.correct
                                ? 'Correct answer.'
                                : 'Answer recorded.')}
                        </span>
                      </div>
                    )}

                    <div className="lx-assessment-actions">
                      <button
                        className="lx-primary-button"
                        onClick={() => void submitAnswer()}
                        disabled={!answer.trim() || submitting}
                      >
                        {submitting ? 'Submitting…' : 'Submit answer'} <ArrowRight size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="lx-assessment-list">
                  {data.assessments.length ? (
                    data.assessments.map((assessment) => (
                      <article className="lx-question-preview" key={assessment.id}>
                        <div className="lx-question-top">
                          <span className="lx-mini-badge">{assessment.type}</span>
                          <span className="lx-question-level">{assessment.maxItems} questions</span>
                        </div>
                        <h3>{assessment.title}</h3>
                        <p>{assessment.description || 'No assessment description provided.'}</p>
                        <div className="lx-question-footer">
                          <span>
                            Course: {data.courses.find((course) => course.id === assessment.courseId)?.title || 'LearnX course'}
                          </span>
                          <button
                            className="lx-primary-button"
                            onClick={() => {
                              setSelectedAssessment(assessment.id)
                              void startAssessment(assessment.id)
                            }}
                            disabled={starting}
                          >
                            {starting && selectedAssessment === assessment.id ? 'Starting…' : 'Start assessment'} <ArrowRight size={15} />
                          </button>
                        </div>
                      </article>
                    ))
                  ) : (
                    <EmptyState title="No assessments available" text="There are no assessments available for your account right now." />
                  )}
                </div>
              )}

              {feedback && question && (
                <p className="lx-evidence-note">
                  Your response has been recorded by the backend. Continue with the next delivered question.
                </p>
              )}
            </section>

            <section className="lx-main-grid" id="recommendations">
              <article className="lx-panel">
                <PanelHeading
                  eyebrow="PERSONALIZED SUPPORT"
                  title="Recommended resources"
                  icon={<Sparkles />}
                  desc="Resources recommended from your concept mastery."
                />

                {data.recommendations.length ? (
                  <div className="lx-activity-list">
                    {data.recommendations.slice(0, 5).map((item) => (
                      <div className="lx-activity-row" key={`${item.resource.id}-${item.concept.id}`}>
                        <span className="lx-activity-icon"><Sparkles size={16} /></span>
                        <div className="lx-activity-name">
                          <b>{item.resource.title}</b>
                          <small>{item.concept.code} · {item.concept.title}</small>
                          <p>{item.reason}</p>
                        </div>
                        <a
                          className="lx-icon-button"
                          href={item.resource.contentOrUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open recommended resource"
                        >
                          <ArrowUpRight size={17} />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No recommendations yet" text="Recommendations will appear when the learning system has enough evidence." />
                )}
              </article>

              <article className="lx-panel">
                <PanelHeading
                  eyebrow="LEARNING LIBRARY"
                  title="Approved resources"
                  icon={<Library />}
                  desc="Published learning materials available to you."
                />

                {data.resources.length ? (
                  <div className="lx-activity-list">
                    {data.resources.slice(0, 5).map((resource) => (
                      <div className="lx-activity-row" key={resource.id}>
                        <span className="lx-activity-icon"><Library size={16} /></span>
                        <div className="lx-activity-name">
                          <b>{resource.title}</b>
                          <small>{resource.resourceType.replaceAll('_', ' ')} · {resource.language}</small>
                          <p>{resource.description || 'No description provided.'}</p>
                        </div>
                        <a
                          className="lx-icon-button"
                          href={resource.contentOrUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open resource"
                        >
                          <ArrowUpRight size={17} />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No approved resources" text="Approved learning resources will appear here." />
                )}
              </article>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
  note,
  tone,
}: {
  icon: ReactNode
  label: string
  value: number
  note: string
  tone: string
}) {
  return (
    <article className="lx-stat-card">
      <div className="lx-stat-top">
        <span className={`lx-stat-icon ${tone}`}>{icon}</span>
        <span>{label}</span>
      </div>
      <strong className="lx-stat-value">{value}</strong>
      <small className="lx-stat-caption">{note}</small>
    </article>
  )
}

function PanelHeading({
  eyebrow,
  title,
  icon,
  desc,
}: {
  eyebrow: string
  title: string
  icon: ReactNode
  desc: string
}) {
  return (
    <div className="lx-panel-heading">
      <span className="lx-focus-icon">{icon}</span>
      <div>
        <small>{eyebrow}</small>
        <h2>{title}</h2>
        <p>{desc}</p>
      </div>
    </div>
  )
}

function SectionHeading({
  eyebrow,
  title,
  desc,
  action,
}: {
  eyebrow: string
  title: string
  desc: string
  action?: ReactNode
}) {
  return (
    <div className="lx-section-heading">
      <div>
        <small>{eyebrow}</small>
        <h2>{title}</h2>
        <p>{desc}</p>
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="lx-empty-state">
      <Target size={25} />
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}

export default function DashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <StudentDashboard />
    </ProtectedRoute>
  )
}
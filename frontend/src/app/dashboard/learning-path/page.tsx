'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import '../../dashboard-theme.css'
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  LogOut,
  RefreshCw,
  Route as RouteIcon,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { useAuth } from '@/context/AuthProvider'
import {
  coursesApi,
  masteryApi,
  recommendationsApi,
  type CourseDto,
  type LearningPathStepDto,
  type RecommendationDto,
  type StudentConceptMasteryDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'

const percent = (value: number | null | undefined) =>
  value == null || !Number.isFinite(value) ? '0%' : `${Math.round(value * 100)}%`

function LearningPathContent() {
  const { logout } = useAuth()

  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [courses, setCourses] = useState<CourseDto[]>([])
  const [steps, setSteps] = useState<LearningPathStepDto[]>([])
  const [mastery, setMastery] = useState<StudentConceptMasteryDto[]>([])
  const [recommendations, setRecommendations] = useState<RecommendationDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async (courseFilter?: string) => {
    setLoading(true)
    setError('')
    const courseId = courseFilter || undefined

    try {
      const [pathRes, masteryRes, recRes, coursesRes] = await Promise.all([
        recommendationsApi.learningPath(courseId),
        masteryApi.list(courseId),
        recommendationsApi.list(courseId),
        coursesApi.list(),
      ])
      setSteps(pathRes.learningPath)
      setMastery(masteryRes.mastery)
      setRecommendations(recRes.recommendations)
      setCourses(coursesRes.courses)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your personalized learning path. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const courseId = selectedCourseId || undefined

    Promise.all([
      recommendationsApi.learningPath(courseId),
      masteryApi.list(courseId),
      recommendationsApi.list(courseId),
      coursesApi.list(),
    ])
      .then(([pathRes, masteryRes, recRes, coursesRes]) => {
        if (!active) return
        setSteps(pathRes.learningPath)
        setMastery(masteryRes.mastery)
        setRecommendations(recRes.recommendations)
        setCourses(coursesRes.courses)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load your personalized learning path. Please try again.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedCourseId])

  const masteryByConceptId = useMemo(
    () => new Map(mastery.map((item) => [item.conceptId, item])),
    [mastery],
  )

  const courseById = useMemo(
    () => new Map(courses.map((course) => [course.id, course])),
    [courses],
  )

  const resourcesByConceptId = useMemo(() => {
    const map = new Map<string, RecommendationDto[]>()
    for (const rec of recommendations) {
      const existing = map.get(rec.concept.id) ?? []
      existing.push(rec)
      map.set(rec.concept.id, existing)
    }
    return map
  }, [recommendations])

  const conceptTitleById = useMemo(() => {
    const map = new Map<string, string>()
    for (const m of mastery) {
      map.set(m.conceptId, `${m.code}: ${m.title}`)
    }
    return map
  }, [mastery])

  const nav = [
    { label: 'Overview', icon: <Activity size={17} />, href: '/dashboard#overview' },
    { label: 'My Learning', icon: <BookOpen size={17} />, href: '/dashboard#learning' },
    { label: 'Assessments', icon: <Target size={17} />, href: '/dashboard#assessments' },
    { label: 'My Progress', icon: <TrendingUp size={17} />, href: '/dashboard#progress' },
    { label: 'Learning Path', icon: <RouteIcon size={17} />, href: '/dashboard/learning-path' },
    { label: 'Recommendations', icon: <Sparkles size={17} />, href: '/dashboard#recommendations' },
    { label: 'Settings', icon: <Settings size={17} />, href: '/dashboard/settings' },
  ]

  const assessedStepsCount = useMemo(
    () => steps.filter((s) => (masteryByConceptId.get(s.conceptId)?.attemptCount ?? 0) > 0).length,
    [steps, masteryByConceptId],
  )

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
            <Link
              key={item.label}
              href={item.href}
              className={`lx-nav-item ${item.label === 'Learning Path' ? 'active' : ''}`}
            >
              <span className="lx-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              <ChevronRight size={15} />
            </Link>
          ))}
        </nav>

        <div className="lx-help-card">
          <span className="lx-help-icon">
            <Sparkles size={18} />
          </span>
          <b>Prerequisite-aware.</b>
          <p>Steps are ordered by your concept mastery and curriculum dependencies.</p>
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
            <small style={{ display: 'block', opacity: 0.65, marginBottom: '4px', letterSpacing: '0.08em' }}>
              PERSONALIZED JOURNEY
            </small>
            <h1
              style={{
                fontSize: 'clamp(1.8rem, 3vw, 2.25rem)',
                lineHeight: 1.2,
                fontWeight: 750,
                letterSpacing: '-0.035em',
              }}
            >
              Learning Path
            </h1>
            <p style={{ marginTop: '6px', color: 'var(--lx-muted, #64748b)', fontSize: '0.95rem' }}>
              A personalized learning journey based on your knowledge and learning progress.
            </p>
          </div>
        </header>

        <div className="lx-content">
          <section className="lx-panel" style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', fontWeight: 600 }}>
                  <span>Course:</span>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => {
                      setLoading(true)
                      setSelectedCourseId(e.target.value)
                    }}
                    aria-label="Filter learning path by course"
                    style={{
                      padding: '8px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--lx-border, #dce9e6)',
                      background: '#fff',
                      fontSize: '0.88rem',
                    }}
                  >
                    <option value="">All published courses</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>

                {!loading && !error && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--lx-muted, #64748b)' }}>
                    {steps.length} steps · {assessedStepsCount} with recorded attempts
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void loadData(selectedCourseId)}
                disabled={loading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--lx-border, #dce9e6)',
                  background: '#fff',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                }}
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                Refresh path
              </button>
            </div>
          </section>

          {error ? (
            <section className="lx-panel" role="alert">
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>
                Could not load learning path
              </h2>
              <p style={{ color: 'var(--lx-muted, #64748b)', marginBottom: '14px', fontSize: '0.9rem' }}>
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadData(selectedCourseId)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#0d9488',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={15} /> Try again
              </button>
            </section>
          ) : loading ? (
            <section className="lx-panel">
              <p style={{ color: 'var(--lx-muted, #64748b)', fontSize: '0.95rem' }}>
                Loading your personalized learning path…
              </p>
            </section>
          ) : steps.length === 0 ? (
            <section className="lx-panel" style={{ textAlign: 'center', padding: '44px 20px' }}>
              <RouteIcon size={32} style={{ margin: '0 auto 12px', color: '#0d9488' }} />
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '6px' }}>
                No learning path steps yet
              </h2>
              <p style={{ color: 'var(--lx-muted, #64748b)', fontSize: '0.92rem', marginBottom: '16px' }}>
                Explore published courses or complete an assessment to build your personalized path.
              </p>
              <Link
                href="/courses"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 18px',
                  borderRadius: '10px',
                  background: '#0d9488',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  textDecoration: 'none',
                }}
              >
                Browse courses <ArrowUpRight size={15} />
              </Link>
            </section>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {steps.map((step) => {
                const info = masteryByConceptId.get(step.conceptId)
                const course = info ? courseById.get(info.courseId) : undefined
                const stepResources = resourcesByConceptId.get(step.conceptId) ?? []
                const attemptCount = info?.attemptCount ?? 0
                const masteryValue =
                  attemptCount === 0
                    ? 0
                    : (step.masteryProbability ?? info?.pKnown ?? 0)
                const isStrong =
                  attemptCount >= 2 &&
                  step.masteryProbability !== null &&
                  step.masteryProbability >= 0.7
                const statusLabel = isStrong
                  ? 'Strong progress'
                  : attemptCount > 0
                    ? 'In progress'
                    : 'Not started'
                const StatusIcon = isStrong
                  ? CheckCircle2
                  : attemptCount > 0
                    ? Clock3
                    : Circle

                return (
                  <article
                    key={step.conceptId}
                    className="lx-panel"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '44px minmax(0, 1fr)',
                      gap: '16px',
                      alignItems: 'start',
                    }}
                  >
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: '12px',
                        background: isStrong ? '#dcfce7' : attemptCount > 0 ? '#e0f2fe' : '#eef5f4',
                        color: isStrong ? '#166534' : attemptCount > 0 ? '#0369a1' : '#0f766e',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 750,
                        fontSize: '0.95rem',
                      }}
                    >
                      {step.order}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          marginBottom: '6px',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                            <h2 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>
                              {info ? info.title : `Concept ${step.order}`}
                            </h2>
                            {info?.code && (
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  padding: '3px 8px',
                                  borderRadius: '999px',
                                  background: '#eef5f4',
                                  color: '#115e59',
                                }}
                              >
                                {info.code}
                              </span>
                            )}
                          </div>
                          {course && (
                            <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--lx-muted, #64748b)' }}>
                              {course.title}
                            </p>
                          )}
                        </div>

                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            background: isStrong ? '#dcfce7' : attemptCount > 0 ? '#e0f2fe' : '#f1f5f9',
                            color: isStrong ? '#166534' : attemptCount > 0 ? '#0369a1' : '#475569',
                          }}
                        >
                          <StatusIcon size={14} />
                          {statusLabel}
                        </span>
                      </div>

                      <p style={{ fontSize: '0.88rem', color: '#334155', lineHeight: 1.5, margin: '8px 0 12px' }}>
                        {step.reason}
                      </p>

                      <div style={{ marginBottom: '12px' }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.8rem',
                            marginBottom: '4px',
                            color: '#475569',
                          }}
                        >
                          <span>
                            Mastery estimate ({attemptCount} attempt{attemptCount === 1 ? '' : 's'})
                          </span>
                          <strong>{percent(masteryValue)}</strong>
                        </div>
                        <div className="lx-progress-track">
                          <span style={{ width: `${Math.max(0, Math.min(100, masteryValue * 100))}%` }} />
                        </div>
                      </div>

                      {step.prerequisiteIds.length > 0 && (
                        <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '12px' }}>
                          <strong>Prerequisites:</strong>{' '}
                          {step.prerequisiteIds
                            .map((id) => conceptTitleById.get(id) ?? id)
                            .join(', ')}
                        </p>
                      )}

                      {stepResources.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                          <small style={{ fontWeight: 700, color: '#0f766e', letterSpacing: '0.04em' }}>
                            RECOMMENDED RESOURCES
                          </small>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                            {stepResources.map((rec) => (
                              <a
                                key={rec.resource.id}
                                href={rec.resource.contentOrUrl}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  display: 'block',
                                  padding: '10px 12px',
                                  borderRadius: '10px',
                                  border: '1px solid var(--lx-border, #dce9e6)',
                                  background: '#f8fbfa',
                                  textDecoration: 'none',
                                  color: 'inherit',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                  <strong style={{ fontSize: '0.84rem', color: '#0f172a' }}>
                                    {rec.resource.title}
                                  </strong>
                                  <ArrowUpRight size={14} style={{ flexShrink: 0, color: '#0d9488' }} />
                                </div>
                                <small style={{ display: 'block', color: '#0f766e', marginTop: '2px', fontSize: '0.72rem' }}>
                                  {rec.resource.resourceType.replaceAll('_', ' ')}
                                </small>
                                {rec.resource.description && (
                                  <p style={{ fontSize: '0.76rem', color: '#64748b', margin: '4px 0 0' }}>
                                    {rec.resource.description}
                                  </p>
                                )}
                              </a>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '12px' }}>
                          No approved resources linked to this concept yet.
                        </p>
                      )}

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                        {course && (
                          <Link
                            href={`/courses/${course.id}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '7px 12px',
                              borderRadius: '9px',
                              border: '1px solid var(--lx-border, #dce9e6)',
                              background: '#fff',
                              color: '#0f766e',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              textDecoration: 'none',
                            }}
                          >
                            Open course <ArrowUpRight size={14} />
                          </Link>
                        )}
                        <Link
                          href="/resources"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '7px 12px',
                            borderRadius: '9px',
                            border: '1px solid var(--lx-border, #dce9e6)',
                            background: '#fff',
                            color: '#475569',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            textDecoration: 'none',
                          }}
                        >
                          All resources
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default function LearningPathPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <LearningPathContent />
    </ProtectedRoute>
  )
}

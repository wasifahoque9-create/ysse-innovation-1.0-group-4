
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutUser } from '../utils/auth'
import './TeacherDashboard.css'

const students = [
  { id: 1, name: 'Student One', email: 'studentone@example.com', mastery: 86, evidence: 12, status: 'On track' },
  { id: 2, name: 'Student Two', email: 'studenttwo@example.com', mastery: 72, evidence: 9, status: 'On track' },
  { id: 3, name: 'Student Three', email: 'studentthree@example.com', mastery: 48, evidence: 4, status: 'Needs review' },
  { id: 4, name: 'Student Four', email: 'studentfour@example.com', mastery: 35, evidence: 3, status: 'Needs review' },
  { id: 5, name: 'Student Five', email: 'studentfive@example.com', mastery: 91, evidence: 14, status: 'On track' },
  { id: 6, name: 'Student Six', email: 'studentsix@example.com', mastery: 0, evidence: 0, status: 'Insufficient evidence' },
]

const concepts = [
  { name: 'Linear Equations', mastery: 76, evidence: 48 },
  { name: 'Algebraic Expressions', mastery: 64, evidence: 35 },
  { name: 'Basic Arithmetic', mastery: 82, evidence: 52 },
  { name: 'Number Systems', mastery: 43, evidence: 19 },
]

const weeklyData = [
  { day: 'Mon', value: 42 },
  { day: 'Tue', value: 56 },
  { day: 'Wed', value: 49 },
  { day: 'Thu', value: 68 },
  { day: 'Fri', value: 61 },
  { day: 'Sat', value: 78 },
  { day: 'Sun', value: 86 },
]

const initialRecommendations = [
  {
    id: 1,
    student: 'Student Three',
    concept: 'Algebraic Expressions',
    resource: 'Guided algebra practice',
    reason: 'Repeated errors in simplifying expressions',
    status: 'Pending',
  },
  {
    id: 2,
    student: 'Student Four',
    concept: 'Number Systems',
    resource: 'Number systems revision',
    reason: 'Low performance across recent responses',
    status: 'Pending',
  },
  {
    id: 3,
    student: 'Student Six',
    concept: 'Linear Equations',
    resource: 'Diagnostic assessment',
    reason: 'Not enough response evidence yet',
    status: 'Pending',
  },
]

function TeacherDashboard() {
  const navigate = useNavigate()
  const user = getCurrentUser()

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [recommendations, setRecommendations] = useState(initialRecommendations)
  const [notice, setNotice] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  const teacherName = user?.name || 'Teacher'
  const teacherEmail = user?.email || 'Demo account'

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesSearch =
        student.name.toLowerCase().includes(search.toLowerCase()) ||
        student.email.toLowerCase().includes(search.toLowerCase())

      const matchesFilter =
        filter === 'All' ||
        (filter === 'Needs review' && student.status === 'Needs review') ||
        (filter === 'On track' && student.status === 'On track') ||
        (filter === 'Insufficient evidence' &&
          student.status === 'Insufficient evidence')

      return matchesSearch && matchesFilter
    })
  }, [search, filter])

  const updateRecommendation = (id, status) => {
    setRecommendations((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status } : item,
      ),
    )

    setNotice(
      `Recommendation ${status.toLowerCase()} successfully in demo mode.`,
    )
  }

  const signOut = () => {
    logoutUser()
    navigate('/login')
  }

  const pendingCount = recommendations.filter(
    (item) => item.status === 'Pending',
  ).length

  return (
    <div className="teacher-dashboard">
      <aside className="teacher-sidebar">
        <Link to="/" className="teacher-brand">
          <span className="teacher-brand-mark">L</span>
          <span>
            <strong>LearnX</strong>
            <small>INTELLIGENCE</small>
          </span>
        </Link>

        {/* Back to Home - same placement as Student Dashboard */}
        <Link to="/" className="teacher-back-home">
          <span>←</span>
          <span>Back to Home</span>
        </Link>

        <div className="teacher-sidebar-label">TEACHER WORKSPACE</div>

        <nav className="teacher-nav">
          <a href="#overview" className="teacher-nav-link active">
            <span>⌂</span> Overview
          </a>

          <a href="#analytics" className="teacher-nav-link">
            <span>▥</span> Class performance
          </a>

          <a href="#students" className="teacher-nav-link">
            <span>♧</span> Students
          </a>

          <a href="#recommendations" className="teacher-nav-link">
            <span>✦</span> Recommendations
            {pendingCount > 0 && (
              <span className="teacher-nav-count">{pendingCount}</span>
            )}
          </a>
        </nav>

        <div className="teacher-sidebar-bottom">
          <div className="teacher-sidebar-note">
            <span>✦</span>
            <strong>Teach with insight.</strong>
            <p>
              Use learning evidence to guide every student forward.
            </p>
          </div>

          <button className="teacher-logout" onClick={signOut}>
            <span>↪</span> Sign out
          </button>
        </div>
      </aside>

      <main className="teacher-main">
        <header className="teacher-topbar">
          <div>
            <span className="teacher-context">TEACHER WORKSPACE</span>
            <h1>Class overview</h1>
          </div>

          <div className="teacher-topbar-actions">
            <span className="teacher-class-label">SSC Mathematics</span>

            <div className="teacher-profile-wrap">
              <button
                className="teacher-profile"
                onClick={() => setShowProfile((value) => !value)}
                aria-expanded={showProfile}
              >
                <span className="teacher-avatar">
                  {teacherName.charAt(0).toUpperCase()}
                </span>

                <span>
                  <strong>{teacherName}</strong>
                  <small>Teacher account</small>
                </span>

                <span>⌄</span>
              </button>

              {showProfile && (
                <div className="teacher-profile-menu">
                  <strong>{teacherName}</strong>
                  <small>{teacherEmail}</small>
                  <button onClick={signOut}>Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="teacher-content">
          {notice && (
            <div className="teacher-notice" role="status">
              {notice}
              <button onClick={() => setNotice('')}>×</button>
            </div>
          )}

          <section className="teacher-welcome" id="overview">
            <div>
              <span className="teacher-eyebrow">
                YOUR CLASS AT A GLANCE
              </span>

              <h2>
                Good teaching starts
                <br />
                with <em>understanding.</em>
              </h2>

              <p>
                Monitor student progress, identify learning gaps and guide
                your class with meaningful learning evidence.
              </p>
            </div>

            <div className="teacher-welcome-art">
              <div className="teacher-art-circle" />
              <div className="teacher-art-card">
                <span>✦</span>
                <strong>Class insights</strong>
                <small>Observe · Understand · Guide</small>
              </div>
            </div>
          </section>

          <section className="teacher-section-heading">
            <div>
              <span className="teacher-eyebrow">CLASS SUMMARY</span>
              <h2>Learning performance</h2>
            </div>

            <span className="teacher-demo-label">DEMO DATA</span>
          </section>

          <section className="teacher-stats">
            <StatCard icon="♧" label="Total students" value="32" note="Enrolled in this class" tone="mint" />
            <StatCard icon="◉" label="Average mastery" value="68%" note="Demo mastery estimate" tone="gold" />
            <StatCard icon="▥" label="Active learners" value="26" note="Students with activity" tone="lavender" />
            <StatCard icon="✦" label="Pending reviews" value={String(pendingCount).padStart(2, '0')} note="Recommendations to review" tone="peach" />
          </section>

          <section className="teacher-analytics-grid" id="analytics">
            <article className="teacher-panel teacher-performance-panel">
              <div className="teacher-panel-heading">
                <div>
                  <span className="teacher-eyebrow">CLASS ACTIVITY</span>
                  <h3>Weekly learning trend</h3>
                  <p>Illustrative class activity index</p>
                </div>
                <span className="teacher-chart-badge">7 DAYS</span>
              </div>

              <div className="teacher-chart">
                <div className="teacher-chart-y">
                  <span>100</span><span>75</span><span>50</span><span>25</span><span>0</span>
                </div>

                <div className="teacher-chart-area">
                  <div className="teacher-chart-grid">
                    <i /><i /><i /><i /><i />
                  </div>

                  <div className="teacher-chart-bars">
                    {weeklyData.map((item) => (
                      <div className="teacher-chart-column" key={item.day}>
                        <div
                          className="teacher-chart-bar"
                          style={{ height: `${item.value}%` }}
                          title={`${item.value} activity index`}
                        />
                        <span>{item.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>

            <article className="teacher-panel teacher-concept-panel">
              <div className="teacher-panel-heading">
                <div>
                  <span className="teacher-eyebrow">CONCEPT INSIGHTS</span>
                  <h3>Concept mastery</h3>
                  <p>Evidence-based demo estimates</p>
                </div>
              </div>

              <div className="teacher-concept-list">
                {concepts.map((concept) => (
                  <div className="teacher-concept-item" key={concept.name}>
                    <div className="teacher-concept-top">
                      <strong>{concept.name}</strong>
                      <span>{concept.mastery}%</span>
                    </div>

                    <div className="teacher-progress-track">
                      <div
                        style={{ width: `${concept.mastery}%` }}
                        className={concept.mastery < 50 ? 'low' : ''}
                      />
                    </div>

                    <small>{concept.evidence} response records</small>
                  </div>
                ))}
              </div>

              <div className="teacher-insight-note">
                <span>ⓘ</span>
                <p>
                  Low mastery estimates should be interpreted alongside
                  evidence counts, not in isolation.
                </p>
              </div>
            </article>
          </section>

          <section className="teacher-panel teacher-students-panel" id="students">
            <div className="teacher-panel-heading teacher-students-heading">
              <div>
                <span className="teacher-eyebrow">LEARNER MONITORING</span>
                <h3>Student performance</h3>
                <p>Review individual progress and available evidence.</p>
              </div>

              <div className="teacher-table-controls">
                <input
                  type="search"
                  placeholder="Search students..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search students"
                />

                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  aria-label="Filter students"
                >
                  <option>All</option>
                  <option>On track</option>
                  <option>Needs review</option>
                  <option>Insufficient evidence</option>
                </select>
              </div>
            </div>

            <div className="teacher-table-wrap">
              <table className="teacher-table">
                <thead>
                  <tr>
                    <th>STUDENT</th>
                    <th>MASTERY ESTIMATE</th>
                    <th>EVIDENCE</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map((student) => (
                    <tr key={student.id}>
                      <td>
                        <div className="teacher-student-cell">
                          <span className="teacher-student-avatar">
                            {student.name.charAt(0)}
                          </span>
                          <span>
                            <strong>{student.name}</strong>
                            <small>{student.email}</small>
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="teacher-mastery-cell">
                          <strong>{student.evidence ? `${student.mastery}%` : '—'}</strong>
                          <div className="teacher-mini-track">
                            <span style={{ width: `${student.mastery}%` }} />
                          </div>
                        </div>
                      </td>

                      <td>{student.evidence} responses</td>

                      <td>
                        <span
                          className={`teacher-status ${
                            student.status === 'On track'
                              ? 'success'
                              : student.status === 'Needs review'
                                ? 'warning'
                                : 'neutral'
                          }`}
                        >
                          {student.status}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan="4" className="teacher-empty-row">
                        No students match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="teacher-table-footer">
              <span>
                Showing {filteredStudents.length} of {students.length} demo students
              </span>
              <span>Student data is illustrative</span>
            </div>
          </section>

          <section className="teacher-panel teacher-recommendations-panel" id="recommendations">
            <div className="teacher-panel-heading">
              <div>
                <span className="teacher-eyebrow">TEACHER REVIEW</span>
                <h3>Recommendation review</h3>
                <p>Review suggested next steps before taking action.</p>
              </div>

              <span className="teacher-review-count">{pendingCount} pending</span>
            </div>

            <div className="teacher-recommendation-list">
              {recommendations.map((item) => (
                <article className="teacher-recommendation" key={item.id}>
                  <div className="teacher-recommendation-icon">✦</div>

                  <div className="teacher-recommendation-info">
                    <div className="teacher-recommendation-meta">
                      <strong>{item.student}</strong>
                      <span>{item.concept}</span>
                    </div>

                    <h4>{item.resource}</h4>
                    <p>{item.reason}</p>
                  </div>

                  <div className="teacher-recommendation-actions">
                    {item.status === 'Pending' ? (
                      <>
                        <button
                          className="teacher-approve"
                          onClick={() => updateRecommendation(item.id, 'Approved')}
                        >
                          Approve
                        </button>
                        <button
                          className="teacher-override"
                          onClick={() => updateRecommendation(item.id, 'Overridden')}
                        >
                          Override
                        </button>
                      </>
                    ) : (
                      <span className={`teacher-status ${item.status === 'Approved' ? 'success' : 'warning'}`}>
                        {item.status}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>

            <div className="teacher-review-note">
              Demo actions only. Decisions are not saved to the backend.
            </div>
          </section>

          <footer className="teacher-footer">
            <span>© 2026 LearnX Intelligence</span>
            <span>Learn · Adapt · Grow</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

function StatCard({ icon, label, value, note, tone }) {
  return (
    <article className="teacher-stat-card">
      <div className="teacher-stat-top">
        <span className={`teacher-stat-icon ${tone}`}>{icon}</span>
        <span>{label}</span>
      </div>
      <strong className="teacher-stat-value">{value}</strong>
      <small>{note}</small>
    </article>
  )
}

export default TeacherDashboard

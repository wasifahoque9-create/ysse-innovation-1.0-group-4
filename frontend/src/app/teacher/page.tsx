
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import '../dashboard-theme.css'
import {
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Pencil,
  X,
  Layers,
  HelpCircle,
  Library,
  Send,
} from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { useAuth } from '@/context/AuthProvider'
import {
  teacherApi,
  type TeacherOverviewDto,
  type TeacherResourceDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'

type ReviewFilter = 'ALL' | 'PENDING'
type ContentType = 'COURSE' | 'ASSESSMENT' | 'QUESTION' | 'RESOURCE'
type ContentStatus = 'DRAFT' | 'PUBLISHED'

type ContentItem = {
  id: string
  title: string
  description: string
  type: ContentType
  status: ContentStatus
  createdAt: string
}

const contentTypes: {
  type: ContentType
  title: string
  description: string
  icon: typeof BookOpen
  color: string
}[] = [
  { type: 'COURSE', title: 'Create Course', description: 'Build a new learning course', icon: BookOpen, color: 'mint' },
  { type: 'ASSESSMENT', title: 'Create Assessment', description: 'Prepare tests and evaluations', icon: ClipboardCheck, color: 'purple' },
  { type: 'QUESTION', title: 'Add Question', description: 'Create questions for learners', icon: HelpCircle, color: 'blue' },
  { type: 'RESOURCE', title: 'Add Resource', description: 'Share useful learning materials', icon: Library, color: 'orange' },
]

function TeacherDashboard() {
  const { user, logout } = useAuth()
  const [overview, setOverview] = useState<TeacherOverviewDto | null>(null)
  const [pending, setPending] = useState<TeacherResourceDto[]>([])
  const [selected, setSelected] = useState<TeacherResourceDto | null>(null)
  const [reason, setReason] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ReviewFilter>('ALL')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showProfile, setShowProfile] = useState(false)

  // Local UI state: API integration will be added separately.
  const [items, setItems] = useState<ContentItem[]>([])
  const [contentFilter, setContentFilter] = useState<'ALL' | ContentType>('ALL')
  const [contentSearch, setContentSearch] = useState('')
  const [modalType, setModalType] = useState<ContentType | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formCategory, setFormCategory] = useState('')
  const [formDetails, setFormDetails] = useState('')
  const [formError, setFormError] = useState('')
  const [showProfileMenu, setShowProfileMenu] = useState(false)

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true)
    setError('')

    try {
      const [o, p] = await Promise.all([
        teacherApi.overview(),
        teacherApi.pendingResources(),
      ])
      setOverview(o)
      setPending(p.resources)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load teacher workspace.')
    } finally {
      if (showLoader) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user && (user.role === 'TEACHER' || user.role === 'ADMIN')) {
      void load()
    }
  }, [user, load])

  const inspect = async (id: string) => {
    setError('')
    setNotice('')
    setReason('')
    try {
      const response = await teacherApi.getResource(id)
      setSelected(response.resource)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load resource details.')
    }
  }

  const approve = async (id: string) => {
    setBusy(id)
    setError('')
    setNotice('')
    try {
      const response = await teacherApi.approveResource(id)
      setNotice(`Approved “${response.resource.title}”.`)
      if (selected?.id === id) setSelected(null)
      await load(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to approve resource.')
    } finally {
      setBusy(null)
    }
  }

  const reject = async (id: string) => {
    if (!reason.trim()) {
      setError('Please provide a rejection reason.')
      return
    }
    setBusy(id)
    setError('')
    setNotice('')
    try {
      const response = await teacherApi.rejectResource(id, reason.trim())
      setNotice(`Rejected “${response.resource.title}”.`)
      setReason('')
      if (selected?.id === id) setSelected(null)
      await load(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to reject resource.')
    } finally {
      setBusy(null)
    }
  }

  const openCreate = (type: ContentType) => {
    setModalType(type)
    setEditingId(null)
    setFormTitle('')
    setFormDescription('')
    setFormCategory('')
    setFormDetails('')
    setFormError('')
  }

  const openEdit = (item: ContentItem) => {
    setModalType(item.type)
    setEditingId(item.id)
    setFormTitle(item.title)
    setFormDescription(item.description)
    setFormCategory('')
    setFormDetails('')
    setFormError('')
  }

  const closeModal = () => {
    setModalType(null)
    setEditingId(null)
    setFormError('')
  }

  const saveContent = (status: ContentStatus) => {
    if (!formTitle.trim()) {
      setFormError('Please enter a title.')
      return
    }

    if (editingId) {
      setItems((current) =>
        current.map((item) =>
          item.id === editingId
            ? { ...item, title: formTitle.trim(), description: formDescription.trim(), status }
            : item,
        ),
      )
      setNotice(status === 'PUBLISHED' ? 'Content published successfully.' : 'Changes saved as draft.')
    } else if (modalType) {
      const newItem: ContentItem = {
        id: `${Date.now()}`,
        title: formTitle.trim(),
        description: formDescription.trim(),
        type: modalType,
        status,
        createdAt: new Date().toISOString(),
      }
      setItems((current) => [newItem, ...current])
      setNotice(status === 'PUBLISHED' ? 'Content published successfully.' : 'Content saved as draft.')
    }

    closeModal()
  }

  const togglePublish = (id: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }
          : item,
      ),
    )
    setNotice('Content status updated.')
  }

  const deleteContent = (id: string) => {
    if (!window.confirm('Are you sure you want to delete this content?')) return
    setItems((current) => current.filter((item) => item.id !== id))
    setNotice('Content deleted.')
  }

  const signOut = async () => {
    await logout()
  }

  const teacherName = user?.name?.trim() || 'Teacher'
  const firstName = teacherName.split(/\s+/)[0] || 'Teacher'
  const teacherEmail = user?.email || ''
  const counts = overview?.resourceReviewCounts ?? {}
  const pendingCount = counts.PENDING ?? pending.length
  const approvedCount = counts.APPROVED ?? 0
  const rejectedCount = counts.REJECTED ?? 0

  const filteredResources = useMemo(() => {
    const query = search.trim().toLowerCase()
    return pending.filter((resource) => {
      const matchesQuery = !query ||
        resource.title.toLowerCase().includes(query) ||
        (resource.description ?? '').toLowerCase().includes(query) ||
        resource.concepts.some((concept) =>
          `${concept.code} ${concept.title}`.toLowerCase().includes(query),
        )
      return matchesQuery && (filter === 'ALL' || resource.reviewStatus === 'PENDING')
    })
  }, [pending, search, filter])

  const filteredContent = useMemo(() => {
    const query = contentSearch.trim().toLowerCase()
    return items.filter((item) => {
      const matchesType = contentFilter === 'ALL' || item.type === contentFilter
      const matchesSearch = !query ||
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      return matchesType && matchesSearch
    })
  }, [items, contentFilter, contentSearch])

  const draftCount = items.filter((item) => item.status === 'DRAFT').length
  const publishedCount = items.filter((item) => item.status === 'PUBLISHED').length

  return (
    <div className="teacher-dashboard">
      <aside className="teacher-sidebar">
        <Link href="/" className="teacher-brand">
          <span className="teacher-brand-mark">L</span>
          <span><strong>LearnX</strong><small>INTELLIGENCE</small></span>
        </Link>

        <Link href="/" className="teacher-back-home">
          <span>←</span><span>Back to Home</span>
        </Link>

        <div className="teacher-sidebar-label">TEACHER WORKSPACE</div>
        <nav className="teacher-nav">
          <a href="#overview" className="teacher-nav-link active"><span>⌂</span> Overview</a>
          <a href="#content-studio" className="teacher-nav-link"><span>▤</span> Content Studio</a>
          <a href="#courses" className="teacher-nav-link"><span>▥</span> Courses</a>
          <a href="#recommendations" className="teacher-nav-link">
            <span>✦</span> Resource review
            {pendingCount > 0 && <span className="teacher-nav-count">{pendingCount}</span>}
          </a>
        </nav>

        <div className="teacher-sidebar-bottom">
          <div className="teacher-sidebar-note">
            <span>✦</span>
            <strong>Teach with insight.</strong>
            <p>Create content, manage courses and guide learners.</p>
          </div>
          <button className="teacher-logout" onClick={() => void signOut()}>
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
            <span className="teacher-class-label">LearnX Courses</span>
            <div className="teacher-profile-wrap">
              <button className="teacher-profile" onClick={() => setShowProfileMenu((value) => !value)} aria-expanded={showProfileMenu}>
                <span className="teacher-avatar">{firstName.charAt(0).toUpperCase()}</span>
                <span><strong>{teacherName}</strong><small>Teacher account</small></span>
                <ChevronDown size={15} />
              </button>
              {showProfileMenu && (
                <div className="teacher-profile-menu">
                  <strong>{teacherName}</strong>
                  <small>{teacherEmail}</small>
                  <button onClick={() => void signOut()}>Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="teacher-content">
          {error && <div className="teacher-notice" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
          {notice && <div className="teacher-notice" role="status"><ShieldCheck size={16} />{notice}<button onClick={() => setNotice('')}>×</button></div>}

          <section className="teacher-welcome" id="overview">
            <div>
              <span className="teacher-eyebrow">YOUR TEACHING SPACE</span>
              <h2>Good teaching starts<br />with <em>understanding.</em></h2>
              <p>Create learning content, manage courses and review submitted resources.</p>
            </div>
            <div className="teacher-welcome-art">
              <div className="teacher-art-circle" />
              <div className="teacher-art-card"><span>✦</span><strong>Teacher insights</strong><small>Create · Review · Guide</small></div>
            </div>
          </section>

          <section className="teacher-section-heading">
            <div><span className="teacher-eyebrow">WORKSPACE SUMMARY</span><h2>Teaching activity</h2></div>
            <button className="teacher-refresh" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh data
            </button>
          </section>

          {loading ? (
            <div className="teacher-loading">Loading teacher workspace…</div>
          ) : (
            <>
              <section className="teacher-stats">
                <StatCard icon="▤" label="Published courses" value={String(overview?.courses.length ?? 0)} note="Courses in the system" tone="mint" />
                <StatCard icon="◉" label="Pending reviews" value={String(pendingCount).padStart(2, '0')} note="Resources awaiting review" tone="gold" />
                <StatCard icon="✓" label="Approved resources" value={String(approvedCount)} note="Approved submissions" tone="lavender" />
                <StatCard icon="×" label="Rejected resources" value={String(rejectedCount)} note="Rejected submissions" tone="peach" />
              </section>

              {/* CONTENT STUDIO */}
              <section className="teacher-content-studio" id="content-studio">
                <div className="studio-heading">
                  <div>
                    <span className="teacher-eyebrow">CREATE & MANAGE</span>
                    <h2>Content Studio</h2>
                    <p>Build learning materials and manage everything in one place.</p>
                  </div>
                  <span className="studio-heading-icon"><Layers size={23} /></span>
                </div>

                <div className="studio-create-grid">
                  {contentTypes.map(({ type, title, description, icon: Icon, color }) => (
                    <button className="studio-create-card" key={type} onClick={() => openCreate(type)}>
                      <span className={`studio-create-icon ${color}`}><Icon size={22} /></span>
                      <span className="studio-create-text">
                        <strong>{title}</strong>
                        <small>{description}</small>
                      </span>
                      <span className="studio-create-plus"><Plus size={18} /></span>
                    </button>
                  ))}
                </div>

                <div className="studio-overview">
                  <div className="studio-overview-title">
                    <div><h3>Your content</h3><p>Manage your drafts and published materials.</p></div>
                    <span className="studio-total">{items.length} items</span>
                  </div>

                  <div className="studio-stats">
                    <div><span className="studio-stat-dot published" /><strong>{publishedCount}</strong><small>Published</small></div>
                    <div><span className="studio-stat-dot draft" /><strong>{draftCount}</strong><small>Drafts</small></div>
                    <div><span className="studio-stat-dot total" /><strong>{items.length}</strong><small>Total content</small></div>
                  </div>

                  <div className="studio-toolbar">
                    <label className="studio-search">
                      <Search size={16} />
                      <input value={contentSearch} onChange={(e) => setContentSearch(e.target.value)} placeholder="Search your content..." />
                    </label>
                    <select value={contentFilter} onChange={(e) => setContentFilter(e.target.value as typeof contentFilter)} aria-label="Filter content">
                      <option value="ALL">All content</option>
                      <option value="COURSE">Courses</option>
                      <option value="ASSESSMENT">Assessments</option>
                      <option value="QUESTION">Questions</option>
                      <option value="RESOURCE">Resources</option>
                    </select>
                  </div>

                  {filteredContent.length ? (
                    <div className="studio-content-list">
                      {filteredContent.map((item) => {
                        const typeInfo = contentTypes.find((type) => type.type === item.type)!
                        const Icon = typeInfo.icon
                        return (
                          <article className="studio-content-item" key={item.id}>
                            <span className={`studio-item-icon ${typeInfo.color}`}><Icon size={19} /></span>
                            <div className="studio-item-info">
                              <div className="studio-item-title">
                                <strong>{item.title}</strong>
                                <span className={`studio-status ${item.status.toLowerCase()}`}>{item.status}</span>
                              </div>
                              <p>{item.description || typeInfo.title}</p>
                              <small>{item.type.charAt(0) + item.type.slice(1).toLowerCase()} · {new Date(item.createdAt).toLocaleDateString()}</small>
                            </div>
                            <div className="studio-item-actions">
                              <button title="Edit" onClick={() => openEdit(item)}><Pencil size={16} /></button>
                              <button title={item.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'} onClick={() => togglePublish(item.id)}>
                                {item.status === 'PUBLISHED' ? <Eye size={16} /> : <Send size={16} />}
                              </button>
                              <button className="delete" title="Delete" onClick={() => deleteContent(item.id)}><Trash2 size={16} /></button>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="studio-empty">
                      <div><FileText size={25} /></div>
                      <strong>{contentSearch ? 'No matching content' : 'Your content space is ready'}</strong>
                      <p>{contentSearch ? 'Try another search term.' : 'Create your first course, assessment, question or resource.'}</p>
                      {!contentSearch && <button onClick={() => openCreate('COURSE')}><Plus size={16} /> Create your first content</button>}
                    </div>
                  )}
                </div>
              </section>

              <section className="teacher-panel teacher-courses-panel" id="courses">
                <div className="teacher-panel-heading">
                  <div><span className="teacher-eyebrow">YOUR TEACHING SPACE</span><h3>Course overview</h3><p>Courses and learning content currently available in LearnX.</p></div>
                </div>
                {overview?.courses.length ? (
                  <div className="teacher-course-grid">
                    {overview.courses.map((course) => (
                      <article className="teacher-course-card" key={course.id}>
                        <span className="teacher-course-icon"><BookOpen size={20} /></span>
                        <h4>{course.title}</h4>
                        <p>{course.subject} · {course.classLevel}</p>
                        <div className="teacher-course-meta"><span>{course.activeConceptCount} concepts</span><span>{course.activeQuestionCount} questions</span></div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No courses available" text="There are no course records available for this teacher account." />
                )}
              </section>

              <section className="teacher-review-layout" id="recommendations">
                <article className="teacher-panel teacher-review-panel">
                  <div className="teacher-panel-heading teacher-review-heading">
                    <div><span className="teacher-eyebrow">CONTENT QUALITY</span><h3>Resource review queue</h3><p>Inspect and approve or reject submitted learning resources.</p></div>
                    <span className="teacher-review-count">{pending.length} pending</span>
                  </div>
                  <div className="teacher-table-controls">
                    <label className="teacher-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search resources..." /></label>
                    <select value={filter} onChange={(event) => setFilter(event.target.value as ReviewFilter)} aria-label="Filter resources">
                      <option value="ALL">All pending</option><option value="PENDING">Pending only</option>
                    </select>
                  </div>
                  {filteredResources.length ? (
                    <div className="teacher-recommendation-list">
                      {filteredResources.map((resource) => (
                        <article className={`teacher-recommendation ${selected?.id === resource.id ? 'selected' : ''}`} key={resource.id}>
                          <div className="teacher-recommendation-icon"><FileCheck2 size={18} /></div>
                          <div className="teacher-recommendation-info">
                            <div className="teacher-recommendation-meta"><strong>{resource.title}</strong><span>{resource.resourceType.replaceAll('_', ' ')}</span></div>
                            <p>{resource.description || 'No description provided.'}</p>
                            <small>{resource.concepts.map((concept) => concept.code).join(', ') || 'No concept tags'}</small>
                          </div>
                          <div className="teacher-recommendation-actions">
                            <button className="teacher-inspect" onClick={() => void inspect(resource.id)}><Eye size={15} /> Inspect</button>
                            <button className="teacher-approve" disabled={busy === resource.id} onClick={() => void approve(resource.id)}><Check size={15} /> Approve</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <EmptyState title={search ? 'No matching resources' : 'Review queue is clear'} text={search ? 'Try another search term.' : 'There are no pending resources to review right now.'} />
                  )}
                </article>

                <article className="teacher-panel teacher-inspector-panel">
                  <div className="teacher-panel-heading"><div><span className="teacher-eyebrow">RESOURCE DETAILS</span><h3>Resource inspector</h3><p>Review the submission before making a decision.</p></div></div>
                  {!selected ? (
                    <div className="teacher-inspector-empty"><Eye size={30} /><strong>Select a resource</strong><p>Choose a pending submission from the review queue to inspect its details.</p></div>
                  ) : (
                    <div className="teacher-inspector-content">
                      <span className="teacher-status warning">{selected.reviewStatus}</span>
                      <h4>{selected.title}</h4>
                      <p>{selected.description || 'No description provided.'}</p>
                      <div className="teacher-resource-details"><span>Type</span><strong>{selected.resourceType.replaceAll('_', ' ')}</strong><span>Language</span><strong>{selected.language}</strong><span>Submitted</span><strong>{new Date(selected.createdAt).toLocaleDateString()}</strong></div>
                      <a className="teacher-resource-link" href={selected.contentOrUrl} target="_blank" rel="noreferrer">Open submitted content <span>↗</span></a>
                      <div className="teacher-tags">{selected.concepts.map((concept) => <span key={concept.id}>{concept.code}: {concept.title}</span>)}</div>
                      <label className="teacher-label" htmlFor="teacher-reject-reason">Rejection reason</label>
                      <textarea id="teacher-reject-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain what needs to be improved…" rows={4} />
                      <div className="teacher-inspector-actions">
                        <button className="teacher-approve" disabled={busy === selected.id} onClick={() => void approve(selected.id)}><Check size={15} /> Approve</button>
                        <button className="teacher-reject" disabled={busy === selected.id} onClick={() => void reject(selected.id)}><X size={15} /> Reject</button>
                      </div>
                    </div>
                  )}
                </article>
              </section>
            </>
          )}
        </div>
      </main>

      {/* CREATE / EDIT MODAL */}
      {modalType && (
        <div className="studio-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal() }}>
          <div className="studio-modal">
            <div className="studio-modal-header">
              <div>
                <span className="teacher-eyebrow">{editingId ? 'UPDATE CONTENT' : 'CONTENT CREATION'}</span>
                <h2>{editingId ? 'Edit' : 'Create'} {modalType.toLowerCase()}</h2>
                <p>Fill in the details below to prepare your content.</p>
              </div>
              <button className="studio-modal-close" onClick={closeModal} aria-label="Close"><X size={19} /></button>
            </div>

            <div className="studio-modal-body">
              <label>Title <span>*</span>
                <input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder={`Enter ${modalType.toLowerCase()} title`} autoFocus />
              </label>

              <label>Description
                <textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} rows={3} placeholder="Write a short description..." />
              </label>

              {modalType === 'COURSE' && (
                <>
                  <label>Subject
                    <input value={formCategory} onChange={(e) => setFormCategory(e.target.value)} placeholder="e.g. Mathematics, Science" />
                  </label>
                  <label>Course details
                    <textarea value={formDetails} onChange={(e) => setFormDetails(e.target.value)} rows={3} placeholder="Add course outline or learning objectives..." />
                  </label>
                </>
              )}

              {modalType === 'ASSESSMENT' && (
                <>
                  <label>Assessment type
                    <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)}>
                      <option value="">Select type</option><option>Quiz</option><option>Assignment</option><option>Exam</option><option>Practice test</option>
                    </select>
                  </label>
                  <label>Instructions
                    <textarea value={formDetails} onChange={(e) => setFormDetails(e.target.value)} rows={3} placeholder="Write assessment instructions..." />
                  </label>
                </>
              )}

              {modalType === 'QUESTION' && (
                <>
                  <label>Question type
                    <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)}>
                      <option value="">Select type</option><option>Multiple choice</option><option>True / False</option><option>Short answer</option><option>Long answer</option>
                    </select>
                  </label>
                  <label>Answer / Options
                    <textarea value={formDetails} onChange={(e) => setFormDetails(e.target.value)} rows={4} placeholder="Add answer or question options..." />
                  </label>
                </>
              )}

              {modalType === 'RESOURCE' && (
                <>
                  <label>Resource type
                    <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)}>
                      <option value="">Select type</option><option>Document</option><option>Video</option><option>Article</option><option>Presentation</option><option>External link</option>
                    </select>
                  </label>
                  <label>Resource URL
                    <input value={formDetails} onChange={(e) => setFormDetails(e.target.value)} placeholder="https://..." />
                  </label>
                </>
              )}

              {formError && <p className="studio-form-error">{formError}</p>}
            </div>

            <div className="studio-modal-footer">
              <button className="studio-cancel" onClick={closeModal}>Cancel</button>
              <button className="studio-save-draft" onClick={() => saveContent('DRAFT')}>Save as Draft</button>
              <button className="studio-publish" onClick={() => saveContent('PUBLISHED')}><Send size={15} /> Publish</button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        .teacher-content-studio { margin: 28px 0; }
        .studio-heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
        .studio-heading h2 { font-size:25px; margin:7px 0 5px; color:var(--text-primary,#172b27); }
        .studio-heading p { color:var(--text-muted,#71817b); font-size:13px; margin:0; }
        .studio-heading-icon { width:48px; height:48px; border-radius:15px; display:grid; place-items:center; background:#e7f5ee; color:#25845e; }
        .studio-create-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:13px; margin-bottom:23px; }
        .studio-create-card { display:flex; align-items:center; gap:12px; text-align:left; padding:17px 14px; min-height:100px; background:#fff; border:1px solid #e8eeea; border-radius:15px; cursor:pointer; transition:transform .2s,border-color .2s,box-shadow .2s; }
        .studio-create-card:hover { transform:translateY(-3px); border-color:#a7d8bf; box-shadow:0 9px 24px #1c604014; }
        .studio-create-icon,.studio-item-icon { width:42px; height:42px; flex-shrink:0; display:grid; place-items:center; border-radius:12px; }
        .studio-create-icon.mint,.studio-item-icon.mint { background:#e4f5eb; color:#25845e; }
        .studio-create-icon.purple,.studio-item-icon.purple { background:#f0eaff; color:#8060c7; }
        .studio-create-icon.blue,.studio-item-icon.blue { background:#e7f0ff; color:#477ac1; }
        .studio-create-icon.orange,.studio-item-icon.orange { background:#fff0e3; color:#c77b35; }
        .studio-create-text { display:flex; flex-direction:column; gap:5px; flex:1; min-width:0; }
        .studio-create-text strong { font-size:13px; color:#253b34; }
        .studio-create-text small { color:#84918b; font-size:11px; line-height:1.4; }
        .studio-create-plus { color:#81918a; }
        .studio-overview { background:#fff; border:1px solid #e8eeea; border-radius:17px; padding:21px; }
        .studio-overview-title { display:flex; justify-content:space-between; align-items:center; gap:12px; }
        .studio-overview-title h3 { margin:0 0 5px; font-size:17px; color:#20372f; }
        .studio-overview-title p { margin:0; font-size:12px; color:#84918b; }
        .studio-total { font-size:11px; background:#f0f5f1; color:#537364; padding:7px 11px; border-radius:20px; }
        .studio-stats { display:flex; gap:30px; padding:17px 0; margin-top:12px; border-bottom:1px solid #edf1ee; }
        .studio-stats > div { display:grid; grid-template-columns:9px auto; column-gap:8px; align-items:center; }
        .studio-stats strong { font-size:19px; color:#253b34; }
        .studio-stats small { grid-column:2; color:#89958f; font-size:11px; }
        .studio-stat-dot { width:8px; height:8px; border-radius:50%; grid-row:1 / span 2; }
        .studio-stat-dot.published { background:#37a875; }
        .studio-stat-dot.draft { background:#e5a84e; }
        .studio-stat-dot.total { background:#8294a8; }
        .studio-toolbar { display:flex; gap:10px; margin:17px 0; }
        .studio-search { flex:1; display:flex; align-items:center; gap:9px; border:1px solid #e5ebe7; border-radius:10px; padding:0 12px; color:#82918a; }
        .studio-search input { width:100%; height:39px; border:0; outline:0; background:transparent; color:#253b34; font-size:12px; }
        .studio-toolbar select { border:1px solid #e5ebe7; border-radius:10px; padding:0 12px; background:#fff; color:#52645b; font-size:12px; min-width:145px; }
        .studio-content-list { display:flex; flex-direction:column; }
        .studio-content-item { display:flex; align-items:center; gap:13px; padding:15px 3px; border-bottom:1px solid #eff2f0; }
        .studio-content-item:last-child { border-bottom:0; }
        .studio-item-info { flex:1; min-width:0; }
        .studio-item-title { display:flex; align-items:center; flex-wrap:wrap; gap:9px; }
        .studio-item-title strong { font-size:13px; color:#2a3c34; }
        .studio-item-info p { margin:5px 0; font-size:11px; color:#7c8982; }
        .studio-item-info small { font-size:10px; color:#a0aaa4; }
        .studio-status { font-size:9px; font-weight:700; letter-spacing:.4px; border-radius:20px; padding:4px 8px; }
        .studio-status.published { color:#25845e; background:#e5f5ec; }
        .studio-status.draft { color:#ad792b; background:#fff3df; }
        .studio-item-actions { display:flex; gap:6px; }
        .studio-item-actions button { width:33px; height:33px; display:grid; place-items:center; border:1px solid #e9eeea; border-radius:9px; background:#fff; color:#708078; cursor:pointer; transition:.2s; }
        .studio-item-actions button:hover { background:#eff7f2; color:#25845e; border-color:#c5e2d1; }
        .studio-item-actions button.delete:hover { background:#fff0ee; color:#d45f55; border-color:#f3cbc6; }
        .studio-empty { padding:36px 15px; text-align:center; }
        .studio-empty > div { width:49px; height:49px; margin:0 auto 12px; display:grid; place-items:center; border-radius:15px; background:#eff6f1; color:#63977b; }
        .studio-empty strong { display:block; font-size:14px; color:#34483e; }
        .studio-empty p { font-size:12px; color:#8b9891; margin:7px 0 15px; }
        .studio-empty button { display:inline-flex; align-items:center; gap:7px; padding:9px 13px; border:0; border-radius:9px; background:#237c59; color:#fff; font-size:11px; cursor:pointer; }
        .studio-modal-overlay { position:fixed; inset:0; z-index:1000; background:rgba(16,30,24,.48); backdrop-filter:blur(5px); display:flex; align-items:center; justify-content:center; padding:20px; }
        .studio-modal { width:min(100%,540px); max-height:90vh; overflow:auto; background:#fff; border-radius:18px; box-shadow:0 25px 80px #10251c35; animation:studio-in .2s ease-out; }
        @keyframes studio-in { from { opacity:0; transform:translateY(12px) scale(.98); } to { opacity:1; transform:translateY(0) scale(1); } }
        .studio-modal-header { display:flex; justify-content:space-between; align-items:flex-start; padding:23px 25px 18px; border-bottom:1px solid #edf1ee; }
        .studio-modal-header h2 { text-transform:capitalize; font-size:21px; color:#21392f; margin:6px 0; }
        .studio-modal-header p { font-size:12px; color:#85918a; margin:0; }
        .studio-modal-close { border:0; background:#f2f5f3; color:#63736a; width:34px; height:34px; border-radius:10px; display:grid; place-items:center; cursor:pointer; }
        .studio-modal-body { display:flex; flex-direction:column; gap:15px; padding:22px 25px; }
        .studio-modal-body label { display:flex; flex-direction:column; gap:7px; font-size:12px; font-weight:600; color:#405349; }
        .studio-modal-body label span { display:inline; color:#d45f55; }
        .studio-modal-body input,.studio-modal-body textarea,.studio-modal-body select { width:100%; box-sizing:border-box; border:1px solid #e2e9e4; border-radius:9px; padding:11px 12px; outline:none; color:#30453a; background:#fff; font:inherit; font-size:12px; resize:vertical; }
        .studio-modal-body input:focus,.studio-modal-body textarea:focus,.studio-modal-body select:focus { border-color:#76b895; box-shadow:0 0 0 3px #45a87816; }
        .studio-form-error { color:#c94f48; font-size:12px; margin:0; }
        .studio-modal-footer { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:9px; padding:17px 25px 22px; border-top:1px solid #edf1ee; }
        .studio-modal-footer button { display:inline-flex; align-items:center; justify-content:center; gap:7px; border-radius:9px; padding:10px 13px; font-size:11px; font-weight:600; cursor:pointer; transition:.2s; }
        .studio-cancel { border:1px solid #e5ebe7; background:#fff; color:#687970; }
        .studio-save-draft { border:1px solid #dce8df; background:#f2f7f3; color:#527361; }
        .studio-publish { border:1px solid #237c59; background:#237c59; color:#fff; }
        .studio-modal-footer button:hover { transform:translateY(-1px); filter:brightness(.97); }
        @media(max-width:1100px) { .studio-create-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:650px) {
          .studio-create-grid { grid-template-columns:1fr; }
          .studio-heading h2 { font-size:22px; }
          .studio-overview { padding:15px; }
          .studio-stats { gap:15px; justify-content:space-between; }
          .studio-toolbar { flex-direction:column; }
          .studio-toolbar select { min-height:39px; }
          .studio-content-item { align-items:flex-start; flex-wrap:wrap; }
          .studio-item-actions { margin-left:54px; }
          .studio-modal-footer { justify-content:stretch; }
          .studio-modal-footer button { flex:1; }
          .studio-modal-header,.studio-modal-body { padding-left:18px; padding-right:18px; }
        }
      `}</style>
    </div>
  )
}

function StatCard({ icon, label, value, note, tone }: { icon: string; label: string; value: string; note: string; tone: string }) {
  return <article className="teacher-stat-card"><div className="teacher-stat-top"><span className={`teacher-stat-icon ${tone}`}>{icon}</span><span>{label}</span></div><strong className="teacher-stat-value">{value}</strong><small>{note}</small></article>
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="teacher-empty"><GraduationCap size={26} /><strong>{title}</strong><p>{text}</p></div>
}

export default function TeacherDashboardPage() {
  return <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN']}><TeacherDashboard /></ProtectedRoute>
}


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
  type AssessmentType,
  type Difficulty,
  type ResourceType,
  type TeacherAssessmentDto,
  type TeacherConceptDto,
  type TeacherCourseDto,
  type TeacherOverviewDto,
  type TeacherQuestionDto,
  type TeacherResourceDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'

type ReviewFilter = 'ALL' | 'PENDING'
type ContentType = 'COURSE' | 'ASSESSMENT' | 'QUESTION' | 'RESOURCE' | 'CONCEPT'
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
  { type: 'CONCEPT', title: 'Add Concept', description: 'Define course learning concepts', icon: BookOpen, color: 'indigo' },
]

function TeacherDashboard() {
  const { user, logout } = useAuth()
  const [overview, setOverview] = useState<TeacherOverviewDto | null>(null)
  const [courses, setCourses] = useState<TeacherCourseDto[]>([])
  const [assessments, setAssessments] = useState<TeacherAssessmentDto[]>([])
  const [questions, setQuestions] = useState<TeacherQuestionDto[]>([])
  const [courseConcepts, setCourseConcepts] = useState<TeacherConceptDto[]>([])
  const [loadingConcepts, setLoadingConcepts] = useState(false)
  const [pending, setPending] = useState<TeacherResourceDto[]>([])
  const [selected, setSelected] = useState<TeacherResourceDto | null>(null)
  const [reason, setReason] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ReviewFilter>('ALL')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [contentFilter, setContentFilter] = useState<'ALL' | ContentType>('ALL')
  const [contentSearch, setContentSearch] = useState('')
  const [modalType, setModalType] = useState<ContentType | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formCourseId, setFormCourseId] = useState('')
  const [formSubject, setFormSubject] = useState('')
  const [formClassLevel, setFormClassLevel] = useState('')
  const [formCurriculum, setFormCurriculum] = useState('NCTB')
  const [formLanguage, setFormLanguage] = useState('bn-en')
  const [formAssessmentType, setFormAssessmentType] = useState<AssessmentType>('PRACTICE')
  const [formMaxItems, setFormMaxItems] = useState('1')
  const [formSelectedQuestionIds, setFormSelectedQuestionIds] = useState<string[]>([])
  const [formQuestionType, setFormQuestionType] = useState<'MCQ' | 'SHORT_ANSWER'>('MCQ')
  const [formDifficulty, setFormDifficulty] = useState<Difficulty>('MEDIUM')
  const [formOptionsText, setFormOptionsText] = useState('A: \nB: \nC: \nD: ')
  const [formAnswerKey, setFormAnswerKey] = useState('A')
  const [formExplanation, setFormExplanation] = useState('')
  const [formSelectedConceptIds, setFormSelectedConceptIds] = useState<string[]>([])
  const [formResourceType, setFormResourceType] = useState<ResourceType>('ARTICLE')
  const [formResourceUrl, setFormResourceUrl] = useState('')
  const [formConceptCode, setFormConceptCode] = useState('')
  const [formConceptTitle, setFormConceptTitle] = useState('')
  const [formConceptDescription, setFormConceptDescription] = useState('')
  const [formConceptOrderIndex, setFormConceptOrderIndex] = useState('0')
  const [formConceptIsActive, setFormConceptIsActive] = useState(true)
  const [formConceptPrerequisiteIds, setFormConceptPrerequisiteIds] = useState<string[]>([])
  const [formError, setFormError] = useState('')
  const [showProfileMenu, setShowProfileMenu] = useState(false)

  const formatApiError = (e: unknown, fallback: string) => {
    if (e instanceof ApiError) {
      if (e.errors && e.errors.length > 0) {
        return `${e.message}: ${e.errors.map((err) => err.message).join('; ')}`
      }
      return e.message
    }
    return fallback
  }

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true)
    setError('')

    try {
      const [o, p, c, a, q] = await Promise.all([
        teacherApi.overview(),
        teacherApi.pendingResources(),
        teacherApi.listCourses(),
        teacherApi.listAssessments(),
        teacherApi.listQuestions(),
      ])
      setOverview(o)
      setPending(p.resources)
      setCourses(c.courses)
      setAssessments(a.assessments)
      setQuestions(q.questions)
    } catch (e) {
      setError(formatApiError(e, 'Unable to load teacher workspace.'))
    } finally {
      if (showLoader) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user && (user.role === 'TEACHER' || user.role === 'ADMIN')) {
      const timer = window.setTimeout(() => {
        void load()
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [user, load])

  useEffect(() => {
    if (!modalType || (modalType !== 'QUESTION' && modalType !== 'RESOURCE' && modalType !== 'ASSESSMENT' && modalType !== 'CONCEPT') || !formCourseId) {
      return
    }
    let active = true
    teacherApi
      .listCourseConcepts(formCourseId)
      .then((res) => {
        if (active) {
          setCourseConcepts(res.concepts)
          setLoadingConcepts(false)
        }
      })
      .catch(() => {
        if (active) {
          setCourseConcepts([])
          setLoadingConcepts(false)
        }
      })
    return () => {
      active = false
    }
  }, [modalType, formCourseId])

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
    const defaultCourseId = courses[0]?.id ?? ''
    setModalType(type)
    setEditingId(null)
    setFormTitle('')
    setFormDescription('')
    setFormCourseId(defaultCourseId)
    setFormSubject('')
    setFormClassLevel('')
    setFormCurriculum('NCTB')
    setFormLanguage('bn-en')
    setFormAssessmentType('PRACTICE')
    setFormMaxItems('1')
    setFormSelectedQuestionIds([])
    setFormQuestionType('MCQ')
    setFormDifficulty('MEDIUM')
    setFormOptionsText('A: \nB: \nC: \nD: ')
    setFormAnswerKey('A')
    setFormExplanation('')
    setFormSelectedConceptIds([])
    setCourseConcepts([])
    setLoadingConcepts(Boolean(defaultCourseId && (type === 'QUESTION' || type === 'RESOURCE' || type === 'CONCEPT')))
    setFormResourceType('ARTICLE')
    setFormResourceUrl('')
    setFormConceptCode('')
    setFormConceptTitle('')
    setFormConceptDescription('')
    setFormConceptOrderIndex('0')
    setFormConceptIsActive(true)
    setFormConceptPrerequisiteIds([])
    setFormError('')
  }

  const openEdit = (item: ContentItem) => {
    setFormError('')
    setEditingId(item.id)
    setModalType(item.type)

    if (item.type === 'COURSE') {
      const course = courses.find((c) => c.id === item.id)
      if (!course) return
      setFormTitle(course.title)
      setFormDescription(course.description ?? '')
      setFormSubject(course.subject)
      setFormClassLevel(course.classLevel)
      setFormCurriculum(course.curriculum)
      setFormLanguage(course.language)
      return
    }

    if (item.type === 'ASSESSMENT') {
      const assessment = assessments.find((a) => a.id === item.id)
      if (!assessment) return
      setFormCourseId(assessment.courseId)
      setFormTitle(assessment.title)
      setFormDescription(assessment.description ?? '')
      setFormAssessmentType(assessment.type)
      setFormMaxItems(String(assessment.maxItems))
      setFormSelectedQuestionIds(assessment.questions.map((q) => q.questionId))
      setFormSelectedConceptIds(assessment.concepts.map((c) => c.conceptId))
      setCourseConcepts([])
      setLoadingConcepts(Boolean(assessment.courseId))
      return
    }

    if (item.type === 'QUESTION') {
      const question = questions.find((q) => q.id === item.id)
      if (!question) return
      setFormCourseId(question.courseId)
      setFormTitle(question.stem)
      setFormDescription('')
      setFormQuestionType(question.questionType)
      setFormDifficulty(question.difficulty)
      setFormOptionsText(question.options.map((o) => `${o.id}: ${o.text}`).join('\n'))
      setFormAnswerKey(question.answerKey)
      setFormExplanation(question.explanation)
      setFormSelectedConceptIds(question.concepts.map((c) => c.conceptId))
      return
    }

    if (item.type === 'CONCEPT') {
      const concept = courseConcepts.find((c) => c.id === item.id)
      if (!concept) return
      setFormCourseId(concept.courseId)
      setFormConceptCode(concept.code)
      setFormConceptTitle(concept.title)
      setFormConceptDescription(concept.description)
      setFormConceptOrderIndex(String(concept.orderIndex))
      setFormConceptIsActive(concept.isActive)
      setFormConceptPrerequisiteIds(concept.prerequisiteConceptIds ?? [])
      setEditingId(item.id)
      setModalType('CONCEPT')
      return
    }

    // Resource review uses the existing inspect / approve / reject workflow
    const resource = pending.find((r) => r.id === item.id)
    if (resource) {
      setModalType(null)
      setEditingId(null)
      void inspect(resource.id)
    }
  }

  const closeModal = () => {
    if (saving) return
    setModalType(null)
    setEditingId(null)
    setFormError('')
  }

  const parseOptions = (raw: string): Array<{ id: string; text: string }> => {
    return raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const sepIndex = line.indexOf(':')
        if (sepIndex > 0) {
          return {
            id: line.slice(0, sepIndex).trim(),
            text: line.slice(sepIndex + 1).trim(),
          }
        }
        return {
          id: String.fromCharCode(65 + index),
          text: line,
        }
      })
      .filter((opt) => opt.id.length > 0 && opt.text.length > 0)
  }

  const toggleIdInList = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id]

  const saveContent = async (status: ContentStatus) => {
    if (!modalType || saving) return
    setFormError('')
    setError('')
    setNotice('')

    setSaving(true)
    try {
      if (modalType === 'COURSE') {
        if (!formTitle.trim()) {
          setFormError('Course title is required.')
          return
        }
        if (!formSubject.trim()) {
          setFormError('Subject is required.')
          return
        }
        if (!formClassLevel.trim()) {
          setFormError('Class level is required.')
          return
        }

        const payload = {
          title: formTitle.trim(),
          description: formDescription.trim() || null,
          subject: formSubject.trim(),
          classLevel: formClassLevel.trim(),
          curriculum: formCurriculum.trim() || null,
          language: formLanguage.trim() || null,
          isPublished: status === 'PUBLISHED',
        }

        if (editingId) {
          await teacherApi.updateCourse(editingId, payload)
          setNotice(status === 'PUBLISHED' ? 'Course updated and published.' : 'Course saved as draft.')
        } else {
          await teacherApi.createCourse(payload)
          setNotice(status === 'PUBLISHED' ? 'Course created and published.' : 'Course saved as draft.')
        }
      } else if (modalType === 'ASSESSMENT') {
        if (!formCourseId) {
          setFormError('Please select a course.')
          return
        }
        if (!formTitle.trim()) {
          setFormError('Assessment title is required.')
          return
        }
        if (formSelectedQuestionIds.length === 0) {
          setFormError('Select at least one active question from this course.')
          return
        }
        const maxItems = Number(formMaxItems)
        if (!Number.isInteger(maxItems) || maxItems < 1) {
          setFormError('Max items must be a positive integer.')
          return
        }
        if (maxItems > formSelectedQuestionIds.length) {
          setFormError('Max items cannot exceed the number of selected questions.')
          return
        }
        if (formSelectedConceptIds.length === 0) {
          setFormError('Select at least one concept for this assessment.')
          return
        }

        const payload = {
          title: formTitle.trim(),
          description: formDescription.trim() || null,
          type: formAssessmentType,
          maxItems,
          questionIds: formSelectedQuestionIds,
          conceptIds: formSelectedConceptIds,
          isPublished: status === 'PUBLISHED',
        }

        if (editingId) {
          await teacherApi.updateAssessment(editingId, payload)
          setNotice(status === 'PUBLISHED' ? 'Assessment updated and published.' : 'Assessment saved as draft.')
        } else {
          await teacherApi.createAssessment(formCourseId, payload)
          setNotice(status === 'PUBLISHED' ? 'Assessment created and published.' : 'Assessment saved as draft.')
        }
      } else if (modalType === 'QUESTION') {
        if (!formCourseId) {
          setFormError('Please select a course.')
          return
        }
        if (!formTitle.trim()) {
          setFormError('Question stem is required.')
          return
        }
        const parsedOptions =
          formQuestionType === 'SHORT_ANSWER' ? [] : parseOptions(formOptionsText)
        if (formQuestionType === 'MCQ' && parsedOptions.length < 2) {
          setFormError('Provide at least 2 options (format: "A: Option text" per line).')
          return
        }
        if (!formAnswerKey.trim()) {
          setFormError('Correct answer key is required (e.g. A).')
          return
        }
        if (!formExplanation.trim()) {
          setFormError('Explanation is required.')
          return
        }
        if (formSelectedConceptIds.length === 0) {
          setFormError('Select at least one concept for this question.')
          return
        }

        const payload = {
          questionType: formQuestionType,
          difficulty: formDifficulty,
          stem: formTitle.trim(),
          options: parsedOptions,
          answerKey: formAnswerKey.trim(),
          explanation: formExplanation.trim(),
          status: (status === 'PUBLISHED' ? 'ACTIVE' : 'DRAFT') as 'ACTIVE' | 'DRAFT',
          conceptIds: formSelectedConceptIds,
        }

        if (editingId) {
          await teacherApi.updateQuestion(editingId, payload)
          setNotice(status === 'PUBLISHED' ? 'Question updated and activated.' : 'Question saved as draft.')
        } else {
          await teacherApi.createQuestion(formCourseId, payload)
          setNotice(status === 'PUBLISHED' ? 'Question created and activated.' : 'Question saved as draft.')
        }
      } else if (modalType === 'RESOURCE') {
        if (!formTitle.trim()) {
          setFormError('Resource title is required.')
          return
        }
        if (!formResourceUrl.trim()) {
          setFormError('Resource URL or content is required.')
          return
        }

        await teacherApi.createResource({
          title: formTitle.trim(),
          description: formDescription.trim() || null,
          resourceType: formResourceType,
          contentOrUrl: formResourceUrl.trim(),
          language: formLanguage.trim() || 'bn-en',
          conceptIds: formSelectedConceptIds,
        })
        setNotice('Resource submitted for review. It is now in the pending review queue.')
      } else if (modalType === 'CONCEPT') {
        if (!formCourseId) {
          setFormError('Please select a course.')
          return
        }
        if (!formConceptCode.trim()) {
          setFormError('Concept code is required.')
          return
        }
        if (!formConceptTitle.trim()) {
          setFormError('Concept title is required.')
          return
        }
        if (!formConceptDescription.trim()) {
          setFormError('Concept description is required.')
          return
        }
        const orderIndex = Number(formConceptOrderIndex)
        if (!Number.isInteger(orderIndex) || orderIndex < 0) {
          setFormError('Order index must be a non-negative integer.')
          return
        }

        const payload = {
          code: formConceptCode.trim(),
          title: formConceptTitle.trim(),
          description: formConceptDescription.trim(),
          orderIndex,
          isActive: formConceptIsActive,
        }

        if (editingId) {
          await teacherApi.updateConcept(editingId, payload)
          setNotice('Concept updated successfully.')
        } else {
          await teacherApi.createConcept(formCourseId, payload)
          setNotice('Concept created successfully.')
        }
      }

      setModalType(null)
      setEditingId(null)
      await load(false)
    } catch (e) {
      setFormError(formatApiError(e, 'Unable to save content. Please verify your inputs.'))
    } finally {
      setSaving(false)
    }
  }

  const deleteConcept = async (conceptId: string) => {
    if (!window.confirm('Are you sure you want to delete this concept?')) return
    setBusy(conceptId)
    setError('')
    setNotice('')
    try {
      await teacherApi.deleteConcept(conceptId)
      setNotice('Concept deleted.')
      await load(false)
    } catch (e) {
      setError(formatApiError(e, 'Unable to delete concept.'))
    } finally {
      setBusy(null)
    }
  }

  const togglePublish = async (item: ContentItem) => {
    setBusy(item.id)
    setError('')
    setNotice('')
    try {
      if (item.type === 'COURSE') {
        await teacherApi.updateCourse(item.id, { isPublished: item.status !== 'PUBLISHED' })
        setNotice(item.status === 'PUBLISHED' ? 'Course unpublished.' : 'Course published.')
      } else if (item.type === 'ASSESSMENT') {
        await teacherApi.updateAssessment(item.id, { isPublished: item.status !== 'PUBLISHED' })
        setNotice(item.status === 'PUBLISHED' ? 'Assessment unpublished.' : 'Assessment published.')
      } else if (item.type === 'QUESTION') {
        const nextStatus = item.status === 'PUBLISHED' ? 'DRAFT' : 'ACTIVE'
        await teacherApi.setQuestionStatus(item.id, nextStatus)
        setNotice(nextStatus === 'ACTIVE' ? 'Question activated.' : 'Question moved to draft.')
      } else if (item.type === 'CONCEPT') {
        const nextActive = item.status !== 'PUBLISHED'
        await teacherApi.updateConcept(item.id, { isActive: nextActive })
        setNotice(nextActive ? 'Concept activated.' : 'Concept set to draft.')
      } else {
        await inspect(item.id)
        return
      }
      await load(false)
    } catch (e) {
      setError(formatApiError(e, 'Unable to update content status.'))
    } finally {
      setBusy(null)
    }
  }

  const deleteContent = async (item: ContentItem) => {
    if (item.type === 'RESOURCE') return
    if (!window.confirm('Are you sure you want to delete this content?')) return
    setBusy(item.id)
    setError('')
    setNotice('')
    try {
      if (item.type === 'COURSE') {
        await teacherApi.deleteCourse(item.id)
      } else if (item.type === 'ASSESSMENT') {
        await teacherApi.deleteAssessment(item.id)
      } else if (item.type === 'QUESTION') {
        await teacherApi.deleteQuestion(item.id)
      } else if (item.type === 'CONCEPT') {
        await deleteConcept(item.id)
        setBusy(null)
        return
      }
      setNotice('Content deleted.')
      await load(false)
    } catch (e) {
      setError(formatApiError(e, 'Unable to delete content.'))
    } finally {
      setBusy(null)
    }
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

  const items = useMemo<ContentItem[]>(() => {
    const courseItems: ContentItem[] = courses.map((course) => ({
      id: course.id,
      title: course.title,
      description: `${course.subject} · ${course.classLevel}${course.description ? ` — ${course.description}` : ''}`,
      type: 'COURSE',
      status: course.isPublished ? 'PUBLISHED' : 'DRAFT',
      createdAt: course.createdAt,
    }))
    const assessmentItems: ContentItem[] = assessments.map((assessment) => ({
      id: assessment.id,
      title: assessment.title,
      description: `${assessment.type} · ${assessment.maxItems} items`,
      type: 'ASSESSMENT',
      status: assessment.isPublished ? 'PUBLISHED' : 'DRAFT',
      createdAt: assessment.createdAt,
    }))
    const questionItems: ContentItem[] = questions.map((question) => ({
      id: question.id,
      title: question.stem,
      description: `${question.questionType} · ${question.difficulty}`,
      type: 'QUESTION',
      status: question.status === 'ACTIVE' ? 'PUBLISHED' : 'DRAFT',
      createdAt: question.createdAt,
    }))
    const resourceItems: ContentItem[] = pending.map((resource) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description || resource.resourceType.replaceAll('_', ' '),
      type: 'RESOURCE',
      status: 'DRAFT',
      createdAt: resource.createdAt,
    }))
    const conceptItems: ContentItem[] = courseConcepts.map((concept) => ({
      id: concept.id,
      title: concept.title,
      description: `${concept.code} · ${concept.description}`,
      type: 'CONCEPT',
      status: concept.isActive ? 'PUBLISHED' : 'DRAFT',
      createdAt: concept.createdAt,
    }))
    return [...courseItems, ...assessmentItems, ...questionItems, ...resourceItems, ...conceptItems]
  }, [courses, assessments, questions, pending, courseConcepts])

  const activeQuestionsForCourse = useMemo(
    () => questions.filter((q) => q.courseId === formCourseId && q.status === 'ACTIVE'),
    [questions, formCourseId],
  )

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
                              <button title={item.type === 'RESOURCE' ? 'Inspect' : 'Edit'} disabled={busy === item.id} onClick={() => openEdit(item)}><Pencil size={16} /></button>
                              {item.type !== 'RESOURCE' && (
                                <button title={item.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'} disabled={busy === item.id} onClick={() => void togglePublish(item)}>
                                  {item.status === 'PUBLISHED' ? <Eye size={16} /> : <Send size={16} />}
                                </button>
                              )}
                              {item.type !== 'RESOURCE' && (
                                <button className="delete" title="Delete" disabled={busy === item.id} onClick={() => void deleteContent(item)}><Trash2 size={16} /></button>
                              )}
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
              <label>{modalType === 'QUESTION' ? 'Question stem' : 'Title'} <span>*</span>
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={modalType === 'QUESTION' ? 'Enter the question text' : `Enter ${modalType.toLowerCase()} title`}
                  autoFocus
                />
              </label>

              {modalType !== 'QUESTION' && (
                <label>Description
                  <textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} rows={3} placeholder="Write a short description..." />
                </label>
              )}

              {modalType === 'COURSE' && (
                <>
                  <label>Subject <span>*</span>
                    <input value={formSubject} onChange={(e) => setFormSubject(e.target.value)} placeholder="e.g. Computer Science, Mathematics" />
                  </label>
                  <label>Class level <span>*</span>
                    <input value={formClassLevel} onChange={(e) => setFormClassLevel(e.target.value)} placeholder="e.g. Undergraduate, Class 10" />
                  </label>
                  <label>Curriculum
                    <input value={formCurriculum} onChange={(e) => setFormCurriculum(e.target.value)} placeholder="e.g. NCTB" />
                  </label>
                  <label>Language
                    <input value={formLanguage} onChange={(e) => setFormLanguage(e.target.value)} placeholder="e.g. bn-en" />
                  </label>
                </>
              )}

              {modalType === 'ASSESSMENT' && (
                <>
                  <label>Course <span>*</span>
                    <select
                      value={formCourseId}
                      disabled={Boolean(editingId)}
                      onChange={(e) => {
                        setFormCourseId(e.target.value)
                        setFormSelectedQuestionIds([])
                      }}
                    >
                      <option value="">Select course</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>{course.title}</option>
                      ))}
                    </select>
                  </label>
                  <label>Assessment type <span>*</span>
                    <select value={formAssessmentType} onChange={(e) => setFormAssessmentType(e.target.value as AssessmentType)}>
                      <option value="DIAGNOSTIC">Diagnostic</option>
                      <option value="PRACTICE">Practice</option>
                    </select>
                  </label>
                  <label>Max items <span>*</span>
                    <input type="number" min={1} value={formMaxItems} onChange={(e) => setFormMaxItems(e.target.value)} />
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, fontWeight: 600, color: '#405349' }}>
                    <span>Select active questions <span style={{ color: '#d45f55' }}>*</span> ({formSelectedQuestionIds.length} selected)</span>
                    {!formCourseId ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>Select a course first to see active questions.</small>
                    ) : activeQuestionsForCourse.length === 0 ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>No active questions found for this course yet. Add and activate questions first.</small>
                    ) : (
                      <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid #e2e9e4', borderRadius: 9, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {activeQuestionsForCourse.map((q) => (
                          <label key={q.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, fontWeight: 400, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              style={{ width: 'auto', marginTop: 2 }}
                              checked={formSelectedQuestionIds.includes(q.id)}
                              onChange={() => setFormSelectedQuestionIds((prev) => toggleIdInList(prev, q.id))}
                            />
                            <span>[{q.difficulty}] {q.stem}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, fontWeight: 600, color: '#405349' }}>
                    <span>Assessment concepts <span style={{ color: '#d45f55' }}>*</span> ({formSelectedConceptIds.length} selected)</span>
                    {!formCourseId ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>Select a course first to see active concepts.</small>
                    ) : courseConcepts.length === 0 ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>No active concepts found for this course yet. Add concepts first.</small>
                    ) : (
                      <div style={{ maxHeight: 130, overflowY: 'auto', border: '1px solid #e2e9e4', borderRadius: 9, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {courseConcepts.map((c) => (
                          <label key={c.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, fontWeight: 400, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              style={{ width: 'auto', marginTop: 2 }}
                              checked={formSelectedConceptIds.includes(c.id)}
                              onChange={() => setFormSelectedConceptIds((prev) => toggleIdInList(prev, c.id))}
                            />
                            <span>{c.code}: {c.title}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {modalType === 'QUESTION' && (
                <>
                  <label>Course <span>*</span>
                    <select
                      value={formCourseId}
                      disabled={Boolean(editingId)}
                      onChange={(e) => {
                        setFormCourseId(e.target.value)
                        setFormSelectedConceptIds([])
                        setCourseConcepts([])
                        setLoadingConcepts(Boolean(e.target.value))
                      }}
                    >
                      <option value="">Select course</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>{course.title}</option>
                      ))}
                    </select>
                  </label>
                  <label>Question type <span>*</span>
                    <select value={formQuestionType} onChange={(e) => setFormQuestionType(e.target.value as 'MCQ' | 'SHORT_ANSWER')}>
                      <option value="MCQ">Multiple choice (MCQ)</option>
                      <option value="SHORT_ANSWER">Short answer</option>
                    </select>
                  </label>
                  <label>Difficulty <span>*</span>
                    <select value={formDifficulty} onChange={(e) => setFormDifficulty(e.target.value as Difficulty)}>
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
                  </label>
                  {formQuestionType === 'MCQ' && (
                    <label>Options (one per line, e.g. A: Option text) <span>*</span>
                      <textarea value={formOptionsText} onChange={(e) => setFormOptionsText(e.target.value)} rows={4} placeholder={'A: First option\nB: Second option\nC: Third option\nD: Fourth option'} />
                    </label>
                  )}
                  <label>Correct answer key <span>*</span>
                    <input value={formAnswerKey} onChange={(e) => setFormAnswerKey(e.target.value)} placeholder="e.g. A" />
                  </label>
                  <label>Explanation <span>*</span>
                    <textarea value={formExplanation} onChange={(e) => setFormExplanation(e.target.value)} rows={2} placeholder="Explain why this answer is correct..." />
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, fontWeight: 600, color: '#405349' }}>
                    <span>Concepts <span style={{ color: '#d45f55' }}>*</span> ({formSelectedConceptIds.length} selected)</span>
                    {!formCourseId ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>Select a course first to load concepts.</small>
                    ) : loadingConcepts ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>Loading concepts...</small>
                    ) : courseConcepts.length === 0 ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>No concepts found for this course.</small>
                    ) : (
                      <div style={{ maxHeight: 130, overflowY: 'auto', border: '1px solid #e2e9e4', borderRadius: 9, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {courseConcepts.map((c) => (
                          <label key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, fontWeight: 400, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              style={{ width: 'auto' }}
                              checked={formSelectedConceptIds.includes(c.id)}
                              onChange={() => setFormSelectedConceptIds((prev) => toggleIdInList(prev, c.id))}
                            />
                            <span>{c.code}: {c.title}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {modalType === 'RESOURCE' && (
                <>
                  <label>Resource type <span>*</span>
                    <select value={formResourceType} onChange={(e) => setFormResourceType(e.target.value as ResourceType)}>
                      <option value="ARTICLE">Article</option>
                      <option value="WORKED_EXAMPLE">Worked example</option>
                      <option value="VIDEO_LINK">Video link</option>
                      <option value="EXERCISE_SHEET">Exercise sheet</option>
                    </select>
                  </label>
                  <label>Resource URL or content <span>*</span>
                    <input value={formResourceUrl} onChange={(e) => setFormResourceUrl(e.target.value)} placeholder="https://..." />
                  </label>
                  <label>Language
                    <input value={formLanguage} onChange={(e) => setFormLanguage(e.target.value)} placeholder="e.g. bn-en" />
                  </label>
                  <label>Course (optional, to tag concepts)
                    <select
                      value={formCourseId}
                      onChange={(e) => {
                        setFormCourseId(e.target.value)
                        setFormSelectedConceptIds([])
                        setCourseConcepts([])
                        setLoadingConcepts(Boolean(e.target.value))
                      }}
                    >
                      <option value="">No course selected</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>{course.title}</option>
                      ))}
                    </select>
                  </label>
                  {formCourseId && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, fontWeight: 600, color: '#405349' }}>
                      <span>Tag concepts ({formSelectedConceptIds.length} selected)</span>
                      {loadingConcepts ? (
                        <small style={{ color: '#85918a', fontWeight: 400 }}>Loading concepts...</small>
                      ) : courseConcepts.length === 0 ? (
                        <small style={{ color: '#85918a', fontWeight: 400 }}>No concepts found for this course.</small>
                      ) : (
                        <div style={{ maxHeight: 120, overflowY: 'auto', border: '1px solid #e2e9e4', borderRadius: 9, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {courseConcepts.map((c) => (
                            <label key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, fontWeight: 400, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                style={{ width: 'auto' }}
                                checked={formSelectedConceptIds.includes(c.id)}
                                onChange={() => setFormSelectedConceptIds((prev) => toggleIdInList(prev, c.id))}
                              />
                              <span>{c.code}: {c.title}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {modalType === 'CONCEPT' && (
                <>
                  <label>Course <span>*</span>
                    <select
                      value={formCourseId}
                      disabled={Boolean(editingId)}
                      onChange={(e) => {
                        setFormCourseId(e.target.value)
                        setCourseConcepts([])
                        setLoadingConcepts(Boolean(e.target.value))
                      }}
                    >
                      <option value="">Select course</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>{course.title}</option>
                      ))}
                    </select>
                  </label>
                  <label>Concept code <span>*</span>
                    <input value={formConceptCode} onChange={(e) => setFormConceptCode(e.target.value)} placeholder="e.g. ALG-01" />
                  </label>
                  <label>Concept title <span>*</span>
                    <input value={formConceptTitle} onChange={(e) => setFormConceptTitle(e.target.value)} placeholder="e.g. Linear Equations" />
                  </label>
                  <label>Description <span>*</span>
                    <textarea value={formConceptDescription} onChange={(e) => setFormConceptDescription(e.target.value)} rows={3} placeholder="Describe the concept..." />
                  </label>
                  <label>Order index
                    <input type="number" min={0} value={formConceptOrderIndex} onChange={(e) => setFormConceptOrderIndex(e.target.value)} placeholder="0" />
                  </label>
                  <label>Active
                    <select value={formConceptIsActive ? 'true' : 'false'} onChange={(e) => setFormConceptIsActive(e.target.value === 'true')}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, fontWeight: 600, color: '#405349' }}>
                    <span>Prerequisite concepts</span>
                    {!formCourseId ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>Select a course first to load concepts.</small>
                    ) : loadingConcepts ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>Loading concepts...</small>
                    ) : courseConcepts.length === 0 ? (
                      <small style={{ color: '#85918a', fontWeight: 400 }}>No concepts found for this course.</small>
                    ) : (
                      <div style={{ maxHeight: 130, overflowY: 'auto', border: '1px solid #e2e9e4', borderRadius: 9, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {courseConcepts
                          .filter((c) => c.id !== editingId)
                          .map((c) => (
                            <label key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, fontWeight: 400, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                style={{ width: 'auto' }}
                                checked={formConceptPrerequisiteIds.includes(c.id)}
                                onChange={() => setFormConceptPrerequisiteIds((prev) => toggleIdInList(prev, c.id))}
                              />
                              <span>{c.code}: {c.title}</span>
                            </label>
                          ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {formError && <p className="studio-form-error" role="alert">{formError}</p>}
            </div>

            <div className="studio-modal-footer">
              <button className="studio-cancel" disabled={saving} onClick={closeModal}>Cancel</button>
              {modalType === 'RESOURCE' ? (
                <button className="studio-publish" disabled={saving} onClick={() => void saveContent('DRAFT')}>
                  <Send size={15} /> {saving ? 'Submitting...' : 'Submit for Review'}
                </button>
              ) : (
                <>
                  <button className="studio-save-draft" disabled={saving} onClick={() => void saveContent('DRAFT')}>
                    {saving ? 'Saving...' : 'Save as Draft'}
                  </button>
                  <button className="studio-publish" disabled={saving} onClick={() => void saveContent('PUBLISHED')}>
                    <Send size={15} /> {saving ? 'Publishing...' : 'Publish'}
                  </button>
                </>
              )}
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

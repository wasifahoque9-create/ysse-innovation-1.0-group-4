'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Play,
  Sparkles,
} from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ErrorAlert, LoadingGrid } from '@/components/common/StateBlocks'
import { Button } from '@/components/ui/button'
import {
  assessmentsApi,
  coursesApi,
  type AssessmentDto,
  type ConceptDto,
  type CourseDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'

function CourseMathGraphic() {
  return (
    <svg
      viewBox="0 0 280 200"
      className="h-auto w-full max-w-[260px]"
      role="img"
      aria-label="Abstract linear equation coordinate plot"
    >
      {/* Subtle coordinate grid */}
      {[40, 80, 120, 160].map((y) => (
        <line
          key={`h-${y}`}
          x1="24"
          y1={y}
          x2="256"
          y2={y}
          stroke="#1e293b"
          strokeWidth="1"
        />
      ))}
      {[60, 110, 160, 210].map((x) => (
        <line
          key={`v-${x}`}
          x1={x}
          y1="20"
          x2={x}
          y2="180"
          stroke="#1e293b"
          strokeWidth="1"
        />
      ))}

      {/* Axes */}
      <line
        x1="24"
        y1="140"
        x2="256"
        y2="140"
        stroke="#475569"
        strokeWidth="1.5"
      />
      <line
        x1="70"
        y1="20"
        x2="70"
        y2="180"
        stroke="#475569"
        strokeWidth="1.5"
      />

      {/* Linear function line ax + b = c */}
      <line
        x1="34"
        y1="164"
        x2="246"
        y2="34"
        stroke="#3b82f6"
        strokeWidth="2.75"
        strokeLinecap="round"
      />

      {/* Secondary dashed reference */}
      <line
        x1="34"
        y1="96"
        x2="246"
        y2="96"
        stroke="#14b8a6"
        strokeDasharray="4 4"
        strokeWidth="1.5"
      />

      {/* Root intersection marker */}
      <circle
        cx="145"
        cy="96"
        r="6"
        fill="#14b8a6"
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <circle
        cx="70"
        cy="142"
        r="4"
        fill="#60a5fa"
        stroke="#0f172a"
        strokeWidth="2"
      />

      {/* Minimal equation label */}
      <text
        x="156"
        y="86"
        fill="#99f6e4"
        fontSize="11"
        fontFamily="monospace"
        fontWeight="600"
      >
        ax + b = c
      </text>
    </svg>
  )
}

function CourseDetailContent() {
  const params = useParams<{ courseId: string }>()
  const router = useRouter()
  const courseId = params.courseId

  const [course, setCourse] = useState<CourseDto | null>(null)
  const [concepts, setConcepts] = useState<ConceptDto[]>([])
  const [assessments, setAssessments] = useState<AssessmentDto[]>([])
  const [loading, setLoading] = useState(true)
  const [startingId, setStartingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!courseId) return
    let active = true

    Promise.all([
      coursesApi.getById(courseId),
      coursesApi.getConcepts(courseId),
      assessmentsApi.list(courseId),
    ])
      .then(([courseRes, conceptsRes, assessmentsRes]) => {
        if (!active) return
        setCourse(courseRes.course)
        setConcepts(conceptsRes.concepts)
        setAssessments(assessmentsRes.assessments)
      })
      .catch((err) => {
        if (!active) return
        setError(
          err instanceof ApiError ? err.message : 'Failed to load course.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [courseId])

  const handleStartAssessment = async (assessmentId: string) => {
    setStartingId(assessmentId)
    setError('')
    try {
      const res = await assessmentsApi.createSession(assessmentId)
      router.push(`/sessions/${res.session.id}`)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to start assessment session.',
      )
    } finally {
      setStartingId(null)
    }
  }

  const conceptCodeById = new Map(concepts.map((c) => [c.id, c.code]))
  const diagnostic = assessments.find((a) => a.type === 'DIAGNOSTIC')
  const practice = assessments.find((a) => a.type === 'PRACTICE')

  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="size-4" />
            Course library
          </Link>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
          >
            Mastery dashboard
            <ArrowUpRight className="size-4" />
          </Link>
        </div>

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <LoadingGrid count={3} />
        ) : course ? (
          <>
            {/* A. Asymmetric Editorial Course Masthead */}
            <section className="overflow-hidden rounded-2xl bg-slate-900 text-[#faf9f6] shadow-lg">
              <div className="grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-8">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="font-medium text-teal-300">
                      {course.classLevel} · {course.subject}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{course.curriculum}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{concepts.length} concepts</span>
                  </div>

                  <h1 className="font-serif text-3xl font-medium tracking-tight text-white sm:text-4xl lg:text-[2.6rem] lg:leading-[1.12]">
                    {course.title}
                  </h1>

                  {course.description && (
                    <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                      {course.description}
                    </p>
                  )}
                </div>

                <div className="flex justify-center lg:col-span-4 lg:justify-end">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                    <CourseMathGraphic />
                  </div>
                </div>
              </div>
            </section>

            {/* B. Asymmetric Assessment Section */}
            <section className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-stone-200 pb-3">
                <h2 className="font-serif text-2xl font-medium text-slate-900">
                  Assessments
                </h2>
                <span className="text-xs text-stone-500">
                  Server-graded · BKT mastery updated after each response
                </span>
              </div>

              {assessments.length === 0 ? (
                <p className="text-sm text-stone-600">
                  No published assessments for this course yet.
                </p>
              ) : (
                <div className="grid gap-5 lg:grid-cols-12">
                  {diagnostic && (
                    <div className="flex flex-col justify-between gap-6 rounded-xl border border-stone-200 border-l-4 border-l-blue-700 bg-[#f4f2ec] p-6 lg:col-span-5">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
                            <Compass className="size-4" />
                            Diagnostic Assessment
                          </span>
                          <span className="font-mono text-stone-600">
                            {diagnostic.maxItems} questions
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900">
                          {diagnostic.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-stone-600">
                          {diagnostic.description ||
                            'Establish your starting concept profile across the unit.'}
                        </p>
                      </div>

                      <Button
                        type="button"
                        disabled={startingId === diagnostic.id}
                        onClick={() => handleStartAssessment(diagnostic.id)}
                        className="h-10 w-full justify-between rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        <span>
                          {startingId === diagnostic.id
                            ? 'Creating session...'
                            : 'Start diagnostic'}
                        </span>
                        <ArrowRight className="size-4" />
                      </Button>
                    </div>
                  )}

                  {practice && (
                    <div
                      className={cn(
                        'flex flex-col justify-between gap-6 rounded-xl bg-slate-900 p-6 text-white',
                        diagnostic ? 'lg:col-span-7' : 'lg:col-span-12',
                      )}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
                            <Sparkles className="size-4" />
                            Adaptive Practice
                          </span>
                          <span className="font-mono text-slate-300">
                            Up to {practice.maxItems} questions
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-white">
                          {practice.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-slate-300">
                          {practice.description ||
                            'Strengthen conceptual mastery with questions adapted to your current BKT estimate.'}
                        </p>
                      </div>

                      <Button
                        type="button"
                        disabled={startingId === practice.id}
                        onClick={() => handleStartAssessment(practice.id)}
                        className="h-10 w-full justify-between rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500 sm:w-fit sm:min-w-[220px]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Play className="size-3.5" />
                          {startingId === practice.id
                            ? 'Creating session...'
                            : 'Start adaptive practice'}
                        </span>
                        <ArrowRight className="size-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* C. Concept Learning Journey (Connected Vertical Curriculum Timeline) */}
            <section className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-stone-200 pb-3">
                <h2 className="font-serif text-2xl font-medium text-slate-900">
                  Curriculum Learning Journey
                </h2>
                <span className="text-xs text-stone-500">
                  Ordered concept sequence &amp; prerequisites
                </span>
              </div>

              <div className="relative ml-3 border-l-2 border-stone-300 pl-6 sm:ml-4 sm:pl-8">
                {concepts.map((concept, idx) => (
                  <div
                    key={concept.id}
                    className={cn(
                      'relative pb-7',
                      idx === concepts.length - 1 && 'pb-1',
                    )}
                  >
                    {/* Timeline node */}
                    <span
                      className="absolute -left-[35px] top-0.5 flex size-5 items-center justify-center rounded-full border-2 border-blue-700 bg-[#faf9f6] font-mono text-[10px] font-bold text-blue-700 sm:-left-[43px]"
                      aria-hidden="true"
                    >
                      {concept.orderIndex}
                    </span>

                    <div className="grid gap-3 border-b border-stone-200/80 pb-6 md:grid-cols-12 md:gap-6">
                      <div className="space-y-1 md:col-span-5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-blue-700">
                            {concept.code}
                          </span>
                          <span className="text-xs text-stone-400">
                            Step {concept.orderIndex} of {concepts.length}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {concept.title}
                        </h3>
                        {concept.prerequisiteConceptIds.length > 0 && (
                          <p className="pt-1 text-xs text-stone-500">
                            Requires:{' '}
                            <span className="font-mono font-medium text-slate-700">
                              {concept.prerequisiteConceptIds
                                .map((pid) => conceptCodeById.get(pid) ?? pid)
                                .join(', ')}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5 md:col-span-7">
                        <p className="text-sm leading-relaxed text-stone-600">
                          {concept.description}
                        </p>
                        {concept.learningObjective && (
                          <p className="text-xs leading-relaxed text-teal-800">
                            <strong className="font-semibold">
                              Learning goal:
                            </strong>{' '}
                            {concept.learningObjective}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </ProtectedRoute>
  )
}

export default function CourseDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-stone-500">
          Loading course...
        </div>
      }
    >
      <CourseDetailContent />
    </Suspense>
  )
}

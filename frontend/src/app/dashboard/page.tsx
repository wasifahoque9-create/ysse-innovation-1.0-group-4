'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, BookOpen, Sparkles } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import {
  ConceptMasteryChart,
  PerformanceTrendChart,
} from '@/components/common/MasteryCharts'
import { PageHeader } from '@/components/common/PageHeader'
import {
  EmptyState,
  ErrorAlert,
  LoadingGrid,
} from '@/components/common/StateBlocks'
import { buttonVariants } from '@/components/ui/button'
import { useAuth } from '@/context/AuthProvider'
import {
  coursesApi,
  masteryApi,
  predictionsApi,
  recommendationsApi,
  resourcesApi,
  type ApprovedResourceDto,
  type CourseDto,
  type PerformancePredictionDto,
  type RecommendationDto,
  type StudentConceptMasteryDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'

export default function StudentDashboardPage() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<CourseDto[]>([])
  const [mastery, setMastery] = useState<StudentConceptMasteryDto[]>([])
  const [recommendations, setRecommendations] = useState<RecommendationDto[]>([])
  const [resources, setResources] = useState<ApprovedResourceDto[]>([])
  const [prediction, setPrediction] = useState<PerformancePredictionDto | null>(
    null,
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user || user.role !== 'STUDENT') return

    let active = true
    Promise.all([
      coursesApi.list(),
      masteryApi.list(),
      recommendationsApi.list(),
      predictionsApi.performance(),
      resourcesApi.list(),
    ])
      .then(([coursesRes, masteryRes, recsRes, predRes, resourcesRes]) => {
        if (!active) return
        setCourses(coursesRes.courses)
        setMastery(masteryRes.mastery)
        setRecommendations(recsRes.recommendations)
        setPrediction(predRes.prediction)
        setResources(resourcesRes.resources)
      })
      .catch((err) => {
        if (!active) return
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load dashboard data.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user])

  const assessedConcepts = mastery.filter((m) => m.attemptCount > 0).length
  const totalAttempts = mastery.reduce((sum, m) => sum + m.attemptCount, 0)

  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Learning Command Center"
          title={`Welcome back, ${user?.name ?? 'Learner'}`}
          description="Track your concept-level BKT mastery, review provisional performance baselines, and launch adaptive practice."
          actions={
            <>
              <Link
                href="/courses"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'sm' }),
                  'gap-1.5 rounded-md bg-slate-900 text-white hover:bg-blue-700',
                )}
              >
                Open courses
                <ArrowUpRight className="size-4" />
              </Link>
              <Link
                href="/resources"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'rounded-md border-stone-300 bg-white text-slate-800 hover:bg-stone-100',
                )}
              >
                Study library ({resources.length})
              </Link>
            </>
          }
        />

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <LoadingGrid count={4} />
        ) : (
          <>
            {/* Compact Summary Strip */}
            <section className="grid divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="p-5">
                <span className="text-xs font-medium text-stone-500">
                  Active courses
                </span>
                <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {courses.length}
                </strong>
              </div>
              <div className="p-5">
                <span className="text-xs font-medium text-stone-500">
                  Concepts assessed
                </span>
                <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {assessedConcepts} / {mastery.length}
                </strong>
              </div>
              <div className="p-5">
                <span className="text-xs font-medium text-stone-500">
                  Graded attempts
                </span>
                <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {totalAttempts}
                </strong>
              </div>
              <div className="p-5">
                <span className="text-xs font-medium text-stone-500">
                  Approved resources
                </span>
                <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-teal-700">
                  {resources.length}
                </strong>
              </div>
            </section>

            {/* Asymmetric Main Split: Mastery Ledger (7) + Prediction & Courses (5) */}
            <section className="grid gap-8 lg:grid-cols-12">
              <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 lg:col-span-7">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-2xl font-medium text-slate-900">
                      Concept Mastery Ledger
                    </h2>
                    <p className="text-xs text-stone-500">
                      Prototype BKT estimates · concepts with &lt; 3 attempts
                      are marked insufficient evidence
                    </p>
                  </div>
                </div>

                {mastery.length === 0 ? (
                  <EmptyState
                    title="No concepts available"
                    description="Open a published course to begin assessing concepts."
                  />
                ) : (
                  <ConceptMasteryChart items={mastery} />
                )}
              </div>

              <div className="space-y-6 lg:col-span-5">
                {/* Performance Baseline */}
                <div className="space-y-4 rounded-xl border border-stone-200 bg-[#f4f2ec] p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-medium text-slate-900">
                      Performance Baseline
                    </h2>
                    <span className="rounded-md border border-stone-300 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                      {prediction?.evidenceStatus ?? 'NOT_ASSESSED'}
                    </span>
                  </div>

                  {prediction?.evidenceStatus === 'PROVISIONAL' &&
                  prediction.predictedPercentage !== null ? (
                    <div className="space-y-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-3xl font-bold tabular-nums text-blue-700">
                          {prediction.predictedPercentage.toFixed(1)}%
                        </span>
                        <span className="text-xs text-stone-600">
                          provisional ({prediction.recordCount} completed runs)
                        </span>
                      </div>
                      <PerformanceTrendChart history={prediction.history} />
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed text-stone-600">
                      {prediction?.evidenceStatus === 'INSUFFICIENT_DATA'
                        ? `Completed ${prediction.recordCount} assessment(s). Complete at least 3 assessments for a provisional baseline.`
                        : 'No completed assessments yet. Start a diagnostic session to build your baseline.'}
                    </p>
                  )}

                  {prediction && (
                    <p className="border-t border-stone-200 pt-3 text-xs leading-relaxed text-stone-500">
                      {prediction.disclaimer}
                    </p>
                  )}
                </div>

                {/* Active Courses Quick-Launch */}
                <div className="space-y-3 rounded-xl bg-slate-900 p-6 text-white">
                  <h2 className="font-serif text-xl font-medium">
                    Current Curriculum Unit
                  </h2>
                  {courses.length === 0 ? (
                    <p className="text-sm text-slate-300">
                      No published courses available.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {courses.map((course) => (
                        <Link
                          key={course.id}
                          href={`/courses/${course.id}`}
                          className="group flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 transition-colors hover:border-blue-500/60"
                        >
                          <div className="space-y-1">
                            <span className="text-xs font-medium text-teal-300">
                              {course.classLevel} · {course.subject}
                            </span>
                            <h3 className="text-sm font-semibold text-white">
                              {course.title}
                            </h3>
                          </div>
                          <ArrowRight className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Personalized Recommendations */}
            <section className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-teal-700" />
                  <h2 className="font-serif text-2xl font-medium text-slate-900">
                    Recommended Resources
                  </h2>
                </div>
                <Link
                  href="/resources"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  <BookOpen className="size-3.5" />
                  All approved resources
                </Link>
              </div>

              {recommendations.length === 0 ? (
                <EmptyState
                  title="No approved recommendations yet"
                  description="Once a teacher approves learning resources in the moderation workspace, personalized recommendations will appear here."
                />
              ) : (
                <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
                  {recommendations.map((rec) => (
                    <div
                      key={rec.resource.id}
                      className="grid gap-4 p-5 md:grid-cols-12 md:items-start"
                    >
                      <div className="space-y-1 md:col-span-5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-blue-700">
                            {rec.concept.code}
                          </span>
                          <span className="text-stone-400">·</span>
                          <span className="font-medium text-stone-600">
                            {rec.resource.resourceType}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {rec.resource.title}
                        </h3>
                        <p className="text-xs text-stone-500">{rec.reason}</p>
                      </div>
                      <p className="rounded-lg border border-stone-200/80 bg-[#faf9f6] p-3.5 text-xs leading-relaxed text-slate-700 md:col-span-7">
                        {rec.resource.contentOrUrl}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </ProtectedRoute>
  )
}

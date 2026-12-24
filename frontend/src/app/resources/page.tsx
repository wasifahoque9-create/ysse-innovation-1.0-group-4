'use client'

import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PageHeader } from '@/components/common/PageHeader'
import {
  EmptyState,
  ErrorAlert,
  LoadingGrid,
} from '@/components/common/StateBlocks'
import {
  coursesApi,
  resourcesApi,
  type ApprovedResourceDto,
  type CourseDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'

export default function ResourcesPage() {
  const [courses, setCourses] = useState<CourseDto[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string>('')
  const [resources, setResources] = useState<ApprovedResourceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    void coursesApi
      .list()
      .then((res) => setCourses(res.courses))
      .catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    resourcesApi
      .list(selectedCourseId ? { courseId: selectedCourseId } : undefined)
      .then((res) => {
        if (active) setResources(res.resources)
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load learning resources.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedCourseId])

  return (
    <ProtectedRoute allowedRoles={['STUDENT', 'TEACHER', 'ADMIN']}>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Study Library"
          title="Teacher-Approved Resources"
          description="Only learning materials verified and approved by an authorized teacher appear in this library."
          actions={
            <select
              aria-label="Filter resources by course"
              value={selectedCourseId}
              onChange={(e) => {
                setLoading(true)
                setError('')
                setSelectedCourseId(e.target.value)
              }}
              className="h-9 rounded-md border border-stone-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All published courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          }
        />

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <LoadingGrid count={4} />
        ) : resources.length === 0 ? (
          <EmptyState
            title="No approved resources yet"
            description="Once a teacher approves pending resources in the moderation workspace, they will appear here."
          />
        ) : (
          <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
            {resources.map((res) => (
              <article
                key={res.id}
                className="grid gap-4 p-6 md:grid-cols-12 md:items-start"
              >
                <div className="space-y-1.5 md:col-span-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-semibold text-blue-700">
                      {res.resourceType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{res.language}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <BookOpen className="mt-1 size-4 shrink-0 text-slate-700" />
                    <h2 className="text-base font-semibold text-slate-900">
                      {res.title}
                    </h2>
                  </div>
                  {res.description && (
                    <p className="text-xs leading-relaxed text-stone-600">
                      {res.description}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {res.concepts.map((c) => (
                      <span
                        key={c.id}
                        className="rounded border border-stone-200 bg-[#faf9f6] px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700"
                      >
                        {c.code}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="rounded-lg border border-stone-200/80 bg-[#faf9f6] p-4 text-sm leading-relaxed text-slate-800 md:col-span-7">
                  {res.contentOrUrl}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </ProtectedRoute>
  )
}

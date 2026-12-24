'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PageHeader } from '@/components/common/PageHeader'
import {
  EmptyState,
  ErrorAlert,
  LoadingGrid,
} from '@/components/common/StateBlocks'
import { coursesApi, type CourseDto } from '@/lib/api'
import { ApiError } from '@/lib/api-client'

export default function CoursesPage() {
  const [courses, setCourses] = useState<CourseDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    coursesApi
      .list()
      .then((res) => {
        if (active) setCourses(res.courses)
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : 'Failed to load courses.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Curriculum Catalog"
          title="Published Learning Units"
          description="Open a curriculum unit to inspect its concept sequence and launch diagnostic or adaptive practice sessions."
        />

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <LoadingGrid count={2} />
        ) : courses.length === 0 ? (
          <EmptyState
            title="No published courses available"
            description="No active courses were returned by the server."
          />
        ) : (
          <div className="divide-y divide-stone-200 border-y border-stone-200">
            {courses.map((course) => (
              <Link
                key={course.id}
                href={`/courses/${course.id}`}
                className="group grid items-center gap-6 py-7 transition-colors hover:bg-white/70 sm:px-4 md:grid-cols-12"
              >
                <div className="space-y-2 md:col-span-8">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-semibold text-blue-700">
                      {course.classLevel} · {course.subject}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{course.curriculum}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-medium text-slate-900 group-hover:text-blue-700">
                    {course.title}
                  </h2>
                  {course.description && (
                    <p className="max-w-2xl text-sm leading-relaxed text-stone-600">
                      {course.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center md:col-span-4 md:justify-end">
                  <span className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors group-hover:bg-blue-700">
                    Open unit
                    <ArrowRight className="size-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </ProtectedRoute>
  )
}

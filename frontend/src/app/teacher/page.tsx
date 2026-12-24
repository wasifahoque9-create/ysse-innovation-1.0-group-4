'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, Eye, ShieldCheck, X } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PageHeader } from '@/components/common/PageHeader'
import {
  EmptyState,
  ErrorAlert,
  LoadingGrid,
} from '@/components/common/StateBlocks'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/context/AuthProvider'
import {
  teacherApi,
  type TeacherOverviewDto,
  type TeacherResourceDto,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'

export default function TeacherDashboardPage() {
  const { user } = useAuth()
  const [overview, setOverview] = useState<TeacherOverviewDto | null>(null)
  const [pending, setPending] = useState<TeacherResourceDto[]>([])
  const [selected, setSelected] = useState<TeacherResourceDto | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [overviewRes, pendingRes] = await Promise.all([
        teacherApi.overview(),
        teacherApi.pendingResources(),
      ])
      setOverview(overviewRes)
      setPending(pendingRes.resources)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load teacher moderation data.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) return
    let active = true
    Promise.all([teacherApi.overview(), teacherApi.pendingResources()])
      .then(([overviewRes, pendingRes]) => {
        if (!active) return
        setOverview(overviewRes)
        setPending(pendingRes.resources)
      })
      .catch((err) => {
        if (!active) return
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load teacher moderation data.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  const handleInspect = async (resourceId: string) => {
    setError('')
    setNotice('')
    setRejectReason('')
    try {
      const res = await teacherApi.getResource(resourceId)
      setSelected(res.resource)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load resource.',
      )
    }
  }

  const handleApprove = async (resourceId: string) => {
    setActionLoading(resourceId)
    setError('')
    setNotice('')
    try {
      const res = await teacherApi.approveResource(resourceId)
      setNotice(`Approved "${res.resource.title}".`)
      if (selected?.id === resourceId) {
        setSelected(null)
      }
      await loadData()
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to approve resource.',
      )
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async (resourceId: string) => {
    if (!rejectReason.trim()) {
      setError('Please provide a rejection reason before rejecting.')
      return
    }

    setActionLoading(resourceId)
    setError('')
    setNotice('')
    try {
      const res = await teacherApi.rejectResource(
        resourceId,
        rejectReason.trim(),
      )
      setNotice(`Rejected "${res.resource.title}".`)
      setRejectReason('')
      if (selected?.id === resourceId) {
        setSelected(null)
      }
      await loadData()
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to reject resource.',
      )
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <ProtectedRoute allowedRoles={['TEACHER', 'ADMIN']}>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Teacher Workspace"
          title="Resource Moderation Studio"
          description="Verify and approve pending learning resources before they become visible to students."
        />

        {error && <ErrorAlert message={error} />}

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950"
          >
            <ShieldCheck className="size-4 text-teal-700" />
            <span>{notice}</span>
          </div>
        )}

        {loading ? (
          <LoadingGrid count={4} />
        ) : (
          <>
            {overview && (
              <section className="grid divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                <div className="p-5">
                  <span className="text-xs font-medium text-stone-500">
                    Pending review
                  </span>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-amber-700">
                    {overview.resourceReviewCounts.PENDING ?? 0}
                  </strong>
                </div>
                <div className="p-5">
                  <span className="text-xs font-medium text-stone-500">
                    Approved
                  </span>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-teal-700">
                    {overview.resourceReviewCounts.APPROVED ?? 0}
                  </strong>
                </div>
                <div className="p-5">
                  <span className="text-xs font-medium text-stone-500">
                    Rejected
                  </span>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-slate-900">
                    {overview.resourceReviewCounts.REJECTED ?? 0}
                  </strong>
                </div>
                <div className="p-5">
                  <span className="text-xs font-medium text-stone-500">
                    Published courses
                  </span>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-blue-700">
                    {overview.courses.length}
                  </strong>
                </div>
              </section>
            )}

            <section className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-6 lg:col-span-7">
                <h2 className="font-serif text-xl font-medium text-slate-900">
                  Pending Queue ({pending.length})
                </h2>

                {pending.length === 0 ? (
                  <EmptyState
                    title="Queue is clear"
                    description="All submitted learning resources have been reviewed."
                  />
                ) : (
                  <div className="divide-y divide-stone-200 border-t border-stone-200">
                    {pending.map((res) => (
                      <div
                        key={res.id}
                        className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-blue-700">
                              {res.resourceType}
                            </span>
                            {res.concepts.map((c) => (
                              <span
                                key={c.id}
                                className="rounded border border-stone-200 bg-[#faf9f6] px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                              >
                                {c.code}
                              </span>
                            ))}
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {res.title}
                          </h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleInspect(res.id)}
                            className="rounded-md border-stone-300 bg-white"
                          >
                            <Eye className="mr-1.5 size-3.5" />
                            Inspect
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={actionLoading === res.id}
                            onClick={() => handleApprove(res.id)}
                            className="rounded-md bg-slate-900 text-white hover:bg-teal-700"
                          >
                            <Check className="mr-1 size-3.5" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-xl border border-stone-200 bg-[#f4f2ec] p-6 lg:col-span-5">
                <h2 className="font-serif text-xl font-medium text-slate-900">
                  Resource Inspector
                </h2>
                {!selected ? (
                  <p className="text-sm leading-relaxed text-stone-600">
                    Select any pending resource from the queue to inspect its
                    content, concept tags, and approve or reject it.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-blue-700">
                          {selected.resourceType}
                        </span>
                        <span className="font-mono text-stone-600">
                          {selected.reviewStatus}
                        </span>
                      </div>
                      <h3 className="pt-1 text-base font-semibold text-slate-900">
                        {selected.title}
                      </h3>
                      {selected.description && (
                        <p className="text-xs leading-relaxed text-stone-600">
                          {selected.description}
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-slate-800">
                      {selected.contentOrUrl}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {selected.concepts.map((c) => (
                        <span
                          key={c.id}
                          className="rounded border border-stone-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                        >
                          {c.code}: {c.title}
                        </span>
                      ))}
                    </div>

                    <div className="space-y-2 border-t border-stone-200 pt-4">
                      <Label htmlFor="reject-reason">
                        Rejection reason (required to reject)
                      </Label>
                      <Input
                        id="reject-reason"
                        placeholder="e.g., Needs clearer worked example steps"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="bg-white"
                      />
                      <div className="flex gap-2 pt-1">
                        <Button
                          type="button"
                          disabled={actionLoading === selected.id}
                          onClick={() => handleApprove(selected.id)}
                          className="flex-1 rounded-md bg-slate-900 text-white hover:bg-teal-700"
                        >
                          <Check className="mr-1.5 size-4" />
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={actionLoading === selected.id}
                          onClick={() => handleReject(selected.id)}
                          className="flex-1 rounded-md"
                        >
                          <X className="mr-1.5 size-4" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </ProtectedRoute>
  )
}

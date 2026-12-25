'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ErrorAlert, LoadingGrid } from '@/components/common/StateBlocks'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  sessionsApi,
  type DeliveredQuestionDto,
  type Difficulty,
  type SessionDto,
  type SessionResultsDto,
  type SubmitAnswerResponse,
} from '@/lib/api'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'

const difficultyLabel = (d: Difficulty): string => {
  switch (d) {
    case 'EASY':
      return 'Easy'
    case 'MEDIUM':
      return 'Medium'
    case 'HARD':
      return 'Hard'
  }
}

function AssessmentSessionContent() {
  const params = useParams<{ sessionId: string }>()
  const sessionId = params.sessionId

  const [session, setSession] = useState<SessionDto | null>(null)
  const [question, setQuestion] = useState<DeliveredQuestionDto | null>(null)
  const [selectedOption, setSelectedOption] = useState<string>('')
  const [answer, setAnswer] = useState<string>('')
  const [feedback, setFeedback] = useState<SubmitAnswerResponse | null>(null)
  const [results, setResults] = useState<SessionResultsDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const questionStartRef = useRef<number>(0)

  const loadResults = useCallback(async () => {
    const res = await sessionsApi.results(sessionId)
    setResults(res)
    setQuestion(null)
  }, [sessionId])

  const loadNextQuestion = useCallback(async () => {
    const nextRes = await sessionsApi.nextQuestion(sessionId)
    setQuestion(nextRes.question)
    setSelectedOption('')
    setAnswer('')
    setFeedback(null)
    questionStartRef.current = Date.now()
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) return
    let active = true

    sessionsApi
      .get(sessionId)
      .then(async (sessionRes) => {
        if (!active) return
        setSession(sessionRes.session)

        if (sessionRes.session.status === 'COMPLETED') {
          const res = await sessionsApi.results(sessionId)
          if (active) setResults(res)
        } else if (sessionRes.session.status === 'ACTIVE') {
          const nextRes = await sessionsApi.nextQuestion(sessionId)
          if (active) {
            setQuestion(nextRes.question)
            setSelectedOption('')
            setAnswer('')
            questionStartRef.current = Date.now()
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load assessment session.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [sessionId])

  const handleSubmitAnswer = async () => {
    const answerValue =
      question?.questionType === 'SHORT_ANSWER' ? answer : selectedOption
    if (!question || !answerValue || submitting) return

    setSubmitting(true)
    setError('')
    try {
      const responseTimeMs = Math.max(0, Date.now() - questionStartRef.current)
      const res = await sessionsApi.submitAnswer(sessionId, {
        questionId: question.id,
        selectedOption: answerValue,
        responseTimeMs,
      })

      setFeedback(res)
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: res.sessionStatus,
              attemptedCount: res.progress.attemptedCount,
              remainingCount: res.progress.remainingCount,
            }
          : prev,
      )
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to submit answer.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleContinue = async () => {
    setError('')
    setLoading(true)
    try {
      if (feedback?.sessionStatus === 'COMPLETED') {
        await loadResults()
      } else {
        await loadNextQuestion()
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load the next step.',
      )
    } finally {
      setLoading(false)
    }
  }

  const progressPct = session
    ? Math.round((session.attemptedCount / session.maxItems) * 100)
    : 0

  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Minimal Focused Header */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-slate-900"
            >
              <ArrowLeft className="size-4" />
              Exit to dashboard
            </Link>

            {session && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-stone-500">
                  {session.assessment.type}
                </span>
                <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono font-semibold text-white">
                  {session.attemptedCount} / {session.maxItems}
                </span>
              </div>
            )}
          </div>

          {session && (
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Assessment progress"
            >
              <div
                className="h-full rounded-full bg-blue-700 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <LoadingGrid count={1} />
        ) : results ? (
          <div className="space-y-6 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-5">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-teal-700">
                  Session completed
                </span>
                <h1 className="font-serif text-2xl font-medium text-slate-900 sm:text-3xl">
                  {results.assessment.title}
                </h1>
              </div>
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Award className="size-5" />
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-stone-200 rounded-xl border border-stone-200 bg-[#faf9f6]">
              <div className="p-4 text-center">
                <span className="block text-xs text-stone-500">Score</span>
                <strong className="font-mono text-2xl font-bold text-blue-700">
                  {results.summary.scorePercentage}%
                </strong>
              </div>
              <div className="p-4 text-center">
                <span className="block text-xs text-stone-500">Correct</span>
                <strong className="font-mono text-2xl font-bold text-slate-900">
                  {results.summary.correctCount} /{' '}
                  {results.summary.attemptedCount}
                </strong>
              </div>
              <div className="p-4 text-center">
                <span className="block text-xs text-stone-500">Status</span>
                <strong className="text-sm font-semibold text-teal-700">
                  {results.status}
                </strong>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Attempt Breakdown
              </h2>
              <div className="divide-y divide-stone-200 rounded-xl border border-stone-200">
                {results.attempts.map((a) => (
                  <div key={a.id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-stone-500">
                        Item {a.attemptOrder} · {a.difficulty}
                      </span>
                      <span
                        className={cn(
                          'font-semibold',
                          a.reviewStatus === 'PENDING'
                            ? 'text-amber-700'
                            : a.isCorrect
                              ? 'text-teal-700'
                              : 'text-red-600',
                        )}
                      >
                        {a.reviewStatus === 'PENDING'
                          ? 'Pending review'
                          : a.isCorrect
                            ? 'Correct'
                            : 'Incorrect'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">
                      {a.stem}
                    </p>
                    <p className="text-xs text-stone-500">
                      Selected:{' '}
                      <span className="font-mono font-semibold text-slate-800">
                        {a.submittedAnswer?.selectedOption ?? '—'}
                      </span>
                    </p>
                    <p className="rounded-lg bg-[#faf9f6] p-2.5 text-xs leading-relaxed text-stone-700">
                      {a.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: 'default' }),
                  'rounded-lg bg-slate-900 text-white hover:bg-blue-700',
                )}
              >
                View Mastery &amp; Recommendations
              </Link>
              <Link
                href="/courses"
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'rounded-lg border-stone-300 bg-white',
                )}
              >
                Back to courses
              </Link>
            </div>
          </div>
        ) : question ? (
          <div className="space-y-6 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-4">
              <span className="font-mono text-xs font-semibold text-blue-700">
                Question {(session?.attemptedCount ?? 0) + 1} of{' '}
                {session?.maxItems ?? 1}
              </span>
              <span className="rounded-md border border-stone-200 bg-[#faf9f6] px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {difficultyLabel(question.difficulty)}
              </span>
            </div>

            <h1 className="font-serif text-xl font-medium leading-relaxed text-slate-900 sm:text-2xl">
              {question.stem}
            </h1>

            <div
              className="space-y-2.5"
              role="radiogroup"
              aria-label="Answer options"
            >
              {question.questionType === 'MCQ' ? (
                question.options.map((opt) => {
                  const isSelected = selectedOption === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={Boolean(feedback) || submitting}
                      onClick={() => {
                        setSelectedOption(opt.id)
                        setAnswer('')
                      }}
                      className={cn(
                        'flex w-full items-center gap-3.5 rounded-xl border p-4 text-left text-sm transition-all',
                        isSelected
                          ? 'border-blue-700 bg-blue-50/70 font-medium text-slate-950 ring-1 ring-blue-700/20'
                          : 'border-stone-200 bg-[#faf9f6] hover:border-stone-300 hover:bg-white',
                        (feedback || submitting) &&
                          'cursor-not-allowed opacity-85',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold',
                          isSelected
                            ? 'border-blue-700 bg-blue-700 text-white'
                            : 'border-stone-300 bg-white text-slate-700',
                        )}
                      >
                        {opt.id}
                      </span>
                      <span className="leading-snug">{opt.text}</span>
                    </button>
                  )
                })
              ) : (
                <textarea
                  className="w-full rounded-xl border border-stone-200 p-4 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-85 disabled:cursor-not-allowed"
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value)
                    setSelectedOption('')
                  }}
                  placeholder="Write your answer..."
                  rows={4}
                  disabled={Boolean(feedback) || submitting}
                />
              )}
            </div>

            {!feedback ? (
              <Button
                type="button"
                disabled={
                  !(
                    question?.questionType === 'SHORT_ANSWER'
                      ? answer
                      : selectedOption
                  ) || submitting
                }
                onClick={handleSubmitAnswer}
                className="h-11 w-full rounded-lg bg-slate-900 text-sm font-medium text-white hover:bg-blue-700"
              >
                {submitting ? 'Grading answer...' : 'Submit answer'}
              </Button>
            ) : (
              <div
                role="status"
                className={cn(
                  'space-y-4 rounded-xl border p-5',
                  feedback.reviewStatus === 'PENDING'
                    ? 'border-amber-200 bg-amber-50/60'
                    : feedback.isCorrect
                      ? 'border-teal-200 bg-teal-50/60'
                      : 'border-red-200 bg-red-50/60',
                )}
              >
                <div className="flex items-center gap-2">
                  {feedback.reviewStatus === 'PENDING' ? (
                    <>
                      <span className="size-5 text-amber-700">⏳</span>
                      <strong className="text-sm font-semibold text-slate-900">
                        Pending review
                      </strong>
                    </>
                  ) : feedback.isCorrect ? (
                    <>
                      <CheckCircle2 className="size-5 text-teal-700" />
                      <strong className="text-sm font-semibold text-slate-900">
                        Correct answer
                      </strong>
                    </>
                  ) : (
                    <>
                      <XCircle className="size-5 text-red-600" />
                      <strong className="text-sm font-semibold text-slate-900">
                        Incorrect answer
                      </strong>
                    </>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-700">
                  {feedback.reviewStatus === 'PENDING'
                    ? 'Your short answer has been recorded and is awaiting manual review by a teacher.'
                    : feedback.explanation}
                </p>

                {feedback.masteryUpdates.length > 0 && (
                  <div className="space-y-1.5 border-t border-stone-200/80 pt-3">
                    <span className="text-xs font-semibold text-stone-600">
                      BKT Mastery Update
                    </span>
                    {feedback.masteryUpdates.map((m) => (
                      <div
                        key={m.conceptId}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-slate-800">
                          {m.code} — {m.title}
                        </span>
                        <span className="font-mono font-semibold text-blue-700">
                          {(m.priorKnown * 100).toFixed(0)}% →{' '}
                          {(m.nextKnown * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  onClick={handleContinue}
                  className="h-10 w-full gap-2 rounded-lg bg-slate-900 text-white hover:bg-blue-700"
                >
                  {feedback.sessionStatus === 'COMPLETED'
                    ? 'View session results'
                    : 'Next question'}
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </ProtectedRoute>
  )
}

export default function AssessmentSessionPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-8 text-sm text-stone-500">
          Loading session...
        </div>
      }
    >
      <AssessmentSessionContent />
    </Suspense>
  )
}

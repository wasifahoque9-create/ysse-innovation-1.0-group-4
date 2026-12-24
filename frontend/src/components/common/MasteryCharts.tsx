'use client'

import { CheckCircle2, CircleDashed, Clock, HelpCircle } from 'lucide-react'
import type {
  ConfidenceStatus,
  PerformancePredictionDto,
  StudentConceptMasteryDto,
} from '@/lib/api'
import { cn } from '@/lib/utils'

const confidenceMeta: Record<
  ConfidenceStatus,
  {
    label: string
    barClass: string
    textClass: string
    Icon: typeof CheckCircle2
  }
> = {
  NOT_ASSESSED: {
    label: 'Not assessed',
    barClass: 'bg-stone-300',
    textClass: 'text-stone-600',
    Icon: CircleDashed,
  },
  INSUFFICIENT_EVIDENCE: {
    label: 'Insufficient evidence',
    barClass: 'bg-amber-500',
    textClass: 'text-amber-700',
    Icon: HelpCircle,
  },
  PROVISIONAL_ESTIMATE: {
    label: 'Provisional estimate',
    barClass: 'bg-blue-700',
    textClass: 'text-blue-700',
    Icon: Clock,
  },
  HIGHER_CONFIDENCE: {
    label: 'Higher confidence',
    barClass: 'bg-teal-600',
    textClass: 'text-teal-700',
    Icon: CheckCircle2,
  },
}

export function ConceptMasteryChart({
  items,
}: {
  items: StudentConceptMasteryDto[]
}) {
  return (
    <div className="divide-y divide-stone-200 border-t border-stone-200">
      {items.map((item) => {
        const pct = Math.round(item.pKnown * 100)
        const meta = confidenceMeta[item.confidenceStatus]
        const Icon = meta.Icon

        return (
          <div key={item.conceptId} className="py-4 first:pt-4 last:pb-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex min-w-0 items-baseline gap-2.5">
                <span className="font-mono text-xs font-semibold text-blue-700">
                  {item.code}
                </span>
                <span className="text-sm font-medium text-slate-900">
                  {item.title}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-xs font-medium',
                    meta.textClass,
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {meta.label}
                </span>
                <span className="w-10 text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {pct}%
                </span>
              </div>
            </div>

            <div
              className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${item.title} mastery ${pct}%`}
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  meta.barClass,
                )}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="mt-1.5 flex items-center justify-between text-xs text-stone-500">
              <span>
                {item.attemptCount} attempt{item.attemptCount === 1 ? '' : 's'}
                {item.isInsufficientEvidence && item.attemptCount > 0
                  ? ' · Collecting more evidence'
                  : ''}
              </span>
              <span>
                {item.lastUpdatedAt
                  ? `Updated ${new Date(item.lastUpdatedAt).toLocaleDateString()}`
                  : 'No attempts yet'}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function PerformanceTrendChart({
  history,
}: {
  history: PerformancePredictionDto['history']
}) {
  if (history.length === 0) return null

  const width = 420
  const height = 124
  const padX = 24
  const padY = 18
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const points = history.map((h, idx) => {
    const x =
      history.length === 1
        ? padX + innerW / 2
        : padX + (idx / (history.length - 1)) * innerW
    const y = padY + (1 - h.normalizedScore) * innerH
    return { x, y, pct: Math.round(h.normalizedScore * 100) }
  })

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <div className="space-y-1.5">
      <div className="overflow-hidden rounded-lg border border-stone-200 bg-[#faf9f6] p-2.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-28 w-full"
          role="img"
          aria-label="Completed assessment score trend"
        >
          {[0, 0.5, 1].map((frac) => {
            const y = padY + (1 - frac) * innerH
            return (
              <line
                key={frac}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#e5e2da"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
            )
          })}

          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          )}

          {points.map((p, i) => (
            <g key={i}>
              <circle
                cx={p.x}
                cy={p.y}
                r="4"
                fill="#0f766e"
                stroke="#faf9f6"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y={Math.max(12, p.y - 8)}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="#0f172a"
              >
                {p.pct}%
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="text-xs text-stone-500">
        Completed sessions in chronological order
      </p>
    </div>
  )
}

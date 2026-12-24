import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  hint?: string
  icon: LucideIcon
  tone?: 'indigo' | 'teal' | 'emerald' | 'amber' | 'slate'
}

const toneClasses: Record<NonNullable<StatCardProps['tone']>, string> = {
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200/70',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200/70',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200/80',
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'indigo',
}: StatCardProps) {
  return (
    <Card className="flex flex-col justify-between gap-3 border-border/80 bg-card p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            'flex size-8 items-center justify-center rounded-lg ring-1',
            toneClasses[tone],
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <div>
        <strong className="block font-mono text-2xl font-bold tracking-tight tabular-nums text-foreground">
          {value}
        </strong>
        {hint && (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {hint}
          </span>
        )}
      </div>
    </Card>
  )
}

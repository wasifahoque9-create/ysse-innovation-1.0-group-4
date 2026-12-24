import type { ReactNode } from 'react'
import { AlertCircle, Inbox } from 'lucide-react'
import { Card } from '@/components/ui/card'

export function LoadingGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <Card
          key={i}
          className="h-36 animate-pulse border-border/60 bg-muted/50 p-6"
        />
      ))}
    </div>
  )
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-900"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
      <span>{message}</span>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 border-dashed border-border bg-muted/20 p-8 text-center">
      <div className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
        <Inbox className="size-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </Card>
  )
}

import Link from 'next/link'
import { Separator } from '@/components/ui/separator'

export default function Footer() {
  return (
    <footer className="border-t border-border/80 bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-base font-bold text-white shadow-sm">
                L
              </span>

              <span className="flex flex-col leading-none">
                <strong className="text-base font-bold tracking-tight text-foreground">
                  LearnX
                </strong>
                <small className="text-[10px] font-semibold tracking-[0.2em] text-emerald-700">
                  INTELLIGENCE
                </small>
              </span>
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              A smarter way to understand your learning, discover knowledge
              gaps, and build your academic potential.
            </p>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h3 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Explore
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/" className="transition-colors hover:text-foreground">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/#features"
                  className="transition-colors hover:text-foreground"
                >
                  Features
                </Link>
              </li>
              <li>
                <Link
                  href="/#how-it-works"
                  className="transition-colors hover:text-foreground"
                >
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-4">
            <h3 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Our Platform
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>Adaptive Learning</li>
              <li>Knowledge Gap Detection</li>
              <li>Academic Progress</li>
              <li>Personalized Resources</li>
            </ul>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-start justify-between gap-4 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 LearnX Intelligence. All rights reserved.</p>

          <div className="flex flex-wrap items-center gap-4">
            <span>Designed for better learning.</span>

            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-800">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              Learning never stops
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}

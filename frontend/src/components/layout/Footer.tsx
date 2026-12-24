import Link from 'next/link'
import { Separator } from '@/components/ui/separator'

export default function Footer() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-base font-bold text-white shadow-sm">
                L
              </span>

              <span className="flex flex-col leading-none">
                <strong className="font-heading text-base font-bold tracking-tight text-slate-900">
                  LearnX
                </strong>
                <small className="text-[10px] font-semibold tracking-[0.22em] text-teal-700">
                  INTELLIGENCE
                </small>
              </span>
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-slate-600">
              A smarter way to understand your learning, uncover hidden
              knowledge gaps, and build your academic potential with precision.
            </p>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-slate-900 uppercase">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/" className="transition-colors hover:text-teal-700">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/#features"
                  className="transition-colors hover:text-teal-700"
                >
                  Features
                </Link>
              </li>
              <li>
                <Link
                  href="/#how-it-works"
                  className="transition-colors hover:text-teal-700"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-teal-700"
                >
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-4">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-slate-900 uppercase">
              Adaptive Engine
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600">
              <li>Knowledge Gap Detection</li>
              <li>IRT Adaptive Assessment</li>
              <li>BKT Mastery Tracking</li>
              <li>Curated Study Resources</li>
            </ul>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-start justify-between gap-4 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© 2026 LearnX Intelligence. All rights reserved.</p>

          <div className="flex flex-wrap items-center gap-4">
            <span>Designed for measurable learning.</span>

            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-medium text-teal-800">
              <span className="size-2 rounded-full bg-teal-500 animate-pulse" />
              Learning never stops
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}

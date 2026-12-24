'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Gauge,
  Layers,
  PlayCircle,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import learningObjects from '@/assets/learnx-3d-objects.png'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

const steps = [
  {
    number: '01',
    icon: Compass,
    title: 'Take a Diagnostic Assessment',
    description:
      'Answer adaptive questions calibrated to your responses to map your baseline mastery in minutes.',
    tag: '5–10 min baseline',
  },
  {
    number: '02',
    icon: Target,
    title: 'Pinpoint Knowledge Gaps',
    description:
      'See exactly which prerequisite concepts are holding you back with confidence-scored insights.',
    tag: 'Prerequisite graph',
  },
  {
    number: '03',
    icon: TrendingUp,
    title: 'Learn & Practice Adaptively',
    description:
      'Follow curated study resources and targeted practice sets until every concept reaches mastery.',
    tag: 'Personalized path',
  },
]

const masteryPreview = [
  { name: 'Linear Equations', score: 94, status: 'Mastered', color: 'bg-teal-600' },
  { name: 'Quadratic Functions', score: 78, status: 'Proficient', color: 'bg-teal-500' },
  { name: 'Trigonometric Ratios', score: 42, status: 'Gap Detected', color: 'bg-amber-500' },
]

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      {/* Subtle EdTech dot-grid & teal ambient light */}
      <div
        className="bg-dot-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] [mask-image:linear-gradient(to_bottom,white,transparent)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-teal-300/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Hero Section */}
      <section
        id="home"
        className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 md:pt-16 md:pb-24 lg:grid-cols-12 lg:px-8"
      >
        <div className="space-y-7 lg:col-span-6">
          <Badge
            variant="secondary"
            className="gap-2 rounded-full border border-teal-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-teal-800 shadow-xs"
          >
            <span className="size-2 rounded-full bg-teal-500 animate-pulse" />
            AI-Powered Adaptive Learning
          </Badge>

          <h1 className="font-heading text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
            Learn Smarter.
            <br />
            <span className="bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-700 bg-clip-text text-transparent">
              Close Every Gap.
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Discover your exact knowledge gaps, practice at the right difficulty,
            and follow a personalized learning path built around your academic
            goals.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              href="/register"
              className={cn(
                buttonVariants({ variant: 'default', size: 'lg' }),
                'h-12 gap-2 rounded-full bg-teal-600 px-7 text-sm font-semibold text-white shadow-md shadow-teal-600/20 transition-all hover:bg-teal-700 hover:shadow-lg hover:shadow-teal-600/25',
              )}
            >
              Start Learning Free
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>

            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'lg' }),
                'h-12 rounded-full border-slate-200 bg-white px-7 text-sm font-semibold text-slate-700 shadow-xs hover:bg-teal-50 hover:text-teal-900',
              )}
            >
              Sign In
            </Link>
          </div>

          {/* Key Engine Metrics */}
          <div className="grid max-w-md grid-cols-3 gap-4 border-t border-border/80 pt-6">
            <div>
              <p className="font-heading text-xl font-bold text-slate-900">BKT + IRT</p>
              <p className="text-xs text-slate-500">Adaptive Engine</p>
            </div>
            <div>
              <p className="font-heading text-xl font-bold text-slate-900">Real-Time</p>
              <p className="text-xs text-slate-500">Gap Diagnostics</p>
            </div>
            <div>
              <p className="font-heading text-xl font-bold text-slate-900">Curated</p>
              <p className="text-xs text-slate-500">Study Resources</p>
            </div>
          </div>
        </div>

        {/* Hero Visual + Floating Mastery Preview */}
        <div className="relative lg:col-span-6">
          <div className="relative rounded-3xl border border-teal-200/70 bg-gradient-to-br from-teal-950 via-teal-900 to-slate-900 p-4 shadow-2xl shadow-teal-950/15 sm:p-5">
            <div
              className="pointer-events-none absolute -top-20 -right-20 size-56 rounded-full bg-teal-400/20 blur-3xl"
              aria-hidden="true"
            />
            <Image
              src={learningObjects}
              alt="Glossy 3D books, notebook, pencil and graduation cap representing adaptive learning"
              className="relative z-10 h-auto w-full rounded-2xl object-cover"
              priority
            />

            {/* Floating Live Mastery Card */}
            <div className="relative z-20 mt-4 rounded-2xl border border-white/15 bg-white/95 p-4 shadow-lg backdrop-blur-md sm:absolute sm:-bottom-6 sm:-left-6 sm:mt-0 sm:w-72">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">
                  Concept Mastery
                </span>
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                  Live Profile
                </span>
              </div>

              <div className="space-y-2.5">
                {masteryPreview.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-700">{item.name}</span>
                      <span
                        className={cn(
                          'font-mono font-semibold',
                          item.score < 50 ? 'text-amber-600' : 'text-teal-700',
                        )}
                      >
                        {item.score}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn('h-full rounded-full', item.color)}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Floating Next Step Pill */}
            <div className="mt-3 hidden items-center gap-2.5 rounded-2xl border border-teal-200/80 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur-md sm:absolute sm:-top-4 sm:-right-4 sm:z-20 sm:mt-0 sm:flex">
              <span className="flex size-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-semibold text-slate-900">
                  1 Gap Detected
                </p>
                <p className="text-[10px] text-slate-500">
                  Recommended: 5-min Trigonometry review
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Features Section */}
      <section
        id="features"
        className="border-y border-border/80 bg-white/80 py-20 md:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <span className="text-xs font-semibold tracking-[0.2em] text-teal-700 uppercase">
              Platform Capabilities
            </span>
            <h2 className="font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Built to find what you missed—and fix it fast
            </h2>
            <p className="text-base text-slate-600">
              Every question and recommendation adapts to your evidence-backed
              mastery profile.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-12">
            {/* Bento Card 1: Knowledge Gap Detection */}
            <Card className="border-border/90 bg-gradient-to-br from-white to-teal-50/40 p-2 shadow-sm transition-shadow hover:shadow-md lg:col-span-7">
              <CardHeader className="space-y-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
                  <Target className="size-5" aria-hidden="true" />
                </div>
                <CardTitle className="font-heading text-xl font-bold text-slate-900">
                  Knowledge Gap Detection
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed text-slate-600">
                  Instead of generic scores, LearnX traces your answers back to
                  underlying concepts and prerequisite skills so you know
                  precisely what to review first.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 rounded-2xl border border-teal-100 bg-white p-4 sm:grid-cols-3">
                  <div className="rounded-xl bg-teal-50/80 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                      <CheckCircle2 className="size-3.5 text-teal-600" aria-hidden="true" />
                      Foundations
                    </div>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                      92%
                    </p>
                    <p className="text-[11px] text-slate-500">High confidence</p>
                  </div>
                  <div className="rounded-xl bg-amber-50/90 p-3 ring-1 ring-amber-200/80">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                      <Target className="size-3.5 text-amber-600" aria-hidden="true" />
                      Prerequisite Gap
                    </div>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                      42%
                    </p>
                    <p className="text-[11px] text-amber-700">Needs attention</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Layers className="size-3.5 text-slate-500" aria-hidden="true" />
                      Next Topic
                    </div>
                    <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                      Locked
                    </p>
                    <p className="text-[11px] text-slate-500">Ready after review</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Bento Card 2: Adaptive Assessment */}
            <Card className="border-border/90 bg-white p-2 shadow-sm transition-shadow hover:shadow-md lg:col-span-5">
              <CardHeader className="space-y-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200">
                  <Gauge className="size-5" aria-hidden="true" />
                </div>
                <CardTitle className="font-heading text-xl font-bold text-slate-900">
                  Adaptive Assessment
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed text-slate-600">
                  Questions dynamically adjust in difficulty based on your
                  estimated ability—no wasted time on items too easy or too hard.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 rounded-2xl border border-border bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Difficulty Calibration</span>
                    <span className="font-mono text-teal-700">IRT-2PL</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-border">
                      Easy
                    </span>
                    <span className="h-0.5 flex-1 bg-teal-300" />
                    <span className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white shadow-xs">
                      Medium · Active
                    </span>
                    <span className="h-0.5 flex-1 bg-slate-200" />
                    <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-500 ring-1 ring-border">
                      Hard
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Bento Card 3: Personalized Recommendations */}
            <Card className="border-border/90 bg-white p-2 shadow-sm transition-shadow hover:shadow-md lg:col-span-12">
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <CardHeader className="space-y-3 lg:col-span-6">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                    <Sparkles className="size-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="font-heading text-xl font-bold text-slate-900">
                    Personalized Study Recommendations
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed text-slate-600">
                    For every detected gap, LearnX surfaces reviewed articles,
                    worked examples, and targeted exercise sheets matched to
                    your current level.
                  </CardDescription>
                </CardHeader>
                <CardContent className="lg:col-span-6 lg:pt-6">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-2xl border border-border bg-teal-50/40 p-3.5">
                      <BookOpen className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          Worked Example Sheet
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Step-by-step trigonometric ratios breakdown
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-2xl border border-border bg-teal-50/40 p-3.5">
                      <PlayCircle className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          Focused Concept Guide
                        </p>
                        <p className="text-[11px] text-slate-600">
                          5-minute visual walkthrough + 3 check items
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <span className="text-xs font-semibold tracking-[0.2em] text-teal-700 uppercase">
              How It Works
            </span>
            <h2 className="font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Your learning cycle, simplified
            </h2>
            <p className="text-base text-slate-600">
              Three focused steps from diagnostic baseline to concept mastery.
            </p>
          </div>

          <div className="relative mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step) => {
              const Icon = step.icon
              return (
                <Card
                  key={step.number}
                  className="relative border-border/90 bg-white transition-all duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg"
                >
                  <CardHeader className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex rounded-lg bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-700 ring-1 ring-teal-200">
                        {step.number}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {step.tag}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Icon className="size-5 text-teal-600" aria-hidden="true" />
                      <CardTitle className="font-heading text-lg font-bold text-slate-900">
                        {step.title}
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed text-slate-600">
                      {step.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-950 via-teal-900 to-slate-900 px-6 py-14 text-center text-white shadow-xl sm:px-12 md:py-16">
          <div
            className="pointer-events-none absolute -top-24 -left-24 size-64 rounded-full bg-teal-400/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 -bottom-24 size-64 rounded-full bg-emerald-400/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10 mx-auto max-w-2xl space-y-5">
            <span className="inline-block text-xs font-semibold tracking-[0.2em] text-teal-300 uppercase">
              Your Next Chapter Starts Here
            </span>
            <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to close your knowledge gaps?
            </h2>
            <p className="text-base text-teal-100/85">
              Create your free learner account and start your adaptive
              diagnostic today.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: 'secondary', size: 'lg' }),
                  'h-12 gap-2 rounded-full bg-white px-7 text-sm font-semibold text-teal-950 shadow-sm hover:bg-teal-50',
                )}
              >
                Create Your Account
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

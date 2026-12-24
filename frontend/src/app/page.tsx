
'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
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
    title: 'Discover Your Level',
    description:
      'Take an adaptive assessment to understand your current knowledge and learning baseline.',
  },
  {
    number: '02',
    icon: Target,
    title: 'Find Your Knowledge Gaps',
    description:
      'Identify the concepts and prerequisite skills that need more attention.',
  },
  {
    number: '03',
    icon: TrendingUp,
    title: 'Improve Your Skills',
    description:
      'Follow a personalized learning path with focused resources and practice.',
  },
]

const features = [
  {
    icon: Target,
    title: 'Knowledge Gap Detection',
    description:
      'Discover the concepts behind your mistakes and understand exactly what needs improvement.',
    color: 'bg-teal-50 text-teal-700',
  },
  {
    icon: Gauge,
    title: 'Adaptive Assessment',
    description:
      'Questions adjust to your estimated ability to provide the right level of challenge.',
    color: 'bg-blue-50 text-blue-700',
  },
  {
    icon: Sparkles,
    title: 'Personalized Recommendations',
    description:
      'Get relevant study materials, worked examples and exercises based on your needs.',
    color: 'bg-amber-50 text-amber-700',
  },
]

const mastery = [
  { name: 'Linear Equations', score: 94, color: 'bg-teal-600' },
  { name: 'Quadratic Functions', score: 78, color: 'bg-emerald-500' },
  { name: 'Trigonometric Ratios', score: 42, color: 'bg-amber-500' },
]

export default function HomePage() {
  return (
    <main className="relative isolate overflow-hidden bg-[#f8fbfa] text-slate-900">

      {/* Background */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[600px]"
        aria-hidden="true"
      >
        <div className="absolute -top-40 left-1/2 h-[550px] w-[850px] -translate-x-1/2 rounded-full bg-teal-200/30 blur-[110px]" />
        <div className="absolute left-0 top-40 size-72 rounded-full bg-emerald-100/40 blur-[100px]" />
        <div className="absolute inset-0 bg-dot-grid opacity-25 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>

      {/* Hero */}
      <section
        id="home"
        className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-12 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-2 lg:gap-6 lg:px-10 lg:pb-16 lg:pt-20"
      >
        {/* Left content */}
        <div className="relative z-10 space-y-6">
          <Badge
            variant="secondary"
            className="gap-2 rounded-full border border-teal-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-teal-800 shadow-sm"
          >
            <span className="relative flex size-2">
              <span className="absolute size-full animate-ping rounded-full bg-teal-400 opacity-60" />
              <span className="relative size-2 rounded-full bg-teal-600" />
            </span>
            AI-Powered Adaptive Learning
            <Sparkles className="size-3.5 text-amber-500" />
          </Badge>

          <div className="space-y-4">
            <h1 className="font-heading text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl lg:text-[3.8rem]">
              Learn Smarter.
              <br />
              <span className="bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 bg-clip-text text-transparent">
                Close Every Gap.
              </span>
            </h1>

            <p className="max-w-lg text-sm leading-7 text-slate-600 sm:text-base">
              Discover your knowledge gaps, practice at the right difficulty,
              and follow a personalized learning path built around your goals.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/register"
              className={cn(
                buttonVariants({ size: 'lg' }),
                'group h-12 rounded-full bg-teal-700 px-7 text-sm font-bold text-white shadow-lg shadow-teal-700/20 transition-all duration-300 hover:-translate-y-1 hover:bg-teal-800 hover:shadow-xl',
              )}
            >
              Start Learning Free
              <ArrowUpRight className="ml-1 size-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>

            <Link
              href="/login"
              className="inline-flex h-12 items-center justify-center rounded-full border border-slate-200 bg-white px-7 text-sm font-semibold text-slate-700 transition-all hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              Sign In
            </Link>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-500">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-teal-600" />
              Personalized learning
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-teal-600" />
              Smart assessment
            </span>
          </div>

          <div className="grid max-w-md grid-cols-3 border-t border-slate-200 pt-5">
            <div>
              <p className="font-heading text-lg font-extrabold text-slate-900">
                BKT + IRT
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Adaptive Engine
              </p>
            </div>
            <div className="border-x border-slate-200 px-4">
              <p className="font-heading text-lg font-extrabold text-slate-900">
                Real-Time
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Gap Detection
              </p>
            </div>
            <div className="pl-4">
              <p className="font-heading text-lg font-extrabold text-slate-900">
                Curated
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Study Resources
              </p>
            </div>
          </div>
        </div>

        {/* Right: Only animated image */}
        <div className="relative mx-auto flex w-full max-w-[560px] items-center justify-center lg:justify-end">
          <div
            className="pointer-events-none absolute inset-8 rounded-full bg-teal-300/25 blur-[75px]"
            aria-hidden="true"
          />

          <div className="hero-image relative w-full">
            <Image
              src={learningObjects}
              alt="3D educational books, notebook, pencil and graduation cap"
              priority
              className="h-auto w-full object-contain drop-shadow-[0_25px_35px_rgba(13,80,73,0.14)]"
            />
          </div>
        </div>
      </section>

      {/* Platform highlights */}
      <section className="border-y border-teal-100 bg-white/80 py-5">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-5 sm:grid-cols-4 sm:px-8 lg:px-10">
          {[
            { icon: Sparkles, title: 'AI-Powered', sub: 'Intelligent learning' },
            { icon: Target, title: 'Concept Focused', sub: 'Find knowledge gaps' },
            { icon: Gauge, title: 'Adaptive', sub: 'Right difficulty' },
            { icon: TrendingUp, title: 'Progress Driven', sub: 'Improve continuously' },
          ].map((item) => {
            const Icon = item.icon

            return (
              <div key={item.title} className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {item.sub}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-8 max-w-2xl">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-teal-700">
              Platform Capabilities
            </p>
            <h2 className="font-heading text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Everything you need to learn smarter.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              A connected learning experience that understands your progress
              and helps you improve.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon

              return (
                <Card
                  key={feature.title}
                  className="group rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl hover:shadow-teal-900/5"
                >
                  <CardHeader className="space-y-4 p-5">
                    <div className={cn('flex size-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110', feature.color)}>
                      <Icon className="size-5" />
                    </div>

                    <CardTitle className="text-base font-bold text-slate-900">
                      {feature.title}
                    </CardTitle>

                    <CardDescription className="text-sm leading-6 text-slate-600">
                      {feature.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              )
            })}
          </div>

          {/* Feature preview */}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card className="overflow-hidden rounded-2xl border border-teal-100 bg-gradient-to-br from-white to-teal-50/70 shadow-sm">
              <CardHeader className="p-5 pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-teal-700 text-white">
                    <Layers className="size-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold">
                      Concept Mastery
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Example learning profile
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 p-5 pt-2">
                {mastery.map((item) => (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {item.name}
                      </span>
                      <span className="font-bold text-slate-800">
                        {item.score}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={cn('h-full rounded-full', item.color)}
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5 pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <BookOpen className="size-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold">
                      Recommended Learning
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Example study resources
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 p-5 pt-2">
                {[
                  'Worked Example Sheet',
                  'Focused Concept Guide',
                  'Targeted Practice Set',
                ].map((item, index) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3"
                  >
                    <div className="flex size-8 items-center justify-center rounded-lg bg-white text-teal-700 shadow-sm">
                      {index === 0 ? (
                        <BookOpen className="size-4" />
                      ) : index === 1 ? (
                        <PlayCircle className="size-4" />
                      ) : (
                        <Target className="size-4" />
                      )}
                    </div>
                    <span className="flex-1 text-xs font-semibold text-slate-700">
                      {item}
                    </span>
                    <CheckCircle2 className="size-4 text-teal-600" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="border-y border-slate-100 bg-white py-14 sm:py-16"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mb-8 text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-teal-700">
              How It Works
            </p>
            <h2 className="font-heading text-2xl font-extrabold text-slate-950 sm:text-3xl">
              Three steps. Smarter learning.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              From discovering your gaps to achieving concept mastery.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((step) => {
              const Icon = step.icon

              return (
                <Card
                  key={step.number}
                  className="group rounded-2xl border border-slate-200 bg-[#fcfefd] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg"
                >
                  <CardHeader className="space-y-4 p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-extrabold text-teal-700">
                        {step.number}
                      </span>
                      <div className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition-all group-hover:bg-teal-700 group-hover:text-white">
                        <Icon className="size-5" />
                      </div>
                    </div>

                    <CardTitle className="text-base font-bold text-slate-900">
                      {step.title}
                    </CardTitle>

                    <CardDescription className="text-sm leading-6 text-slate-600">
                      {step.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14 lg:px-10">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#073c3c] via-[#07574f] to-[#103b43] px-6 py-10 text-center text-white shadow-xl shadow-teal-950/10 sm:px-12 sm:py-12">
          <div className="pointer-events-none absolute -left-24 -top-24 size-64 rounded-full bg-teal-300/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 size-64 rounded-full bg-emerald-300/20 blur-3xl" />

          <div className="relative mx-auto max-w-2xl space-y-4">
            <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-300">
              <Sparkles className="size-5" />
            </div>

            <h2 className="font-heading text-2xl font-extrabold sm:text-3xl">
              Ready to close your knowledge gaps?
            </h2>

            <p className="text-sm leading-6 text-teal-100/85">
              Start your personalized learning journey with LearnX Intelligence.
            </p>

            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link
                href="/register"
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-teal-950 transition-all hover:-translate-y-0.5 hover:bg-teal-50"
              >
                Create Free Account
                <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
              </Link>

              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition-all hover:bg-white/10"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Image-only animation */}
      <style jsx>{`
        .hero-image {
          animation: learnx-float 5s ease-in-out infinite;
          transform-origin: center center;
          will-change: transform;
        }

        @keyframes learnx-float {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
          }
          50% {
            transform: translateY(-13px) rotate(1deg);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-image {
            animation: none;
          }
        }
      `}</style>
    </main>
  )
}

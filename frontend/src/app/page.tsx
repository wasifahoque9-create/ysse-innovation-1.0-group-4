'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, Sparkles, Target, TrendingUp } from 'lucide-react'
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

const features = [
  {
    icon: Target,
    title: 'Knowledge Gap Detection',
    description:
      'Identify concepts that need more attention through your assessment performance.',
  },
  {
    icon: TrendingUp,
    title: 'Adaptive Assessment',
    description:
      'Answer questions selected around your learning progress and estimated mastery.',
  },
  {
    icon: Sparkles,
    title: 'Personalized Recommendations',
    description:
      'Discover useful learning resources based on your identified knowledge gaps.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Take an Assessment',
    description:
      'Answer diagnostic questions to establish your initial learning profile.',
  },
  {
    number: '02',
    title: 'Discover Your Gaps',
    description:
      'See which concepts need more attention based on available evidence.',
  },
  {
    number: '03',
    title: 'Learn Adaptively',
    description:
      'Get suitable questions and learning resources for your next step.',
  },
]

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      {/* Subtle ambient background */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),_transparent_70%)]"
        aria-hidden="true"
      />

      {/* Hero Section */}
      <section
        id="home"
        className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 md:pt-16 md:pb-28 lg:grid-cols-12 lg:px-8"
      >
        <div className="space-y-6 lg:col-span-6">
          <Badge
            variant="secondary"
            className="gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-800"
          >
            <span className="size-1.5 rounded-full bg-emerald-600" />
            Personalized Adaptive Learning
          </Badge>

          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl lg:leading-[1.08]">
            Learn Smarter.
            <br />
            <span className="bg-gradient-to-r from-emerald-700 to-teal-600 bg-clip-text text-transparent">
              Achieve More.
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Discover your knowledge gaps, strengthen your understanding, and
            follow a learning journey shaped around your academic needs.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/register"
              className={cn(
                buttonVariants({ variant: 'default', size: 'lg' }),
                'h-11 gap-2 rounded-full bg-emerald-700 px-6 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800',
              )}
            >
              Get Started
              <ArrowUpRight className="size-4" />
            </Link>

            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'lg' }),
                'h-11 rounded-full px-6 text-sm font-semibold',
              )}
            >
              Sign In
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs font-medium text-muted-foreground">
            <span>Adaptive Learning</span>
            <span className="size-1 rounded-full bg-emerald-500" />
            <span>Knowledge Insights</span>
            <span className="size-1 rounded-full bg-emerald-500" />
            <span>Progress Tracking</span>
          </div>
        </div>

        <div className="relative lg:col-span-6">
          <div className="relative overflow-hidden rounded-3xl border border-emerald-900/15 bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-900 p-4 shadow-2xl">
            <div
              className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-emerald-500/20 blur-3xl"
              aria-hidden="true"
            />
            <Image
              src={learningObjects}
              alt="Glossy 3D books, notebook, pencil and graduation cap representing learning"
              className="relative z-10 h-auto w-full rounded-2xl object-cover"
              priority
            />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section
        id="features"
        className="border-y border-border/70 bg-muted/30 py-20 md:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <span className="text-xs font-semibold tracking-[0.2em] text-emerald-700 uppercase">
              Our Features
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              A smarter way to learn
            </h2>
            <p className="text-base text-muted-foreground">
              Understand your learning needs and make every study session more
              meaningful.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon
              return (
                <Card
                  key={feature.title}
                  className="group relative border-border/80 bg-card transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg"
                >
                  <CardHeader className="space-y-3">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 transition-colors group-hover:bg-emerald-700 group-hover:text-white">
                      <Icon className="size-5" />
                    </div>
                    <CardTitle className="text-lg font-semibold">
                      {feature.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <span className="text-xs font-semibold tracking-[0.2em] text-emerald-700 uppercase">
              How It Works
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Your learning journey, simplified
            </h2>
            <p className="text-base text-muted-foreground">
              A clear cycle that helps you understand, practice, and improve.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step) => (
              <Card
                key={step.number}
                className="relative border-border/80 bg-card transition-shadow hover:shadow-md"
              >
                <CardHeader className="space-y-3">
                  <span className="inline-flex w-fit rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                    {step.number}
                  </span>
                  <CardTitle className="text-lg font-semibold">
                    {step.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-900 px-6 py-14 text-center text-white shadow-xl sm:px-12 md:py-16">
          <div
            className="pointer-events-none absolute -top-24 -left-24 size-64 rounded-full bg-emerald-400/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 -bottom-24 size-64 rounded-full bg-teal-300/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10 mx-auto max-w-2xl space-y-5">
            <span className="inline-block text-xs font-semibold tracking-[0.2em] text-emerald-300 uppercase">
              Your Next Chapter Starts Here
            </span>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to improve your learning?
            </h2>
            <p className="text-base text-emerald-100/85">
              Start your personalized learning journey with LearnX.
            </p>
            <div className="pt-2">
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: 'secondary', size: 'lg' }),
                  'h-11 gap-2 rounded-full bg-white px-7 text-sm font-semibold text-emerald-950 hover:bg-emerald-50',
                )}
              >
                Create Your Account
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

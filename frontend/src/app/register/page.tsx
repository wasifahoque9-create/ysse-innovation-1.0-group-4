'use client'

import { useState, type ChangeEvent, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import registerIllustration from '@/assets/register-learning-3d.png'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')

  const update = (event: ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
    setError('')
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (form.password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    // Connect this handler to the backend registration API when authentication is ready.
    setError(
      'Registration API is not connected yet. Your form is ready for backend integration.',
    )
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <Card className="grid w-full overflow-hidden rounded-3xl border-border/80 p-0 shadow-xl lg:grid-cols-12">
        {/* Showcase Panel */}
        <div className="relative flex flex-col justify-between gap-8 bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-900 p-8 text-white sm:p-10 lg:col-span-6">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold tracking-[0.16em] text-emerald-200 uppercase">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Your Next Chapter Starts Here
            </span>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Discover how far you can{' '}
              <em className="font-serif text-emerald-300 not-italic">go.</em>
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-emerald-100/80">
              Build your learning profile, discover what you know, and get a
              clearer direction for what to learn next.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { num: '01', label: 'Assess' },
                { num: '02', label: 'Discover' },
                { num: '03', label: 'Grow' },
              ].map((stat) => (
                <div
                  key={stat.num}
                  className="rounded-xl border border-white/10 bg-white/5 p-3"
                >
                  <strong className="block font-mono text-sm text-emerald-300">
                    {stat.num}
                  </strong>
                  <span className="text-xs text-emerald-100/80">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xs">
            <Image
              src={registerIllustration}
              alt=""
              className="h-auto w-full rounded-2xl object-contain"
              priority
            />
          </div>

          <span className="text-[11px] font-semibold tracking-[0.22em] text-emerald-300/80 uppercase">
            Your Journey. Your Pace.
          </span>
        </div>

        {/* Form Panel */}
        <div className="flex flex-col justify-center bg-card p-8 sm:p-10 lg:col-span-6">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
                Create Your Account
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Start with LearnX
              </h2>
              <p className="text-sm text-muted-foreground">
                A few details, then your learning journey begins.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="register-name">Full name</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={form.name}
                    onChange={update}
                    className="h-10 pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={update}
                    className="h-10 pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={form.password}
                    onChange={update}
                    minLength={8}
                    className="h-10 pr-10 pl-9"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-confirm-password">
                  Confirm password
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={form.confirmPassword}
                    onChange={update}
                    className="h-10 pl-9"
                    required
                  />
                </div>
              </div>

              {error && (
                <p
                  role="status"
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="h-10 w-full gap-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Create account
                <ArrowUpRight className="size-4" />
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-semibold text-emerald-700 underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>

            <p className="text-center text-xs text-muted-foreground">
              Your learning profile helps LearnX personalize your study
              experience.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}

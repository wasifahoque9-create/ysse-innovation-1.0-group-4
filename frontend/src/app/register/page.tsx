'use client'

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  BookOpenCheck,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react'
import registerIllustration from '@/assets/register-learning-3d.png'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/context/AuthProvider'
import { ApiError } from '@/lib/api-client'

export default function RegisterPage() {
  const router = useRouter()
  const { user, loading, register } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'STUDENT' as 'STUDENT' | 'TEACHER',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!loading && user) {
      router.replace(user.role === 'TEACHER' ? '/teacher' : '/dashboard')
    }
  }, [loading, user, router])

  const update = (event: ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
    setError('')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.name.trim()) {
      setError('Please enter your full name.')
      return
    }

    if (form.password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const createdUser = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      })
      router.push(createdUser.role === 'TEACHER' ? '/teacher' : '/dashboard')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.errors?.[0]?.message || err.message)
      } else {
        setError('Unable to create account right now. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <Card className="grid w-full overflow-hidden rounded-3xl border-border/90 p-0 shadow-xl lg:grid-cols-12">
        {/* Showcase Panel */}
        <div className="relative flex flex-col justify-between gap-8 bg-gradient-to-br from-teal-950 via-teal-900 to-slate-900 p-8 text-white sm:p-10 lg:col-span-6">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/10 px-3 py-1 text-[11px] font-semibold tracking-[0.16em] text-teal-200 uppercase">
              <span className="size-1.5 rounded-full bg-teal-400" />
              Your Next Chapter Starts Here
            </span>

            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              Discover how far you can{' '}
              <span className="text-teal-300">go.</span>
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-teal-100/80">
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
                  <strong className="block font-mono text-sm text-teal-300">
                    {stat.num}
                  </strong>
                  <span className="text-xs text-teal-100/80">{stat.label}</span>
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

          <span className="text-[11px] font-semibold tracking-[0.22em] text-teal-300/80 uppercase">
            Your Journey. Your Pace.
          </span>
        </div>

        {/* Form Panel */}
        <div className="flex flex-col justify-center bg-white p-8 sm:p-10 lg:col-span-6">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">
                Create Your Account
              </span>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900">
                Start with LearnX
              </h2>
              <p className="text-sm text-slate-600">
                A few details, then your learning journey begins.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label id="register-role-label">I am registering as</Label>
                <div
                  role="radiogroup"
                  aria-labelledby="register-role-label"
                  className="grid grid-cols-2 gap-3"
                >
                  {(
                    [
                      {
                        value: 'STUDENT',
                        label: 'Student',
                        hint: 'Take assessments & track mastery',
                        icon: GraduationCap,
                      },
                      {
                        value: 'TEACHER',
                        label: 'Teacher',
                        hint: 'Review resources & monitor progress',
                        icon: BookOpenCheck,
                      },
                    ] as const
                  ).map((option) => {
                    const Icon = option.icon
                    const selected = form.role === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={submitting}
                        onClick={() => {
                          setForm((current) => ({
                            ...current,
                            role: option.value,
                          }))
                          setError('')
                        }}
                        className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
                          selected
                            ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`size-4 ${
                              selected ? 'text-teal-700' : 'text-slate-500'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={`text-sm font-semibold ${
                              selected ? 'text-teal-950' : 'text-slate-900'
                            }`}
                          >
                            {option.label}
                          </span>
                        </div>
                        <span className="text-[11px] leading-snug text-slate-500">
                          {option.hint}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-name">Full name</Label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={form.name}
                    onChange={update}
                    className="h-11 rounded-xl pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-email">Email address</Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={update}
                    className="h-11 rounded-xl pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-password">Password</Label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={form.password}
                    onChange={update}
                    minLength={8}
                    className="h-11 rounded-xl pr-11 pl-10"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-confirm-password">
                  Confirm password
                </Label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="register-confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={form.confirmPassword}
                    onChange={update}
                    className="h-11 rounded-xl pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                disabled={submitting}
                className="h-11 w-full gap-2 rounded-xl bg-teal-600 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Create account
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>

            <p className="text-center text-sm text-slate-600">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-semibold text-teal-700 underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>

            <p className="text-center text-xs text-slate-500">
              Your learning profile helps LearnX personalize your study
              experience.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}

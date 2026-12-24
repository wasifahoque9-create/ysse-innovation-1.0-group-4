'use client'

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import loginIllustration from '@/assets/login-security-3d.png'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/context/AuthProvider'
import { ApiError } from '@/lib/api-client'
import { cn } from '@/lib/utils'

export default function LoginPage() {
  const router = useRouter()
  const { user, loading, login } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ email: '', password: '', remember: true })
  const [error, setError] = useState('')

  useEffect(() => {
    if (!loading && user) {
      router.replace(user.role === 'TEACHER' ? '/teacher' : '/dashboard')
    }
  }, [loading, user, router])

  const update = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setError('')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.email.trim() || !form.password) {
      setError('Please enter your email address and password.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const loggedInUser = await login({
        email: form.email.trim(),
        password: form.password,
        remember: form.remember,
      })
      router.push(loggedInUser.role === 'TEACHER' ? '/teacher' : '/dashboard')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.errors?.[0]?.message || err.message)
      } else {
        setError('Unable to sign in right now. Please try again.')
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
              Your Personal Learning Space
            </span>

            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              Make every{' '}
              <span className="text-teal-300">learning moment</span> count.
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-teal-100/80">
              Understand your progress, close your knowledge gaps, and move
              forward with a learning path built around you.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { num: '01', label: 'Understand' },
                { num: '02', label: 'Improve' },
                { num: '03', label: 'Achieve' },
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
              src={loginIllustration}
              alt=""
              className="h-auto w-full rounded-2xl object-contain"
              priority
            />
          </div>

          <span className="text-[11px] font-semibold tracking-[0.22em] text-teal-300/80 uppercase">
            Learn · Adapt · Grow
          </span>
        </div>

        {/* Form Panel */}
        <div className="flex flex-col justify-center bg-white p-8 sm:p-10 lg:col-span-6">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">
                Welcome Back
              </span>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900">
                Sign in to LearnX
              </h2>
              <p className="text-sm text-slate-600">
                Your next learning milestone is waiting.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="login-email">Email address</Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-email"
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
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={update}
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

              <div className="flex items-center gap-2.5 pt-1">
                <Checkbox
                  id="login-remember"
                  checked={form.remember}
                  disabled={submitting}
                  onCheckedChange={(checked) =>
                    setForm((current) => ({
                      ...current,
                      remember: Boolean(checked),
                    }))
                  }
                />
                <Label
                  htmlFor="login-remember"
                  className="cursor-pointer text-sm font-normal text-slate-600"
                >
                  Keep me signed in
                </Label>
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
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </form>

            <div className="relative py-1">
              <Separator />
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                New to LearnX?
              </span>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-teal-50/40 p-4 sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <strong className="block text-sm font-semibold text-slate-900">
                  Your learning journey starts here.
                </strong>
                <p className="text-xs text-slate-600">
                  Create your free learner account today.
                </p>
              </div>

              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'shrink-0 gap-1.5 rounded-xl bg-white',
                )}
              >
                Create account
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <p className="text-center text-xs text-slate-500">
              By continuing, you agree to use LearnX responsibly and
              respectfully.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}

'use client'

import { useState, type ChangeEvent, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import loginIllustration from '@/assets/login-security-3d.png'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({ email: '', password: '', remember: true })
  const [error, setError] = useState('')

  const update = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setError('')
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.email.trim() || !form.password) {
      setError('Please enter your email address and password.')
      return
    }

    // Connect this handler to the backend login API when authentication is ready.
    setError(
      'Login is not connected yet. Your form is ready for backend integration.',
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
              Your Personal Learning Space
            </span>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Make every{' '}
              <em className="font-serif text-emerald-300 not-italic">
                learning moment
              </em>{' '}
              count.
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-emerald-100/80">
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
              src={loginIllustration}
              alt=""
              className="h-auto w-full rounded-2xl object-contain"
              priority
            />
          </div>

          <span className="text-[11px] font-semibold tracking-[0.22em] text-emerald-300/80 uppercase">
            Learn · Adapt · Grow
          </span>
        </div>

        {/* Form Panel */}
        <div className="flex flex-col justify-center bg-card p-8 sm:p-10 lg:col-span-6">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
                Welcome Back
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Sign in to LearnX
              </h2>
              <p className="text-sm text-muted-foreground">
                Your next learning milestone is waiting.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="login-email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-email"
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
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={update}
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

              <div className="flex items-center gap-2.5 pt-1">
                <Checkbox
                  id="login-remember"
                  checked={form.remember}
                  onCheckedChange={(checked) =>
                    setForm((current) => ({
                      ...current,
                      remember: Boolean(checked),
                    }))
                  }
                />
                <Label
                  htmlFor="login-remember"
                  className="cursor-pointer text-sm font-normal text-muted-foreground"
                >
                  Keep me signed in
                </Label>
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
                Sign in
                <ArrowUpRight className="size-4" />
              </Button>
            </form>

            <div className="relative py-1">
              <Separator />
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                New to LearnX?
              </span>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <strong className="block text-sm font-semibold text-foreground">
                  Your learning journey starts here.
                </strong>
                <p className="text-xs text-muted-foreground">
                  Create your free learner account today.
                </p>
              </div>

              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'shrink-0 gap-1.5 rounded-lg',
                )}
              >
                Create account
                <ArrowUpRight className="size-3.5" />
              </Link>
            </div>

            <p className="text-center text-xs text-muted-foreground">
              By continuing, you agree to use LearnX responsibly and
              respectfully.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}

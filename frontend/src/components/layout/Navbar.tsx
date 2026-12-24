'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, LogOut, Menu, Sparkles, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { useAuth } from '@/context/AuthProvider'
import { cn } from '@/lib/utils'

const publicLinks = [
  { href: '/#home', label: 'Home' },
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How It Works' },
]

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, loading, logout } = useAuth()

  const closeMenu = () => setMenuOpen(false)

  const navLinks = user
    ? [
        {
          href: user.role === 'TEACHER' ? '/teacher' : '/dashboard',
          label: user.role === 'TEACHER' ? 'Teacher Portal' : 'Dashboard',
        },
        { href: '/courses', label: 'Courses' },
        { href: '/resources', label: 'Resources' },
      ]
    : publicLinks

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href={user ? (user.role === 'TEACHER' ? '/teacher' : '/dashboard') : '/'}
          className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={closeMenu}
        >
          <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-base font-bold text-white shadow-sm ring-1 ring-teal-600/20 transition-transform duration-200 group-hover:scale-105">
            L
          </div>

          <div className="flex flex-col leading-none">
            <span className="font-heading text-base font-bold tracking-tight text-slate-900">
              LearnX
            </span>
            <span className="text-[10px] font-semibold tracking-[0.22em] text-teal-700">
              INTELLIGENCE
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 rounded-full border border-border/80 bg-white/75 p-1 shadow-xs md:flex"
        >
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-teal-50 hover:text-teal-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {!loading && user ? (
            <>
              <span className="text-xs font-medium text-slate-600">
                {user.name}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={logout}
                className="h-9 gap-1.5 rounded-full bg-white px-4 text-slate-700 hover:bg-teal-50 hover:text-teal-900"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                Log Out
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'sm' }),
                  'rounded-full px-4 text-slate-700 hover:bg-teal-50 hover:text-teal-900',
                )}
              >
                Log In
              </Link>

              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'sm' }),
                  'h-9 gap-1.5 rounded-full bg-teal-600 px-4 font-semibold text-white shadow-sm hover:bg-teal-700',
                )}
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Get Started
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-white text-slate-800 shadow-xs transition-colors hover:bg-teal-50 md:hidden"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <div className="border-t border-border bg-white/95 px-4 py-4 backdrop-blur-lg md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1.5">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMenu}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-teal-50 hover:text-teal-900"
              >
                {item.label}
              </Link>
            ))}

            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              {!loading && user ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    closeMenu()
                    logout()
                  }}
                  className="h-10 w-full justify-center gap-1.5 rounded-xl"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  Log Out ({user.name})
                </Button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={closeMenu}
                    className={cn(
                      buttonVariants({ variant: 'outline' }),
                      'h-10 w-full justify-center rounded-xl',
                    )}
                  >
                    Log In
                  </Link>

                  <Link
                    href="/register"
                    onClick={closeMenu}
                    className={cn(
                      buttonVariants({ variant: 'default' }),
                      'h-10 w-full justify-center gap-1.5 rounded-xl bg-teal-600 text-white hover:bg-teal-700',
                    )}
                  >
                    Get Started
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}

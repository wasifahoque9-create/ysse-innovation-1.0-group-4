'use client'

import Link from 'next/link'
import '../../dashboard-theme.css'
import {
  Activity,
  BookOpen,
  ChevronRight,
  LogOut,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '@/context/AuthProvider'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'

function StudentSettings() {
  const { user, logout } = useAuth()

  const nav = [
    { label: 'Overview', icon: <Activity size={17} />, href: '/dashboard#overview' },
    { label: 'My Learning', icon: <BookOpen size={17} />, href: '/dashboard#learning' },
    { label: 'Assessments', icon: <Target size={17} />, href: '/dashboard#assessments' },
    { label: 'My Progress', icon: <TrendingUp size={17} />, href: '/dashboard#progress' },
    { label: 'Recommendations', icon: <Sparkles size={17} />, href: '/dashboard#recommendations' },
    { label: 'Settings', icon: <Settings size={17} />, href: '/dashboard/settings' },
  ]

  return (
    <div className="lx-dashboard">
      <aside className="lx-sidebar">
        <Link href="/" className="lx-brand">
          <span className="lx-brand-mark">L</span>
          <span>
            <b>LearnX</b>
            <small>INTELLIGENCE</small>
          </span>
        </Link>

        <Link href="/" className="lx-back-home">
          <span>←</span> Back to home
        </Link>

        <p className="lx-sidebar-label">STUDENT WORKSPACE</p>

        <nav className="lx-navigation">
          {nav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`lx-nav-item ${item.label === 'Settings' ? 'active' : ''}`}
            >
              <span className="lx-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              <ChevronRight size={15} />
            </Link>
          ))}
        </nav>

        <div className="lx-help-card">
          <span className="lx-help-icon">
            <Sparkles size={18} />
          </span>
          <b>Keep learning.</b>
          <p>
            Every attempt helps build a clearer picture of what you know.
          </p>
        </div>

        <div className="lx-sidebar-bottom">
          <button className="lx-logout" onClick={() => void logout()}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <main className="lx-main">
        <header className="lx-topbar">
          <div className="lx-topbar-context">
            <h1
              style={{
                fontSize: 'clamp(1.8rem, 3vw, 2.25rem)',
                lineHeight: 1.2,
                fontWeight: 750,
                letterSpacing: '-0.035em',
              }}
            >
              Settings
            </h1>
          </div>
        </header>

        <div className="lx-content">
          <section className="lx-panel">
            <div className="lx-section-heading">
              <div>
                <small>ACCOUNT PREFERENCES</small>
                <h2>Profile information</h2>
                <p>View your LearnX account details.</p>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '18px',
                marginTop: '24px',
              }}
            >
              <ProfileCard
                icon={<UserRound size={22} />}
                label="Full name"
                value={user?.name || 'Not available'}
              />

              <ProfileCard
                icon={<Mail size={22} />}
                label="Email address"
                value={user?.email || 'Not available'}
              />

              <ProfileCard
                icon={<ShieldCheck size={22} />}
                label="Account role"
                value={user?.role || 'Not available'}
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

function ProfileCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '22px',
        borderRadius: '16px',
        background: 'var(--lx-surface, #f8fafc)',
        border: '1px solid var(--lx-border, #e2e8f0)',
        minWidth: 0,
      }}
    >
      <span className="lx-focus-icon">{icon}</span>

      <div style={{ minWidth: 0 }}>
        <small style={{ display: 'block', opacity: 0.65, marginBottom: '5px' }}>
          {label}
        </small>
        <strong style={{ overflowWrap: 'anywhere' }}>{value}</strong>
      </div>
    </div>
  )
}

export default function DashboardSettingsPage() {
  return (
    <ProtectedRoute allowedRoles={['STUDENT']}>
      <StudentSettings />
    </ProtectedRoute>
  )
}
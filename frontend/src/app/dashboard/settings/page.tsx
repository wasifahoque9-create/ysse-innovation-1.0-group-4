'use client'

import { useState } from 'react'
import Link from 'next/link'
import '../../dashboard-theme.css'
import {
  Activity,
  BookOpen,
  ChevronRight,
  LogOut,
  Route as RouteIcon,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Mail,
  ShieldCheck,
  Save,
  Edit,
} from 'lucide-react'
import { useAuth } from '@/context/AuthProvider'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { authApi } from '@/lib/api'
import { ApiError } from '@/lib/api-client'

function StudentSettings() {
  const { user, logout, refreshUser } = useAuth()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formName, setFormName] = useState(user?.name || '')
  const [formEmail, setFormEmail] = useState(user?.email || '')

  const nav = [
    { label: 'Overview', icon: <Activity size={17} />, href: '/dashboard#overview' },
    { label: 'My Learning', icon: <BookOpen size={17} />, href: '/dashboard#learning' },
    { label: 'Assessments', icon: <Target size={17} />, href: '/dashboard#assessments' },
    { label: 'My Progress', icon: <TrendingUp size={17} />, href: '/dashboard#progress' },
    { label: 'Learning Path', icon: <RouteIcon size={17} />, href: '/dashboard/learning-path' },
    { label: 'Recommendations', icon: <Sparkles size={17} />, href: '/dashboard#recommendations' },
    { label: 'Settings', icon: <Settings size={17} />, href: '/dashboard/settings' },
  ]

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await authApi.updateProfile({
        name: formName.trim() || undefined,
        email: formEmail.trim() || undefined,
      })
      await refreshUser()
      setEditing(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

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
                <p>View and update your LearnX account details.</p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 mb-4"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '18px',
                  marginTop: '24px',
                }}
              >
                <ProfileField
                  icon={<UserRound size={22} />}
                  label="Full name"
                  value={editing ? formName : user?.name || 'Not available'}
                  editing={editing}
                  onChange={setFormName}
                  placeholder="Enter your full name"
                />

                <ProfileField
                  icon={<Mail size={22} />}
                  label="Email address"
                  value={editing ? formEmail : user?.email || 'Not available'}
                  editing={editing}
                  onChange={setFormEmail}
                  placeholder="Enter your email address"
                />

                <ProfileCard
                  icon={<ShieldCheck size={22} />}
                  label="Account role"
                  value={user?.role || 'Not available'}
                />
              </div>

              {editing ? (
                <div style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Save size={16} />
                    {saving ? 'Saving...' : 'Save changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false)
                      setFormName(user?.name || '')
                      setFormEmail(user?.email || '')
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(true)
                    setFormName(user?.name || '')
                    setFormEmail(user?.email || '')
                    setError('')
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 mt-4"
                >
                  <Edit size={16} />
                  Edit profile
                </button>
              )}
            </form>
          </section>
        </div>
      </main>
    </div>
  )
}

function ProfileField({
  icon,
  label,
  value,
  editing,
  onChange,
  placeholder,
}: {
  icon: React.ReactNode
  label: string
  value: string
  editing: boolean
  onChange: (value: string) => void
  placeholder: string
}) {
  if (editing) {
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
          <input
            type={label === 'Email address' ? 'email' : 'text'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            autoComplete={label === 'Email address' ? 'email' : 'off'}
          />
        </div>
      </div>
    )
  }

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

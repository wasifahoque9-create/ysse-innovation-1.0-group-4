'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthProvider'
import type { UserRole } from '@/lib/api'

interface ProtectedRouteProps {
  allowedRoles?: UserRole[]
  children: ReactNode
}

export function ProtectedRoute({
  allowedRoles,
  children,
}: ProtectedRouteProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, loading } = useAuth()

  useEffect(() => {
    if (loading) return
    if (!user) {
      if (pathname !== '/login') {
        router.replace('/login')
      }
      return
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace(user.role === 'STUDENT' ? '/dashboard' : '/teacher')
    }
  }, [user, loading, allowedRoles, router, pathname])

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-6xl items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Verifying session...</p>
      </div>
    )
  }

  if (!user) {
    return null
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-6xl items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">
          You do not have permission to view this page. Redirecting...
        </p>
      </div>
    )
  }

  return <>{children}</>
}

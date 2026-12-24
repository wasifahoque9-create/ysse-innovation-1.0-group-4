'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import { authApi, type UserDto, type UserRole } from '@/lib/api'
import { ApiError } from '@/lib/api-client'
import { clearStoredToken } from '@/lib/auth'
import { authClient } from '@/lib/auth-client'

interface AuthContextValue {
  user: UserDto | null
  loading: boolean
  login: (input: {
    email: string
    password: string
    remember: boolean
  }) => Promise<UserDto>
  register: (input: {
    name: string
    email: string
    password: string
    role?: 'STUDENT' | 'TEACHER'
  }) => Promise<UserDto>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function mapSessionUser(raw: Record<string, unknown>): UserDto {
  const roleValue = raw.role
  const role: UserRole =
    roleValue === 'TEACHER' || roleValue === 'ADMIN' ? roleValue : 'STUDENT'

  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    role,
    isActive: typeof raw.isActive === 'boolean' ? raw.isActive : true,
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : new Date().toISOString(),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<UserDto | null>(null)
  const [loading, setLoading] = useState(true)

  const resolveCurrentUser = useCallback(async (): Promise<UserDto | null> => {
    const session = await authClient.getSession()
    if (!session.data?.user) {
      return null
    }

    try {
      const data = await authApi.me()
      return data.user
    } catch {
      return mapSessionUser(session.data.user as unknown as Record<string, unknown>)
    }
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      const currentUser = await resolveCurrentUser()
      setUser(currentUser)
    } catch {
      clearStoredToken()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [resolveCurrentUser])

  useEffect(() => {
    let active = true

    resolveCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        clearStoredToken()
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [resolveCurrentUser])

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
    }
    window.addEventListener('learnx:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('learnx:unauthorized', handleUnauthorized)
    }
  }, [])

  const login = useCallback(
    async ({
      email,
      password,
      remember,
    }: {
      email: string
      password: string
      remember: boolean
    }): Promise<UserDto> => {
      const result = await authClient.signIn.email({
        email,
        password,
        rememberMe: remember,
      })

      if (result.error) {
        throw new ApiError(
          result.error.status || 401,
          result.error.message || 'Invalid email or password',
        )
      }

      const currentUser =
        (await resolveCurrentUser()) ||
        mapSessionUser(
          (result.data?.user ?? {}) as unknown as Record<string, unknown>,
        )
      setUser(currentUser)
      return currentUser
    },
    [resolveCurrentUser],
  )

  const register = useCallback(
    async ({
      name,
      email,
      password,
      role = 'STUDENT',
    }: {
      name: string
      email: string
      password: string
      role?: 'STUDENT' | 'TEACHER'
    }): Promise<UserDto> => {
      const result = await authClient.signUp.email({
        name,
        email,
        password,
        role,
      } as Parameters<typeof authClient.signUp.email>[0] & {
        role: 'STUDENT' | 'TEACHER'
      })

      if (result.error) {
        throw new ApiError(
          result.error.status || 400,
          result.error.message || 'Unable to create account',
        )
      }

      const currentUser =
        (await resolveCurrentUser()) ||
        mapSessionUser(
          (result.data?.user ?? {}) as unknown as Record<string, unknown>,
        )
      setUser(currentUser)
      return currentUser
    },
    [resolveCurrentUser],
  )

  const logout = useCallback(async () => {
    try {
      await authClient.signOut()
    } finally {
      clearStoredToken()
      setUser(null)
      router.push('/login')
    }
  }, [router])

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}


const USERS_KEY = 'learnx_demo_users'
const SESSION_KEY = 'learnx_demo_session'

function getStoredUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || '[]')
  } catch {
    return []
  }
}

export function registerUser({
  name,
  email,
  password,
  role = 'student',
}) {
  const users = getStoredUsers()

  const normalizedName = name.trim()
  const normalizedEmail = email.trim().toLowerCase()
  const normalizedRole = role === 'teacher' ? 'teacher' : 'student'

  if (!normalizedName || !normalizedEmail || !password) {
    throw new Error('Please complete all required fields.')
  }

  const existingUser = users.find(
    (user) => user.email === normalizedEmail,
  )

  if (existingUser) {
    throw new Error('An account with this email already exists.')
  }

  const newUser = {
    id: crypto.randomUUID(),
    name: normalizedName,
    email: normalizedEmail,
    password,
    role: normalizedRole,
    createdAt: new Date().toISOString(),
  }

  users.push(newUser)

  localStorage.setItem(USERS_KEY, JSON.stringify(users))

  return {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
  }
}

export function loginUser({ email, password }) {
  const users = getStoredUsers()

  const normalizedEmail = email.trim().toLowerCase()

  const user = users.find(
    (item) =>
      item.email === normalizedEmail &&
      item.password === password,
  )

  if (!user) {
    throw new Error('Invalid email or password.')
  }

  const sessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === 'teacher' ? 'teacher' : 'student',
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))

  return sessionUser
}

export function getCurrentUser() {
  try {
    const user = JSON.parse(
      localStorage.getItem(SESSION_KEY) || 'null',
    )

    if (!user) return null

    return {
      ...user,
      role: user.role === 'teacher' ? 'teacher' : 'student',
    }
  } catch {
    return null
  }
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY)
}

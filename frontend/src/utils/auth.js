const USERS_KEY = 'learnx_demo_users'
const SESSION_KEY = 'learnx_demo_session'

export function registerUser({ name, email, password }) {
  const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]')

  const normalizedEmail = email.trim().toLowerCase()

  const existingUser = users.find(
    (user) => user.email === normalizedEmail,
  )

  if (existingUser) {
    throw new Error('An account with this email already exists.')
  }

  const newUser = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalizedEmail,
    password,
    createdAt: new Date().toISOString(),
  }

  users.push(newUser)
  localStorage.setItem(USERS_KEY, JSON.stringify(users))

  return {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
  }
}

export function loginUser({ email, password }) {
  const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]')

  const user = users.find(
    (item) =>
      item.email === email.trim().toLowerCase() &&
      item.password === password,
  )

  if (!user) {
    throw new Error('Invalid email or password.')
  }

  const sessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))

  return sessionUser
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY)
}

import { createContext, useContext, useState, useEffect } from 'react'
import { authAPI } from '../services/api'

const AuthContext = createContext(null)

// ─── helpers ─────────────────────────────────────────────────────────────────
// "remember_me = true"  → localStorage  (survives browser restart)
// "remember_me = false" → sessionStorage (cleared when tab/window closes)

function getStorage() {
  // If the user had previously chosen "remember me" use localStorage,
  // otherwise fall back to wherever the current token lives.
  if (localStorage.getItem('access_token'))  return localStorage
  if (sessionStorage.getItem('access_token')) return sessionStorage
  return localStorage   // default for new logins
}

function saveTokens(accessToken, refreshToken, rememberMe) {
  const store = rememberMe ? localStorage : sessionStorage
  // Clear the OTHER store so there's no stale token confusion
  const other = rememberMe ? sessionStorage : localStorage
  other.removeItem('access_token')
  other.removeItem('refresh_token')
  other.removeItem('remember_me')

  store.setItem('access_token',  accessToken)
  store.setItem('refresh_token', refreshToken)
  store.setItem('remember_me',   rememberMe ? 'true' : 'false')
}

function clearTokens() {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('remember_me')
  sessionStorage.removeItem('access_token')
  sessionStorage.removeItem('refresh_token')
  sessionStorage.removeItem('remember_me')
}

// ─────────────────────────────────────────────────────────────────────────────

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null)
  const [loading, setLoading] = useState(true)

  // ── Restore session on app load ──────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('access_token')
               || sessionStorage.getItem('access_token')

    if (token) {
      authAPI.me()
        .then(res => setUser(res.data))   // /api/auth/me returns the user object directly
        .catch(() => clearTokens())
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  // ── Login ────────────────────────────────────────────────────────────────
  const login = async (email, password, rememberMe = false) => {
    const res = await authAPI.login({ email, password })
    const { access_token, refresh_token, user } = res.data

    saveTokens(access_token, refresh_token, rememberMe)
    setUser(user)
    return user
  }

  // ── Register ─────────────────────────────────────────────────────────────
  const register = async (data) => {
    const res = await authAPI.register(data)
    const { access_token, refresh_token, user } = res.data

    // New registrations always remember (user just signed up)
    saveTokens(access_token, refresh_token, true)
    setUser(user)
    return user
  }

  // ── Logout ───────────────────────────────────────────────────────────────
  const logout = () => {
    clearTokens()
    setUser(null)
  }

  // ── Update user state after profile edit ─────────────────────────────────
  const updateUser = (updatedUser) => setUser(prev => ({ ...prev, ...updatedUser }))

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
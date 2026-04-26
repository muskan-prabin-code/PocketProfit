import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:5000',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

// ── Attach JWT to every request ───────────────────────────────────────────
api.interceptors.request.use(config => {
  const token = localStorage.getItem('access_token')
             || sessionStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ── Auto-refresh on 401 ───────────────────────────────────────────────────
api.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true
      const refresh = localStorage.getItem('refresh_token')
                   || sessionStorage.getItem('refresh_token')
      if (refresh) {
        try {
          const { data } = await axios.post(
            'http://localhost:5000/api/auth/refresh',
            {},
            { headers: { Authorization: `Bearer ${refresh}` } }
          )
          // Store new access token in whichever storage currently holds it
          const store = localStorage.getItem('refresh_token') ? localStorage : sessionStorage
          store.setItem('access_token', data.access_token)
          original.headers.Authorization = `Bearer ${data.access_token}`
          return api(original)
        } catch {
          // Refresh failed — clear tokens so user lands on login
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          sessionStorage.removeItem('access_token')
          sessionStorage.removeItem('refresh_token')
        }
      }
    }
    return Promise.reject(err)
  }
)

// ─────────────────────────────────────────────────────────────────────────────
// Auth API
// ─────────────────────────────────────────────────────────────────────────────
export const authAPI = {
  register:       (data)            => api.post('/api/auth/register',        data),
  login:          (data)            => api.post('/api/auth/login',            data),
  me:             ()                => api.get ('/api/auth/me'),
  refresh:        ()                => api.post('/api/auth/refresh'),
  updateProfile:  (data)            => api.put ('/api/profile',               data),
  // ── NEW ──
  forgotPassword: (email)           => api.post('/api/auth/forgot-password',  { email }),
  resetPassword:  (token, password) => api.post('/api/auth/reset-password',   { token, new_password: password }),
}

export default api
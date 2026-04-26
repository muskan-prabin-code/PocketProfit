import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [profile,  setProfile]  = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [tab,      setTab]      = useState('profile') // 'profile' | 'password'

  const [form, setForm] = useState({
    name: '', email: '', business_name: ''
  })
  const [pwForm, setPwForm] = useState({
    current_password: '', new_password: '', confirm_password: ''
  })
  const [showPw, setShowPw] = useState({ current: false, new: false, confirm: false })

  useEffect(() => {
    api.get('/api/profile')
      .then(res => {
        setProfile(res.data)
        setForm({
          name:          res.data.name          || '',
          email:         res.data.email         || '',
          business_name: res.data.business_name || '',
        })
      })
      .catch(() => toast.error('Failed to load profile'))
      .finally(() => setLoading(false))
  }, [])

  const handleChange  = e => setForm(p    => ({ ...p,    [e.target.name]: e.target.value }))
  const handlePwChange = e => setPwForm(p => ({ ...p,    [e.target.name]: e.target.value }))

  const saveProfile = async e => {
    e.preventDefault()
    if (!form.name.trim())  return toast.error('Name is required')
    if (!form.email.trim()) return toast.error('Email is required')
    setSaving(true)
    try {
      await api.put('/api/profile', form)
      toast.success('Profile updated!')
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to update')
    } finally { setSaving(false) }
  }

  const savePassword = async e => {
    e.preventDefault()
    if (!pwForm.current_password) return toast.error('Enter current password')
    if (!pwForm.new_password)     return toast.error('Enter new password')
    if (pwForm.new_password !== pwForm.confirm_password)
      return toast.error('New passwords do not match')
    setSaving(true)
    try {
      await api.put('/api/profile/change-password', {
        current_password: pwForm.current_password,
        new_password:     pwForm.new_password,
      })
      toast.success('Password changed!')
      setPwForm({ current_password: '', new_password: '', confirm_password: '' })
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to change password')
    } finally { setSaving(false) }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const roleLabel = user?.role === 'street_vendor'      ? '🛒 Street Vendor'      :
                    user?.role === 'solo_entrepreneur'  ? '💼 Solo Entrepreneur'  :
                    user?.role === 'admin'              ? '🔐 Admin'              : user?.role

  const PwField = ({ name, label, field }) => (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1.5">{label}</label>
      <div className="relative">
        <input
          name={name}
          type={showPw[field] ? 'text' : 'password'}
          value={pwForm[name]}
          onChange={handlePwChange}
          placeholder="••••••••"
          className="input-field pr-10"
        />
        <button type="button"
                onClick={() => setShowPw(p => ({ ...p, [field]: !p[field] }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
          {showPw[field] ? '🙈' : '👁'}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto">

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')}
                  className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-600">
            ←
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">My Profile</h1>
            <p className="text-xs text-gray-400">{roleLabel}</p>
          </div>
        </div>
      </header>

      <div className="px-4 py-4 pb-10">

        {/* Avatar card */}
        <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-5
                        text-white flex items-center gap-4 mb-5 shadow-lg">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center
                          text-3xl font-bold flex-shrink-0">
            {(profile?.name || user?.name || '?')[0].toUpperCase()}
          </div>
          <div>
            <p className="text-lg font-bold">{profile?.name || user?.name}</p>
            <p className="text-sm opacity-80">{profile?.business_name || 'No business name set'}</p>
            <p className="text-xs opacity-60 mt-0.5">{profile?.email}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex bg-gray-100 rounded-xl p-1 mb-5">
          {['profile', 'password'].map(t => (
            <button key={t} onClick={() => setTab(t)}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                      tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                    }`}>
              {t === 'profile' ? '👤 Profile Info' : '🔒 Password'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="bg-white rounded-xl p-4 animate-pulse">
                <div className="h-4 bg-gray-100 rounded w-24 mb-2" />
                <div className="h-10 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
        ) : tab === 'profile' ? (
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-4">

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Full Name *</label>
                <input name="name" value={form.name} onChange={handleChange}
                       placeholder="Your name" className="input-field" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Business Name</label>
                <input name="business_name" value={form.business_name} onChange={handleChange}
                       placeholder="e.g. Muskan's Vegetables" className="input-field" />
                <p className="text-xs text-gray-400 mt-1">This appears on your dashboard greeting</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email *</label>
                <input name="email" type="email" value={form.email} onChange={handleChange}
                       placeholder="your@email.com" className="input-field" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Role</label>
                <div className="input-field bg-gray-50 text-gray-500 cursor-not-allowed">{roleLabel}</div>
                <p className="text-xs text-gray-400 mt-1">Role cannot be changed</p>
              </div>

              {profile?.created_at && (
                <div>
                  <p className="text-xs text-gray-400">
                    Member since {new Date(profile.created_at).toLocaleDateString('en-NP', {
                      year: 'numeric', month: 'long', day: 'numeric'
                    })}
                  </p>
                </div>
              )}
            </div>

            <button type="submit" disabled={saving}
                    className="w-full py-3 bg-green-600 text-white font-bold rounded-xl
                               hover:bg-green-700 active:scale-95 disabled:opacity-50
                               flex items-center justify-center gap-2 transition-all">
              {saving
                ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : '✅ Save Profile'}
            </button>
          </form>
        ) : (
          <form onSubmit={savePassword} className="space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-4">
              <PwField name="current_password" label="Current Password" field="current" />
              <PwField name="new_password"     label="New Password"     field="new"     />
              <PwField name="confirm_password" label="Confirm Password" field="confirm" />
              {pwForm.new_password && pwForm.confirm_password &&
               pwForm.new_password !== pwForm.confirm_password && (
                <p className="text-xs text-red-500 font-semibold">⚠ Passwords do not match</p>
              )}
            </div>

            <button type="submit" disabled={saving}
                    className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl
                               hover:bg-blue-700 active:scale-95 disabled:opacity-50
                               flex items-center justify-center gap-2 transition-all">
              {saving
                ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : '🔒 Change Password'}
            </button>
          </form>
        )}

        {/* Danger zone */}
        <div className="mt-6 bg-white rounded-2xl border border-red-100 p-4">
          <p className="text-sm font-bold text-red-600 mb-3">⚠️ Account</p>
          <button onClick={handleLogout}
                  className="w-full py-3 bg-red-50 border border-red-200 text-red-600
                             font-bold text-sm rounded-xl hover:bg-red-100 transition-all">
            🚪 Logout
          </button>
        </div>
      </div>
    </div>
  )
}
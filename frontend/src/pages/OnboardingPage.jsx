import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authAPI } from '../services/api'
import toast from 'react-hot-toast'

const STEPS = [
  { id: 1, title: "Welcome to PocketProfit! 👋", description: "Let's set up your business profile." },
  { id: 2, title: "What's your business name?",  description: "This will appear on your dashboard and reports." },
  { id: 3, title: "You're all set! 🎉",           description: "Review your profile before we get started." },
]

export default function OnboardingPage() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()

  const [step,    setStep]    = useState(1)
  const [loading, setLoading] = useState(false)
  const [form,    setForm]    = useState({
    business_name: user?.business_name || '',
    language:      'en',
  })

  const handleNext = async () => {
    if (step === 2) {
      setLoading(true)
      try {
        const res = await authAPI.updateProfile(form)
        updateUser(res.data.user)
        toast.success('Profile saved!')
      } catch {
        toast.error('Failed to save — please try again')
        setLoading(false)
        return
      } finally {
        setLoading(false)
      }
    }
    if (step < STEPS.length) {
      setStep(s => s + 1)
    } else {
      navigate('/dashboard')
    }
  }

  const handleBack = () => {
    if (step === 1) navigate('/register')
    else setStep(s => s - 1)
  }

  const progress = (step / STEPS.length) * 100

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-white flex items-center justify-center px-4">
      <div className="w-full max-w-sm">

        {/* Progress */}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-500">Step {step} of {STEPS.length}</span>
            <span className="text-xs text-gray-400">{Math.round(progress)}% complete</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-green-600 rounded-full transition-all duration-500"
                 style={{ width: `${progress}%` }} />
          </div>
          <div className="flex justify-center gap-2 mt-3">
            {STEPS.map(s => (
              <div key={s.id} className={`rounded-full transition-all duration-300 ${
                s.id === step ? 'w-6 h-2 bg-green-600' :
                s.id < step  ? 'w-2 h-2 bg-green-400' : 'w-2 h-2 bg-gray-200'
              }`} />
            ))}
          </div>
        </div>

        <div className="card p-6">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-gray-900">{STEPS[step - 1].title}</h2>
            <p className="text-gray-500 text-sm mt-1.5">{STEPS[step - 1].description}</p>
          </div>

          {/* Step 1 — Welcome */}
          {step === 1 && (
            <div className="space-y-3">
              <div className="bg-green-50 border border-green-100 rounded-2xl p-4 text-center">
                <p className="text-4xl mb-2">💰</p>
                <p className="text-sm font-bold text-green-800">
                  Hello, {user?.name?.split(' ')[0] || 'there'}!
                </p>
                <p className="text-xs text-green-600 mt-1">Glad to have you on board.</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{user?.role === 'solo_entrepreneur' ? '💼' : '🛒'}</span>
                  <div>
                    <p className="text-xs text-gray-500">Your role</p>
                    <p className="text-sm font-semibold text-gray-800">
                      {user?.role === 'solo_entrepreneur' ? 'Solo Entrepreneur' : 'Street Vendor'}
                    </p>
                  </div>
                </div>
                <button onClick={() => navigate('/register')}
                        className="text-xs text-green-600 font-semibold hover:underline">
                  Change
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-2">
                {(user?.role === 'solo_entrepreneur'
                  ? [{ icon: '📊', label: 'Track Sales' }, { icon: '🤖', label: 'AI Insights' }, { icon: '📈', label: 'Trend Reports' }]
                  : [{ icon: '📊', label: 'Track Sales' }, { icon: '💸', label: 'Log Expenses' }, { icon: '📦', label: 'Inventory' }]
                ).map(f => (
                  <div key={f.label} className="bg-white border border-gray-100 rounded-xl p-3 text-center shadow-sm">
                    <div className="text-xl mb-1">{f.icon}</div>
                    <div className="text-xs font-medium text-gray-600">{f.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 2 — Business details */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Business Name <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input value={form.business_name}
                       onChange={e => setForm(p => ({ ...p, business_name: e.target.value }))}
                       placeholder="e.g. Maya's Grocery"
                       className="input-field" />
                <p className="text-xs text-gray-400 mt-1">You can always change this later in settings.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Preferred Language</label>
                <div className="grid grid-cols-2 gap-2">
                  {[{ value: 'en', label: '🇬🇧 English' }, { value: 'np', label: '🇳🇵 नेपाली' }].map(lang => (
                    <button key={lang.value} type="button"
                            onClick={() => setForm(p => ({ ...p, language: lang.value }))}
                            className={`py-2.5 px-3 rounded-xl text-sm font-semibold border-2 transition-all ${
                              form.language === lang.value
                                ? 'bg-green-600 text-white border-green-600'
                                : 'bg-white text-gray-600 border-gray-200 hover:border-green-300'
                            }`}>
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 — Review */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <span className="text-3xl">🎉</span>
              </div>
              <div className="bg-gray-50 rounded-xl divide-y divide-gray-100 overflow-hidden">
                {[
                  { label: 'Name',     value: user?.name },
                  { label: 'Email',    value: user?.email },
                  { label: 'Business', value: form.business_name || '—' },
                  { label: 'Role',     value: user?.role === 'solo_entrepreneur' ? '💼 Solo Entrepreneur' : '🛒 Street Vendor' },
                  { label: 'Language', value: form.language === 'np' ? '🇳🇵 नेपाली' : '🇬🇧 English' },
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center px-4 py-2.5">
                    <span className="text-xs text-gray-500 font-medium">{row.label}</span>
                    <span className="text-sm font-semibold text-gray-800">{row.value}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-center text-gray-400">
                Everything look right? Hit "Go to Dashboard" to begin.
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-6">
            <button onClick={handleBack}
                    className="flex-1 py-3 px-4 bg-gray-100 text-gray-700 font-semibold
                               rounded-xl hover:bg-gray-200 active:scale-95 text-sm">
              ← {step === 1 ? 'Edit Profile' : 'Back'}
            </button>
            <button onClick={handleNext} disabled={loading}
                    className="flex-[2] py-3 px-4 bg-green-600 text-white font-semibold
                               rounded-xl hover:bg-green-700 active:scale-95 disabled:opacity-50
                               flex items-center justify-center gap-2 text-sm">
              {loading
                ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : step === STEPS.length ? 'Go to Dashboard →' : 'Continue →'}
            </button>
          </div>
        </div>

        {step < STEPS.length && (
          <button onClick={() => navigate('/dashboard')}
                  className="w-full text-center text-xs text-gray-400 mt-4 hover:text-gray-600 py-2">
            Skip for now
          </button>
        )}
      </div>
    </div>
  )
}
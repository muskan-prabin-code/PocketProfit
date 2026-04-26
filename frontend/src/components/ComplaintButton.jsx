import { useState } from 'react'
import api from '../services/api'
import toast from 'react-hot-toast'

const CATEGORIES = ['bug', 'feature_request', 'billing', 'account', 'general']

export default function ComplaintButton() {
  const [open,    setOpen]    = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [form,    setForm]    = useState({ title: '', description: '', category: 'general' })

  const submit = async () => {
    if (!form.title.trim() || !form.description.trim())
      return toast.error('Please fill in title and description')
    setSaving(true)
    try {
      await api.post('/api/complaints', form)
      toast.success('Issue submitted! We\'ll look into it 👍')
      setOpen(false)
      setForm({ title: '', description: '', category: 'general' })
    } catch { toast.error('Failed to submit') }
    finally  { setSaving(false) }
  }

  return (
    <>
      {/* Floating button */}
      <button onClick={() => setOpen(true)}
              className="fixed bottom-20 right-4 z-40 w-11 h-11 bg-orange-500 text-white
                         rounded-full shadow-lg flex items-center justify-center text-lg
                         active:scale-90 transition-transform hover:bg-orange-600">
        📩
      </button>

      {open && (
        <>
          <div className="fixed inset-0 bg-black/50 z-50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white rounded-t-3xl z-50 shadow-2xl">
            <div className="flex justify-center pt-3"><div className="w-10 h-1 bg-gray-200 rounded-full" /></div>
            <div className="px-5 pb-8 pt-3">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-gray-900 font-bold text-base">Report an Issue</h2>
                  <p className="text-gray-400 text-xs">We'll respond as soon as possible</p>
                </div>
                <button onClick={() => setOpen(false)}
                        className="w-7 h-7 bg-gray-100 rounded-full text-gray-500 text-sm flex items-center justify-center">✕</button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-gray-700 text-xs font-bold block mb-1">Category</label>
                  <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}
                          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-orange-400 bg-white">
                    {CATEGORIES.map(c => (
                      <option key={c} value={c}>{c.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-gray-700 text-xs font-bold block mb-1">Title <span className="text-red-500">*</span></label>
                  <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                         placeholder="Brief summary of your issue..."
                         className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-orange-400" />
                </div>
                <div>
                  <label className="text-gray-700 text-xs font-bold block mb-1">Description <span className="text-red-500">*</span></label>
                  <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                            rows={4} placeholder="Describe the issue in detail..."
                            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:border-orange-400" />
                </div>
                <button onClick={submit} disabled={saving}
                        className="w-full py-3 bg-orange-500 text-white font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2">
                  {saving
                    ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : '📩 Submit Issue'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const fmt = (n) =>
  new Intl.NumberFormat('en-NP', {
    style: 'currency', currency: 'NPR', maximumFractionDigits: 0,
  }).format(n || 0)

const fmtDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-NP', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  })

const today = () => new Date().toISOString().split('T')[0]

const CATEGORIES = [
  { value: 'rent',        label: 'Rent',        icon: '🏠', color: 'bg-blue-50   text-blue-700   border-blue-200'   },
  { value: 'supplies',    label: 'Supplies',    icon: '📦', color: 'bg-amber-50  text-amber-700  border-amber-200'  },
  { value: 'transport',   label: 'Transport',   icon: '🚗', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'food',        label: 'Food',        icon: '🍜', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'utilities',   label: 'Utilities',   icon: '💡', color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  { value: 'salary',      label: 'Salary',      icon: '👷', color: 'bg-green-50  text-green-700  border-green-200'  },
  { value: 'marketing',   label: 'Marketing',   icon: '📣', color: 'bg-pink-50   text-pink-700   border-pink-200'   },
  { value: 'maintenance', label: 'Maintenance', icon: '🔧', color: 'bg-red-50    text-red-700    border-red-200'    },
  { value: 'other',       label: 'Other',       icon: '📋', color: 'bg-gray-50   text-gray-700   border-gray-200'   },
]

const getCat = (value) => CATEGORIES.find(c => c.value === value) || CATEGORIES[CATEGORIES.length - 1]

const emptyForm = {
  category: '', description: '', amount: '', notes: '', expense_date: today(),
}

export default function ExpensesPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  const [expenses,   setExpenses]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showForm,   setShowForm]   = useState(false)
  const [editExpense,setEditExpense]= useState(null)   // expense being edited
  const [detailItem, setDetailItem] = useState(null)   // expense detail view
  const [saving,     setSaving]     = useState(false)
  const [form,       setForm]       = useState(emptyForm)
  const [deleteId,   setDeleteId]   = useState(null)
  const [filterCat,  setFilterCat]  = useState('all')  // category filter
  const [search,     setSearch]     = useState('')

  // ── Fetch ─────────────────────────────────
  const fetchExpenses = useCallback(async () => {
    try {
      const res = await api.get('/api/expenses')
      setExpenses(res.data.expenses || [])
    } catch { toast.error('Failed to load expenses') }
    finally  { setLoading(false) }
  }, [])

  useEffect(() => { fetchExpenses() }, [fetchExpenses])

  // ── Filters ───────────────────────────────
  const filtered = expenses.filter(e => {
    const catMatch  = filterCat === 'all' || e.category === filterCat
    const srchMatch = !search ||
      e.description.toLowerCase().includes(search.toLowerCase()) ||
      e.category.toLowerCase().includes(search.toLowerCase()) ||
      (e.notes || '').toLowerCase().includes(search.toLowerCase())
    return catMatch && srchMatch
  })

  // ── Summary totals ────────────────────────
  const thisMonth  = new Date().toISOString().slice(0, 7)
  const monthTotal = expenses
    .filter(e => e.expense_date.startsWith(thisMonth))
    .reduce((s, e) => s + e.amount, 0)

  const catTotals = CATEGORIES.reduce((acc, cat) => {
    acc[cat.value] = expenses
      .filter(e => e.category === cat.value)
      .reduce((s, e) => s + e.amount, 0)
    return acc
  }, {})

  // ── Form handlers ─────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(p => ({ ...p, [name]: value }))
  }

  const openAdd = () => {
    setEditExpense(null)
    setForm(emptyForm)
    setShowForm(true)
  }

  const openEdit = (expense) => {
    setDetailItem(null)
    setEditExpense(expense)
    setForm({
      category:     expense.category,
      description:  expense.description,
      amount:       String(expense.amount),
      notes:        expense.notes || '',
      expense_date: expense.expense_date,
    })
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditExpense(null)
    setForm(emptyForm)
  }

  // ── Submit ────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.category)           return toast.error('Select a category')
    if (!form.description.trim()) return toast.error('Description is required')
    if (!form.amount || parseFloat(form.amount) <= 0) return toast.error('Enter a valid amount')

    setSaving(true)
    try {
      const payload = {
        category:     form.category,
        description:  form.description.trim(),
        amount:       parseFloat(form.amount),
        notes:        form.notes,
        expense_date: form.expense_date,
      }

      if (editExpense) {
        await api.put(`/api/expenses/${editExpense.id}`, payload)
        toast.success('Expense updated!')
      } else {
        await api.post('/api/expenses', payload)
        toast.success('Expense added!')
      }

      closeForm()
      fetchExpenses()
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to save expense')
    } finally { setSaving(false) }
  }

  // ── Delete ────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/expenses/${id}`)
      toast.success('Expense deleted')
      setExpenses(p => p.filter(e => e.id !== id))
      setDetailItem(null)
      setDeleteId(null)
    } catch { toast.error('Failed to delete') }
  }

  // ── Group filtered expenses by date ───────
  const grouped     = filtered.reduce((acc, exp) => {
    if (!acc[exp.expense_date]) acc[exp.expense_date] = []
    acc[exp.expense_date].push(exp)
    return acc
  }, {})
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  // ── Active categories (have expenses) ─────
  const activeCats = CATEGORIES.filter(c => expenses.some(e => e.category === c.value))

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto">

      {/* ── Header ── */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-lg font-bold text-gray-900">Expenses</h1>
            <p className="text-xs text-gray-400">
              This month: <span className="font-semibold text-red-500">{fmt(monthTotal)}</span>
            </p>
          </div>
          <button onClick={openAdd}
                  className="bg-red-500 text-white px-4 py-2 rounded-xl text-sm font-bold
                             hover:bg-red-600 active:scale-95 transition-all">
            + Add Expense
          </button>
        </div>

        {/* Search */}
        <input value={search} onChange={e => setSearch(e.target.value)}
               placeholder="🔍 Search expenses..."
               className="input-field mb-2" />

        {/* Category filter pills */}
        <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
          <button
            onClick={() => setFilterCat('all')}
            className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              filterCat === 'all'
                ? 'bg-gray-800 text-white border-gray-800'
                : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            All ({expenses.length})
          </button>
          {activeCats.map(cat => (
            <button
              key={cat.value}
              onClick={() => setFilterCat(filterCat === cat.value ? 'all' : cat.value)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                filterCat === cat.value
                  ? 'bg-gray-800 text-white border-gray-800'
                  : `${cat.color}`
              }`}
            >
              {cat.icon} {cat.label}
              {catTotals[cat.value] > 0 && (
                <span className="ml-1 opacity-70">· {fmt(catTotals[cat.value])}</span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* ── Expense List ── */}
      <div className="px-4 py-4 pb-28">

        {/* Category summary card when filtered */}
        {filterCat !== 'all' && (
          <div className={`rounded-2xl p-4 mb-4 border ${getCat(filterCat).color}`}>
            <div className="flex items-center gap-3">
              <span className="text-3xl">{getCat(filterCat).icon}</span>
              <div>
                <p className="text-xs font-semibold opacity-70">{getCat(filterCat).label} total</p>
                <p className="text-2xl font-bold">{fmt(catTotals[filterCat])}</p>
                <p className="text-xs opacity-60">
                  {expenses.filter(e => e.category === filterCat).length} transactions
                </p>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          [1,2,3].map(i => (
            <div key={i} className="bg-white rounded-xl p-4 animate-pulse mb-3">
              <div className="flex justify-between">
                <div className="h-4 bg-gray-100 rounded w-32" />
                <div className="h-4 bg-gray-100 rounded w-20" />
              </div>
              <div className="h-3 bg-gray-100 rounded w-24 mt-2" />
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <p className="text-5xl mb-4">💸</p>
            <h3 className="text-lg font-bold text-gray-700">
              {search || filterCat !== 'all' ? 'No matching expenses' : 'No expenses yet'}
            </h3>
            <p className="text-sm text-gray-400 mt-1 mb-6">
              {search || filterCat !== 'all' ? 'Try a different filter' : 'Track your business expenses'}
            </p>
            {!search && filterCat === 'all' && (
              <button onClick={openAdd}
                      className="bg-red-500 text-white px-6 py-3 rounded-xl font-bold text-sm
                                 hover:bg-red-600 active:scale-95 transition-all">
                + Add First Expense
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {sortedDates.map(date => {
              const dayExpenses = grouped[date]
              const dayTotal    = dayExpenses.reduce((s, e) => s + e.amount, 0)

              return (
                <div key={date}>
                  <div className="flex justify-between mb-2 px-1">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">
                      {fmtDate(date)}
                    </p>
                    <p className="text-xs font-semibold text-red-500">{fmt(dayTotal)}</p>
                  </div>

                  <div className="space-y-2">
                    {dayExpenses.map(exp => {
                      const cat = getCat(exp.category)
                      return (
                        <div key={exp.id}
                             className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                          {/* Main row — tap to expand detail */}
                          <button
                            className="w-full p-3 flex items-center gap-3 text-left"
                            onClick={() => setDetailItem(detailItem?.id === exp.id ? null : exp)}
                          >
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center
                                            text-lg flex-shrink-0 border ${cat.color}`}>
                              {cat.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-gray-800 truncate">{exp.description}</p>
                              <p className="text-xs text-gray-400 mt-0.5 capitalize">{cat.label}</p>
                              {exp.notes && (
                                <p className="text-xs text-gray-400 italic mt-0.5 truncate">{exp.notes}</p>
                              )}
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm font-bold text-red-500">{fmt(exp.amount)}</p>
                              <p className="text-[10px] text-gray-300 mt-0.5">
                                {detailItem?.id === exp.id ? '▲' : '▼'}
                              </p>
                            </div>
                          </button>

                          {/* Detail panel */}
                          {detailItem?.id === exp.id && (
                            <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
                              <div className="grid grid-cols-2 gap-3 mb-3">
                                <div>
                                  <p className="text-[10px] text-gray-400 font-semibold uppercase">Category</p>
                                  <p className="text-sm font-bold text-gray-800 mt-0.5 capitalize">
                                    {cat.icon} {cat.label}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-400 font-semibold uppercase">Amount</p>
                                  <p className="text-sm font-bold text-red-500 mt-0.5">{fmt(exp.amount)}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-400 font-semibold uppercase">Date</p>
                                  <p className="text-sm font-semibold text-gray-700 mt-0.5">{fmtDate(exp.expense_date)}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-400 font-semibold uppercase">ID</p>
                                  <p className="text-sm font-semibold text-gray-500 mt-0.5">#{exp.id}</p>
                                </div>
                                {exp.notes && (
                                  <div className="col-span-2">
                                    <p className="text-[10px] text-gray-400 font-semibold uppercase">Notes</p>
                                    <p className="text-sm text-gray-700 mt-0.5">{exp.notes}</p>
                                  </div>
                                )}
                              </div>

                              {/* Action buttons */}
                              {deleteId === exp.id ? (
                                <div className="flex gap-2">
                                  <button onClick={() => handleDelete(exp.id)}
                                          className="flex-1 py-2 bg-red-500 text-white text-xs font-bold rounded-lg">
                                    Confirm Delete
                                  </button>
                                  <button onClick={() => setDeleteId(null)}
                                          className="flex-1 py-2 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg">
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="flex gap-2">
                                  <button onClick={() => openEdit(exp)}
                                          className="flex-1 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg">
                                    ✏️ Edit
                                  </button>
                                  <button onClick={() => setDeleteId(exp.id)}
                                          className="flex-1 py-2 bg-red-50 border border-red-200
                                                     text-red-600 text-xs font-bold rounded-lg">
                                    🗑 Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Bottom Nav ── */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white
                      border-t border-gray-100 flex items-center justify-around safe-bottom z-50 shadow-lg">
        {[
          { to: '/dashboard', icon: '🏠', label: 'Home' },
          { to: '/sales',     icon: '💰', label: 'Sales' },
          { to: '/expenses',  icon: '💸', label: 'Expenses' },
          { to: '/inventory', icon: '📦', label: 'Stock' },
          user?.role === 'solo_entrepreneur'
            ? { to: '/insights', icon: '🤖', label: 'AI' }
            : { to: '/reports',  icon: '📊', label: 'Reports' },
        ].map(t => (
          <button key={t.to} onClick={() => navigate(t.to)}
                  className={`flex flex-col items-center justify-center py-2 px-3 flex-1 min-h-[56px] transition-all
                              ${window.location.pathname === t.to ? 'text-green-600' : 'text-gray-400'}`}>
            <span className="text-xl">{t.icon}</span>
            <span className="text-[10px] font-semibold mt-0.5">{t.label}</span>
          </button>
        ))}
      </nav>

      {/* ── Bottom Sheet Form ── */}
      {showForm && (
        <>
          <div className="fixed inset-0 bg-black/40 z-50 backdrop-blur-sm" onClick={closeForm} />
          <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white
                          rounded-t-3xl z-50 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-gray-200 rounded-full" />
            </div>
            <div className="px-5 pb-8">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-gray-900">
                  {editExpense ? 'Edit Expense' : 'Add Expense'}
                </h2>
                <button onClick={closeForm}
                        className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">

                {/* Category picker */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Category *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {CATEGORIES.map(cat => (
                      <button key={cat.value} type="button"
                              onClick={() => setForm(p => ({ ...p, category: cat.value }))}
                              className={`py-2 px-2 rounded-xl text-xs font-semibold border
                                          transition-all text-center ${
                                form.category === cat.value
                                  ? 'bg-red-500 text-white border-red-500'
                                  : `${cat.color} hover:opacity-80`
                              }`}>
                        {cat.icon} {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description *</label>
                  <input name="description" value={form.description} onChange={handleChange}
                         placeholder="e.g. Monthly rent, Vegetable supplies..."
                         className="input-field" autoFocus />
                </div>

                {/* Amount */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Amount (NPR) *</label>
                  <input name="amount" type="number" value={form.amount} onChange={handleChange}
                         placeholder="0" min="0" step="any" className="input-field text-lg font-bold" />
                  {form.amount > 0 && (
                    <p className="text-xs text-red-500 font-semibold mt-1">− {fmt(form.amount)}</p>
                  )}
                </div>

                {/* Date */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Date</label>
                  <input name="expense_date" type="date" value={form.expense_date}
                         onChange={handleChange} max={today()} className="input-field" />
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                    Notes <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input name="notes" value={form.notes} onChange={handleChange}
                         placeholder="Any extra details..." className="input-field" />
                </div>

                <button type="submit" disabled={saving}
                        className="w-full py-3 px-6 bg-red-500 text-white font-bold rounded-xl
                                   transition-all hover:bg-red-600 active:scale-95 disabled:opacity-50
                                   flex items-center justify-center gap-2">
                  {saving
                    ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : editExpense ? '✏️ Update Expense' : '💸 Save Expense'}
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
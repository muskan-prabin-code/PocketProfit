import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'
import {
  AreaChart, Area, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'

/* ─────────────────────────────────────────────────────────────────────────────
   GLOBAL STYLES  (injected once, Tailwind-free)
───────────────────────────────────────────────────────────────────────────── */
const G = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #ECFDF5; }

    .sp { font-family: 'Plus Jakarta Sans', sans-serif; background: #ECFDF5; min-height: 100vh; color: #064E3B; }
    .serif { font-family: 'Fraunces', serif; }

    /* inputs */
    .inp {
      width: 100%; padding: 11px 14px;
      border: 1.5px solid #A7F3D0; border-radius: 13px;
      font-size: 14px; font-family: 'Plus Jakarta Sans', sans-serif;
      background: #fff; color: #064E3B; outline: none;
      transition: border-color .18s, box-shadow .18s;
    }
    .inp:focus { border-color: #059669; box-shadow: 0 0 0 3px rgba(5,150,105,.13); }
    .inp::placeholder { color: #A7F3D0; }
    .inp-err { border-color: #FCA5A5 !important; }

    .sel {
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='7' viewBox='0 0 10 7'%3E%3Cpath d='M5 7L0 0h10z' fill='%23059669'/%3E%3C/svg%3E");
      background-repeat: no-repeat; background-position: right 12px center; padding-right: 32px;
    }

    /* animations */
    @keyframes up   { from { opacity:0; transform:translateY(22px) } to { opacity:1; transform:translateY(0) } }
    @keyframes fade { from { opacity:0 }                             to { opacity:1 } }
    @keyframes spin { to   { transform:rotate(360deg) } }
    @keyframes sheet{ from { transform:translateY(100%) } to { transform:translateY(0) } }

    .anim-up   { animation: up .38s cubic-bezier(.22,.68,0,1.2) both; }
    .anim-fade { animation: fade .22s ease both; }
    .anim-sheet{ animation: sheet .36s cubic-bezier(.22,.68,0,1.2) both; }
    .spinner   { animation: spin .65s linear infinite; }

    /* cards / rows */
    .card {
      background: #fff; border: 1.5px solid #D1FAE5; border-radius: 18px;
      transition: box-shadow .18s, transform .18s;
    }
    .card:hover { box-shadow: 0 6px 28px rgba(5,150,105,.11); transform: translateY(-1px); }

    .chart-card {
      background: #fff; border: 1.5px solid #D1FAE5; border-radius: 22px;
      padding: 20px 16px; box-shadow: 0 4px 24px rgba(5,150,105,.07);
    }

    /* tabs */
    .tab {
      flex: 1; padding: 9px 0; border: none; cursor: pointer;
      font-size: 13px; font-weight: 700; font-family: 'Plus Jakarta Sans', sans-serif;
      border-radius: 11px; transition: background .2s, color .2s, box-shadow .2s;
    }
    .tab.on  { background: #fff; color: #064E3B; box-shadow: 0 2px 12px rgba(0,0,0,.10); }
    .tab.off { background: transparent; color: rgba(255,255,255,.6); }

    /* filter chips */
    .chip {
      flex-shrink: 0; padding: 7px 15px; border-radius: 99px; font-size: 12px;
      font-weight: 700; border: none; cursor: pointer;
      font-family: 'Plus Jakarta Sans', sans-serif; transition: background .18s, color .18s;
    }
    .chip.on  { background: #34D399; color: #064E3B; }
    .chip.off { background: rgba(255,255,255,.13); color: rgba(255,255,255,.8); }

    /* action btns inside detail panel */
    .act {
      flex: 1; padding: 10px; border-radius: 12px; font-size: 13px;
      font-weight: 700; cursor: pointer; border: none;
      font-family: 'Plus Jakarta Sans', sans-serif;
      transition: transform .12s, opacity .15s;
    }
    .act:active { transform: scale(.96); }

    /* submit */
    .submit {
      width: 100%; padding: 15px; border: none; border-radius: 16px;
      background: #064E3B; color: #fff; font-weight: 700; font-size: 15px;
      cursor: pointer; font-family: 'Plus Jakarta Sans', sans-serif;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      box-shadow: 0 8px 28px rgba(6,78,59,.28);
      transition: transform .15s, opacity .15s;
    }
    .submit:hover:not(:disabled) { transform: translateY(-1px); }
    .submit:disabled { opacity: .5; cursor: not-allowed; }

    /* scrollbar hide */
    .no-sb::-webkit-scrollbar { display: none; }
    .no-sb { -ms-overflow-style: none; scrollbar-width: none; }
  `}</style>
)

/* ─── Theme tokens ───────────────────────────────────────────────────────── */
const T = {
  dark:   '#064E3B',
  mid:    '#059669',
  light:  '#D1FAE5',
  pale:   '#ECFDF5',
  accent: '#34D399',
  muted:  '#6EE7B7',
  bg:     '#ECFDF5',
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */
const fmt = n =>
  new Intl.NumberFormat('en-NP', { style: 'currency', currency: 'NPR', maximumFractionDigits: 0 }).format(n || 0)

const fmtK = n =>
  n >= 1_000_000 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n || 0))

const todayStr = () => new Date().toLocaleDateString('sv-SE')

const fmtDateLabel = d =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-NP', { weekday: 'short', month: 'short', day: 'numeric' })

const UNITS  = ['pcs', 'kg', 'g', 'litre', 'ml', 'dozen', 'pack', 'box', 'bag']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS   = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const DATE_OPTS = [
  { key: 'all',     label: 'All time'  },
  { key: 'today',   label: 'Today'     },
  { key: 'week',    label: '7 days'    },
  { key: 'month',   label: '30 days'   },
  { key: 'quarter', label: '3 months'  },
]

const blankForm = () => ({
  product_name: '', quantity: '', unit: 'pcs',
  cost_price: '', selling_price: '', notes: '', transaction_date: todayStr(),
})

/* ─── Custom chart tooltip ───────────────────────────────────────────────── */
const CTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: '#fff', border: `1.5px solid ${T.light}`, borderRadius: 14,
      padding: '10px 14px', fontSize: 12, fontFamily: "'Plus Jakarta Sans',sans-serif",
      boxShadow: '0 8px 28px rgba(5,150,105,.16)',
    }}>
      <p style={{ color: T.dark, fontWeight: 700, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color, fontWeight: 600, marginBottom: 2 }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  )
}

/* ─── Mini stat card ─────────────────────────────────────────────────────── */
const Stat = ({ label, value, sub, accent = T.dark, delay = 0 }) => (
  <div className="card anim-up" style={{ animationDelay: `${delay}ms`, padding: '13px 14px', minWidth: 0 }}>
    <p style={{ fontSize: 10, fontWeight: 700, color: T.mid, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 5 }}>
      {label}
    </p>
    <p className="serif" style={{ fontSize: 20, fontWeight: 700, color: accent, lineHeight: 1.1 }}>
      {value}
    </p>
    {sub && <p style={{ fontSize: 11, color: T.mid, marginTop: 4 }}>{sub}</p>}
  </div>
)

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════════════════ */
export default function SalesPage() {
  const navigate = useNavigate()

  /* ── state ──────────────────────────────────────────────────────────── */
  const [sales,      setSales]      = useState([])
  const [inventory,  setInventory]  = useState([])
  const [loading,    setLoading]    = useState(true)
  const [tab,        setTab]        = useState('list')      // 'list' | 'analytics'
  const [showForm,   setShowForm]   = useState(false)
  const [editTarget, setEditTarget] = useState(null)        // sale obj when editing
  const [saving,     setSaving]     = useState(false)
  const [form,       setForm]       = useState(blankForm())
  const [deleteId,   setDeleteId]   = useState(null)
  const [expanded,   setExpanded]   = useState(null)
  const [invInfo,    setInvInfo]    = useState(null)
  const [checking,   setChecking]   = useState(false)
  const [showDrop,   setShowDrop]   = useState(false)
  const [search,     setSearch]     = useState('')
  const [dateFilt,   setDateFilt]   = useState('all')

  const dropRef  = useRef(null)
  const debRef   = useRef(null)

  /* ── live calc ──────────────────────────────────────────────────────── */
  const qty    = parseFloat(form.quantity)      || 0
  const cost   = parseFloat(form.cost_price)    || 0
  const sell   = parseFloat(form.selling_price) || 0
  const liveRev    = qty * sell
  const liveProfit = liveRev - qty * cost
  const liveMarg   = liveRev > 0 ? ((liveProfit / liveRev) * 100).toFixed(1) : 0
  const overStock  = invInfo?.found && qty > 0 && qty > invInfo.quantity

  /* ── data load ──────────────────────────────────────────────────────── */
  const load = useCallback(async () => {
    try {
      const [sR, iR] = await Promise.all([api.get('/api/sales'), api.get('/api/inventory')])
      setSales(sR.data.sales || [])
      setInventory(iR.data.inventory || [])
    } catch { toast.error('Failed to load data') }
    finally  { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  /* close dropdown on outside click */
  useEffect(() => {
    const h = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setShowDrop(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  /* ── inventory check (auto-fill prices) ────────────────────────────── */
  const checkInv = useCallback(async name => {
    if (!name || name.trim().length < 2) { setInvInfo(null); return }
    setChecking(true)
    try {
      const r = await api.post('/api/sales/check-inventory', { product_name: name })
      setInvInfo(r.data)
      if (r.data.found) {
        setForm(p => ({
          ...p,
          unit:          r.data.unit          || p.unit,
          cost_price:    r.data.cost_price    ? String(r.data.cost_price)    : p.cost_price,
          selling_price: r.data.selling_price ? String(r.data.selling_price) : p.selling_price,
        }))
      }
    } catch { setInvInfo(null) }
    finally  { setChecking(false) }
  }, [])

  /* autocomplete list */
  const allNames    = [...new Set([...inventory.map(i => i.item_name), ...sales.map(s => s.product_name)])]
  const suggestions = form.product_name.trim().length >= 1
    ? allNames.filter(n => n.toLowerCase().includes(form.product_name.toLowerCase())).slice(0, 6)
    : []

  /* ── filtering ──────────────────────────────────────────────────────── */
  const getStart = () => {
    const d = new Date()
    if (dateFilt === 'today')   return todayStr()
    if (dateFilt === 'week')    { d.setDate(d.getDate() - 6);   return d.toISOString().split('T')[0] }
    if (dateFilt === 'month')   { d.setDate(d.getDate() - 29);  return d.toISOString().split('T')[0] }
    if (dateFilt === 'quarter') { d.setMonth(d.getMonth() - 3); return d.toISOString().split('T')[0] }
    return null
  }

  const filtered = sales.filter(s => {
    const sm    = !search ||
      s.product_name.toLowerCase().includes(search.toLowerCase()) ||
      (s.notes || '').toLowerCase().includes(search.toLowerCase())
    const start = getStart()
    return sm && (!start || s.transaction_date >= start)
  })

  const totalRev    = filtered.reduce((a, s) => a + s.total_revenue, 0)
  const totalProfit = filtered.reduce((a, s) => a + s.profit, 0)
  const avgMargin   = filtered.length
    ? (filtered.reduce((a, s) => a + (s.profit_margin || 0), 0) / filtered.length).toFixed(1)
    : 0

  /* ─────────────────────────────────────────────────────────────────────
     ANALYTICS DATA
  ───────────────────────────────────────────────────────────────────── */

  /* 1. Monthly revenue trend — last 6 months */
  const monthlyTrend = (() => {
    const now = new Date()
    const map = {}
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      map[k]  = { month: MONTHS[d.getMonth()], revenue: 0, profit: 0 }
    }
    sales.forEach(s => {
      const k = s.transaction_date.substring(0, 7)
      if (map[k]) { map[k].revenue += s.total_revenue; map[k].profit += s.profit }
    })
    return Object.values(map)
  })()

  /* month-over-month growth % */
  const momGrowth = (() => {
    if (monthlyTrend.length < 2) return null
    const cur  = monthlyTrend[monthlyTrend.length - 1].revenue
    const prev = monthlyTrend[monthlyTrend.length - 2].revenue
    if (!prev) return null
    return (((cur - prev) / prev) * 100).toFixed(1)
  })()

  /* 2. Peak days — revenue by day-of-week */
  const peakDays = (() => {
    const arr = DAYS.map((d, i) => ({ day: d, revenue: 0, count: 0, idx: i }))
    sales.forEach(s => {
      const dow = new Date(s.transaction_date + 'T00:00:00').getDay()
      arr[dow].revenue += s.total_revenue
      arr[dow].count   += 1
    })
    return arr
  })()
  const bestDay = peakDays.reduce((a, b) => b.revenue > a.revenue ? b : a, peakDays[0])

  /* 3. Top products by revenue */
  const topProducts = (() => {
    const map = {}
    sales.forEach(s => {
      if (!map[s.product_name]) map[s.product_name] = { name: s.product_name, revenue: 0, profit: 0, count: 0 }
      map[s.product_name].revenue += s.total_revenue
      map[s.product_name].profit  += s.profit
      map[s.product_name].count   += 1
    })
    return Object.values(map).sort((a, b) => b.revenue - a.revenue).slice(0, 5)
  })()

  /* ─────────────────────────────────────────────────────────────────────
     HANDLERS
  ───────────────────────────────────────────────────────────────────── */
  const handleChange = e => {
    const { name, value } = e.target
    setForm(p => ({ ...p, [name]: value }))
    if (name === 'product_name') {
      setInvInfo(null); setShowDrop(true)
      clearTimeout(debRef.current)
      debRef.current = setTimeout(() => checkInv(value), 600)
    }
  }

  const openNew = () => {
    setEditTarget(null); setForm(blankForm()); setInvInfo(null); setShowForm(true)
  }

  /* populate form with existing sale data for editing */
  const openEdit = sale => {
    setEditTarget(sale)
    setForm({
      product_name:     sale.product_name,
      quantity:         String(sale.quantity),
      unit:             sale.unit || 'pcs',
      cost_price:       String(sale.cost_price),
      selling_price:    String(sale.selling_price),
      notes:            sale.notes || '',
      transaction_date: sale.transaction_date,
    })
    setInvInfo(null)
    setExpanded(null)
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false); setEditTarget(null); setForm(blankForm())
    setInvInfo(null); setShowDrop(false)
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.product_name.trim()) return toast.error('Product name required')
    if (!qty || qty <= 0)          return toast.error('Enter valid quantity')
    if (!cost || cost <= 0)        return toast.error('Enter cost price')
    if (!sell || sell <= 0)        return toast.error('Enter selling price')
    if (overStock)                 return toast.error(`Only ${invInfo.quantity} ${invInfo.unit} available`)
    setSaving(true)
    const payload = {
      product_name:     form.product_name.trim(), quantity: qty,
      unit:             form.unit, cost_price: cost, selling_price: sell,
      notes:            form.notes, transaction_date: form.transaction_date,
    }
    try {
      if (editTarget) {
        await api.put(`/api/sales/${editTarget.id}`, payload)
        toast.success('Sale updated!')
      } else {
        const r = await api.post('/api/sales', payload)
        toast.success('Sale recorded!')
        if (r.data.inventory_updated) {
          const inv = r.data.inventory_updated
          setTimeout(() => toast(
            inv.is_low_stock
              ? `⚠️ Low stock: ${inv.remaining_qty} ${inv.unit} left for ${inv.item_name}`
              : `📦 ${inv.item_name}: ${inv.remaining_qty} ${inv.unit} remaining`,
            { duration: 4000 }
          ), 800)
        }
      }
      closeForm(); load()
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to save sale')
    } finally { setSaving(false) }
  }

  const handleDelete = async id => {
    try {
      await api.delete(`/api/sales/${id}`)
      toast.success('Sale deleted')
      setSales(p => p.filter(s => s.id !== id))
      setExpanded(null); setDeleteId(null)
    } catch { toast.error('Failed to delete') }
  }

  /* grouped list */
  const grouped     = filtered.reduce((a, s) => {
    if (!a[s.transaction_date]) a[s.transaction_date] = []
    a[s.transaction_date].push(s)
    return a
  }, {})
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  /* ═══════════════════════════════════════════════════════════════════ */
  return (
    <div className="sp">
      <G />

      {/* ── STICKY HEADER ───────────────────────────────────────────── */}
      <header style={{
        background: T.dark, position: 'sticky', top: 0, zIndex: 40,
        boxShadow: '0 4px 32px rgba(6,78,59,.40)',
      }}>
        <div style={{ maxWidth: 480, margin: '0 auto', padding: '14px 18px 0' }}>

          {/* Title row */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
            <div>
              <h1 className="serif" style={{ color: '#fff', fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>
                Sales
              </h1>
              <p style={{ color: T.muted, fontSize: 12, marginTop: 3 }}>
                {filtered.length} transactions
                {dateFilt !== 'all' && ` · ${DATE_OPTS.find(d => d.key === dateFilt)?.label}`}
              </p>
            </div>
            <button
              onClick={openNew}
              style={{
                background: T.accent, color: T.dark, border: 'none',
                padding: '11px 20px', borderRadius: 14, fontWeight: 700, fontSize: 13,
                fontFamily: "'Plus Jakarta Sans',sans-serif", cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 6,
                boxShadow: '0 4px 18px rgba(52,211,153,.38)', transition: 'transform .15s',
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Record
            </button>
          </div>

          {/* Search */}
          <div style={{ position: 'relative', marginBottom: 10 }}>
            <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', opacity: .5, fontSize: 14 }}>🔍</span>
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search products or notes…"
              style={{
                width: '100%', padding: '10px 12px 10px 36px', boxSizing: 'border-box',
                border: '1.5px solid rgba(52,211,153,.22)', borderRadius: 13,
                background: 'rgba(255,255,255,.09)', color: '#fff', fontSize: 13,
                fontFamily: "'Plus Jakarta Sans',sans-serif", outline: 'none',
              }}
            />
          </div>

          {/* Date chips */}
          <div className="no-sb" style={{ display: 'flex', gap: 7, paddingBottom: 14, overflowX: 'auto' }}>
            {DATE_OPTS.map(d => (
              <button key={d.key} onClick={() => setDateFilt(d.key)} className={`chip ${dateFilt === d.key ? 'on' : 'off'}`}>
                {d.label}
              </button>
            ))}
          </div>

          {/* Tab bar */}
          <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,.09)', borderRadius: 14, padding: 4 }}>
            {[{ key: 'list', label: '📋 Sales List' }, { key: 'analytics', label: '📈 Analytics' }].map(t => (
              <button key={t.key} onClick={() => setTab(t.key)} className={`tab ${tab === t.key ? 'on' : 'off'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ── PAGE BODY ───────────────────────────────────────────────── */}
      <div style={{ maxWidth: 480, margin: '0 auto', padding: '18px 16px 110px' }}>

        {/* Summary stats */}
        {filtered.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
            <Stat label="Revenue"    value={fmt(totalRev)}    sub={`${filtered.length} sales`}     delay={0}   />
            <Stat label="Profit"     value={fmt(totalProfit)} sub={`${avgMargin}% avg margin`}     delay={60}
                  accent={totalProfit >= 0 ? T.mid : '#DC2626'} />
            <Stat label="Best Day"   value={bestDay?.day || '—'} sub={fmt(bestDay?.revenue)+' rev'} delay={120} />
          </div>
        )}

        {/* ── LIST TAB ──────────────────────────────────────────────── */}
        {tab === 'list' && (
          <div className="anim-fade">
            {loading
              ? [1, 2, 3].map(i => (
                  <div key={i} style={{ padding: '14px 16px', marginBottom: 10, animationDelay: `${i * 60}ms` }} className="card anim-up">
                    <div style={{ height: 14, background: T.light, borderRadius: 8, width: '40%', marginBottom: 8 }} />
                    <div style={{ height: 11, background: T.light, borderRadius: 8, width: '60%' }} />
                  </div>
                ))
              : filtered.length === 0
                ? (
                  <div style={{ textAlign: 'center', padding: '64px 24px' }}>
                    <p style={{ fontSize: 52, marginBottom: 12 }}>📊</p>
                    <h3 className="serif" style={{ fontSize: 22, fontWeight: 600, color: T.dark, marginBottom: 8 }}>
                      {search || dateFilt !== 'all' ? 'No matching sales' : 'No sales yet'}
                    </h3>
                    <p style={{ color: T.mid, fontSize: 14, marginBottom: 24 }}>
                      {search || dateFilt !== 'all' ? 'Try adjusting your filters' : 'Start tracking to see insights'}
                    </p>
                    {!search && dateFilt === 'all' && (
                      <button onClick={openNew} style={{
                        background: T.dark, color: '#fff', border: 'none',
                        padding: '13px 30px', borderRadius: 14, fontWeight: 700, fontSize: 14, cursor: 'pointer',
                        fontFamily: "'Plus Jakarta Sans',sans-serif",
                      }}>
                        + Record First Sale
                      </button>
                    )}
                  </div>
                )
                : sortedDates.map((date, di) => {
                    const daySales  = grouped[date]
                    const dayRev    = daySales.reduce((a, s) => a + s.total_revenue, 0)
                    const dayProfit = daySales.reduce((a, s) => a + s.profit, 0)
                    return (
                      <div key={date} style={{ marginBottom: 24, animation: `up .38s ${di * 40}ms both` }}>

                        {/* Date header */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9, padding: '0 2px' }}>
                          <p style={{ fontSize: 11, fontWeight: 800, color: T.mid, textTransform: 'uppercase', letterSpacing: 1.1 }}>
                            {fmtDateLabel(date)}
                          </p>
                          <div style={{ display: 'flex', gap: 14, fontSize: 11 }}>
                            <span style={{ color: '#9CA3AF' }}>Rev: <strong style={{ color: T.dark }}>{fmt(dayRev)}</strong></span>
                            <strong style={{ color: dayProfit >= 0 ? T.mid : '#DC2626' }}>
                              {dayProfit >= 0 ? '+' : ''}{fmt(dayProfit)}
                            </strong>
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {daySales.map(sale => (
                            <div key={sale.id} className="card" style={{ overflow: 'hidden' }}>

                              {/* Row button */}
                              <button
                                style={{ width: '100%', padding: '13px 15px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer' }}
                                onClick={() => setExpanded(expanded === sale.id ? null : sale.id)}
                              >
                                <div style={{ width: 44, height: 44, background: T.pale, borderRadius: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, border: `1.5px solid ${T.light}` }}>
                                  🛒
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <p style={{ fontSize: 14, fontWeight: 700, color: T.dark, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {sale.product_name}
                                  </p>
                                  <p style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>
                                    {sale.quantity} {sale.unit} · {fmt(sale.selling_price)}/unit
                                  </p>
                                  {sale.notes && (
                                    <p style={{ fontSize: 11, color: '#9CA3AF', fontStyle: 'italic', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {sale.notes}
                                    </p>
                                  )}
                                </div>
                                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                  <p style={{ fontSize: 14, fontWeight: 700, color: T.dark }}>{fmt(sale.total_revenue)}</p>
                                  <p style={{ fontSize: 12, fontWeight: 700, color: sale.profit >= 0 ? T.mid : '#DC2626', marginTop: 2 }}>
                                    {sale.profit >= 0 ? '+' : ''}{fmt(sale.profit)}
                                  </p>
                                  <p style={{ fontSize: 10, color: '#D1D5DB', marginTop: 2 }}>
                                    {expanded === sale.id ? '▲' : '▼'}
                                  </p>
                                </div>
                              </button>

                              {/* Expanded detail */}
                              {expanded === sale.id && (
                                <div style={{ borderTop: `1px solid ${T.light}`, padding: '14px 15px', background: T.pale }} className="anim-fade">

                                  {/* Metrics */}
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 14 }}>
                                    {[
                                      ['Revenue',   fmt(sale.total_revenue),                       T.dark],
                                      ['Cost',      fmt(sale.total_cost),                          '#DC2626'],
                                      ['Profit',    `${sale.profit >= 0 ? '+' : ''}${fmt(sale.profit)}`,
                                                    sale.profit >= 0 ? T.mid : '#DC2626'],
                                      ['Sell/unit', fmt(sale.selling_price),                       T.dark],
                                      ['Cost/unit', fmt(sale.cost_price),                          T.dark],
                                      ['Margin',    `${(sale.profit_margin || 0).toFixed(1)}%`,
                                                    sale.profit >= 0 ? T.mid : '#DC2626'],
                                    ].map(([lbl, val, col]) => (
                                      <div key={lbl}>
                                        <p style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: .8, marginBottom: 3 }}>{lbl}</p>
                                        <p style={{ fontSize: 13, fontWeight: 700, color: col }}>{val}</p>
                                      </div>
                                    ))}
                                  </div>

                                  {/* Actions */}
                                  {deleteId === sale.id ? (
                                    <div style={{ display: 'flex', gap: 8 }}>
                                      <button onClick={() => handleDelete(sale.id)} className="act"
                                              style={{ background: '#FEE2E2', color: '#DC2626', border: '1.5px solid #FCA5A5' }}>
                                        ✓ Confirm Delete
                                      </button>
                                      <button onClick={() => setDeleteId(null)} className="act"
                                              style={{ background: T.light, color: T.dark, border: 'none' }}>
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <div style={{ display: 'flex', gap: 8 }}>
                                      {/* ✏️ EDIT BUTTON */}
                                      <button onClick={() => openEdit(sale)} className="act"
                                              style={{ background: T.dark, color: '#fff', border: 'none' }}>
                                        ✏️ Edit
                                      </button>
                                      {/* 🗑 DELETE BUTTON */}
                                      <button onClick={() => setDeleteId(sale.id)} className="act"
                                              style={{ background: '#FFF5F5', color: '#DC2626', border: '1.5px solid #FEE2E2' }}>
                                        🗑 Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })
            }
          </div>
        )}

        {/* ── ANALYTICS TAB ─────────────────────────────────────────── */}
        {tab === 'analytics' && (
          <div className="anim-fade" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

            {sales.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '64px 24px', background: '#fff', borderRadius: 22, border: `1.5px solid ${T.light}` }}>
                <p style={{ fontSize: 48, marginBottom: 12 }}>📈</p>
                <h3 className="serif" style={{ fontSize: 22, fontWeight: 600, color: T.dark }}>No data yet</h3>
                <p style={{ color: T.mid, fontSize: 14, marginTop: 8 }}>Record sales to unlock analytics</p>
              </div>
            ) : (<>

              {/* ─ 1. REVENUE TREND ── month-over-month ─────────────── */}
              <div className="chart-card">
                <div style={{ marginBottom: 16 }}>
                  <h2 className="serif" style={{ fontSize: 18, fontWeight: 700, color: T.dark }}>Revenue Trend</h2>
                  <p style={{ fontSize: 12, color: T.mid, marginTop: 4 }}>Month-over-month · last 6 months</p>

                  {momGrowth !== null && (
                    <div style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <span style={{
                        padding: '5px 13px', borderRadius: 99, fontSize: 12, fontWeight: 700,
                        background: parseFloat(momGrowth) >= 0 ? T.pale  : '#FFF5F5',
                        color:      parseFloat(momGrowth) >= 0 ? T.mid   : '#DC2626',
                        border: `1.5px solid ${parseFloat(momGrowth) >= 0 ? T.light : '#FEE2E2'}`,
                      }}>
                        {parseFloat(momGrowth) >= 0 ? '▲' : '▼'} {Math.abs(momGrowth)}%
                      </span>
                      <span style={{ fontSize: 12, color: '#9CA3AF' }}>vs last month</span>
                    </div>
                  )}
                </div>

                <ResponsiveContainer width="100%" height={210}>
                  <AreaChart data={monthlyTrend} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor={T.mid}    stopOpacity={0.18} />
                        <stop offset="95%" stopColor={T.mid}    stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor={T.accent} stopOpacity={0.18} />
                        <stop offset="95%" stopColor={T.accent} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={T.light} vertical={false} />
                    <XAxis dataKey="month"
                           tick={{ fill: T.mid, fontSize: 11, fontFamily: "'Plus Jakarta Sans',sans-serif" }}
                           axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmtK} width={40}
                           tick={{ fill: '#9CA3AF', fontSize: 10, fontFamily: "'Plus Jakarta Sans',sans-serif" }}
                           axisLine={false} tickLine={false} />
                    <Tooltip content={<CTip />} />
                    <Legend wrapperStyle={{ fontSize: 12, fontFamily: "'Plus Jakarta Sans',sans-serif", paddingTop: 8 }} />
                    <Area type="monotone" dataKey="revenue" name="Revenue"
                          stroke={T.mid}    fill="url(#gR)" strokeWidth={2.5}
                          dot={{ r: 4, fill: T.mid,    strokeWidth: 0 }} activeDot={{ r: 6 }} />
                    <Area type="monotone" dataKey="profit"  name="Profit"
                          stroke={T.accent} fill="url(#gP)" strokeWidth={2}
                          dot={{ r: 3, fill: T.accent, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* ─ 2. PEAK SALES PERIOD DETECTION ───────────────────── */}
              <div className="chart-card">
                <div style={{ marginBottom: 16 }}>
                  <h2 className="serif" style={{ fontSize: 18, fontWeight: 700, color: T.dark }}>Peak Sales Days</h2>
                  <p style={{ fontSize: 12, color: T.mid, marginTop: 4 }}>Revenue by day of week — find your best promotion windows</p>

                  {/* Best day callout */}
                  <div style={{
                    marginTop: 12, padding: '11px 14px', background: T.pale,
                    borderRadius: 14, border: `1.5px solid ${T.light}`,
                    display: 'inline-flex', alignItems: 'center', gap: 10,
                  }}>
                    <span style={{ fontSize: 22 }}>🏆</span>
                    <div>
                      <p style={{ fontSize: 11, fontWeight: 700, color: T.mid, textTransform: 'uppercase', letterSpacing: .8 }}>
                        Best day to run promotions
                      </p>
                      <p style={{ fontSize: 15, fontWeight: 700, color: T.dark, marginTop: 2 }}>
                        {bestDay.day}s — {fmt(bestDay.revenue)} total revenue
                      </p>
                    </div>
                  </div>
                </div>

                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={peakDays} margin={{ top: 4, right: 4, left: -10, bottom: 0 }} barCategoryGap="28%">
                    <CartesianGrid strokeDasharray="3 3" stroke={T.light} vertical={false} />
                    <XAxis dataKey="day"
                           tick={{ fill: T.mid, fontSize: 11, fontFamily: "'Plus Jakarta Sans',sans-serif" }}
                           axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmtK} width={40}
                           tick={{ fill: '#9CA3AF', fontSize: 10, fontFamily: "'Plus Jakarta Sans',sans-serif" }}
                           axisLine={false} tickLine={false} />
                    <Tooltip content={<CTip />} />
                    <Bar dataKey="revenue" name="Revenue" radius={[8, 8, 0, 0]}>
                      {peakDays.map((entry, i) => (
                        <Cell key={i} fill={entry.day === bestDay.day ? T.dark : T.light} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>

                {/* Day ranking pills */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                  {[...peakDays].sort((a, b) => b.revenue - a.revenue).slice(0, 3).map((d, i) => (
                    <span key={d.day} style={{
                      padding: '5px 12px', borderRadius: 99, fontSize: 11, fontWeight: 700,
                      background: i === 0 ? T.dark : T.pale,
                      color:      i === 0 ? '#fff'  : T.mid,
                      border:     `1px solid ${i === 0 ? T.dark : T.light}`,
                    }}>
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} {d.day}: {fmt(d.revenue)}
                    </span>
                  ))}
                </div>
              </div>

              {/* ─ 3. TOP PRODUCTS ───────────────────────────────────── */}
              {topProducts.length > 0 && (
                <div className="chart-card">
                  <h2 className="serif" style={{ fontSize: 18, fontWeight: 700, color: T.dark, marginBottom: 16 }}>
                    Top Products by Revenue
                  </h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                    {topProducts.map((p, i) => {
                      const pct = Math.round((p.revenue / topProducts[0].revenue) * 100)
                      return (
                        <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 22, textAlign: 'center', fontSize: 16, flexShrink: 0 }}>
                            {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 5 }}>
                              <p style={{ fontSize: 13, fontWeight: 700, color: T.dark, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '55%' }}>
                                {p.name}
                              </p>
                              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: T.dark }}>{fmt(p.revenue)}</span>
                                <span style={{ fontSize: 11, color: '#9CA3AF', marginLeft: 6 }}>{p.count} sales</span>
                              </div>
                            </div>
                            <div style={{ height: 6, background: T.light, borderRadius: 99, overflow: 'hidden' }}>
                              <div style={{
                                height: '100%', borderRadius: 99,
                                width: `${pct}%`,
                                background: i === 0 ? T.dark : T.mid,
                                transition: 'width .7s cubic-bezier(.22,.68,0,1.2)',
                              }} />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

            </>)}
          </div>
        )}
      </div>

      {/* ── BOTTOM NAV ──────────────────────────────────────────────── */}
      <nav style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        background: '#fff', borderTop: `1px solid ${T.light}`,
        display: 'flex', zIndex: 50, boxShadow: `0 -4px 24px rgba(5,150,105,.09)`,
      }}>
        {[
          { to: '/dashboard', icon: '🏠', label: 'Home'     },
          { to: '/sales',     icon: '💰', label: 'Sales'    },
          { to: '/expenses',  icon: '💸', label: 'Expenses' },
          { to: '/inventory', icon: '📦', label: 'Stock'    },
          { to: '/reports',   icon: '📊', label: 'Reports'  },
          { to: '/insights',  icon: '🤖', label: 'AI'       },
        ].map(t => {
          const active = window.location.pathname === t.to
          return (
            <button key={t.to} onClick={() => navigate(t.to)} style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', padding: '10px 0', border: 'none', background: 'none',
              cursor: 'pointer', color: active ? T.mid : '#9CA3AF',
              fontFamily: "'Plus Jakarta Sans',sans-serif",
            }}>
              <span style={{ fontSize: 20 }}>{t.icon}</span>
              <span style={{ fontSize: 10, fontWeight: 700, marginTop: 2 }}>{t.label}</span>
            </button>
          )
        })}
      </nav>

      {/* ══════════════════════════════════════════════════════════════
          RECORD / EDIT MODAL SHEET
      ══════════════════════════════════════════════════════════════ */}
      {showForm && (
        <>
          {/* Backdrop */}
          <div onClick={closeForm} style={{
            position: 'fixed', inset: 0, background: 'rgba(6,78,59,.55)',
            zIndex: 50, backdropFilter: 'blur(4px)',
          }} />

          {/* Bottom sheet */}
          <div className="anim-sheet" style={{
            position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff',
            borderRadius: '26px 26px 0 0', zIndex: 51, maxHeight: '94vh', overflowY: 'auto',
            boxShadow: '0 -16px 56px rgba(6,78,59,.30)',
          }}>
            {/* Handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '13px 0 5px' }}>
              <div style={{ width: 42, height: 4, background: T.light, borderRadius: 99 }} />
            </div>

            <div style={{ padding: '6px 20px 36px' }}>

              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
                <div>
                  <h2 className="serif" style={{ fontSize: 22, fontWeight: 700, color: T.dark }}>
                    {editTarget ? 'Edit Sale' : 'Record Sale'}
                  </h2>
                  {editTarget && (
                    <p style={{ fontSize: 12, color: T.mid, marginTop: 3 }}>
                      {editTarget.product_name} · {editTarget.transaction_date}
                    </p>
                  )}
                </div>
                <button onClick={closeForm} style={{
                  width: 36, height: 36, borderRadius: '50%', background: T.pale,
                  border: `1.5px solid ${T.light}`, color: T.dark, cursor: 'pointer',
                  fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: "'Plus Jakarta Sans',sans-serif",
                }}>✕</button>
              </div>

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

                {/* ── Product name + autocomplete ── */}
                <div ref={dropRef} style={{ position: 'relative' }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.dark, textTransform: 'uppercase', letterSpacing: .7, marginBottom: 7 }}>
                    Product Name <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      name="product_name" value={form.product_name} onChange={handleChange}
                      onFocus={() => form.product_name.length >= 1 && setShowDrop(true)}
                      placeholder="Type or pick from inventory…"
                      className="inp" autoFocus style={{ paddingRight: 40 }}
                    />
                    {checking && (
                      <span className="spinner" style={{
                        position: 'absolute', right: 13, top: '50%', transform: 'translateY(-50%)',
                        width: 16, height: 16, borderRadius: '50%', display: 'inline-block',
                        border: `2px solid ${T.mid}`, borderTopColor: 'transparent',
                      }} />
                    )}
                  </div>

                  {/* Dropdown */}
                  {showDrop && suggestions.length > 0 && (
                    <div style={{
                      position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff',
                      border: `1.5px solid ${T.light}`, borderRadius: 16,
                      boxShadow: '0 10px 36px rgba(5,150,105,.15)', zIndex: 20, overflow: 'hidden', marginTop: 5,
                    }}>
                      {suggestions.map((name, i) => {
                        const inv = inventory.find(ii => ii.item_name.toLowerCase() === name.toLowerCase())
                        return (
                          <button key={i} type="button"
                                  onMouseDown={() => { setForm(p => ({ ...p, product_name: name })); setShowDrop(false); checkInv(name) }}
                                  style={{
                                    width: '100%', padding: '11px 14px', textAlign: 'left',
                                    background: 'none', border: 'none',
                                    borderBottom: i < suggestions.length - 1 ? `1px solid ${T.light}` : 'none',
                                    cursor: 'pointer', display: 'flex', justifyContent: 'space-between',
                                    alignItems: 'center', fontFamily: "'Plus Jakarta Sans',sans-serif",
                                  }}
                                  onMouseEnter={e => e.currentTarget.style.background = T.pale}
                                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                          >
                            <div>
                              <p style={{ fontSize: 13, fontWeight: 700, color: T.dark }}>{name}</p>
                              {inv && (
                                <p style={{ fontSize: 11, fontWeight: 600, marginTop: 2, color: inv.is_low_stock ? '#D97706' : T.mid }}>
                                  {inv.is_low_stock ? '⚠️' : '📦'} {inv.quantity} {inv.unit} in stock
                                </p>
                              )}
                            </div>
                            {inv && <span style={{ fontSize: 11, color: '#9CA3AF' }}>{fmt(inv.selling_price)}</span>}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* Inventory badge */}
                  {invInfo?.found && !showDrop && (
                    <div style={{
                      marginTop: 8, padding: '10px 13px', borderRadius: 13, fontSize: 12, fontWeight: 600,
                      border: `1.5px solid ${invInfo.is_low_stock ? '#FDE68A' : T.light}`,
                      background: invInfo.is_low_stock ? '#FFFBEB' : T.pale,
                      color: invInfo.is_low_stock ? '#92400E' : T.dark,
                    }}>
                      📦 {invInfo.quantity} {invInfo.unit} available
                      {invInfo.is_low_stock && ' · ⚠️ Low stock!'}
                      <span style={{ display: 'block', fontSize: 10, fontWeight: 400, opacity: .65, marginTop: 2 }}>
                        Prices auto-filled from inventory
                      </span>
                    </div>
                  )}
                  {invInfo !== null && !invInfo.found && form.product_name.trim().length >= 2 && !showDrop && (
                    <p style={{ fontSize: 11, color: '#9CA3AF', marginTop: 6 }}>
                      📋 Not in inventory — recorded without stock deduction
                    </p>
                  )}
                </div>

                {/* ── Quantity + Unit ── */}
                <div style={{ display: 'flex', gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.dark, textTransform: 'uppercase', letterSpacing: .7, marginBottom: 7 }}>
                      Quantity <span style={{ color: '#EF4444' }}>*</span>
                    </label>
                    <input name="quantity" type="number" value={form.quantity} onChange={handleChange}
                           placeholder="0" min="0" step="any"
                           className={`inp ${overStock ? 'inp-err' : ''}`} />
                    {overStock && (
                      <p style={{ fontSize: 11, color: '#DC2626', marginTop: 5, fontWeight: 700 }}>
                        ⛔ Only {invInfo.quantity} {invInfo.unit} available
                      </p>
                    )}
                  </div>
                  <div style={{ width: 110 }}>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.dark, textTransform: 'uppercase', letterSpacing: .7, marginBottom: 7 }}>
                      Unit
                    </label>
                    <select name="unit" value={form.unit} onChange={handleChange} className="inp sel">
                      {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>

                {/* ── Cost + Selling price ── */}
                <div style={{ display: 'flex', gap: 10 }}>
                  {[['cost_price', 'Cost Price'], ['selling_price', 'Selling Price']].map(([name, label]) => (
                    <div key={name} style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.dark, textTransform: 'uppercase', letterSpacing: .7, marginBottom: 7 }}>
                        {label} <span style={{ color: '#EF4444' }}>*</span>
                      </label>
                      <input name={name} type="number" value={form[name]} onChange={handleChange}
                             placeholder="Per unit" min="0" step="any" className="inp" />
                    </div>
                  ))}
                </div>

                {/* ── Live preview ── */}
                {qty > 0 && cost > 0 && sell > 0 && (
                  <div style={{
                    borderRadius: 16, padding: 16, border: `1.5px solid ${liveProfit >= 0 ? T.light : '#FEE2E2'}`,
                    background: liveProfit >= 0 ? T.pale : '#FFF5F5',
                  }} className="anim-fade">
                    <p style={{ fontSize: 10, fontWeight: 800, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 1.1, marginBottom: 12 }}>
                      Live Preview
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
                      {[
                        ['Revenue', fmt(liveRev),                                                T.dark],
                        ['Profit',  `${liveProfit >= 0 ? '+' : ''}${fmt(liveProfit)}`, liveProfit >= 0 ? T.mid : '#DC2626'],
                        ['Margin',  `${liveMarg}%`,                                    liveProfit >= 0 ? T.mid : '#DC2626'],
                      ].map(([lbl, val, col]) => (
                        <div key={lbl}>
                          <p style={{ fontSize: 10, color: '#9CA3AF', fontWeight: 600, marginBottom: 3 }}>{lbl}</p>
                          <p className="serif" style={{ fontSize: 16, fontWeight: 700, color: col }}>{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Date ── */}
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.dark, textTransform: 'uppercase', letterSpacing: .7, marginBottom: 7 }}>
                    Date
                  </label>
                  <input name="transaction_date" type="date" value={form.transaction_date}
                         onChange={handleChange} max={todayStr()} className="inp" />
                </div>

                {/* ── Notes ── */}
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.dark, textTransform: 'uppercase', letterSpacing: .7, marginBottom: 7 }}>
                    Notes <span style={{ color: '#9CA3AF', fontWeight: 400, fontSize: 11, textTransform: 'none' }}>(optional)</span>
                  </label>
                  <input name="notes" value={form.notes} onChange={handleChange}
                         placeholder="Additional details…" className="inp" />
                </div>

                {/* ── Submit ── */}
                <button type="submit" disabled={saving || overStock} className="submit">
                  {saving
                    ? <span className="spinner" style={{ width: 20, height: 20, borderRadius: '50%', border: '2.5px solid rgba(255,255,255,.35)', borderTopColor: '#fff', display: 'inline-block' }} />
                    : editTarget ? '✓ Update Sale' : '💰 Save Sale'
                  }
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
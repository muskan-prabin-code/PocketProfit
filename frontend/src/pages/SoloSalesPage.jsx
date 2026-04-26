import { useState, useEffect, useCallback, useRef } from 'react'
import SoloLayout, { SC, fmt, fmtN, SoloLoader, SoloCard } from './SoloLayout'
import api from '../services/api'
import toast from 'react-hot-toast'
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts'

// ─── Constants ────────────────────────────────────────────────────────────────
const UNITS     = ['pcs','kg','g','litre','ml','dozen','packet','box','bag','bottle','bunch']
const DATE_OPTS = [
  { key: 'today', label: 'Today'      },
  { key: 'week',  label: 'This Week'  },
  { key: 'month', label: 'This Month' },
  { key: 'all',   label: 'All Time'   },
]
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

const today   = () => new Date().toLocaleDateString('sv-SE')
const fmtDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-NP', {
  weekday: 'short', month: 'short', day: 'numeric',
})

// ─── Micro-components ─────────────────────────────────────────────────────────
const Spin = ({ size = 16, color = '#fff' }) => (
  <span style={{
    width: size, height: size, flexShrink: 0,
    border: `2px solid ${color}44`, borderTop: `2px solid ${color}`,
    borderRadius: '50%', animation: 'soloSpin .6s linear infinite', display: 'inline-block',
  }} />
)

const FieldLabel = ({ children }) => (
  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: SC.textSoft,
    textTransform: 'uppercase', letterSpacing: .5, marginBottom: 5 }}>
    {children}
  </label>
)

const Field = ({ value, onChange, type = 'text', placeholder, autoFocus, max }) => (
  <input type={type} value={value} placeholder={placeholder} autoFocus={autoFocus} max={max}
    onChange={e => onChange(e.target.value)}
    style={{ width: '100%', padding: '10px 13px', border: `1.5px solid ${SC.border}`,
      borderRadius: 10, fontSize: 13, color: SC.text, outline: 'none', boxSizing: 'border-box',
      background: SC.white, fontFamily: "'DM Sans', sans-serif", transition: 'border .15s' }}
    onFocus={e => e.target.style.borderColor = SC.teal}
    onBlur={e => e.target.style.borderColor = SC.border}
  />
)

const ChartTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: SC.white, border: `1px solid ${SC.tealLight}`, borderRadius: 10,
      padding: '10px 14px', boxShadow: '0 8px 24px rgba(13,148,136,.15)' }}>
      <p style={{ margin: '0 0 5px', fontSize: 11, fontWeight: 700, color: SC.tealDeep,
        textTransform: 'uppercase' }}>{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ margin: '2px 0', fontSize: 12, fontWeight: 600, color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  )
}

const StatCard = ({ label, value, icon, color, colorLight, sub }) => (
  <div style={{ background: SC.white, border: `1px solid ${SC.border}`, borderRadius: 16,
    padding: '16px 18px', boxShadow: '0 1px 4px rgba(0,0,0,.04)',
    transition: 'transform .15s, box-shadow .15s' }}
    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 8px 20px ${color}22` }}
    onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,.04)' }}
  >
    <div style={{ width: 36, height: 36, borderRadius: 10, background: colorLight,
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, marginBottom: 10 }}>
      {icon}
    </div>
    <p style={{ margin: 0, fontSize: 20, fontWeight: 800, color: SC.text, letterSpacing: '-.5px' }}>{value}</p>
    <p style={{ margin: '3px 0 0', fontSize: 11, color: SC.textSoft, fontWeight: 600 }}>{label}</p>
    {sub && <p style={{ margin: '2px 0 0', fontSize: 10, color }}>{sub}</p>}
  </div>
)

// ─── Page entry (wrapped in SoloLayout) ──────────────────────────────────────
export default function SoloSalesPage() {
  return (
    <SoloLayout title="Sales">
      <SalesContent />
    </SoloLayout>
  )
}

// ─── Inner content ────────────────────────────────────────────────────────────
function SalesContent() {
  const [sales,      setSales]      = useState([])
  const [inventory,  setInventory]  = useState([])
  const [loading,    setLoading]    = useState(true)
  const [filter,     setFilter]     = useState('month')
  const [search,     setSearch]     = useState('')
  const [tab,        setTab]        = useState('list')
  const [showForm,   setShowForm]   = useState(false)
  const [editItem,   setEditItem]   = useState(null)
  const [deleteId,   setDeleteId]   = useState(null)
  const [expandId,   setExpandId]   = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [sRes, iRes] = await Promise.all([api.get('/api/sales'), api.get('/api/inventory')])
      setSales(sRes.data.sales || [])
      setInventory(iRes.data.inventory || [])
    } catch { toast.error('Failed to load sales') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  // ── Date filter ──
  const getStart = () => {
    const now = new Date()
    if (filter === 'today') return today()
    if (filter === 'week')  { const d = new Date(now); d.setDate(d.getDate() - 6);  return d.toISOString().split('T')[0] }
    if (filter === 'month') { const d = new Date(now); d.setMonth(d.getMonth() - 1); return d.toISOString().split('T')[0] }
    return null
  }

  const filtered = sales.filter(s => {
    const ok    = !search || s.product_name.toLowerCase().includes(search.toLowerCase()) || (s.notes || '').toLowerCase().includes(search.toLowerCase())
    const start = getStart()
    return ok && (!start || s.transaction_date >= start)
  })

  // ── Summary ──
  const totalRevenue = filtered.reduce((a, s) => a + s.total_revenue, 0)
  const totalProfit  = filtered.reduce((a, s) => a + s.profit, 0)
  const totalCost    = filtered.reduce((a, s) => a + (s.total_revenue - s.profit), 0)
  const avgMargin    = filtered.length
    ? (filtered.reduce((a, s) => a + (s.profit_margin || 0), 0) / filtered.length).toFixed(1) : 0

  // ── 6-month trend ──
  const trendData = (() => {
    const now = new Date(), map = {}
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      map[k]  = { month: MONTHS[d.getMonth()], revenue: 0, profit: 0, count: 0 }
    }
    sales.forEach(s => {
      const k = s.transaction_date.slice(0, 7)
      if (map[k]) { map[k].revenue += s.total_revenue; map[k].profit += s.profit; map[k].count++ }
    })
    return Object.values(map)
  })()

  const last2     = trendData.slice(-2)
  const momChange = last2.length === 2 && last2[0].revenue > 0
    ? (((last2[1].revenue - last2[0].revenue) / last2[0].revenue) * 100).toFixed(1) : null

  // ── Peak analysis ──
  const peakByDay = (() => {
    const map = {}
    DAYS.forEach(d => { map[d] = { day: d, revenue: 0, count: 0 } })
    sales.forEach(s => {
      const d = DAYS[new Date(s.transaction_date + 'T00:00:00').getDay()]
      map[d].revenue += s.total_revenue; map[d].count++
    })
    return DAYS.map(d => map[d])
  })()

  const peakDay  = [...peakByDay].sort((a, b) => b.revenue - a.revenue)[0]
  const topProds = (() => {
    const map = {}
    sales.forEach(s => {
      if (!map[s.product_name]) map[s.product_name] = { name: s.product_name, revenue: 0, count: 0 }
      map[s.product_name].revenue += s.total_revenue
      map[s.product_name].count++
    })
    return Object.values(map).sort((a, b) => b.revenue - a.revenue).slice(0, 5)
  })()

  // ── Delete ──
  const handleDelete = async id => {
    try {
      await api.delete(`/api/sales/${id}`)
      toast.success('Sale deleted')
      setSales(p => p.filter(s => s.id !== id))
      setExpandId(null); setDeleteId(null)
    } catch { toast.error('Delete failed') }
  }

  // ── Grouped by date ──
  const grouped     = filtered.reduce((acc, s) => {
    if (!acc[s.transaction_date]) acc[s.transaction_date] = []
    acc[s.transaction_date].push(s)
    return acc
  }, {})
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  const TABS = [
    { key: 'list',   label: '📋 Transactions'  },
    { key: 'trends', label: '📈 Revenue Trends' },
    { key: 'peaks',  label: '🎯 Peak Analysis'  },
  ]

  // ── Responsive style helpers ──
  const tabBtnStyle = (key) => ({
    padding: '8px 18px', border: 'none', borderRadius: '8px 8px 0 0',
    fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: "'DM Sans',sans-serif",
    background: tab === key ? SC.tealDeep : 'transparent',
    color:      tab === key ? '#fff'      : SC.textSoft,
    borderBottom: tab === key ? `2px solid ${SC.tealDeep}` : '2px solid transparent',
    transition: 'all .15s',
  })

  const filterBtnStyle = (key) => ({
    padding: '7px 14px', border: `1.5px solid ${filter === key ? SC.teal : SC.border}`,
    borderRadius: 9, fontSize: 12, fontWeight: 700, cursor: 'pointer',
    background: filter === key ? SC.tealLight : SC.white,
    color:      filter === key ? SC.tealDeep  : SC.textSoft,
    fontFamily: "'DM Sans',sans-serif", transition: 'all .15s', whiteSpace: 'nowrap',
  })

  return (
    <>
      <style>{`
        @keyframes soloSpin { to { transform: rotate(360deg) } }
        .ss-row:hover { background: ${SC.tealPale} !important }

        /* Stats grid */
        .ss-stats { display: grid; grid-template-columns: repeat(4,1fr); gap: 14px; margin-bottom: 22px }
        @media (max-width: 1100px) { .ss-stats { grid-template-columns: repeat(2,1fr) } }
        @media (max-width: 480px)  { .ss-stats { grid-template-columns: repeat(2,1fr); gap: 10px } }

        /* Filter bar */
        .ss-filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 16px }
        .ss-search  { flex: 1 1 180px; min-width: 140px; position: relative }
        .ss-dates   { display: flex; gap: 6px; flex-wrap: wrap }

        /* Tab row — select on mobile */
        .ss-tabs { display: flex; gap: 4px }
        .ss-tab-sel { display: none }
        @media (max-width: 580px) { .ss-tabs { display: none } .ss-tab-sel { display: block } }

        /* Table */
        .ss-thead, .ss-trow { display: grid; grid-template-columns: 2fr .8fr .9fr .9fr 1fr 1fr 72px; align-items: center; padding: 11px 16px; gap: 6px }
        @media (max-width: 800px) { .ss-thead { display: none !important } .ss-trow { display: none !important } }

        /* Mobile card (shown only on small) */
        .ss-mcard { display: none }
        @media (max-width: 800px) { .ss-mcard { display: flex !important } }

        /* Expanded detail grid */
        .ss-detail { display: grid; grid-template-columns: repeat(4,1fr); gap: 12px; margin-bottom: 14px }
        @media (max-width: 600px) { .ss-detail { grid-template-columns: repeat(2,1fr) } }

        /* Charts */
        .ss-chart-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px }
        @media (max-width: 900px) { .ss-chart-grid { grid-template-columns: 1fr } }

        /* Peak strip */
        .ss-peak-strip { display: grid; grid-template-columns: repeat(3,1fr); gap: 16px }
        @media (max-width: 520px) { .ss-peak-strip { grid-template-columns: 1fr 1fr } }

        /* Form 2-col */
        .ss-form2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px }
        @media (max-width: 420px) { .ss-form2 { grid-template-columns: 1fr } }

        /* Summary strip */
        .ss-strip { display: flex; gap: 24px; flex-wrap: wrap }
      `}</style>

      {/* ── Page header ── */}
      <div style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
          flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: SC.teal,
              textTransform: 'uppercase', letterSpacing: 1.5 }}>Sales Module</p>
            <h1 style={{ margin: '2px 0 0', fontSize: 26, fontWeight: 800, color: SC.tealDeep,
              fontFamily: "'DM Serif Display', serif", letterSpacing: '-.5px' }}>Sales</h1>
            <p style={{ margin: '1px 0 0', fontSize: 12, color: SC.textSoft }}>
              {filtered.length} of {sales.length} transactions
            </p>
          </div>
          <button onClick={() => { setEditItem(null); setShowForm(true) }}
            style={{ padding: '11px 22px', background: `linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
              color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, fontSize: 13,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
              boxShadow: `0 4px 14px ${SC.teal}44`, fontFamily: "'DM Sans',sans-serif",
              whiteSpace: 'nowrap', flexShrink: 0 }}>
            <span style={{ fontSize: 16 }}>+</span> Record Sale
          </button>
        </div>

        {/* Tabs — desktop row / mobile select */}
        <div style={{ borderBottom: `1px solid ${SC.border}`, marginBottom: 22 }}>
          <div className="ss-tabs">
            {TABS.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)} style={tabBtnStyle(t.key)}>{t.label}</button>
            ))}
          </div>
          <div className="ss-tab-sel" style={{ paddingBottom: 8 }}>
            <select value={tab} onChange={e => setTab(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', border: `1.5px solid ${SC.teal}`,
                borderRadius: 10, fontSize: 13, fontWeight: 700, color: SC.tealDeep,
                background: SC.tealPale, outline: 'none', fontFamily: "'DM Sans',sans-serif" }}>
              {TABS.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="ss-stats">
        <StatCard label="Total Revenue"     value={fmt(totalRevenue)}     icon="💰" color={SC.teal}    colorLight={SC.tealLight}
          sub={momChange ? `${parseFloat(momChange) >= 0 ? '▲' : '▼'} ${Math.abs(momChange)}% vs last month` : undefined} />
        <StatCard label="Net Profit"        value={fmt(totalProfit)}      icon="📈" color={SC.emerald} colorLight={SC.emeraldL} />
        <StatCard label="Transactions"      value={fmtN(filtered.length)} icon="🧾" color={SC.sky}     colorLight={SC.skyL} />
        <StatCard label="Avg Profit Margin" value={`${avgMargin}%`}       icon="%"  color={SC.amber}   colorLight={SC.amberL} />
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: TRANSACTIONS                                                     */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {tab === 'list' && (
        <div>
          {/* Filter bar */}
          <div className="ss-filters">
            <div className="ss-search">
              <span style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)',
                fontSize: 14, color: SC.textSoft }}>🔍</span>
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search product or notes…"
                style={{ width: '100%', padding: '9px 12px 9px 34px', border: `1.5px solid ${SC.border}`,
                  borderRadius: 10, fontSize: 13, color: SC.text, outline: 'none', boxSizing: 'border-box',
                  fontFamily: "'DM Sans',sans-serif", background: SC.white, transition: 'border .15s' }}
                onFocus={e => e.target.style.borderColor = SC.teal}
                onBlur={e => e.target.style.borderColor = SC.border}
              />
            </div>
            <div className="ss-dates">
              {DATE_OPTS.map(f => (
                <button key={f.key} onClick={() => setFilter(f.key)} style={filterBtnStyle(f.key)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Summary strip */}
          {filtered.length > 0 && (
            <div style={{ background: `linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
              borderRadius: 14, padding: '14px 20px', marginBottom: 20 }}>
              <div className="ss-strip">
                {[
                  ['Revenue', fmt(totalRevenue), '#fff'],
                  ['Profit',  fmt(totalProfit),  totalProfit >= 0 ? SC.tealLight : '#FCA5A5'],
                  ['Cost',    fmt(totalCost),    'rgba(255,255,255,.55)'],
                  ['Sales',   fmtN(filtered.length), SC.tealLight],
                ].map(([l, v, c]) => (
                  <div key={l}>
                    <p style={{ margin: 0, fontSize: 10, color: 'rgba(255,255,255,.55)', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: .8 }}>{l}</p>
                    <p style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 800, color: c }}>{v}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* List */}
          {loading ? <SoloLoader /> : filtered.length === 0 ? (
            <SoloCard style={{ padding: 0 }}>
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <p style={{ fontSize: 44, marginBottom: 10 }}>📋</p>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: SC.text }}>
                  {search || filter !== 'all' ? 'No matching sales' : 'No sales yet'}
                </h3>
                <p style={{ margin: '6px 0 20px', fontSize: 13, color: SC.textSoft }}>
                  {search || filter !== 'all' ? 'Try a different filter' : 'Record your first sale to begin'}
                </p>
                {!search && filter === 'all' && (
                  <button onClick={() => setShowForm(true)}
                    style={{ padding: '11px 24px', background: `linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                      color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, fontSize: 13,
                      cursor: 'pointer', fontFamily: "'DM Sans',sans-serif" }}>
                    + Record First Sale
                  </button>
                )}
              </div>
            </SoloCard>
          ) : (
            sortedDates.map(date => {
              const ds   = grouped[date]
              const dRev = ds.reduce((s, x) => s + x.total_revenue, 0)
              const dPro = ds.reduce((s, x) => s + x.profit, 0)
              return (
                <div key={date} style={{ marginBottom: 22 }}>
                  {/* Date label */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    marginBottom: 8, padding: '0 2px', flexWrap: 'wrap', gap: 4 }}>
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: SC.tealDark,
                      textTransform: 'uppercase', letterSpacing: .8 }}>{fmtDate(date)}</p>
                    <div style={{ display: 'flex', gap: 16, fontSize: 11, flexWrap: 'wrap' }}>
                      <span style={{ color: SC.textSoft }}>Rev: <strong style={{ color: SC.text }}>{fmt(dRev)}</strong></span>
                      <span style={{ color: dPro >= 0 ? SC.emerald : SC.rose }}>
                        Profit: <strong>{fmt(dPro)}</strong>
                      </span>
                    </div>
                  </div>

                  <SoloCard style={{ overflow: 'hidden', padding: 0 }}>
                    {/* Desktop table header */}
                    <div className="ss-thead" style={{ background: SC.tealPale, borderBottom: `1px solid ${SC.tealLight}` }}>
                      {['Product', 'Qty', 'Cost/u', 'Sell/u', 'Revenue', 'Profit', ''].map(h => (
                        <p key={h} style={{ margin: 0, fontSize: 10, fontWeight: 800, color: SC.tealDark,
                          textTransform: 'uppercase', letterSpacing: .6 }}>{h}</p>
                      ))}
                    </div>

                    {ds.map((s, i) => (
                      <div key={s.id}>
                        {/* Desktop row */}
                        <div className="ss-trow ss-row"
                          onClick={() => setExpandId(expandId === s.id ? null : s.id)}
                          style={{ cursor: 'pointer', transition: 'background .12s',
                            background: expandId === s.id ? SC.tealPale : (i % 2 === 0 ? SC.white : '#FAFFFE'),
                            borderBottom: i < ds.length - 1 || expandId === s.id ? `1px solid ${SC.border}` : 'none' }}>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.text,
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.product_name}</p>
                            {s.notes && <p style={{ margin: '1px 0 0', fontSize: 11, color: SC.textSoft, fontStyle: 'italic',
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.notes}</p>}
                          </div>
                          <p style={{ margin: 0, fontSize: 13, color: SC.textMid }}>{s.quantity} {s.unit}</p>
                          <p style={{ margin: 0, fontSize: 13, color: SC.textSoft }}>{fmt(s.cost_price)}</p>
                          <p style={{ margin: 0, fontSize: 13, color: SC.textSoft }}>{fmt(s.selling_price)}</p>
                          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.teal }}>{fmt(s.total_revenue)}</p>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 99,
                            background: s.profit >= 0 ? SC.emeraldL : SC.roseL,
                            color: s.profit >= 0 ? SC.emerald : SC.rose }}>
                            {s.profit >= 0 ? '+' : ''}{fmt(s.profit)}
                          </span>
                          <p style={{ margin: 0, fontSize: 11, color: SC.textSoft, textAlign: 'right' }}>
                            {expandId === s.id ? '▲' : '▼'}
                          </p>
                        </div>

                        {/* Mobile card */}
                        <div className="ss-mcard"
                          onClick={() => setExpandId(expandId === s.id ? null : s.id)}
                          style={{ padding: '13px 14px', cursor: 'pointer', alignItems: 'center', gap: 12,
                            borderBottom: i < ds.length - 1 ? `1px solid ${SC.border}` : 'none',
                            background: expandId === s.id ? SC.tealPale : SC.white }}>
                          <div style={{ width: 40, height: 40, borderRadius: 10, background: SC.tealLight,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>🛍️</div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.text,
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.product_name}</p>
                            <p style={{ margin: '2px 0 0', fontSize: 11, color: SC.textSoft }}>
                              {s.quantity} {s.unit} · Cost {fmt(s.cost_price)}/u
                            </p>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: SC.teal }}>{fmt(s.total_revenue)}</p>
                            <p style={{ margin: '2px 0 0', fontSize: 11, fontWeight: 700,
                              color: s.profit >= 0 ? SC.emerald : SC.rose }}>
                              {s.profit >= 0 ? '+' : ''}{fmt(s.profit)}
                            </p>
                            <p style={{ margin: '1px 0 0', fontSize: 10, color: SC.textSoft }}>
                              {expandId === s.id ? '▲' : '▼'}
                            </p>
                          </div>
                        </div>

                        {/* Expanded detail */}
                        {expandId === s.id && (
                          <div style={{ padding: '14px 16px', background: SC.tealPale,
                            borderBottom: i < ds.length - 1 ? `1px solid ${SC.border}` : 'none' }}>
                            <div className="ss-detail">
                              {[
                                ['Total Revenue', fmt(s.total_revenue)],
                                ['Total Cost',    fmt(s.total_revenue - s.profit)],
                                ['Net Profit',    fmt(s.profit)],
                                ['Margin',        `${s.profit_margin?.toFixed(1)}%`],
                              ].map(([lbl, val]) => (
                                <div key={lbl}>
                                  <p style={{ margin: 0, fontSize: 10, color: SC.textSoft, fontWeight: 700,
                                    textTransform: 'uppercase', letterSpacing: .5 }}>{lbl}</p>
                                  <p style={{ margin: '3px 0 0', fontSize: 14, fontWeight: 700, color: SC.text }}>{val}</p>
                                </div>
                              ))}
                            </div>
                            {s.photo_url && (
                              <div style={{ marginBottom: 14 }}>
                                <p style={{ margin: 0, fontSize: 10, color: SC.textSoft, fontWeight: 700, textTransform: 'uppercase', letterSpacing: .5 }}>Receipt / Photo</p>
                                <img src={s.photo_url.startsWith('http') ? s.photo_url : `http://localhost:5000${s.photo_url}`} 
                                  alt="Receipt" 
                                  style={{ height: 60, borderRadius: 8, marginTop: 4, border: `1px solid ${SC.border}`, cursor: 'pointer' }}
                                  onClick={() => window.open(s.photo_url.startsWith('http') ? s.photo_url : `http://localhost:5000${s.photo_url}`, '_blank')} />
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button onClick={e => { e.stopPropagation(); setEditItem(s); setShowForm(true) }}
                                style={{ padding: '8px 16px', background: SC.tealLight, color: SC.tealDeep,
                                  border: `1px solid ${SC.tealLight}`, borderRadius: 9, fontSize: 12, fontWeight: 700,
                                  cursor: 'pointer', fontFamily: "'DM Sans',sans-serif" }}>
                                ✏️ Edit
                              </button>
                              {deleteId === s.id ? (
                                <>
                                  <button onClick={e => { e.stopPropagation(); handleDelete(s.id) }}
                                    style={{ padding: '8px 16px', background: SC.rose, color: '#fff',
                                      border: 'none', borderRadius: 9, fontSize: 12, fontWeight: 700,
                                      cursor: 'pointer', fontFamily: "'DM Sans',sans-serif" }}>
                                    Confirm Delete
                                  </button>
                                  <button onClick={e => { e.stopPropagation(); setDeleteId(null) }}
                                    style={{ padding: '8px 14px', background: SC.border, color: SC.textMid,
                                      border: 'none', borderRadius: 9, fontSize: 12, fontWeight: 700,
                                      cursor: 'pointer', fontFamily: "'DM Sans',sans-serif" }}>
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button onClick={e => { e.stopPropagation(); setDeleteId(s.id) }}
                                  style={{ padding: '8px 16px', background: SC.roseL, color: SC.rose,
                                    border: `1px solid ${SC.roseL}`, borderRadius: 9, fontSize: 12, fontWeight: 700,
                                    cursor: 'pointer', fontFamily: "'DM Sans',sans-serif" }}>
                                  🗑 Delete
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </SoloCard>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: REVENUE TRENDS                                                   */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {tab === 'trends' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {momChange !== null && (
            <div style={{ background: parseFloat(momChange) >= 0
                ? `linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`
                : `linear-gradient(135deg,#7F1D1D,#991B1B)`,
              borderRadius: 16, padding: '16px 22px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 34 }}>{parseFloat(momChange) >= 0 ? '📈' : '📉'}</span>
              <div>
                <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,.7)', fontWeight: 600 }}>Month-over-month revenue</p>
                <p style={{ margin: '2px 0 0', fontSize: 26, fontWeight: 800, color: '#fff', letterSpacing: '-.5px' }}>
                  {parseFloat(momChange) >= 0 ? '+' : ''}{momChange}%
                </p>
                <p style={{ margin: '3px 0 0', fontSize: 11, color: 'rgba(255,255,255,.6)' }}>
                  vs {trendData[trendData.length - 2]?.month}
                </p>
              </div>
            </div>
          )}

          <div className="ss-chart-grid">
            <SoloCard style={{ padding: '20px 18px' }}>
              <h3 style={{ margin: '0 0 3px', fontSize: 14, fontWeight: 700, color: SC.tealDeep }}>6-Month Revenue vs Profit</h3>
              <p style={{ margin: '0 0 16px', fontSize: 11, color: SC.textSoft }}>Monthly revenue and net profit comparison</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={trendData} barGap={3} barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: SC.textSoft, fontFamily: "'DM Sans',sans-serif" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: SC.textSoft }} axisLine={false} tickLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} width={36} />
                  <Tooltip content={<ChartTip />} />
                  <Legend wrapperStyle={{ fontSize: 11, fontFamily: "'DM Sans',sans-serif" }} />
                  <Bar dataKey="revenue" name="Revenue" fill={SC.teal}    radius={[5,5,0,0]} />
                  <Bar dataKey="profit"  name="Profit"  fill={SC.emerald} radius={[5,5,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </SoloCard>

            <SoloCard style={{ padding: '20px 18px' }}>
              <h3 style={{ margin: '0 0 3px', fontSize: 14, fontWeight: 700, color: SC.tealDeep }}>Revenue Growth Trend</h3>
              <p style={{ margin: '0 0 16px', fontSize: 11, color: SC.textSoft }}>6-month revenue trajectory</p>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: SC.textSoft, fontFamily: "'DM Sans',sans-serif" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: SC.textSoft }} axisLine={false} tickLine={false}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} width={36} />
                  <Tooltip content={<ChartTip />} />
                  <Line type="monotone" dataKey="revenue" name="Revenue" stroke={SC.teal}
                    strokeWidth={2.5} dot={{ fill: SC.tealDeep, r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </SoloCard>
          </div>

          <SoloCard style={{ padding: '20px 18px' }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: SC.tealDeep }}>Monthly Transaction Volume</h3>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 80 }}>
              {trendData.map((d, i) => {
                const maxC = Math.max(...trendData.map(x => x.count), 1)
                const last = i === trendData.length - 1
                return (
                  <div key={d.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: last ? SC.teal : SC.textSoft }}>{d.count}</p>
                    <div style={{ width: '100%', height: `${Math.max((d.count / maxC) * 56, 4)}px`,
                      background: last ? `linear-gradient(180deg,${SC.teal},${SC.tealDeep})` : SC.tealLight,
                      borderRadius: '4px 4px 0 0', transition: 'height .4s' }} />
                    <p style={{ margin: 0, fontSize: 10, color: SC.textSoft, fontWeight: 600 }}>{d.month}</p>
                  </div>
                )
              })}
            </div>
          </SoloCard>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/* TAB: PEAK ANALYSIS                                                    */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {tab === 'peaks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {peakDay?.revenue > 0 && (
            <div style={{ background: `linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
              borderRadius: 16, padding: '18px 22px' }}>
              <div className="ss-peak-strip">
                {[
                  ['Best Day',     peakDay.day,          'Highest revenue day'],
                  ['Revenue',      fmt(peakDay.revenue),  ''],
                  ['Transactions', String(peakDay.count), 'recorded sales'],
                ].map(([lbl, val, sub]) => (
                  <div key={lbl}>
                    <p style={{ margin: 0, fontSize: 10, color: 'rgba(255,255,255,.6)', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: .8 }}>{lbl}</p>
                    <p style={{ margin: '4px 0 2px', fontSize: 22, fontWeight: 800, color: '#fff' }}>{val}</p>
                    {sub && <p style={{ margin: 0, fontSize: 11, color: SC.tealLight }}>{sub}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <SoloCard style={{ padding: '20px 18px' }}>
            <h3 style={{ margin: '0 0 3px', fontSize: 14, fontWeight: 700, color: SC.tealDeep }}>Revenue by Day of Week</h3>
            <p style={{ margin: '0 0 16px', fontSize: 11, color: SC.textSoft }}>Identify peak days for promotions and stock planning</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={peakByDay} barSize={26}>
                <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: SC.textSoft, fontFamily: "'DM Sans',sans-serif" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: SC.textSoft }} axisLine={false} tickLine={false}
                  tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} width={36} />
                <Tooltip content={<ChartTip />} />
                <Bar dataKey="revenue" name="Revenue" fill={SC.teal} radius={[5,5,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </SoloCard>

          <SoloCard style={{ padding: '20px 18px' }}>
            <h3 style={{ margin: '0 0 3px', fontSize: 14, fontWeight: 700, color: SC.tealDeep }}>Top Products by Revenue</h3>
            <p style={{ margin: '0 0 18px', fontSize: 11, color: SC.textSoft }}>Best-sellers — keep these stocked on peak days</p>
            {topProds.length === 0 ? (
              <p style={{ color: SC.textSoft, fontSize: 13 }}>No sales data yet</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {topProds.map((p, i) => {
                  const colors = [SC.teal, SC.tealDark, SC.emerald, SC.sky, SC.amber]
                  const pct    = topProds[0].revenue > 0 ? (p.revenue / topProds[0].revenue) * 100 : 0
                  return (
                    <div key={p.name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between',
                        alignItems: 'center', marginBottom: 6, gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          <span style={{ width: 22, height: 22, borderRadius: 6, background: colors[i] + '22',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 11, fontWeight: 800, color: colors[i], flexShrink: 0 }}>{i + 1}</span>
                          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.text,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</p>
                          <p style={{ margin: 0, fontSize: 11, color: SC.textSoft, flexShrink: 0 }}>{p.count} sales</p>
                        </div>
                        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.tealDeep, flexShrink: 0 }}>{fmt(p.revenue)}</p>
                      </div>
                      <div style={{ height: 6, background: SC.border, borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: colors[i],
                          borderRadius: 99, transition: 'width .5s ease' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </SoloCard>

          {peakDay?.revenue > 0 && (
            <div style={{ background: SC.tealPale, border: `1px solid ${SC.tealLight}`,
              borderRadius: 14, padding: '14px 18px', display: 'flex', gap: 12 }}>
              <span style={{ fontSize: 22, flexShrink: 0 }}>💡</span>
              <div>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.tealDeep }}>Promotion Tip</p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: SC.textMid, lineHeight: 1.6 }}>
                  <strong>{peakDay.day}</strong> is your highest-revenue day ({fmt(peakDay.revenue)}).
                  Run promotions or ensure maximum stock{topProds[0] ? ` of ${topProds[0].name}` : ''} on {peakDay.day}s to maximise earnings.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Sale form modal ── */}
      {showForm && (
        <SaleFormModal
          editItem={editItem}
          inventory={inventory}
          onClose={() => { setShowForm(false); setEditItem(null) }}
          onSave={() => { setShowForm(false); setEditItem(null); load() }}
        />
      )}
    </>
  )
}

// ─── Sale Form Modal ──────────────────────────────────────────────────────────
function SaleFormModal({ editItem, inventory, onClose, onSave }) {
  const isEdit = !!editItem
  const [form, setForm] = useState({
    product_name:     editItem?.product_name    || '',
    quantity:         editItem?.quantity         || '',
    unit:             editItem?.unit             || 'pcs',
    cost_price:       editItem?.cost_price       || '',
    selling_price:    editItem?.selling_price    || '',
    notes:            editItem?.notes            || '',
    transaction_date: editItem?.transaction_date || today(),
  })
  const [saving,   setSaving]   = useState(false)
  const [showDrop, setShowDrop] = useState(false)
  const [invInfo,  setInvInfo]  = useState(null)
  const [photo,    setPhoto]    = useState(null)
  const dropRef = useRef(null)

  const qty     = parseFloat(form.quantity)      || 0
  const cost    = parseFloat(form.cost_price)    || 0
  const sell    = parseFloat(form.selling_price) || 0
  const revenue = qty * sell
  const profit  = revenue - qty * cost
  const margin  = revenue > 0 ? (profit / revenue * 100).toFixed(1) : 0

  const names       = [...new Set(inventory.map(i => i.item_name))]
  const suggestions = form.product_name.length >= 1
    ? names.filter(n => n.toLowerCase().includes(form.product_name.toLowerCase())).slice(0, 6)
    : []

  const pick = name => {
    const inv = inventory.find(i => i.item_name.toLowerCase() === name.toLowerCase())
    setForm(p => ({
      ...p, product_name: name,
      unit:          inv?.unit          || p.unit,
      cost_price:    inv?.cost_price    ? String(inv.cost_price)    : p.cost_price,
      selling_price: inv?.selling_price ? String(inv.selling_price) : p.selling_price,
    }))
    if (inv) setInvInfo(inv)
    setShowDrop(false)
  }

  const submit = async () => {
    if (!form.product_name) return toast.error('Product name required')
    if (!qty || qty <= 0)   return toast.error('Enter a valid quantity')
    if (!sell || sell <= 0) return toast.error('Enter selling price')
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('product_name', form.product_name.trim())
      fd.append('quantity', qty)
      fd.append('unit', form.unit)
      fd.append('cost_price', cost)
      fd.append('selling_price', sell)
      fd.append('notes', form.notes)
      fd.append('transaction_date', form.transaction_date)
      if (photo) fd.append('photo', photo)

      if (isEdit) { await api.put(`/api/sales/${editItem.id}`, fd); toast.success('Sale updated!') }
      else        { await api.post('/api/sales', fd);               toast.success('Sale recorded! 🎉') }
      onSave()
    } catch (err) { toast.error(err?.response?.data?.error || 'Failed to save') }
    finally       { setSaving(false) }
  }

  useEffect(() => {
    const h = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setShowDrop(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(6,78,59,.35)',
        zIndex: 200, backdropFilter: 'blur(4px)' }} />
      <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
        width: 'min(520px, 92vw)', maxHeight: '90vh', overflowY: 'auto',
        background: SC.white, borderRadius: 20, zIndex: 201,
        boxShadow: '0 24px 64px rgba(6,78,59,.2)', fontFamily: "'DM Sans',sans-serif" }}>

        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 10 }}>
          <div style={{ width: 36, height: 4, background: SC.border, borderRadius: 99 }} />
        </div>

        <div style={{ padding: '14px 22px 26px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: SC.tealDeep,
                fontFamily: "'DM Serif Display',serif" }}>
                {isEdit ? '✏️ Edit Sale' : '💰 Record Sale'}
              </h3>
              {isEdit && <p style={{ margin: '2px 0 0', fontSize: 11, color: SC.textSoft }}>Editing: {editItem.product_name}</p>}
            </div>
            <button onClick={onClose}
              style={{ width: 30, height: 30, borderRadius: '50%', border: `1px solid ${SC.border}`,
                background: SC.bg, color: SC.textMid, cursor: 'pointer', fontSize: 13,
                display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
          </div>

          {revenue > 0 && (
            <div style={{ background: SC.tealPale, border: `1px solid ${SC.tealLight}`,
              borderRadius: 14, padding: '12px 16px', marginBottom: 18,
              display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, textAlign: 'center' }}>
              {[
                ['Revenue', fmt(revenue),  SC.teal],
                ['Profit',  fmt(profit),   profit >= 0 ? SC.emerald : SC.rose],
                ['Margin',  `${margin}%`,  parseFloat(margin) > 20 ? SC.emerald : SC.amber],
              ].map(([l, v, c]) => (
                <div key={l}>
                  <p style={{ margin: 0, fontSize: 10, color: SC.textSoft, fontWeight: 700, textTransform: 'uppercase' }}>{l}</p>
                  <p style={{ margin: '3px 0 0', fontSize: 17, fontWeight: 800, color: c }}>{v}</p>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div ref={dropRef} style={{ position: 'relative' }}>
              <FieldLabel>Product Name *</FieldLabel>
              <Field value={form.product_name} autoFocus placeholder="Type or select from inventory…"
                onChange={v => { setForm(p => ({ ...p, product_name: v })); setShowDrop(true) }} />
              {showDrop && suggestions.length > 0 && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4,
                  background: SC.white, border: `1.5px solid ${SC.tealLight}`, borderRadius: 12,
                  boxShadow: '0 8px 24px rgba(13,148,136,.15)', zIndex: 20, overflow: 'hidden' }}>
                  {suggestions.map((name, i) => {
                    const inv = inventory.find(ii => ii.item_name.toLowerCase() === name.toLowerCase())
                    return (
                      <button key={i} type="button" onMouseDown={() => pick(name)}
                        style={{ width: '100%', padding: '10px 14px', background: SC.white, border: 'none',
                          borderBottom: i < suggestions.length - 1 ? `1px solid ${SC.border}` : 'none',
                          cursor: 'pointer', textAlign: 'left', display: 'flex',
                          justifyContent: 'space-between', alignItems: 'center',
                          fontFamily: "'DM Sans',sans-serif" }}
                        onMouseEnter={e => e.currentTarget.style.background = SC.tealPale}
                        onMouseLeave={e => e.currentTarget.style.background = SC.white}>
                        <div>
                          <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SC.text }}>{name}</p>
                          {inv && <p style={{ margin: '1px 0 0', fontSize: 10, fontWeight: 600,
                            color: inv.is_low_stock ? SC.amber : SC.emerald }}>
                            {inv.is_low_stock ? '⚠️' : '📦'} {inv.quantity} {inv.unit} in stock
                          </p>}
                        </div>
                        {inv && <span style={{ fontSize: 11, color: SC.textSoft }}>{fmt(inv.selling_price)}</span>}
                      </button>
                    )
                  })}
                </div>
              )}
              {invInfo && (
                <div style={{ marginTop: 7, background: SC.tealPale, border: `1px solid ${SC.tealLight}`,
                  borderRadius: 9, padding: '7px 12px', fontSize: 12, color: SC.tealDeep, fontWeight: 600 }}>
                  📦 {invInfo.quantity} {invInfo.unit} available · Prices auto-filled
                </div>
              )}
            </div>

            <div className="ss-form2">
              <div>
                <FieldLabel>Quantity *</FieldLabel>
                <Field type="number" value={form.quantity} placeholder="0"
                  onChange={v => setForm(p => ({ ...p, quantity: v }))} />
              </div>
              <div>
                <FieldLabel>Unit</FieldLabel>
                <select value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', border: `1.5px solid ${SC.border}`,
                    borderRadius: 10, fontSize: 13, color: SC.text, background: SC.white,
                    outline: 'none', fontFamily: "'DM Sans',sans-serif", cursor: 'pointer' }}>
                  {UNITS.map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
            </div>

            <div className="ss-form2">
              <div>
                <FieldLabel>Cost Price / unit</FieldLabel>
                <Field type="number" value={form.cost_price} placeholder="NPR 0"
                  onChange={v => setForm(p => ({ ...p, cost_price: v }))} />
              </div>
              <div>
                <FieldLabel>Selling Price / unit *</FieldLabel>
                <Field type="number" value={form.selling_price} placeholder="NPR 0"
                  onChange={v => setForm(p => ({ ...p, selling_price: v }))} />
              </div>
            </div>

            <div>
              <FieldLabel>Date</FieldLabel>
              <Field type="date" value={form.transaction_date} max={today()}
                onChange={v => setForm(p => ({ ...p, transaction_date: v }))} />
            </div>

            <div>
              <FieldLabel>Notes (optional)</FieldLabel>
              <Field value={form.notes} placeholder="Any extra details…"
                onChange={v => setForm(p => ({ ...p, notes: v }))} />
            </div>

            <div>
              <FieldLabel>Receipt / Photo (Optional)</FieldLabel>
              <input type="file" accept="image/*" onChange={e => setPhoto(e.target.files[0])}
                style={{ width: '100%', padding: '8px 10px', border: `1.5px dashed ${SC.border}`,
                  borderRadius: 10, fontSize: 13, background: SC.bg, cursor: 'pointer', fontFamily: "'DM Sans',sans-serif" }} />
              {editItem?.photo_url && !photo && (
                <p style={{margin:'5px 0 0',fontSize:11,color:SC.teal,fontWeight:600}}>Current photo will be kept.</p>
              )}
            </div>

            <button onClick={submit} disabled={saving}
              style={{ padding: '13px', background: `linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, fontSize: 14,
                cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? .7 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: `0 4px 14px ${SC.teal}44`, transition: 'opacity .15s',
                fontFamily: "'DM Sans',sans-serif" }}>
              {saving ? <Spin /> : (isEdit ? '✅ Save Changes' : '💰 Record Sale')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
import { useState, useEffect, useCallback } from 'react'
import SoloLayout, { SC, fmt, fmtN, SoloLoader, SoloCard } from './SoloLayout'
import api from '../services/api'
import toast from 'react-hot-toast'
import {
  PieChart, Pie, Cell, Tooltip as RTooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts'

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  'rent','salary','stock','transport','marketing',
  'utilities','maintenance','food','supplies','other',
]
const CAT_META = {
  rent:        { icon:'🏠', label:'Rent',        color:'#0D9488' },
  salary:      { icon:'👷', label:'Salary',       color:'#059669' },
  stock:       { icon:'📦', label:'Stock/Inventory', color:'#0284C7' },
  transport:   { icon:'🚗', label:'Transport',    color:'#7C3AED' },
  marketing:   { icon:'📣', label:'Marketing',    color:'#D97706' },
  utilities:   { icon:'💡', label:'Utilities',    color:'#DC2626' },
  maintenance: { icon:'🔧', label:'Maintenance',  color:'#9333EA' },
  food:        { icon:'🍜', label:'Food',         color:'#EA580C' },
  supplies:    { icon:'🛒', label:'Supplies',     color:'#0891B2' },
  other:       { icon:'📋', label:'Other',        color:'#6B7280' },
}
const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const today    = () => new Date().toISOString().split('T')[0]
const thisMonth= () => today().slice(0,7)
const fl       = v  => parseFloat(v) || 0

const fmtDate = d => new Date(d+'T00:00:00').toLocaleDateString('en-NP',{
  weekday:'short', month:'short', day:'numeric',
})

// ─── Custom chart tooltip ─────────────────────────────────────────────────────
const ChartTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background:'#fff', border:`1px solid ${SC.tealLight}`, borderRadius:10,
      padding:'10px 14px', boxShadow:'0 8px 24px rgba(13,148,136,.15)' }}>
      {label && <p style={{ margin:'0 0 5px', fontSize:11, fontWeight:700, color:SC.tealDeep,
        textTransform:'uppercase' }}>{label}</p>}
      {payload.map(p => (
        <p key={p.name} style={{ margin:'2px 0', fontSize:12, fontWeight:600, color:p.color||SC.teal }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  )
}

const PieTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div style={{ background:'#fff', border:`1px solid ${SC.tealLight}`, borderRadius:10,
      padding:'9px 13px', boxShadow:'0 8px 24px rgba(13,148,136,.15)' }}>
      <p style={{ margin:0, fontSize:12, fontWeight:700, color:d.payload.fill }}>{d.name}</p>
      <p style={{ margin:'2px 0 0', fontSize:13, fontWeight:800, color:SC.text }}>{fmt(d.value)}</p>
      <p style={{ margin:'1px 0 0', fontSize:11, color:SC.textSoft }}>{d.payload.pct}% of total</p>
    </div>
  )
}

// ─── Page entry ───────────────────────────────────────────────────────────────
export default function SoloExpensesPage() {
  return (
    <SoloLayout title="Expenses">
      <ExpensesContent />
    </SoloLayout>
  )
}

// ─── Inner content ────────────────────────────────────────────────────────────
function ExpensesContent() {
  const [expenses,    setExpenses]    = useState([])
  const [budgets,     setBudgets]     = useState([])
  const [loading,     setLoading]     = useState(true)
  const [tab,         setTab]         = useState('list')   // list | breakdown | budget
  const [showForm,    setShowForm]    = useState(false)
  const [editItem,    setEditItem]    = useState(null)
  const [deleteId,    setDeleteId]    = useState(null)
  const [expandId,    setExpandId]    = useState(null)
  const [catFilter,   setCatFilter]   = useState('all')
  const [dateFilter,  setDateFilter]  = useState('month')
  const [search,      setSearch]      = useState('')
  const [showBudgetForm, setShowBudgetForm] = useState(false)

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [eRes, bRes] = await Promise.all([
        api.get('/api/expenses'),
        api.get('/api/budgets'),
      ])
      setExpenses(eRes.data.expenses || [])
      setBudgets(bRes.data.budgets   || [])
    } catch { toast.error('Failed to load expenses') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  // ── Date filter ───────────────────────────────────────────────────────────
  const getStart = () => {
    const now = new Date()
    if (dateFilter === 'today') return today()
    if (dateFilter === 'week')  { const d=new Date(now); d.setDate(d.getDate()-6);  return d.toISOString().split('T')[0] }
    if (dateFilter === 'month') { const d=new Date(now); d.setDate(1); return d.toISOString().split('T')[0] }
    if (dateFilter === '3m')    { const d=new Date(now); d.setMonth(d.getMonth()-3); return d.toISOString().split('T')[0] }
    return null
  }

  const filtered = expenses.filter(e => {
    const cat   = catFilter==='all' || e.category===catFilter
    const srch  = !search || e.description.toLowerCase().includes(search.toLowerCase()) ||
                  e.category.toLowerCase().includes(search.toLowerCase())
    const start = getStart()
    const date  = !start || e.expense_date >= start
    return cat && srch && date
  })

  // ── Summary stats ─────────────────────────────────────────────────────────
  const totalFiltered  = filtered.reduce((a,e) => a+fl(e.amount), 0)
  const thisMonthTotal = expenses
    .filter(e => e.expense_date.startsWith(thisMonth()))
    .reduce((a,e) => a+fl(e.amount), 0)

  // ── Category totals (all time for breakdown) ──────────────────────────────
  const catTotals = {}
  expenses.forEach(e => { catTotals[e.category] = (catTotals[e.category]||0)+fl(e.amount) })
  const grandTotal = Object.values(catTotals).reduce((a,v)=>a+v,0)

  const pieData = Object.entries(catTotals)
    .map(([cat, val]) => ({
      name:  CAT_META[cat]?.label || cat,
      value: val,
      fill:  CAT_META[cat]?.color || SC.teal,
      pct:   grandTotal>0 ? ((val/grandTotal)*100).toFixed(1) : 0,
    }))
    .sort((a,b) => b.value-a.value)

  // ── 6-month trend per category ────────────────────────────────────────────
  const trendData = (() => {
    const now=new Date(), map={}
    for (let i=5;i>=0;i--) {
      const d=new Date(now.getFullYear(),now.getMonth()-i,1)
      const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
      map[k]={ month:MONTHS_SHORT[d.getMonth()], total:0 }
      CATEGORIES.forEach(c => { map[k][c]=0 })
    }
    expenses.forEach(e => {
      const k=e.expense_date.slice(0,7)
      if (map[k]) { map[k][e.category]=(map[k][e.category]||0)+fl(e.amount); map[k].total+=fl(e.amount) }
    })
    return Object.values(map)
  })()

  // ── Budget vs Actual (current month) ─────────────────────────────────────
  const budgetData = CATEGORIES.map(cat => {
    const budget = budgets.find(b => b.category===cat)
    const actual = expenses
      .filter(e => e.category===cat && e.expense_date.startsWith(thisMonth()))
      .reduce((a,e) => a+fl(e.amount), 0)
    const limit  = fl(budget?.monthly_limit)
    const pct    = limit>0 ? Math.min((actual/limit)*100,100) : 0
    const over   = limit>0 && actual>limit
    return { cat, label:CAT_META[cat]?.label, icon:CAT_META[cat]?.icon,
      color:CAT_META[cat]?.color, actual, limit, pct, over,
      hasbudget: limit>0 }
  }).filter(d => d.actual>0 || d.hasbudget)

  const totalBudget = budgets.reduce((a,b)=>a+fl(b.monthly_limit),0)
  const overBudget  = budgetData.filter(d=>d.over).length

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async id => {
    try {
      await api.delete(`/api/expenses/${id}`)
      toast.success('Expense deleted')
      setExpenses(p=>p.filter(e=>e.id!==id))
      setExpandId(null); setDeleteId(null)
    } catch { toast.error('Delete failed') }
  }

  // ── Grouped by date ───────────────────────────────────────────────────────
  const grouped     = filtered.reduce((acc,e)=>{
    if(!acc[e.expense_date]) acc[e.expense_date]=[]
    acc[e.expense_date].push(e); return acc
  },{})
  const sortedDates = Object.keys(grouped).sort((a,b)=>b.localeCompare(a))

  const TABS = [
    { key:'list',      label:'📋 Expense Log'       },
    { key:'breakdown', label:'🥧 Category Breakdown' },
    { key:'budget',    label:'🎯 Budget vs Actual'   },
  ]

  const tabBtn = key => ({
    padding:'8px 18px', border:'none', borderRadius:'8px 8px 0 0',
    fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:"'DM Sans',sans-serif",
    background: tab===key ? SC.tealDeep : 'transparent',
    color:      tab===key ? '#fff'      : SC.textSoft,
    borderBottom: tab===key ? `2px solid ${SC.tealDeep}` : '2px solid transparent',
    transition:'all .15s',
  })

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @keyframes soloSpin { to { transform:rotate(360deg) } }
        .se-row:hover { background: ${SC.tealPale} !important }

        .se-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-bottom:22px }
        @media(max-width:1100px){ .se-stats{ grid-template-columns:repeat(2,1fr) } }
        @media(max-width:480px) { .se-stats{ gap:10px } }

        .se-tabs { display:flex; gap:4px }
        .se-tab-sel { display:none }
        @media(max-width:600px){ .se-tabs{display:none} .se-tab-sel{display:block} }

        .se-filters { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:16px }
        .se-search  { flex:1 1 180px; min-width:140px; position:relative }
        .se-dates   { display:flex; gap:6px; flex-wrap:wrap }

        .se-thead,.se-trow { display:grid; grid-template-columns:36px 1.2fr 1fr 1fr 1fr 80px;
          align-items:center; padding:11px 16px; gap:8px }
        @media(max-width:760px){ .se-thead{display:none!important} .se-trow{display:none!important} }

        .se-mcard { display:none }
        @media(max-width:760px){ .se-mcard{display:flex!important} }

        .se-detail { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:14px }
        @media(max-width:560px){ .se-detail{grid-template-columns:repeat(2,1fr)} }

        .se-chart-grid { display:grid; grid-template-columns:1fr 1fr; gap:18px }
        @media(max-width:920px){ .se-chart-grid{grid-template-columns:1fr} }

        .se-form2 { display:grid; grid-template-columns:1fr 1fr; gap:12px }
        @media(max-width:420px){ .se-form2{grid-template-columns:1fr} }

        .se-pie-legend { display:grid; grid-template-columns:repeat(2,1fr); gap:8px }
        @media(max-width:500px){ .se-pie-legend{grid-template-columns:1fr} }

        .se-budget-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:14px }
        @media(max-width:760px){ .se-budget-grid{grid-template-columns:1fr} }
      `}</style>

      {/* ── Page header ── */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start',
        flexWrap:'wrap', gap:12, marginBottom:16 }}>
        <div>
          <p style={{ margin:0, fontSize:11, fontWeight:700, color:SC.teal,
            textTransform:'uppercase', letterSpacing:1.5 }}>Expense Tracking</p>
          <h1 style={{ margin:'2px 0 0', fontSize:26, fontWeight:800, color:SC.tealDeep,
            fontFamily:"'DM Serif Display',serif", letterSpacing:'-.5px' }}>Expenses</h1>
          <p style={{ margin:'1px 0 0', fontSize:12, color:SC.textSoft }}>
            {filtered.length} of {expenses.length} entries
          </p>
        </div>
        <button onClick={() => { setEditItem(null); setShowForm(true) }}
          style={{ padding:'11px 22px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
            color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:13,
            cursor:'pointer', display:'flex', alignItems:'center', gap:8,
            boxShadow:`0 4px 14px ${SC.teal}44`, fontFamily:"'DM Sans',sans-serif",
            whiteSpace:'nowrap', flexShrink:0 }}>
          + Add Expense
        </button>
      </div>

      {/* ── Tabs ── */}
      <div style={{ borderBottom:`1px solid ${SC.border}`, marginBottom:22 }}>
        <div className="se-tabs">
          {TABS.map(t => <button key={t.key} onClick={()=>setTab(t.key)} style={tabBtn(t.key)}>{t.label}</button>)}
        </div>
        <div className="se-tab-sel" style={{ paddingBottom:8 }}>
          <select value={tab} onChange={e=>setTab(e.target.value)}
            style={{ width:'100%', padding:'9px 12px', border:`1.5px solid ${SC.teal}`,
              borderRadius:10, fontSize:13, fontWeight:700, color:SC.tealDeep,
              background:SC.tealPale, outline:'none', fontFamily:"'DM Sans',sans-serif" }}>
            {TABS.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {/* ── Summary stat cards ── */}
      <div className="se-stats">
        {[
          { label:'Filtered Total',    value:fmt(totalFiltered),            icon:'💸', color:SC.rose,    light:'#FFE4E6' },
          { label:'This Month',        value:fmt(thisMonthTotal),           icon:'📅', color:SC.amber,   light:SC.amberL },
          { label:'Categories Used',   value:fmtN(Object.keys(catTotals).length), icon:'🏷️', color:SC.teal, light:SC.tealLight },
          { label:'Budget Alerts',     value:fmtN(overBudget),             icon:'⚠️', color:SC.emerald, light:SC.emeraldL },
        ].map(s => (
          <SoloCard key={s.label} style={{ padding:'16px 18px' }}>
            <div style={{ width:36, height:36, borderRadius:10, background:s.light,
              display:'flex', alignItems:'center', justifyContent:'center', fontSize:17, marginBottom:10 }}>
              {s.icon}
            </div>
            <p style={{ margin:0, fontSize:20, fontWeight:800, color:SC.text, letterSpacing:'-.5px' }}>{s.value}</p>
            <p style={{ margin:'3px 0 0', fontSize:11, color:SC.textSoft, fontWeight:600 }}>{s.label}</p>
          </SoloCard>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: EXPENSE LOG                                                    */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab === 'list' && (
        <div>
          {/* Filters */}
          <div className="se-filters">
            <div className="se-search">
              <span style={{ position:'absolute', left:11, top:'50%', transform:'translateY(-50%)',
                fontSize:14, color:SC.textSoft }}>🔍</span>
              <input value={search} onChange={e=>setSearch(e.target.value)}
                placeholder="Search description or category…"
                style={{ width:'100%', padding:'9px 12px 9px 34px', border:`1.5px solid ${SC.border}`,
                  borderRadius:10, fontSize:13, color:SC.text, outline:'none', boxSizing:'border-box',
                  fontFamily:"'DM Sans',sans-serif", background:SC.white, transition:'border .15s' }}
                onFocus={e=>e.target.style.borderColor=SC.teal}
                onBlur={e=>e.target.style.borderColor=SC.border}
              />
            </div>
            <div className="se-dates">
              {[{k:'today',l:'Today'},{k:'week',l:'This Week'},{k:'month',l:'This Month'},{k:'3m',l:'3 Months'},{k:'all',l:'All'}].map(f=>(
                <button key={f.k} onClick={()=>setDateFilter(f.k)}
                  style={{ padding:'7px 13px', border:`1.5px solid ${dateFilter===f.k?SC.teal:SC.border}`,
                    borderRadius:9, fontSize:12, fontWeight:700, cursor:'pointer', whiteSpace:'nowrap',
                    background:dateFilter===f.k?SC.tealLight:SC.white,
                    color:dateFilter===f.k?SC.tealDeep:SC.textSoft,
                    fontFamily:"'DM Sans',sans-serif", transition:'all .15s' }}>
                  {f.l}
                </button>
              ))}
            </div>
          </div>

          {/* Category pill filters */}
          <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:18 }}>
            <button onClick={()=>setCatFilter('all')}
              style={{ padding:'5px 12px', borderRadius:99, fontSize:11, fontWeight:700, cursor:'pointer',
                border:`1.5px solid ${catFilter==='all'?SC.teal:SC.border}`,
                background:catFilter==='all'?SC.teal:'#fff',
                color:catFilter==='all'?'#fff':SC.textSoft, fontFamily:"'DM Sans',sans-serif" }}>
              All
            </button>
            {CATEGORIES.filter(c=>catTotals[c]).map(c=>(
              <button key={c} onClick={()=>setCatFilter(c)}
                style={{ padding:'5px 12px', borderRadius:99, fontSize:11, fontWeight:700, cursor:'pointer',
                  border:`1.5px solid ${catFilter===c?CAT_META[c].color:SC.border}`,
                  background:catFilter===c?CAT_META[c].color:'#fff',
                  color:catFilter===c?'#fff':SC.textSoft, fontFamily:"'DM Sans',sans-serif" }}>
                {CAT_META[c].icon} {CAT_META[c].label}
              </button>
            ))}
          </div>

          {/* Summary strip */}
          {filtered.length > 0 && (
            <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
              borderRadius:14, padding:'14px 20px', marginBottom:20,
              display:'flex', gap:24, flexWrap:'wrap' }}>
              {[
                ['Total Spend', fmt(totalFiltered), '#fff'],
                ['Entries',     fmtN(filtered.length), SC.tealLight],
                ['Avg/Entry',   fmt(filtered.length?totalFiltered/filtered.length:0), SC.tealLight],
              ].map(([l,v,c])=>(
                <div key={l}>
                  <p style={{ margin:0, fontSize:10, color:'rgba(255,255,255,.55)', fontWeight:700,
                    textTransform:'uppercase', letterSpacing:.8 }}>{l}</p>
                  <p style={{ margin:'2px 0 0', fontSize:16, fontWeight:800, color:c }}>{v}</p>
                </div>
              ))}
            </div>
          )}

          {/* List */}
          {loading ? <SoloLoader /> : filtered.length===0 ? (
            <SoloCard style={{ padding:0 }}>
              <div style={{ textAlign:'center', padding:'60px 20px' }}>
                <p style={{ fontSize:44, marginBottom:10 }}>💸</p>
                <h3 style={{ margin:0, fontSize:17, fontWeight:700, color:SC.text }}>
                  {search||catFilter!=='all'||dateFilter!=='all' ? 'No matching expenses' : 'No expenses yet'}
                </h3>
                <p style={{ margin:'6px 0 20px', fontSize:13, color:SC.textSoft }}>
                  {search||catFilter!=='all' ? 'Try a different filter' : 'Add your first expense to begin tracking'}
                </p>
                {!search && catFilter==='all' && (
                  <button onClick={()=>setShowForm(true)}
                    style={{ padding:'11px 24px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                      color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:13,
                      cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>
                    + Add First Expense
                  </button>
                )}
              </div>
            </SoloCard>
          ) : sortedDates.map(date => {
            const dayExp  = grouped[date]
            const dayTotal = dayExp.reduce((a,e)=>a+fl(e.amount),0)
            return (
              <div key={date} style={{ marginBottom:22 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
                  marginBottom:8, padding:'0 2px', flexWrap:'wrap', gap:4 }}>
                  <p style={{ margin:0, fontSize:11, fontWeight:800, color:SC.tealDark,
                    textTransform:'uppercase', letterSpacing:.8 }}>{fmtDate(date)}</p>
                  <p style={{ margin:0, fontSize:11, color:SC.textSoft }}>
                    Total: <strong style={{ color:SC.text }}>{fmt(dayTotal)}</strong>
                  </p>
                </div>

                <SoloCard style={{ overflow:'hidden', padding:0 }}>
                  {/* Desktop header */}
                  <div className="se-thead" style={{ background:SC.tealPale, borderBottom:`1px solid ${SC.tealLight}` }}>
                    {['','Category','Description','Date','Amount',''].map(h=>(
                      <p key={h} style={{ margin:0, fontSize:10, fontWeight:800, color:SC.tealDark,
                        textTransform:'uppercase', letterSpacing:.6 }}>{h}</p>
                    ))}
                  </div>

                  {dayExp.map((e,i)=>(
                    <div key={e.id}>
                      {/* Desktop row */}
                      <div className="se-trow se-row"
                        onClick={()=>setExpandId(expandId===e.id?null:e.id)}
                        style={{ cursor:'pointer', transition:'background .12s',
                          background:expandId===e.id?SC.tealPale:(i%2===0?SC.white:'#FAFFFE'),
                          borderBottom:i<dayExp.length-1||expandId===e.id?`1px solid ${SC.border}`:'none' }}>
                        <span style={{ fontSize:18 }}>{CAT_META[e.category]?.icon||'📋'}</span>
                        <span style={{ fontSize:11, fontWeight:700, padding:'3px 10px', borderRadius:99,
                          background:CAT_META[e.category]?.color+'18',
                          color:CAT_META[e.category]?.color }}>
                          {CAT_META[e.category]?.label||e.category}
                        </span>
                        <div style={{ minWidth:0 }}>
                          <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text,
                            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e.description}</p>
                          {e.notes&&<p style={{ margin:0, fontSize:11, color:SC.textSoft, fontStyle:'italic',
                            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e.notes}</p>}
                        </div>
                        <p style={{ margin:0, fontSize:12, color:SC.textSoft }}>{e.expense_date}</p>
                        <p style={{ margin:0, fontSize:14, fontWeight:800, color:'#E11D48' }}>{fmt(e.amount)}</p>
                        <p style={{ margin:0, fontSize:11, color:SC.textSoft, textAlign:'right' }}>
                          {expandId===e.id?'▲':'▼'}
                        </p>
                      </div>

                      {/* Mobile card */}
                      <div className="se-mcard"
                        onClick={()=>setExpandId(expandId===e.id?null:e.id)}
                        style={{ padding:'13px 14px', cursor:'pointer', alignItems:'center', gap:12,
                          borderBottom:i<dayExp.length-1?`1px solid ${SC.border}`:'none',
                          background:expandId===e.id?SC.tealPale:SC.white }}>
                        <div style={{ width:40, height:40, borderRadius:10,
                          background:CAT_META[e.category]?.color+'18',
                          display:'flex', alignItems:'center', justifyContent:'center',
                          fontSize:20, flexShrink:0 }}>
                          {CAT_META[e.category]?.icon||'📋'}
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text,
                            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e.description}</p>
                          <p style={{ margin:'2px 0 0', fontSize:11, color:SC.textSoft }}>
                            {CAT_META[e.category]?.label} · {e.expense_date}
                          </p>
                        </div>
                        <div style={{ textAlign:'right', flexShrink:0 }}>
                          <p style={{ margin:0, fontSize:14, fontWeight:800, color:'#E11D48' }}>{fmt(e.amount)}</p>
                          <p style={{ margin:'1px 0 0', fontSize:10, color:SC.textSoft }}>{expandId===e.id?'▲':'▼'}</p>
                        </div>
                      </div>

                      {/* Expanded detail */}
                      {expandId===e.id&&(
                        <div style={{ padding:'14px 16px', background:SC.tealPale,
                          borderBottom:i<dayExp.length-1?`1px solid ${SC.border}`:'none' }}>
                          <div className="se-detail">
                            {[
                              ['Amount',      fmt(e.amount)],
                              ['Category',    `${CAT_META[e.category]?.icon} ${CAT_META[e.category]?.label||e.category}`],
                              ['Date',        e.expense_date],
                            ].map(([lbl,val])=>(
                              <div key={lbl}>
                                <p style={{ margin:0, fontSize:10, color:SC.textSoft, fontWeight:700,
                                  textTransform:'uppercase', letterSpacing:.5 }}>{lbl}</p>
                                <p style={{ margin:'3px 0 0', fontSize:14, fontWeight:700, color:SC.text }}>{val}</p>
                              </div>
                            ))}
                          </div>
                          {e.notes&&(
                            <p style={{ margin:'0 0 12px', fontSize:12, color:SC.textMid, fontStyle:'italic' }}>
                              📝 {e.notes}
                            </p>
                          )}
                          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                            <button onClick={ev=>{ev.stopPropagation();setEditItem(e);setShowForm(true)}}
                              style={{ padding:'8px 16px', background:SC.tealLight, color:SC.tealDeep,
                                border:`1px solid ${SC.tealLight}`, borderRadius:9, fontSize:12, fontWeight:700,
                                cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>✏️ Edit</button>
                            {deleteId===e.id?(
                              <>
                                <button onClick={ev=>{ev.stopPropagation();handleDelete(e.id)}}
                                  style={{ padding:'8px 16px', background:'#E11D48', color:'#fff',
                                    border:'none', borderRadius:9, fontSize:12, fontWeight:700,
                                    cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>Confirm Delete</button>
                                <button onClick={ev=>{ev.stopPropagation();setDeleteId(null)}}
                                  style={{ padding:'8px 14px', background:SC.border, color:SC.textMid,
                                    border:'none', borderRadius:9, fontSize:12, fontWeight:700,
                                    cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>Cancel</button>
                              </>
                            ):(
                              <button onClick={ev=>{ev.stopPropagation();setDeleteId(e.id)}}
                                style={{ padding:'8px 16px', background:'#FFE4E6', color:'#E11D48',
                                  border:'1px solid #FFE4E6', borderRadius:9, fontSize:12, fontWeight:700,
                                  cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>🗑 Delete</button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </SoloCard>
              </div>
            )
          })}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: CATEGORY BREAKDOWN                                             */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='breakdown'&&(
        <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

          {/* Hero total */}
          <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
            borderRadius:16, padding:'18px 24px', display:'flex', alignItems:'center',
            justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
            <div>
              <p style={{ margin:0, fontSize:11, color:'rgba(255,255,255,.6)', fontWeight:700,
                textTransform:'uppercase', letterSpacing:.8 }}>Total Spending (All Time)</p>
              <p style={{ margin:'4px 0 0', fontSize:30, fontWeight:800, color:'#fff',
                letterSpacing:'-.5px' }}>{fmt(grandTotal)}</p>
            </div>
            <div style={{ display:'flex', gap:16, flexWrap:'wrap' }}>
              {pieData.slice(0,3).map(d=>(
                <div key={d.name}>
                  <p style={{ margin:0, fontSize:10, color:'rgba(255,255,255,.55)', fontWeight:700,
                    textTransform:'uppercase' }}>{d.name}</p>
                  <p style={{ margin:'2px 0 0', fontSize:14, fontWeight:800, color:'#fff' }}>{fmt(d.value)}</p>
                </div>
              ))}
            </div>
          </div>

          {grandTotal===0 ? (
            <SoloCard style={{ padding:'48px 20px', textAlign:'center' }}>
              <p style={{ fontSize:40, margin:'0 0 10px' }}>🥧</p>
              <p style={{ margin:0, fontSize:15, fontWeight:700, color:SC.text }}>No spending data yet</p>
              <p style={{ margin:'6px 0 0', fontSize:13, color:SC.textSoft }}>Add expenses to see your category breakdown</p>
            </SoloCard>
          ) : (
            <>
              {/* Pie + legend side by side */}
              <div className="se-chart-grid">
                {/* Pie chart */}
                <SoloCard style={{ padding:'20px 18px' }}>
                  <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
                    Spending by Category
                  </h3>
                  <p style={{ margin:'0 0 16px', fontSize:11, color:SC.textSoft }}>
                    Visual share of each expense category
                  </p>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                        paddingAngle={2} dataKey="value">
                        {pieData.map((d,i)=><Cell key={i} fill={d.fill} />)}
                      </Pie>
                      <RTooltip content={<PieTip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Legend */}
                  <div className="se-pie-legend" style={{ marginTop:12 }}>
                    {pieData.map(d=>(
                      <div key={d.name} style={{ display:'flex', alignItems:'center', gap:7 }}>
                        <div style={{ width:10, height:10, borderRadius:3, background:d.fill, flexShrink:0 }} />
                        <div style={{ minWidth:0 }}>
                          <p style={{ margin:0, fontSize:11, fontWeight:700, color:SC.text,
                            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d.name}</p>
                          <p style={{ margin:0, fontSize:10, color:SC.textSoft }}>{d.pct}%</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </SoloCard>

                {/* Bar chart */}
                <SoloCard style={{ padding:'20px 18px' }}>
                  <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
                    Category Bar Comparison
                  </h3>
                  <p style={{ margin:'0 0 16px', fontSize:11, color:SC.textSoft }}>
                    Ranked spend per category
                  </p>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={pieData} layout="vertical" barSize={14}>
                      <CartesianGrid strokeDasharray="3 3" stroke={SC.border} horizontal={false} />
                      <XAxis type="number" tick={{ fontSize:10, fill:SC.textSoft }}
                        axisLine={false} tickLine={false}
                        tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} />
                      <YAxis type="category" dataKey="name" width={80}
                        tick={{ fontSize:11, fill:SC.textSoft, fontFamily:"'DM Sans',sans-serif" }}
                        axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTip />} />
                      <Bar dataKey="value" name="Amount" radius={[0,4,4,0]}>
                        {pieData.map((d,i)=><Cell key={i} fill={d.fill} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </SoloCard>
              </div>

              {/* 6-month stacked trend */}
              <SoloCard style={{ padding:'20px 18px' }}>
                <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
                  6-Month Spending Trend
                </h3>
                <p style={{ margin:'0 0 16px', fontSize:11, color:SC.textSoft }}>
                  Total monthly expenses over the last 6 months
                </p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={trendData} barSize={22}>
                    <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize:11, fill:SC.textSoft, fontFamily:"'DM Sans',sans-serif" }}
                      axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize:10, fill:SC.textSoft }} axisLine={false} tickLine={false}
                      tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} width={36} />
                    <Tooltip content={<ChartTip />} />
                    <Bar dataKey="total" name="Total Expenses" fill={SC.teal} radius={[5,5,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </SoloCard>

              {/* Ranked list */}
              <SoloCard style={{ padding:'20px 18px' }}>
                <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
                  Category Ranking
                </h3>
                <p style={{ margin:'0 0 18px', fontSize:11, color:SC.textSoft }}>
                  All-time spend ranked from highest to lowest
                </p>
                <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                  {pieData.map((d,i)=>(
                    <div key={d.name}>
                      <div style={{ display:'flex', justifyContent:'space-between',
                        alignItems:'center', marginBottom:5, gap:10 }}>
                        <div style={{ display:'flex', alignItems:'center', gap:10, minWidth:0 }}>
                          <span style={{ width:22, height:22, borderRadius:6, background:d.fill+'22',
                            display:'flex', alignItems:'center', justifyContent:'center',
                            fontSize:11, fontWeight:800, color:d.fill, flexShrink:0 }}>{i+1}</span>
                          <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text,
                            overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d.name}</p>
                        </div>
                        <div style={{ textAlign:'right', flexShrink:0 }}>
                          <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.tealDeep }}>{fmt(d.value)}</p>
                          <p style={{ margin:0, fontSize:10, color:SC.textSoft }}>{d.pct}%</p>
                        </div>
                      </div>
                      <div style={{ height:6, background:SC.border, borderRadius:99, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${d.pct}%`, background:d.fill,
                          borderRadius:99, transition:'width .5s ease' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </SoloCard>
            </>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: BUDGET VS ACTUAL                                               */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='budget'&&(
        <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

          {/* Month summary hero */}
          <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
            borderRadius:16, padding:'18px 24px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start',
              flexWrap:'wrap', gap:12, marginBottom:16 }}>
              <div>
                <p style={{ margin:0, fontSize:11, color:'rgba(255,255,255,.6)', fontWeight:700,
                  textTransform:'uppercase', letterSpacing:.8 }}>
                  {new Date().toLocaleString('en-NP',{month:'long',year:'numeric'})}
                </p>
                <p style={{ margin:'4px 0 0', fontSize:26, fontWeight:800, color:'#fff',
                  letterSpacing:'-.5px' }}>Budget Overview</p>
              </div>
              <button onClick={()=>setShowBudgetForm(true)}
                style={{ padding:'9px 18px', background:'rgba(255,255,255,.15)',
                  border:'1px solid rgba(255,255,255,.25)', borderRadius:10, color:'#fff',
                  fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>
                + Set Budget
              </button>
            </div>
            <div style={{ display:'flex', gap:24, flexWrap:'wrap' }}>
              {[
                ['Total Budget',  fmt(totalBudget),         '#fff'],
                ['Spent',         fmt(thisMonthTotal),      thisMonthTotal>totalBudget&&totalBudget>0?'#FCA5A5':SC.tealLight],
                ['Remaining',     fmt(Math.max(totalBudget-thisMonthTotal,0)), SC.tealLight],
                ['Over Budget',   `${overBudget} categor${overBudget===1?'y':'ies'}`, overBudget>0?'#FCA5A5':SC.tealLight],
              ].map(([l,v,c])=>(
                <div key={l}>
                  <p style={{ margin:0, fontSize:10, color:'rgba(255,255,255,.55)', fontWeight:700,
                    textTransform:'uppercase', letterSpacing:.8 }}>{l}</p>
                  <p style={{ margin:'2px 0 0', fontSize:16, fontWeight:800, color:c }}>{v}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Budget bar chart */}
          {budgetData.length>0&&(
            <SoloCard style={{ padding:'20px 18px' }}>
              <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
                Budget vs Actual — This Month
              </h3>
              <p style={{ margin:'0 0 16px', fontSize:11, color:SC.textSoft }}>
                Compare actual spending against your set budgets
              </p>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={budgetData.filter(d=>d.hasbudget||d.actual>0)} barGap={3} barSize={16}>
                  <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize:11, fill:SC.textSoft, fontFamily:"'DM Sans',sans-serif" }}
                    axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize:10, fill:SC.textSoft }} axisLine={false} tickLine={false}
                    tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} width={36} />
                  <Tooltip content={<ChartTip />} />
                  <Legend wrapperStyle={{ fontSize:11, fontFamily:"'DM Sans',sans-serif" }} />
                  <Bar dataKey="limit"  name="Budget" fill={SC.tealLight} radius={[4,4,0,0]} stroke={SC.teal} strokeWidth={1} />
                  <Bar dataKey="actual" name="Actual"  radius={[4,4,0,0]}>
                    {budgetData.filter(d=>d.hasbudget||d.actual>0).map((d,i)=>(
                      <Cell key={i} fill={d.over?'#E11D48':SC.teal} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </SoloCard>
          )}

          {/* Per-category budget cards */}
          {budgetData.length===0?(
            <SoloCard style={{ padding:'48px 20px', textAlign:'center' }}>
              <p style={{ fontSize:40, margin:'0 0 10px' }}>🎯</p>
              <p style={{ margin:0, fontSize:15, fontWeight:700, color:SC.text }}>No budgets set yet</p>
              <p style={{ margin:'6px 0 18px', fontSize:13, color:SC.textSoft }}>
                Set monthly limits per category to track your spending
              </p>
              <button onClick={()=>setShowBudgetForm(true)}
                style={{ padding:'11px 24px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                  color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:13,
                  cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>
                + Set First Budget
              </button>
            </SoloCard>
          ):(
            <div className="se-budget-grid">
              {budgetData.map(d=>(
                <SoloCard key={d.cat} style={{ padding:'16px 18px',
                  border:`1px solid ${d.over?'#FCA5A5':SC.border}`,
                  background:d.over?'#FFF5F5':SC.white }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:36, height:36, borderRadius:10, background:d.color+'18',
                        display:'flex', alignItems:'center', justifyContent:'center', fontSize:18 }}>
                        {d.icon}
                      </div>
                      <div>
                        <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text }}>{d.label}</p>
                        {d.over&&<p style={{ margin:0, fontSize:10, fontWeight:700, color:'#E11D48' }}>⚠️ Over budget</p>}
                      </div>
                    </div>
                    {d.hasbudget&&(
                      <span style={{ fontSize:12, fontWeight:700, padding:'3px 10px', borderRadius:99,
                        background:d.over?'#FEE2E2':SC.emeraldL,
                        color:d.over?'#E11D48':SC.emerald }}>
                        {d.pct.toFixed(0)}%
                      </span>
                    )}
                  </div>

                  {/* Progress bar */}
                  {d.hasbudget&&(
                    <div style={{ height:8, background:SC.border, borderRadius:99, overflow:'hidden', marginBottom:10 }}>
                      <div style={{ height:'100%', width:`${d.pct}%`,
                        background:d.over?'#E11D48':d.pct>80?SC.amber:d.color,
                        borderRadius:99, transition:'width .5s ease' }} />
                    </div>
                  )}

                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:12 }}>
                    <div>
                      <p style={{ margin:0, fontSize:10, color:SC.textSoft, fontWeight:700, textTransform:'uppercase' }}>Spent</p>
                      <p style={{ margin:'2px 0 0', fontSize:15, fontWeight:800,
                        color:d.over?'#E11D48':SC.text }}>{fmt(d.actual)}</p>
                    </div>
                    {d.hasbudget?(
                      <div style={{ textAlign:'right' }}>
                        <p style={{ margin:0, fontSize:10, color:SC.textSoft, fontWeight:700, textTransform:'uppercase' }}>Budget</p>
                        <p style={{ margin:'2px 0 0', fontSize:15, fontWeight:800, color:SC.textMid }}>{fmt(d.limit)}</p>
                      </div>
                    ):(
                      <button onClick={()=>setShowBudgetForm(true)}
                        style={{ padding:'4px 12px', background:SC.tealLight, color:SC.tealDeep,
                          border:'none', borderRadius:8, fontSize:11, fontWeight:700,
                          cursor:'pointer', fontFamily:"'DM Sans',sans-serif" }}>
                        Set limit
                      </button>
                    )}
                  </div>
                  {d.hasbudget&&!d.over&&(
                    <p style={{ margin:'6px 0 0', fontSize:11, color:SC.emerald, fontWeight:600 }}>
                      {fmt(d.limit-d.actual)} remaining
                    </p>
                  )}
                  {d.over&&(
                    <p style={{ margin:'6px 0 0', fontSize:11, color:'#E11D48', fontWeight:600 }}>
                      {fmt(d.actual-d.limit)} over budget
                    </p>
                  )}
                </SoloCard>
              ))}
            </div>
          )}

          {/* Budget form modal */}
          {showBudgetForm&&(
            <BudgetFormModal
              onClose={()=>setShowBudgetForm(false)}
              onSave={()=>{ setShowBudgetForm(false); load() }}
            />
          )}
        </div>
      )}

      {/* ── Expense form modal ── */}
      {showForm&&(
        <ExpenseFormModal
          editItem={editItem}
          onClose={()=>{ setShowForm(false); setEditItem(null) }}
          onSave={()=>{ setShowForm(false); setEditItem(null); load() }}
        />
      )}
    </>
  )
}

// ─── Expense Form Modal ───────────────────────────────────────────────────────
function ExpenseFormModal({ editItem, onClose, onSave }) {
  const isEdit = !!editItem
  const [form, setForm] = useState({
    category:     editItem?.category     || 'supplies',
    description:  editItem?.description  || '',
    amount:       editItem?.amount       || '',
    expense_date: editItem?.expense_date || today(),
    notes:        editItem?.notes        || '',
  })
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!form.description.trim()) return toast.error('Description is required')
    if (!fl(form.amount)||fl(form.amount)<=0) return toast.error('Enter a valid amount')
    setSaving(true)
    try {
      const payload = { ...form, amount: fl(form.amount) }
      if (isEdit) { await api.put(`/api/expenses/${editItem.id}`, payload); toast.success('Expense updated!') }
      else        { await api.post('/api/expenses', payload);               toast.success('Expense added!') }
      onSave()
    } catch (err) { toast.error(err?.response?.data?.error||'Failed to save') }
    finally { setSaving(false) }
  }

  return (
    <>
      <div onClick={onClose} style={{ position:'fixed', inset:0, background:'rgba(6,78,59,.35)',
        zIndex:200, backdropFilter:'blur(4px)' }} />
      <div style={{ position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)',
        width:'min(500px,94vw)', maxHeight:'92vh', overflowY:'auto',
        background:'#fff', borderRadius:20, zIndex:201,
        boxShadow:'0 24px 64px rgba(6,78,59,.2)', fontFamily:"'DM Sans',sans-serif" }}>

        <div style={{ display:'flex', justifyContent:'center', paddingTop:10 }}>
          <div style={{ width:36, height:4, background:'#E5E7EB', borderRadius:99 }} />
        </div>

        <div style={{ padding:'16px 22px 26px' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
            <h3 style={{ margin:0, fontSize:17, fontWeight:800, color:SC.tealDeep,
              fontFamily:"'DM Serif Display',serif" }}>
              {isEdit?'✏️ Edit Expense':'💸 Add Expense'}
            </h3>
            <button onClick={onClose}
              style={{ width:30, height:30, borderRadius:'50%', border:`1px solid ${SC.border}`,
                background:SC.bg, color:SC.textMid, cursor:'pointer', fontSize:13,
                display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            {/* Category */}
            <div>
              <ELabel>Category *</ELabel>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:6 }}>
                {CATEGORIES.map(c=>(
                  <button key={c} onClick={()=>setForm(p=>({...p,category:c}))}
                    style={{ padding:'8px 4px', border:`1.5px solid ${form.category===c?CAT_META[c].color:SC.border}`,
                      borderRadius:10, cursor:'pointer', display:'flex', flexDirection:'column',
                      alignItems:'center', gap:3, background:form.category===c?CAT_META[c].color+'15':'#fff',
                      fontFamily:"'DM Sans',sans-serif", transition:'all .15s' }}>
                    <span style={{ fontSize:16 }}>{CAT_META[c].icon}</span>
                    <span style={{ fontSize:9, fontWeight:700, color:form.category===c?CAT_META[c].color:SC.textSoft,
                      textAlign:'center', lineHeight:1.2 }}>{CAT_META[c].label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Description */}
            <div>
              <ELabel>Description *</ELabel>
              <EInput value={form.description} placeholder="e.g. Monthly office rent"
                onChange={v=>setForm(p=>({...p,description:v}))} autoFocus />
            </div>

            {/* Amount + Date */}
            <div className="se-form2">
              <div>
                <ELabel>Amount (NPR) *</ELabel>
                <EInput type="number" value={form.amount} placeholder="0"
                  onChange={v=>setForm(p=>({...p,amount:v}))} />
              </div>
              <div>
                <ELabel>Date *</ELabel>
                <EInput type="date" value={form.expense_date} max={today()}
                  onChange={v=>setForm(p=>({...p,expense_date:v}))} />
              </div>
            </div>

            {/* Notes */}
            <div>
              <ELabel>Notes (optional)</ELabel>
              <EInput value={form.notes} placeholder="Any extra details…"
                onChange={v=>setForm(p=>({...p,notes:v}))} />
            </div>

            {/* Amount preview */}
            {fl(form.amount)>0&&(
              <div style={{ background:SC.tealPale, border:`1px solid ${SC.tealLight}`,
                borderRadius:12, padding:'10px 16px', display:'flex',
                justifyContent:'space-between', alignItems:'center' }}>
                <span style={{ fontSize:12, color:SC.tealDeep, fontWeight:600 }}>
                  {CAT_META[form.category].icon} {CAT_META[form.category].label}
                </span>
                <span style={{ fontSize:18, fontWeight:800, color:'#E11D48' }}>{fmt(fl(form.amount))}</span>
              </div>
            )}

            <button onClick={submit} disabled={saving}
              style={{ padding:'13px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:14,
                cursor:saving?'not-allowed':'pointer', opacity:saving?.7:1,
                display:'flex', alignItems:'center', justifyContent:'center', gap:8,
                boxShadow:`0 4px 14px ${SC.teal}44`, fontFamily:"'DM Sans',sans-serif" }}>
              {saving?<Spin/>:(isEdit?'✅ Save Changes':'💸 Add Expense')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Budget Form Modal ────────────────────────────────────────────────────────
function BudgetFormModal({ onClose, onSave }) {
  const [form,   setForm]   = useState({ category:'rent', monthly_limit:'' })
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!fl(form.monthly_limit)||fl(form.monthly_limit)<=0) return toast.error('Enter a valid budget amount')
    setSaving(true)
    try {
      await api.post('/api/budgets',{ category:form.category, monthly_limit:fl(form.monthly_limit) })
      toast.success('Budget saved!')
      onSave()
    } catch (err) { toast.error(err?.response?.data?.error||'Failed to save') }
    finally { setSaving(false) }
  }

  return (
    <>
      <div onClick={onClose} style={{ position:'fixed', inset:0, background:'rgba(6,78,59,.35)',
        zIndex:202, backdropFilter:'blur(4px)' }} />
      <div style={{ position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)',
        width:'min(420px,94vw)', background:'#fff', borderRadius:20, zIndex:203,
        boxShadow:'0 24px 64px rgba(6,78,59,.2)', fontFamily:"'DM Sans',sans-serif",
        padding:'22px 24px' }}>

        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <h3 style={{ margin:0, fontSize:16, fontWeight:800, color:SC.tealDeep,
            fontFamily:"'DM Serif Display',serif" }}>🎯 Set Monthly Budget</h3>
          <button onClick={onClose}
            style={{ width:28, height:28, borderRadius:'50%', border:`1px solid ${SC.border}`,
              background:SC.bg, color:SC.textMid, cursor:'pointer', fontSize:12,
              display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
        </div>

        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <ELabel>Category</ELabel>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:6 }}>
              {CATEGORIES.map(c=>(
                <button key={c} onClick={()=>setForm(p=>({...p,category:c}))}
                  style={{ padding:'8px 4px', border:`1.5px solid ${form.category===c?CAT_META[c].color:SC.border}`,
                    borderRadius:10, cursor:'pointer', display:'flex', flexDirection:'column',
                    alignItems:'center', gap:3, background:form.category===c?CAT_META[c].color+'15':'#fff',
                    fontFamily:"'DM Sans',sans-serif" }}>
                  <span style={{ fontSize:16 }}>{CAT_META[c].icon}</span>
                  <span style={{ fontSize:9, fontWeight:700, color:form.category===c?CAT_META[c].color:SC.textSoft,
                    textAlign:'center' }}>{CAT_META[c].label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <ELabel>Monthly Limit (NPR) *</ELabel>
            <EInput type="number" value={form.monthly_limit} placeholder="e.g. 15000" autoFocus
              onChange={v=>setForm(p=>({...p,monthly_limit:v}))} />
          </div>

          {fl(form.monthly_limit)>0&&(
            <div style={{ background:SC.tealPale, border:`1px solid ${SC.tealLight}`,
              borderRadius:12, padding:'10px 16px', display:'flex',
              justifyContent:'space-between', alignItems:'center' }}>
              <span style={{ fontSize:12, color:SC.tealDeep, fontWeight:600 }}>
                {CAT_META[form.category].icon} {CAT_META[form.category].label} budget
              </span>
              <span style={{ fontSize:16, fontWeight:800, color:SC.tealDeep }}>{fmt(fl(form.monthly_limit))}/mo</span>
            </div>
          )}

          <button onClick={submit} disabled={saving}
            style={{ padding:'12px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
              color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:14,
              cursor:saving?'not-allowed':'pointer', opacity:saving?.7:1,
              display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              boxShadow:`0 4px 14px ${SC.teal}44`, fontFamily:"'DM Sans',sans-serif" }}>
            {saving?<Spin/>:'✅ Save Budget'}
          </button>
        </div>
      </div>
    </>
  )
}

// ─── Tiny helpers ─────────────────────────────────────────────────────────────
const ELabel = ({children}) => (
  <label style={{ display:'block', fontSize:11, fontWeight:700, color:SC.textSoft,
    textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>{children}</label>
)
const EInput = ({value,onChange,type='text',placeholder,autoFocus,max})=>(
  <input type={type} value={value} placeholder={placeholder} autoFocus={autoFocus} max={max}
    onChange={e=>onChange(e.target.value)}
    style={{ width:'100%', padding:'10px 13px', border:`1.5px solid ${SC.border}`,
      borderRadius:10, fontSize:13, color:SC.text, outline:'none', boxSizing:'border-box',
      background:'#fff', fontFamily:"'DM Sans',sans-serif", transition:'border .15s' }}
    onFocus={e=>e.target.style.borderColor=SC.teal}
    onBlur={e=>e.target.style.borderColor=SC.border}
  />
)
const Spin = ()=>(
  <span style={{ width:16, height:16, border:'2px solid rgba(255,255,255,.4)',
    borderTop:'2px solid #fff', borderRadius:'50%',
    animation:'soloSpin .6s linear infinite', display:'inline-block' }} />
)
import { useState, useEffect, useCallback } from 'react'
import VendorLayout, { C, Card, SecTitle, Loader, EmptyState, fmt } from './VendorLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

// ── Category config — matches backend VALID_CATEGORIES exactly ───────────────
const CATS = [
  { key:'food',        icon:'🍱', label:'Food'        },
  { key:'transport',   icon:'🚗', label:'Transport'   },
  { key:'rent',        icon:'🏠', label:'Rent'        },
  { key:'utilities',   icon:'💡', label:'Utilities'   },
  { key:'supplies',    icon:'📦', label:'Supplies'    },
  { key:'marketing',   icon:'📣', label:'Marketing'   },
  { key:'salary',      icon:'👤', label:'Salary'      },
  { key:'maintenance', icon:'🔧', label:'Maintenance' },
  { key:'stock',       icon:'🛒', label:'Stock'       },  // ← inventory restocks
  { key:'other',       icon:'📌', label:'Other'       },
]
const getCat    = key  => CATS.find(c => c.key === key) || CATS[CATS.length - 1]
const getCatIcon = key => getCat(key).icon
const PALETTE   = [C.amber, C.coral, C.orange, C.sky, C.emerald, C.rose, '#8B5CF6', '#EC4899', '#14B8A6', '#64748B']

export default function VendorExpensesPage() {
  return <VendorLayout title="Expenses"><ExpContent /></VendorLayout>
}

// ─────────────────────────────────────────────────────────────────────────────
function ExpContent() {
  const [expenses, setExpenses] = useState([])
  const [summary,  setSummary]  = useState({})
  const [loading,  setLoading]  = useState(true)
  const [filter,   setFilter]   = useState('month')
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)    // expense being edited
  const [deleteId, setDeleteId] = useState(null)    // id pending confirm-delete
  const [sortBy,   setSortBy]   = useState('date')  // 'date' | 'amount' | 'category'

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/api/expenses', { params: { period: filter } })
      setExpenses(r.data.expenses || [])
      setSummary(r.data.summary   || {})
    } catch { toast.error('Failed to load expenses') }
    finally  { setLoading(false) }
  }, [filter])

  useEffect(() => { load() }, [load])

  // ── Client-side sort ───────────────────────────────────────────────────────
  const sorted = [...expenses].sort((a, b) => {
    if (sortBy === 'amount')   return b.amount - a.amount
    if (sortBy === 'category') return a.category.localeCompare(b.category)
    return new Date(b.expense_date) - new Date(a.expense_date)   // default: newest first
  })

  // ── Category breakdown from current period ─────────────────────────────────
  const catTotals = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + (e.amount || 0)
    return acc
  }, {})
  const periodTotal = Object.values(catTotals).reduce((s, v) => s + v, 0)

  // ── Delete handler ─────────────────────────────────────────────────────────
  const handleDelete = async id => {
    try {
      await api.delete(`/api/expenses/${id}`)
      toast.success('Expense deleted')
      setDeleteId(null)
      setExpenses(p => p.filter(e => e.id !== id))
    } catch { toast.error('Failed to delete') }
  }

  return (
    <div className="vl-fade">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',
        marginBottom:20,flexWrap:'wrap',gap:12}}>
        <SecTitle sub="Track all your business costs">Expenses</SecTitle>
        <button className="vl-btn" onClick={() => { setEditItem(null); setShowForm(true) }}
          style={{padding:'11px 22px',background:`linear-gradient(135deg,${C.orange},${C.rose})`,
            color:'#fff',border:'none',borderRadius:12,fontWeight:700,fontSize:13,
            boxShadow:`0 4px 14px ${C.rose}44`,display:'flex',alignItems:'center',gap:7}}>
          + Add Expense
        </button>
      </div>

      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      <div className="vl-3col" style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:14,marginBottom:20}}>
        {[
          {label:'Period Total',  value:fmt(summary.total     || periodTotal), col:C.rose,   icon:'💸'},
          {label:'This Month',    value:fmt(summary.month     || 0),           col:C.orange, icon:'📅'},
          {label:'Daily Average', value:fmt(summary.avg_daily || 0),           col:C.amber,  icon:'📊'},
        ].map(s => (
          <Card key={s.label} style={{padding:'18px 20px',display:'flex',alignItems:'center',gap:14}}>
            <div style={{width:44,height:44,borderRadius:12,background:s.col+'18',
              display:'flex',alignItems:'center',justifyContent:'center',fontSize:20,flexShrink:0}}>
              {s.icon}
            </div>
            <div>
              <p style={{margin:0,fontSize:10,color:C.textSoft,fontWeight:700,
                textTransform:'uppercase',letterSpacing:.5}}>{s.label}</p>
              <p className="vd" style={{margin:'4px 0 0',fontSize:20,fontWeight:700,color:s.col}}>
                {s.value}
              </p>
            </div>
          </Card>
        ))}
      </div>

      {/* ── Category breakdown + Monthly totals ────────────────────────────── */}
      <div className="vl-2col" style={{display:'grid',gridTemplateColumns:'1.1fr 1fr',gap:18,marginBottom:20}}>

        {/* Category breakdown bar chart */}
        <Card style={{padding:'22px 24px'}}>
          <p className="vd" style={{margin:'0 0 16px',fontSize:14,fontWeight:700,color:C.text}}>
            Expenses by Category
          </p>
          {Object.keys(catTotals).length === 0 ? (
            <p style={{color:C.textSoft,fontSize:13,textAlign:'center',padding:'24px 0'}}>
              No expenses in this period
            </p>
          ) : (
            Object.entries(catTotals)
              .sort((a, b) => b[1] - a[1])
              .map(([cat, amt], i) => {
                const pct = periodTotal > 0 ? (amt / periodTotal * 100) : 0
                return (
                  <div key={cat} style={{marginBottom:12}}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:5,alignItems:'center'}}>
                      <span style={{display:'flex',alignItems:'center',gap:7,fontSize:12,
                        color:C.textMid,fontWeight:600}}>
                        <span>{getCatIcon(cat)}</span>
                        <span style={{textTransform:'capitalize'}}>{getCat(cat).label}</span>
                      </span>
                      <span>
                        <span className="vd" style={{fontSize:13,fontWeight:700,color:C.text}}>{fmt(amt)}</span>
                        <span style={{fontSize:10,color:C.textSoft,marginLeft:6}}>{pct.toFixed(0)}%</span>
                      </span>
                    </div>
                    <div style={{height:7,background:C.border,borderRadius:99,overflow:'hidden'}}>
                      <div style={{
                        width:`${pct}%`,height:'100%',borderRadius:99,
                        background:`linear-gradient(90deg,${PALETTE[i%PALETTE.length]}cc,${PALETTE[i%PALETTE.length]}88)`,
                        transition:'width .5s ease',
                      }} />
                    </div>
                  </div>
                )
              })
          )}
        </Card>

        {/* Monthly expense totals — last 6 months */}
        <Card style={{padding:'22px 24px'}}>
          <p className="vd" style={{margin:'0 0 16px',fontSize:14,fontWeight:700,color:C.text}}>
            Monthly Totals
          </p>
          {(summary.by_month || []).length === 0 ? (
            <p style={{color:C.textSoft,fontSize:13,textAlign:'center',padding:'24px 0'}}>No data yet</p>
          ) : (() => {
            const max = Math.max(...(summary.by_month || []).map(m => m.total), 1)
            return (
              <div style={{display:'flex',flexDirection:'column',gap:11}}>
                {(summary.by_month || []).map((m, i) => {
                  const isCurrentMonth = i === (summary.by_month.length - 1)
                  return (
                    <div key={m.month}>
                      <div style={{display:'flex',justifyContent:'space-between',marginBottom:4,alignItems:'center'}}>
                        <span style={{fontSize:12,color: isCurrentMonth ? C.orange : C.textMid,
                          fontWeight: isCurrentMonth ? 700 : 600}}>
                          {m.month}
                          {isCurrentMonth && (
                            <span style={{marginLeft:6,fontSize:9,fontWeight:800,padding:'1px 6px',
                              borderRadius:99,background:C.orangeL,color:C.orange}}>NOW</span>
                          )}
                        </span>
                        <div style={{display:'flex',alignItems:'center',gap:8}}>
                          <span style={{fontSize:10,color:C.textSoft}}>{m.count} entries</span>
                          <span className="vd" style={{fontSize:13,fontWeight:700,
                            color: isCurrentMonth ? C.orange : C.text}}>{fmt(m.total)}</span>
                        </div>
                      </div>
                      <div style={{height:6,background:C.border,borderRadius:99,overflow:'hidden'}}>
                        <div style={{
                          width:`${(m.total / max) * 100}%`,height:'100%',borderRadius:99,
                          background: isCurrentMonth
                            ? `linear-gradient(90deg,${C.orange},${C.rose})`
                            : `linear-gradient(90deg,${C.amber}99,${C.amber}55)`,
                          transition:'width .6s ease',
                        }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </Card>
      </div>

      {/* ── Filters + Sort ─────────────────────────────────────────────────── */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',
        marginBottom:14,flexWrap:'wrap',gap:10}}>
        {/* Period filter */}
        <div style={{display:'flex',gap:7,flexWrap:'wrap'}}>
          {[
            {key:'today', label:'Today'},
            {key:'week',  label:'This Week'},
            {key:'month', label:'This Month'},
            {key:'all',   label:'All Time'},
          ].map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              style={{padding:'8px 16px',border:`1px solid ${filter===f.key?C.orange:C.border}`,
                borderRadius:10,fontSize:12,fontWeight:700,cursor:'pointer',
                background:filter===f.key?C.orangeL:'#fff',
                color:filter===f.key?C.orange:C.textMid,
                transition:'all .15s'}}>
              {f.label}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div style={{display:'flex',alignItems:'center',gap:8}}>
          <span style={{fontSize:11,color:C.textSoft,fontWeight:600}}>Sort:</span>
          {[
            {key:'date',     label:'Date'},
            {key:'amount',   label:'Amount'},
            {key:'category', label:'Category'},
          ].map(s => (
            <button key={s.key} onClick={() => setSortBy(s.key)}
              style={{padding:'6px 12px',border:`1px solid ${sortBy===s.key?C.amber:C.border}`,
                borderRadius:8,fontSize:11,fontWeight:700,cursor:'pointer',
                background:sortBy===s.key?C.amberL:'#fff',
                color:sortBy===s.key?C.amber:C.textMid,
                transition:'all .15s'}}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Expense list ───────────────────────────────────────────────────── */}
      {loading ? <Loader /> : sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon="📋"
            title="No expenses logged"
            sub={filter === 'today' ? "Nothing spent today — looking great!" : "Track your costs to understand your profits"}
            action={
              <button onClick={() => { setEditItem(null); setShowForm(true) }}
                style={{padding:'10px 24px',background:C.orange,color:'#fff',border:'none',
                  borderRadius:12,fontSize:13,fontWeight:700,cursor:'pointer'}}>
                + Add Expense
              </button>
            }
          />
        </Card>
      ) : (
        <Card style={{overflow:'hidden'}}>
          {/* Column header */}
          <div style={{display:'grid',gridTemplateColumns:'40px 1fr 100px 90px 80px',gap:12,
            padding:'10px 20px',background:C.border+'55',
            borderBottom:`1px solid ${C.border}`}}>
            {['','Description','Category','Date','Amount'].map((h,i) => (
              <span key={i} style={{fontSize:10,fontWeight:800,color:C.textSoft,
                textTransform:'uppercase',letterSpacing:.6,textAlign:i>=3?'right':'left'}}>
                {h}
              </span>
            ))}
          </div>

          {sorted.map((e, i) => {
            const cat     = getCat(e.category)
            const colIdx  = CATS.findIndex(c => c.key === e.category)
            const rowBg   = i % 2 === 0 ? '#fff' : '#FFFCF8'
            const isPend  = deleteId === e.id

            return (
              <div key={e.id}
                style={{
                  display:'grid',gridTemplateColumns:'40px 1fr 100px 90px 80px',
                  gap:12,padding:'12px 20px',alignItems:'center',
                  borderBottom: i < sorted.length - 1 ? `1px solid ${C.border}` : 'none',
                  background: isPend ? '#FFF1F5' : rowBg,
                  transition:'background .15s',
                }}
                onMouseEnter={e2 => { if (!isPend) e2.currentTarget.style.background = C.orangeL + '55' }}
                onMouseLeave={e2 => { if (!isPend) e2.currentTarget.style.background = isPend ? '#FFF1F5' : rowBg }}
              >
                {/* Icon */}
                <div style={{width:36,height:36,borderRadius:9,flexShrink:0,
                  background: PALETTE[colIdx >= 0 ? colIdx % PALETTE.length : 9] + '18',
                  display:'flex',alignItems:'center',justifyContent:'center',fontSize:17}}>
                  {cat.icon}
                </div>

                {/* Description + notes */}
                <div style={{minWidth:0}}>
                  <p style={{margin:0,fontSize:13,fontWeight:700,color:C.text,
                    overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                    {e.description}
                  </p>
                  {e.notes && (
                    <p style={{margin:'2px 0 0',fontSize:10,color:C.textSoft,
                      overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                      {e.notes}
                    </p>
                  )}
                </div>

                {/* Category badge */}
                <span style={{fontSize:10,fontWeight:700,padding:'3px 9px',borderRadius:99,
                  background: PALETTE[colIdx >= 0 ? colIdx % PALETTE.length : 9] + '18',
                  color: PALETTE[colIdx >= 0 ? colIdx % PALETTE.length : 9],
                  textTransform:'capitalize',whiteSpace:'nowrap',justifySelf:'start'}}>
                  {cat.label}
                </span>

                {/* Date */}
                <span style={{fontSize:11,color:C.textSoft,fontWeight:600,textAlign:'right'}}>
                  {new Date(e.expense_date + 'T00:00:00').toLocaleDateString('en-NP',
                    {day:'numeric',month:'short'})}
                </span>

                {/* Amount + actions */}
                <div style={{display:'flex',alignItems:'center',justifyContent:'flex-end',gap:6}}>
                  {isPend ? (
                    /* Confirm-delete row */
                    <div style={{display:'flex',gap:5}}>
                      <button onClick={() => handleDelete(e.id)}
                        style={{padding:'4px 10px',background:C.rose,color:'#fff',border:'none',
                          borderRadius:7,fontSize:10,fontWeight:800,cursor:'pointer'}}>
                        Delete
                      </button>
                      <button onClick={() => setDeleteId(null)}
                        style={{padding:'4px 8px',background:C.border,color:C.textMid,border:'none',
                          borderRadius:7,fontSize:10,fontWeight:700,cursor:'pointer'}}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="vd" style={{margin:0,fontSize:14,fontWeight:700,color:C.rose}}>
                        -{fmt(e.amount)}
                      </p>
                      {/* Edit */}
                      <button
                        title="Edit"
                        onClick={() => { setEditItem(e); setShowForm(true) }}
                        style={{width:26,height:26,border:`1px solid ${C.border}`,borderRadius:7,
                          background:'#fff',cursor:'pointer',fontSize:12,display:'flex',
                          alignItems:'center',justifyContent:'center',flexShrink:0,color:C.amber}}>
                        ✏️
                      </button>
                      {/* Delete */}
                      <button
                        title="Delete"
                        onClick={() => setDeleteId(e.id)}
                        style={{width:26,height:26,border:`1px solid ${C.border}`,borderRadius:7,
                          background:'#fff',cursor:'pointer',fontSize:12,display:'flex',
                          alignItems:'center',justifyContent:'center',flexShrink:0,color:C.rose}}>
                        🗑️
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}

          {/* Footer: total for current view */}
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',
            padding:'12px 20px',background:C.border+'33',borderTop:`1px solid ${C.border}`}}>
            <span style={{fontSize:12,color:C.textMid,fontWeight:600}}>
              {sorted.length} expense{sorted.length !== 1 ? 's' : ''} shown
            </span>
            <span className="vd" style={{fontSize:15,fontWeight:800,color:C.rose}}>
              Total: {fmt(sorted.reduce((s, e) => s + (e.amount || 0), 0))}
            </span>
          </div>
        </Card>
      )}

      {/* ── Add / Edit modal ───────────────────────────────────────────────── */}
      {showForm && (
        <ExpFormModal
          editItem={editItem}
          onClose={() => { setShowForm(false); setEditItem(null) }}
          onSave={() => { setShowForm(false); setEditItem(null); load() }}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit modal
// ─────────────────────────────────────────────────────────────────────────────
function ExpFormModal({ editItem, onClose, onSave }) {
  const isEdit = !!editItem

  const [form, setForm] = useState({
    description:  editItem?.description  || '',
    category:     editItem?.category     || 'supplies',
    amount:       editItem?.amount       ? String(editItem.amount) : '',
    expense_date: editItem?.expense_date || new Date().toISOString().split('T')[0],
    notes:        editItem?.notes        || '',
  })
  const [saving, setSaving] = useState(false)

  const set = (key, val) => setForm(p => ({ ...p, [key]: val }))

  const submit = async () => {
    if (!form.description.trim()) return toast.error('Description is required')
    const amount = parseFloat(form.amount)
    if (!amount || amount <= 0)   return toast.error('Enter a valid amount')

    setSaving(true)
    try {
      const payload = { ...form, amount }
      if (isEdit) {
        await api.put(`/api/expenses/${editItem.id}`, payload)
        toast.success('Expense updated!')
      } else {
        await api.post('/api/expenses', payload)
        toast.success('Expense added!')
      }
      onSave()
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div onClick={onClose}
        style={{position:'fixed',inset:0,background:'rgba(0,0,0,.45)',zIndex:200,backdropFilter:'blur(3px)'}} />
      <div style={{
        position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
        width:'min(480px,94vw)',maxHeight:'92vh',overflowY:'auto',
        background:'#fff',borderRadius:20,zIndex:201,
        boxShadow:'0 24px 64px rgba(0,0,0,.18)',
      }}>
        <div style={{padding:'26px 28px'}}>
          {/* Modal header */}
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:22}}>
            <div>
              <h3 className="vd" style={{margin:0,fontSize:18,fontWeight:700,color:C.text}}>
                {isEdit ? 'Edit Expense' : 'Add Expense'}
              </h3>
              {isEdit && (
                <p style={{margin:'3px 0 0',fontSize:11,color:C.textSoft,fontWeight:600}}>
                  Updating: {editItem.description}
                </p>
              )}
            </div>
            <button onClick={onClose}
              style={{width:32,height:32,borderRadius:'50%',border:`1px solid ${C.border}`,
                background:C.bg,color:C.textMid,cursor:'pointer',fontSize:14,
                display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
          </div>

          <div style={{display:'flex',flexDirection:'column',gap:16}}>
            {/* Description */}
            <div>
              <Label>Description *</Label>
              <FInput
                value={form.description}
                onChange={v => set('description', v)}
                placeholder="e.g. Bought packaging materials"
                autoFocus
              />
            </div>

            {/* Category grid — visual picker */}
            <div>
              <Label>Category</Label>
              <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:7}}>
                {CATS.map(c => (
                  <button key={c.key} onClick={() => set('category', c.key)}
                    style={{
                      padding:'8px 4px',border:`1.5px solid ${form.category===c.key ? C.orange : C.border}`,
                      borderRadius:10,cursor:'pointer',display:'flex',flexDirection:'column',
                      alignItems:'center',gap:3,
                      background: form.category === c.key ? C.orangeL : '#fff',
                      transition:'all .12s',
                    }}>
                    <span style={{fontSize:16}}>{c.icon}</span>
                    <span style={{fontSize:9,fontWeight:700,color:form.category===c.key?C.orange:C.textSoft,
                      textAlign:'center',lineHeight:1.2}}>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Amount + Date */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
              <div>
                <Label>Amount (NPR) *</Label>
                <FInput
                  type="number"
                  value={form.amount}
                  onChange={v => set('amount', v)}
                  placeholder="0"
                />
                {form.amount && parseFloat(form.amount) > 0 && (
                  <p style={{margin:'4px 0 0',fontSize:11,color:C.orange,fontWeight:700}}>
                    {fmt(parseFloat(form.amount))}
                  </p>
                )}
              </div>
              <div>
                <Label>Date</Label>
                <FInput type="date" value={form.expense_date} onChange={v => set('expense_date', v)} />
              </div>
            </div>

            {/* Notes */}
            <div>
              <Label>Notes (optional)</Label>
              <FInput value={form.notes} onChange={v => set('notes', v)} placeholder="Any extra details..." />
            </div>

            {/* Submit */}
            <button onClick={submit} disabled={saving} className="vl-btn"
              style={{
                padding:'14px',
                background: saving ? C.border : `linear-gradient(135deg,${C.orange},${C.rose})`,
                color: saving ? C.textMid : '#fff',
                border:'none',borderRadius:12,fontWeight:700,fontSize:14,
                display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                boxShadow: saving ? 'none' : `0 4px 14px ${C.rose}33`,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>
              {saving ? <><Spin /> Saving...</> : isEdit ? '💾 Save Changes' : '💸 Add Expense'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Small reusable components ────────────────────────────────────────────────
const Label = ({ children }) => (
  <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,
    textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>
    {children}
  </label>
)

const FInput = ({ value, onChange, type='text', placeholder, autoFocus }) => (
  <input
    type={type} value={value} placeholder={placeholder} autoFocus={autoFocus}
    onChange={e => onChange(e.target.value)}
    style={{width:'100%',padding:'10px 13px',border:`1.5px solid ${C.border}`,borderRadius:10,
      fontSize:13,color:C.text,outline:'none',fontFamily:"'Nunito',sans-serif",
      background:'#fff',boxSizing:'border-box',transition:'border-color .15s'}}
    onFocus={e  => e.target.style.borderColor = C.orange}
    onBlur={e   => e.target.style.borderColor = C.border}
  />
)

const Spin = () => (
  <span style={{width:16,height:16,border:'2.5px solid rgba(255,255,255,.4)',
    borderTop:'2.5px solid #fff',borderRadius:'50%',
    animation:'vlSpin .65s linear infinite',display:'inline-block'}} />
)
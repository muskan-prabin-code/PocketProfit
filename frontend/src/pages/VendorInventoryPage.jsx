import { useState, useEffect, useCallback } from 'react'
import VendorLayout, { C, Card, SecTitle, Loader, EmptyState, fmt, fmtN } from './VendorLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

// ── Unit options ──────────────────────────────────────────────────────────────
const UNITS = ['pcs','kg','g','litre','ml','box','bag','bundle','dozen','packet','roll','sheet','other']

// ── Stock status: ok=green  low_stock=amber  out_of_stock=red ─────────────────
const STATUS = {
  ok:           { label:'In Stock',     color:C.emerald, bg:C.emeraldL, icon:'✅', border:C.emerald },
  low_stock:    { label:'Low Stock',    color:C.amber,   bg:C.amberL,   icon:'⚠️', border:C.amber   },
  out_of_stock: { label:'Out of Stock', color:C.rose,    bg:C.roseL,    icon:'🔴', border:C.rose    },
}

// ── Expiry status ─────────────────────────────────────────────────────────────
const EXPIRY = {
  expired:       { label:'Expired',    color:C.rose,    icon:'☠️' },
  today:         { label:'Exp. Today', color:C.rose,    icon:'⚠️' },
  urgent:        { label:'Exp. Soon',  color:C.orange,  icon:'🔥' },
  expiring_soon: { label:'Exp. in 7d', color:C.amber,   icon:'⏰' },
  ok:            { label:'Good',       color:C.emerald, icon:'✅' },
}

export default function VendorInventoryPage() {
  return <VendorLayout title="Inventory"><InvContent /></VendorLayout>
}

// ─────────────────────────────────────────────────────────────────────────────
function InvContent() {
  const [items,          setItems]          = useState([])
  const [counts,         setCounts]         = useState({})
  const [loading,        setLoading]        = useState(true)
  const [showForm,       setShowForm]       = useState(false)
  const [editItem,       setEditItem]       = useState(null)
  const [deleteId,       setDeleteId]       = useState(null)
  const [quickRestock,   setQuickRestock]   = useState(null)   // { id, qty } for inline ± widget
  const [filter,         setFilter]         = useState('all')
  const [search,         setSearch]         = useState('')
  const [sortBy,         setSortBy]         = useState('status')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/api/inventory')
      setItems(r.data?.inventory || [])
      setCounts({
        total:        r.data?.total        || 0,
        out_of_stock: r.data?.out_of_stock || 0,
        low_stock:    r.data?.low_stock    || 0,
        in_stock:     r.data?.in_stock     || 0,
      })
    } catch { toast.error('Failed to load inventory') }
    finally  { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  // ── Filter ────────────────────────────────────────────────────────────────
  const filtered = items.filter(item => {
    const matchSearch = !search ||
      item.item_name?.toLowerCase().includes(search.toLowerCase())
    const matchFilter =
      filter === 'all'      ||
      (filter === 'out'      && item.stock_status === 'out_of_stock') ||
      (filter === 'low'      && item.stock_status === 'low_stock')    ||
      (filter === 'ok'       && item.stock_status === 'ok')           ||
      (filter === 'expiring' && item.expiry_status && item.expiry_status !== 'ok')
    return matchSearch && matchFilter
  })

  // ── Sort ──────────────────────────────────────────────────────────────────
  const ORDER = { out_of_stock:0, low_stock:1, ok:2 }
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'name')   return a.item_name.localeCompare(b.item_name)
    if (sortBy === 'value')  return (b.stock_value||0) - (a.stock_value||0)
    if (sortBy === 'expiry') {
      const ad = a.days_until_expiry ?? 9999
      const bd = b.days_until_expiry ?? 9999
      return ad - bd
    }
    return (ORDER[a.stock_status]||2) - (ORDER[b.stock_status]||2) ||
           a.item_name.localeCompare(b.item_name)
  })

  const totalValue = items.reduce((s, i) => s + (i.stock_value || 0), 0)

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async id => {
    try {
      await api.delete(`/api/inventory/${id}`)
      toast.success('Item deleted')
      setDeleteId(null)
      setItems(p => p.filter(i => i.id !== id))
    } catch { toast.error('Failed to delete') }
  }

  // ── Quick inline restock ──────────────────────────────────────────────────
  const handleQuickRestock = async (item, delta) => {
    const newQty = Math.max(0, parseFloat(item.quantity) + delta)
    try {
      const r = await api.put(`/api/inventory/${item.id}`, { quantity: newQty })
      if (r.data?.expense_created) {
        toast.success(`Restocked! Auto-logged expense of ${fmt(r.data.expense_created.amount)}`)
      } else {
        toast.success(`Stock updated → ${fmtN(newQty)} ${item.unit}`)
      }
      setQuickRestock(null)
      load()
    } catch { toast.error('Failed to update stock') }
  }

  return (
    <div className="vl-fade">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',
        marginBottom:20,flexWrap:'wrap',gap:12}}>
        <SecTitle sub="Manage your stock levels">Inventory</SecTitle>
        <button className="vl-btn" onClick={() => { setEditItem(null); setShowForm(true) }}
          style={{padding:'11px 22px',background:`linear-gradient(135deg,${C.sky},#38BDF8)`,
            color:'#fff',border:'none',borderRadius:12,fontWeight:700,fontSize:13,
            boxShadow:`0 4px 14px ${C.sky}44`,display:'flex',alignItems:'center',gap:7}}>
          + Add Item
        </button>
      </div>

      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      <div className="vl-4col" style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:14,marginBottom:20}}>
        {[
          { label:'Total Items',  value:fmtN(counts.total || items.length), icon:'📦', col:C.sky                                   },
          { label:'Out of Stock', value:fmtN(counts.out_of_stock || 0),     icon:'🔴', col:C.rose,    alert:counts.out_of_stock > 0 },
          { label:'Low Stock',    value:fmtN(counts.low_stock    || 0),     icon:'⚠️', col:C.amber,   alert:counts.low_stock > 0    },
          { label:'Stock Value',  value:fmt(totalValue),                     icon:'💰', col:C.emerald                               },
        ].map(s => (
          <Card key={s.label} style={{padding:'16px 18px',
            borderLeft:`3px solid ${s.alert ? s.col : 'transparent'}`}}>
            <div style={{width:36,height:36,borderRadius:10,background:s.col+'18',
              display:'flex',alignItems:'center',justifyContent:'center',fontSize:17,marginBottom:10}}>
              {s.icon}
            </div>
            <p className="vd" style={{margin:0,fontSize:20,fontWeight:700,color:s.col}}>{s.value}</p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid,fontWeight:600}}>{s.label}</p>
          </Card>
        ))}
      </div>

      {/* ── Alert banners ──────────────────────────────────────────────────── */}
      {counts.out_of_stock > 0 && (
        <div style={{background:`linear-gradient(135deg,${C.roseL},#FFF1F5)`,
          border:`1px solid ${C.rose}55`,borderRadius:14,padding:'14px 18px',
          marginBottom:12,display:'flex',alignItems:'center',gap:12}}>
          <span style={{fontSize:22}}>🔴</span>
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:13,fontWeight:700,color:C.rose}}>
              {counts.out_of_stock} item{counts.out_of_stock>1?'s':''} completely out of stock!
            </p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>
              Restock immediately to avoid losing sales
            </p>
          </div>
          <button onClick={() => setFilter('out')}
            style={{padding:'7px 14px',background:C.rose,color:'#fff',border:'none',
              borderRadius:9,fontSize:11,fontWeight:700,cursor:'pointer',flexShrink:0}}>
            View Items
          </button>
        </div>
      )}
      {counts.low_stock > 0 && (
        <div style={{background:`linear-gradient(135deg,${C.amberL},#FEF9C3)`,
          border:`1px solid ${C.amber}55`,borderRadius:14,padding:'14px 18px',
          marginBottom:18,display:'flex',alignItems:'center',gap:12}}>
          <span style={{fontSize:22}}>⚠️</span>
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:13,fontWeight:700,color:C.amberD}}>
              {counts.low_stock} item{counts.low_stock>1?'s':''} running low on stock
            </p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>
              Restock soon to avoid losing sales
            </p>
          </div>
          <button onClick={() => setFilter('low')}
            style={{padding:'7px 14px',background:C.amber,color:'#fff',border:'none',
              borderRadius:9,fontSize:11,fontWeight:700,cursor:'pointer',flexShrink:0}}>
            View Low Stock
          </button>
        </div>
      )}

      {/* ── Search + Filter + Sort ─────────────────────────────────────────── */}
      <div style={{display:'flex',gap:10,marginBottom:12,flexWrap:'wrap',alignItems:'center'}}>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍  Search by item name..."
          style={{flex:1,minWidth:180,padding:'10px 14px',border:`1px solid ${C.border}`,
            borderRadius:10,fontSize:13,color:C.text,background:'#fff',outline:'none',
            fontFamily:"'Nunito',sans-serif"}} />
        <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
          {[
            {key:'all',      label:'All'},
            {key:'out',      label:'🔴 Out of Stock'},
            {key:'low',      label:'⚠️ Low Stock'},
            {key:'ok',       label:'✅ In Stock'},
            {key:'expiring', label:'⏰ Expiring'},
          ].map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              style={{padding:'8px 13px',border:`1px solid ${filter===f.key?C.sky:C.border}`,
                borderRadius:10,fontSize:11,fontWeight:700,cursor:'pointer',
                background:filter===f.key?C.skyL:'#fff',
                color:filter===f.key?C.sky:C.textMid,
                transition:'all .15s',whiteSpace:'nowrap'}}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sort row */}
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:16}}>
        <span style={{fontSize:11,color:C.textSoft,fontWeight:600}}>Sort:</span>
        {[
          {key:'status', label:'Status'},
          {key:'name',   label:'Name'},
          {key:'value',  label:'Value'},
          {key:'expiry', label:'Expiry'},
        ].map(s => (
          <button key={s.key} onClick={() => setSortBy(s.key)}
            style={{padding:'5px 12px',border:`1px solid ${sortBy===s.key?C.amber:C.border}`,
              borderRadius:8,fontSize:11,fontWeight:700,cursor:'pointer',
              background:sortBy===s.key?C.amberL:'#fff',
              color:sortBy===s.key?C.amber:C.textMid,transition:'all .15s'}}>
            {s.label}
          </button>
        ))}
        <span style={{marginLeft:'auto',fontSize:11,color:C.textSoft,fontWeight:600}}>
          {sorted.length} item{sorted.length!==1?'s':''}
        </span>
      </div>

      {/* ── Inventory grid ─────────────────────────────────────────────────── */}
      {loading ? <Loader /> : sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon="📦"
            title={search ? "No items match your search" : "No items found"}
            sub={filter !== 'all'
              ? "Try switching to 'All' to see everything"
              : "Add your first inventory item to start tracking stock"}
            action={!search && filter === 'all' && (
              <button onClick={() => { setEditItem(null); setShowForm(true) }}
                style={{padding:'10px 24px',background:C.sky,color:'#fff',border:'none',
                  borderRadius:12,fontSize:13,fontWeight:700,cursor:'pointer'}}>
                + Add Item
              </button>
            )}
          />
        </Card>
      ) : (
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(268px,1fr))',gap:14}}>
          {sorted.map(item => {
            const st      = STATUS[item.stock_status] || STATUS.ok
            const pct     = item.reorder_level > 0
              ? Math.min((item.quantity / item.reorder_level) * 100, 150) : 100
            const barPct  = Math.min(pct, 100)
            const exp     = item.expiry_status ? EXPIRY[item.expiry_status] : null
            const rec     = item.reorder_recommendation
            const isPend  = deleteId === item.id
            const isQR    = quickRestock?.id === item.id   // quick-restock active?

            return (
              <Card key={item.id} hover style={{
                padding:'18px 20px',
                borderLeft:`3px solid ${st.border}`,
                background: isPend ? '#FFF1F5' : '#fff',
                transition:'background .15s',
              }}>

                {/* ── Card header ─── */}
                <div style={{display:'flex',justifyContent:'space-between',
                  alignItems:'flex-start',marginBottom:10}}>
                  <div style={{flex:1,minWidth:0,marginRight:8}}>
                    <p style={{margin:0,fontSize:14,fontWeight:700,color:C.text,
                      overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                      {item.item_name}
                    </p>
                    <p style={{margin:'3px 0 0',fontSize:10,color:C.textSoft,fontWeight:600}}>
                      {fmtN(item.quantity)} {item.unit} in stock
                    </p>
                  </div>
                  <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:4,flexShrink:0}}>
                    <span style={{fontSize:9,fontWeight:800,padding:'3px 8px',borderRadius:99,
                      background:st.bg,color:st.color,whiteSpace:'nowrap'}}>
                      {st.icon} {st.label}
                    </span>
                    {exp && item.expiry_status !== 'ok' && (
                      <span style={{fontSize:9,fontWeight:800,padding:'3px 8px',borderRadius:99,
                        background:exp.color+'18',color:exp.color,whiteSpace:'nowrap'}}>
                        {exp.icon} {exp.label}
                      </span>
                    )}
                  </div>
                </div>

                {/* ── Stock level bar ─── */}
                <div style={{marginBottom:10}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                    <span style={{fontSize:10,color:C.textMid,fontWeight:600}}>Stock Level</span>
                    <span className="vd" style={{fontSize:11,fontWeight:700,color:st.color}}>
                      {fmtN(item.quantity)} / {fmtN(item.reorder_level)} {item.unit}
                    </span>
                  </div>
                  <div style={{height:6,background:C.border,borderRadius:99,overflow:'hidden'}}>
                    <div style={{
                      width:`${barPct}%`,height:'100%',borderRadius:99,
                      background:
                        item.stock_status === 'out_of_stock' ? C.rose :
                        item.stock_status === 'low_stock'    ? `linear-gradient(90deg,${C.amber},#FCD34D)` :
                                                               `linear-gradient(90deg,${C.emerald},#34D399)`,
                      transition:'width .5s',
                    }} />
                  </div>
                </div>

                {/* ── Price / value grid ─── */}
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7,marginBottom:10}}>
                  {[
                    ['Cost',    fmt(item.cost_price)],
                    ['Sell',    fmt(item.selling_price)],
                    ['Value',   fmt(item.stock_value)],
                    ['Reorder', `${fmtN(item.reorder_level)} ${item.unit}`],
                  ].map(([l, v]) => (
                    <div key={l} style={{background:C.bg,borderRadius:8,padding:'7px 9px'}}>
                      <p style={{margin:0,fontSize:9,color:C.textSoft,textTransform:'uppercase',
                        fontWeight:700,letterSpacing:.4}}>{l}</p>
                      <p style={{margin:'2px 0 0',fontSize:11,fontWeight:700,color:C.text}}>{v}</p>
                    </div>
                  ))}
                </div>

                {/* ── Expiry detail ─── */}
                {item.expiry_date && (
                  <div style={{
                    background: exp && item.expiry_status !== 'ok' ? exp.color+'12' : C.emeraldL,
                    borderRadius:9,padding:'7px 10px',marginBottom:10,
                    border:`1px solid ${exp && item.expiry_status !== 'ok' ? exp.color+'33' : C.emerald+'33'}`,
                    display:'flex',alignItems:'center',gap:7,
                  }}>
                    <span style={{fontSize:13}}>{exp?.icon || '📅'}</span>
                    <div>
                      <p style={{margin:0,fontSize:10,fontWeight:700,
                        color: exp && item.expiry_status !== 'ok' ? exp.color : C.emerald}}>
                        Expiry: {new Date(item.expiry_date + 'T00:00:00')
                          .toLocaleDateString('en-NP',{day:'numeric',month:'short',year:'numeric'})}
                      </p>
                      {item.days_until_expiry !== null && (
                        <p style={{margin:0,fontSize:9,color:C.textSoft,fontWeight:600}}>
                          {item.days_until_expiry < 0
                            ? `${Math.abs(item.days_until_expiry)}d past expiry`
                            : item.days_until_expiry === 0
                              ? 'Expires today!'
                              : `${item.days_until_expiry} day(s) remaining`}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* ── Reorder reminder (velocity-based) ─── */}
                {rec?.suggest && (
                  <div style={{
                    background: rec.urgency === 'high' ? C.roseL : C.amberL,
                    borderRadius:9,padding:'8px 11px',marginBottom:10,
                    border:`1px solid ${rec.urgency==='high'?C.rose:C.amber}33`,
                  }}>
                    <p style={{margin:'0 0 3px',fontSize:10,fontWeight:800,
                      color:rec.urgency==='high'?C.rose:C.amber}}>
                      {rec.urgency==='high'?'🚨':'💡'} Reorder Reminder
                    </p>
                    <p style={{margin:0,fontSize:10,color:C.textMid,lineHeight:1.5}}>
                      {rec.reason}
                    </p>
                  </div>
                )}
                {rec && !rec.suggest && rec.reason && (
                  <div style={{background:C.skyL,borderRadius:9,padding:'7px 10px',
                    marginBottom:10,border:`1px solid ${C.sky}33`}}>
                    <p style={{margin:0,fontSize:10,color:C.sky,fontWeight:700}}>
                      💡 {rec.reason}
                    </p>
                  </div>
                )}

                {/* ── Action buttons (normal state) ─── */}
                {isPend ? (
                  /* Confirm delete */
                  <div style={{display:'flex',gap:8}}>
                    <button onClick={() => handleDelete(item.id)}
                      style={{flex:1,padding:'8px',background:C.rose,color:'#fff',border:'none',
                        borderRadius:9,fontSize:11,fontWeight:800,cursor:'pointer'}}>
                      Confirm Delete
                    </button>
                    <button onClick={() => setDeleteId(null)}
                      style={{flex:1,padding:'8px',background:C.border,color:C.textMid,border:'none',
                        borderRadius:9,fontSize:11,fontWeight:700,cursor:'pointer'}}>
                      Cancel
                    </button>
                  </div>
                ) : isQR ? (
                  /* ── Quick inline restock widget ─────────────────────────────
                     Appears on the card itself — no modal needed.
                     Shows preset +5/+10/+20 tap buttons + a custom qty input.
                     A negative delta reduces stock (for spoilage / corrections).
                  ──────────────────────────────────────────────────────────── */
                  <QuickRestockWidget
                    item={item}
                    onConfirm={delta => handleQuickRestock(item, delta)}
                    onCancel={() => setQuickRestock(null)}
                  />
                ) : (
                  /* Normal action row */
                  <div style={{display:'grid',gridTemplateColumns:'auto 1fr auto',gap:7}}>
                    {/* Quick restock ± */}
                    <button
                      onClick={() => setQuickRestock({ id: item.id })}
                      title="Quick restock / adjust stock"
                      style={{
                        padding:'8px 12px',background:C.amberL,border:`1px solid ${C.amber}55`,
                        borderRadius:9,fontSize:11,fontWeight:800,cursor:'pointer',
                        color:C.amber,whiteSpace:'nowrap',display:'flex',alignItems:'center',gap:5,
                        transition:'all .15s',
                      }}
                      onMouseEnter={e=>{e.currentTarget.style.background=C.amber;e.currentTarget.style.color='#fff'}}
                      onMouseLeave={e=>{e.currentTarget.style.background=C.amberL;e.currentTarget.style.color=C.amber}}>
                      ± Stock
                    </button>

                    {/* Full edit */}
                    <button
                      onClick={() => { setEditItem(item); setShowForm(false) }}
                      style={{padding:'8px',border:`1px solid ${C.border}`,borderRadius:9,
                        background:'#fff',color:C.textMid,fontSize:11,fontWeight:700,cursor:'pointer',
                        transition:'all .15s'}}
                      onMouseEnter={e=>{e.currentTarget.style.borderColor=C.sky;e.currentTarget.style.color=C.sky}}
                      onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.textMid}}>
                      ✏️ Edit
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => setDeleteId(item.id)}
                      title="Delete item"
                      style={{width:34,border:`1px solid ${C.border}`,borderRadius:9,
                        background:'#fff',color:C.rose,fontSize:14,cursor:'pointer',
                        display:'flex',alignItems:'center',justifyContent:'center',
                        transition:'all .15s'}}
                      onMouseEnter={e=>{e.currentTarget.style.borderColor=C.rose;e.currentTarget.style.background=C.roseL}}
                      onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.background='#fff'}}>
                      🗑️
                    </button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {showForm && (
        <InvFormModal
          onClose={() => setShowForm(false)}
          onSave={() => { setShowForm(false); load() }}
        />
      )}
      {editItem && (
        <InvFormModal
          item={editItem}
          onClose={() => setEditItem(null)}
          onSave={() => { setEditItem(null); load() }}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Quick Inline Restock Widget
// Rendered directly on the card — no modal, no navigation.
// Preset taps: +5 +10 +20 | custom qty input | negative for spoilage/reduction.
// ─────────────────────────────────────────────────────────────────────────────
function QuickRestockWidget({ item, onConfirm, onCancel }) {
  const [customQty, setCustomQty] = useState('')
  const [isReduce,  setIsReduce]  = useState(false)   // toggle add vs reduce mode

  const delta = customQty ? parseFloat(customQty) * (isReduce ? -1 : 1) : 0
  const newQty = Math.max(0, parseFloat(item.quantity) + delta)

  return (
    <div style={{
      background: C.amberL, borderRadius:12, padding:'12px',
      border:`1.5px solid ${C.amber}55`, animation:'vlFade .2s ease both',
    }}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
        <p style={{margin:0,fontSize:11,fontWeight:800,color:C.amberD}}>
          ± Quick Stock Update
        </p>
        <button onClick={onCancel}
          style={{background:'none',border:'none',cursor:'pointer',
            color:C.textSoft,fontSize:14,lineHeight:1}}>✕</button>
      </div>

      {/* Add / Reduce toggle */}
      <div style={{display:'flex',gap:5,marginBottom:10}}>
        {[{v:false,l:'+ Add Stock'},{v:true,l:'− Reduce'}].map(m => (
          <button key={String(m.v)} onClick={() => setIsReduce(m.v)}
            style={{flex:1,padding:'6px',border:`1px solid ${isReduce===m.v?(m.v?C.rose:C.emerald):C.border}`,
              borderRadius:8,fontSize:10,fontWeight:800,cursor:'pointer',
              background:isReduce===m.v?(m.v?C.roseL:C.emeraldL):'#fff',
              color:isReduce===m.v?(m.v?C.rose:C.emerald):C.textMid,
              transition:'all .12s'}}>
            {m.l}
          </button>
        ))}
      </div>

      {/* Preset quick-tap amounts */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:5,marginBottom:8}}>
        {[5, 10, 20].map(n => (
          <button key={n} onClick={() => onConfirm(isReduce ? -n : n)}
            style={{padding:'7px',border:`1px solid ${isReduce?C.rose+'55':C.emerald+'55'}`,
              borderRadius:8,fontSize:11,fontWeight:800,cursor:'pointer',
              background: isReduce ? C.roseL : C.emeraldL,
              color: isReduce ? C.rose : C.emerald,
              transition:'all .12s'}}
            onMouseEnter={e => e.currentTarget.style.opacity = '.75'}
            onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
            {isReduce?'−':'+' }{n} {item.unit}
          </button>
        ))}
      </div>

      {/* Custom qty + confirm */}
      <div style={{display:'flex',gap:7}}>
        <input
          type="number" min="0" step="0.1"
          value={customQty}
          onChange={e => setCustomQty(e.target.value)}
          placeholder={`Custom ${item.unit}`}
          style={{flex:1,padding:'8px 10px',border:`1.5px solid ${C.border}`,
            borderRadius:9,fontSize:12,color:C.text,outline:'none',
            fontFamily:"'Nunito',sans-serif",background:'#fff'}}
          onFocus={e => e.target.style.borderColor = C.amber}
          onBlur={e  => e.target.style.borderColor = C.border}
        />
        <button
          onClick={() => { if (delta !== 0) onConfirm(delta) }}
          disabled={!customQty || parseFloat(customQty) <= 0}
          style={{
            padding:'8px 14px',borderRadius:9,border:'none',cursor:'pointer',fontWeight:800,
            fontSize:11,background:!customQty?C.border:`linear-gradient(135deg,${C.amber},#FCD34D)`,
            color:!customQty?C.textSoft:'#fff',transition:'all .15s',
          }}>
          Save
        </button>
      </div>

      {/* Preview new qty */}
      {customQty && parseFloat(customQty) > 0 && (
        <p style={{margin:'8px 0 0',fontSize:10,color:C.amberD,fontWeight:700,textAlign:'center'}}>
          {fmtN(item.quantity)} {item.unit} → {fmtN(newQty)} {item.unit}
        </p>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit full modal
// ─────────────────────────────────────────────────────────────────────────────
function InvFormModal({ item, onClose, onSave }) {
  const isEdit = !!item

  const [form, setForm] = useState({
    item_name:     item?.item_name     || '',
    quantity:      item?.quantity      != null ? String(item.quantity)      : '',
    unit:          item?.unit          || 'pcs',
    reorder_level: item?.reorder_level != null ? String(item.reorder_level) : '5',
    cost_price:    item?.cost_price    != null ? String(item.cost_price)    : '',
    selling_price: item?.selling_price != null ? String(item.selling_price) : '',
    expiry_date:   item?.expiry_date   || '',
  })
  const [saving, setSaving] = useState(false)

  const set = (key, val) => setForm(p => ({ ...p, [key]: val }))

  // Live previews
  const liveValue = form.quantity && form.cost_price
    ? parseFloat(form.quantity) * parseFloat(form.cost_price) : null
  const margin = form.cost_price && form.selling_price
    ? (((parseFloat(form.selling_price) - parseFloat(form.cost_price))
        / parseFloat(form.selling_price)) * 100) : null

  const submit = async () => {
    if (!form.item_name.trim())                           return toast.error('Item name is required')
    if (!form.quantity || parseFloat(form.quantity) < 0) return toast.error('Quantity is required')
    if (!form.cost_price    || parseFloat(form.cost_price)    <= 0) return toast.error('Cost price is required')
    if (!form.selling_price || parseFloat(form.selling_price) <= 0) return toast.error('Selling price is required')

    setSaving(true)
    try {
      const payload = {
        item_name:     form.item_name.trim(),
        quantity:      parseFloat(form.quantity),
        unit:          form.unit,
        reorder_level: parseFloat(form.reorder_level || 5),
        cost_price:    parseFloat(form.cost_price),
        selling_price: parseFloat(form.selling_price),
        expiry_date:   form.expiry_date || null,
      }
      if (isEdit) {
        const r = await api.put(`/api/inventory/${item.id}`, payload)
        if (r.data?.expense_created) {
          toast.success(`Updated! Auto-logged expense of ${fmt(r.data.expense_created.amount)}`)
        } else {
          toast.success('Item updated!')
        }
      } else {
        const r = await api.post('/api/inventory', payload)
        if (r.data?.expense_created) {
          toast.success(`Added! Auto-logged stock expense of ${fmt(r.data.expense_created.amount)}`)
        } else {
          toast.success('Item added!')
        }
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
        width:'min(500px,95vw)',maxHeight:'92vh',overflowY:'auto',
        background:'#fff',borderRadius:20,zIndex:201,
        boxShadow:'0 24px 64px rgba(0,0,0,.18)',
      }}>
        <div style={{padding:'26px 28px'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:22}}>
            <div>
              <h3 className="vd" style={{margin:0,fontSize:18,fontWeight:700,color:C.text}}>
                {isEdit ? 'Edit Item Details' : 'Add Inventory Item'}
              </h3>
              {isEdit && (
                <p style={{margin:'3px 0 0',fontSize:11,color:C.textSoft,fontWeight:600}}>
                  {item.item_name}
                </p>
              )}
            </div>
            <button onClick={onClose}
              style={{width:32,height:32,borderRadius:'50%',border:`1px solid ${C.border}`,
                background:C.bg,color:C.textMid,cursor:'pointer',fontSize:14,
                display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
          </div>

          <div style={{display:'flex',flexDirection:'column',gap:16}}>
            {/* Item name */}
            <div>
              <FLabel>Item Name *</FLabel>
              <FInput value={form.item_name} onChange={v => set('item_name', v)}
                placeholder="e.g. Red Tomatoes" autoFocus />
            </div>

            {/* Quantity + Unit */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
              <div>
                <FLabel>Quantity *</FLabel>
                <FInput type="number" value={form.quantity}
                  onChange={v => set('quantity', v)} placeholder="0" />
                {isEdit && item.quantity != null && (
                  <p style={{margin:'4px 0 0',fontSize:10,color:C.textSoft,fontWeight:600}}>
                    Current: {fmtN(item.quantity)} {item.unit}
                  </p>
                )}
              </div>
              <div>
                <FLabel>Unit *</FLabel>
                <select value={form.unit} onChange={e => set('unit', e.target.value)}
                  style={{width:'100%',padding:'10px 12px',border:`1.5px solid ${C.border}`,
                    borderRadius:10,fontSize:13,color:C.text,background:'#fff',outline:'none',
                    fontFamily:"'Nunito',sans-serif",cursor:'pointer',boxSizing:'border-box'}}>
                  {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>

            {/* Cost + Selling price */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
              <div>
                <FLabel>Cost Price (NPR) *</FLabel>
                <FInput type="number" value={form.cost_price}
                  onChange={v => set('cost_price', v)} placeholder="0" />
              </div>
              <div>
                <FLabel>Selling Price (NPR) *</FLabel>
                <FInput type="number" value={form.selling_price}
                  onChange={v => set('selling_price', v)} placeholder="0" />
              </div>
            </div>

            {/* Live preview */}
            {(liveValue !== null || margin !== null) && (
              <div style={{display:'flex',gap:10}}>
                {liveValue !== null && !isNaN(liveValue) && (
                  <div style={{flex:1,background:C.skyL,borderRadius:9,padding:'8px 12px',
                    border:`1px solid ${C.sky}33`}}>
                    <p style={{margin:0,fontSize:9,color:C.sky,fontWeight:700,textTransform:'uppercase'}}>
                      Stock Value
                    </p>
                    <p className="vd" style={{margin:'2px 0 0',fontSize:14,fontWeight:700,color:C.sky}}>
                      {fmt(liveValue)}
                    </p>
                  </div>
                )}
                {margin !== null && !isNaN(margin) && isFinite(margin) && (
                  <div style={{flex:1,background:margin>=0?C.emeraldL:C.roseL,borderRadius:9,
                    padding:'8px 12px',border:`1px solid ${margin>=0?C.emerald:C.rose}33`}}>
                    <p style={{margin:0,fontSize:9,fontWeight:700,textTransform:'uppercase',
                      color:margin>=0?C.emerald:C.rose}}>Margin</p>
                    <p className="vd" style={{margin:'2px 0 0',fontSize:14,fontWeight:700,
                      color:margin>=0?C.emerald:C.rose}}>
                      {margin.toFixed(1)}%
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Reorder level + Expiry date */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
              <div>
                <FLabel>Reorder Level</FLabel>
                <FInput type="number" value={form.reorder_level}
                  onChange={v => set('reorder_level', v)} placeholder="5" />
                <p style={{margin:'4px 0 0',fontSize:10,color:C.textSoft,fontWeight:600}}>
                  Alert fires when stock ≤ this value
                </p>
              </div>
              <div>
                <FLabel>Expiry Date (optional)</FLabel>
                <FInput type="date" value={form.expiry_date}
                  onChange={v => set('expiry_date', v)} />
                <p style={{margin:'4px 0 0',fontSize:10,color:C.textSoft,fontWeight:600}}>
                  Alert fires 3 days before expiry
                </p>
              </div>
            </div>

            {/* Auto-expense note */}
            <div style={{background:C.amberL,borderRadius:10,padding:'10px 14px',
              border:`1px solid ${C.amber}33`,display:'flex',alignItems:'flex-start',gap:8}}>
              <span style={{fontSize:14,marginTop:1}}>💸</span>
              <p style={{margin:0,fontSize:11,color:C.amberD,lineHeight:1.6}}>
                <strong>Auto expense:</strong>{' '}
                {isEdit
                  ? 'Increasing quantity will auto-log the restock as a stock expense.'
                  : 'Adding this item will auto-log the stock purchase as a "stock" expense.'}
              </p>
            </div>

            {/* Submit */}
            <button onClick={submit} disabled={saving} className="vl-btn"
              style={{
                padding:'14px',
                background: saving ? C.border : `linear-gradient(135deg,${C.sky},#38BDF8)`,
                color: saving ? C.textMid : '#fff',
                border:'none',borderRadius:12,fontWeight:700,fontSize:14,
                display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                boxShadow: saving ? 'none' : `0 4px 14px ${C.sky}33`,
                cursor: saving ? 'not-allowed' : 'pointer',
              }}>
              {saving ? <><Spin /> Saving...</> : isEdit ? '💾 Save Changes' : '📦 Add Item'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Shared small components ──────────────────────────────────────────────────
const FLabel = ({ children }) => (
  <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,
    textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>
    {children}
  </label>
)

const FInput = ({ value, onChange, type='text', placeholder, autoFocus }) => (
  <input
    type={type} value={value} placeholder={placeholder} autoFocus={autoFocus}
    onChange={e => onChange(e.target.value)}
    style={{width:'100%',padding:'10px 12px',border:`1.5px solid ${C.border}`,borderRadius:10,
      fontSize:13,color:C.text,outline:'none',fontFamily:"'Nunito',sans-serif",
      background:'#fff',boxSizing:'border-box',transition:'border-color .15s'}}
    onFocus={e => e.target.style.borderColor = C.sky}
    onBlur={e  => e.target.style.borderColor = C.border}
  />
)

const Spin = () => (
  <span style={{width:16,height:16,border:'2.5px solid rgba(255,255,255,.4)',
    borderTop:'2.5px solid #fff',borderRadius:'50%',
    animation:'vlSpin .65s linear infinite',display:'inline-block'}} />
)
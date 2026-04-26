import { useState, useEffect, useCallback, useRef } from 'react'
import VendorLayout, { C, Card, SecTitle, Loader, EmptyState, fmt, fmtN } from './VendorLayout'
import api from '../services/api'
import toast from 'react-hot-toast'
import { queueSale, processQueue, getQueueCount } from '../services/offlineQueue'

const UNITS = ['pcs','kg','g','litre','ml','dozen','packet','box','bag','bottle','bunch']

export default function VendorSalesPage() {
  return <VendorLayout title="Sales"><SalesContent /></VendorLayout>
}

// ─── Main content ─────────────────────────────────────────────────────────────
function SalesContent() {
  const [sales,     setSales]     = useState([])
  const [inventory, setInventory] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showForm,  setShowForm]  = useState(false)
  const [editItem,  setEditItem]  = useState(null)
  const [filter,    setFilter]    = useState('today')
  const [summary,   setSummary]   = useState({})
  const [expandId,  setExpandId]  = useState(null)
  const [deleteId,  setDeleteId]  = useState(null)

  /* ── Offline state ────────────────────────────────────────────────────────── */
  const [isOnline,    setIsOnline]    = useState(navigator.onLine)
  const [queuedCount, setQueuedCount] = useState(0)

  // Refresh badge count
  const refreshBadge = useCallback(async () => {
    setQueuedCount(await getQueueCount())
  }, [])

  // Listen for online/offline events
  useEffect(() => {
    const goOnline = async () => {
      setIsOnline(true)
      const { synced } = await processQueue(api)
      if (synced > 0) {
        toast.success(`✅ ${synced} offline sale${synced > 1 ? 's' : ''} synced!`)
        load()
      }
      refreshBadge()
    }
    const goOffline = () => {
      setIsOnline(false)
      toast('📴 You are offline. Sales will be saved locally.', { icon: '📴', duration: 4000 })
    }
    window.addEventListener('online',  goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online',  goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [refreshBadge])

  // Sync queue on mount (catches any sales from a previous offline session)
  useEffect(() => {
    processQueue(api).then(({ synced }) => {
      if (synced > 0) {
        toast.success(`✅ ${synced} offline sale${synced > 1 ? 's' : ''} synced!`)
        load()
      }
      refreshBadge()
    })
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [sRes, iRes] = await Promise.all([
        api.get('/api/sales', { params: { period: filter } }),
        api.get('/api/inventory'),
      ])
      setSales(sRes.data.sales || [])
      // Backend returns:
      // summary.total_revenue, summary.total_profit, summary.total_cost, and root "total" count
      const totalRevenue = sRes.data.summary?.total_revenue ?? 0
      const totalProfit  = sRes.data.summary?.total_profit  ?? 0
      const totalCount   = sRes.data.total ?? 0
      const avgMargin    = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0
      setSummary({
        revenue: totalRevenue,
        profit: totalProfit,
        count: totalCount,
        avg_margin: avgMargin,
      })
      setInventory(iRes.data.inventory || [])
    } catch { toast.error('Failed to load sales') }
    finally { setLoading(false) }
  }, [filter])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 60 s (FYP requirement)
  useEffect(() => {
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [load])

  const handleDelete = async id => {
    try {
      await api.delete(`/api/sales/${id}`)
      toast.success('Sale deleted — inventory restored')
      setSales(p => p.filter(s => s.id !== id))
      setExpandId(null); setDeleteId(null)
    } catch { toast.error('Failed to delete') }
  }

  const openEdit = (e, sale) => {
    e.stopPropagation()
    setEditItem(sale)
    setShowForm(true)
  }

  return (
    <div className="vl-fade">

      {/* ── Offline banner ── */}
      {!isOnline && (
        <div style={{ marginBottom:16, padding:'12px 16px', borderRadius:12,
          background:'#FFFBEB', border:'1.5px solid #F59E0B',
          display:'flex', alignItems:'center', gap:10 }}>
          <span style={{ fontSize:20 }}>📴</span>
          <div style={{ flex:1 }}>
            <p style={{ margin:0, fontSize:13, fontWeight:700, color:'#92400E' }}>
              You are offline — Sale Entry still works!
            </p>
            <p style={{ margin:'2px 0 0', fontSize:11, color:'#B45309' }}>
              Sales are saved locally and will sync automatically when you reconnect.
            </p>
          </div>
          {queuedCount > 0 && (
            <span style={{ background:'#D97706', color:'#fff', borderRadius:99,
              fontSize:12, fontWeight:800, padding:'3px 10px', flexShrink:0 }}>
              {queuedCount} pending
            </span>
          )}
        </div>
      )}

      {/* ── Pending sync badge (online but queue not empty yet) ── */}
      {isOnline && queuedCount > 0 && (
        <div style={{ marginBottom:16, padding:'10px 16px', borderRadius:12,
          background:'#ECFDF5', border:'1px solid #10B981',
          display:'flex', alignItems:'center', gap:10, fontSize:12 }}>
          <span style={{ fontSize:18 }}>🔄</span>
          <span style={{ color:'#065F46', fontWeight:600 }}>
            Syncing {queuedCount} offline sale{queuedCount > 1 ? 's' : ''}…
          </span>
        </div>
      )}

      {/* ── Header ── */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start',
        marginBottom:20, flexWrap:'wrap', gap:12 }}>
        <SecTitle sub="Record and track your daily sales">Sales</SecTitle>
        <button className="vl-btn" onClick={() => { setEditItem(null); setShowForm(true) }}
          style={{ padding:'11px 22px', background:`linear-gradient(135deg,${C.amber},${C.coral})`,
            color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:13,
            boxShadow:`0 4px 14px ${C.amber}55`, display:'flex', alignItems:'center', gap:7 }}>
          + Record Sale
        </button>
      </div>

      {/* ── Summary cards ── */}
      <div className="vl-4col" style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:22 }}>
        {[
          { label:'Revenue',      value:fmt(summary.revenue),                           icon:'💰', col:C.amber   },
          { label:'Profit',       value:fmt(summary.profit),                            icon:'📈', col:C.emerald },
          { label:'Transactions', value:fmtN(summary.count),                            icon:'🧾', col:C.sky     },
          { label:'Avg Margin',   value:`${Math.round(summary.avg_margin||0)}%`,        icon:'%',  col:C.coral   },
        ].map(s => (
          <Card key={s.label} style={{ padding:'16px 18px' }}>
            <div style={{ width:36, height:36, borderRadius:10, background:s.col+'18',
              display:'flex', alignItems:'center', justifyContent:'center', fontSize:17, marginBottom:10 }}>
              {s.icon}
            </div>
            <p className="vd" style={{ margin:0, fontSize:20, fontWeight:700, color:C.text }}>{s.value}</p>
            <p style={{ margin:'2px 0 0', fontSize:11, color:C.textMid, fontWeight:600 }}>{s.label}</p>
          </Card>
        ))}
      </div>

      {/* ── Period filter ── */}
      <div style={{ display:'flex', gap:8, marginBottom:18, flexWrap:'wrap' }}>
        {['today','week','month','all'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ padding:'8px 18px', border:`1px solid ${filter===f?C.amber:C.border}`,
              borderRadius:10, fontSize:12, fontWeight:700, cursor:'pointer',
              background:filter===f?C.amberL:'#fff', color:filter===f?C.amber:C.textMid,
              textTransform:'capitalize', transition:'all .15s' }}>
            {f==='all' ? 'All Time' : f.charAt(0).toUpperCase()+f.slice(1)}
          </button>
        ))}
      </div>

      {/* ── Sales list ── */}
      {loading ? <Loader /> : sales.length === 0 ? (
        <Card>
          <EmptyState icon="🛍️" title="No sales yet"
            sub="Tap the button above to record your first sale"
            action={
              <button onClick={() => setShowForm(true)}
                style={{ padding:'10px 24px', background:C.amber, color:'#fff', border:'none',
                  borderRadius:12, fontSize:13, fontWeight:700, cursor:'pointer' }}>
                + Record Sale
              </button>
            } />
        </Card>
      ) : (
        <Card style={{ overflow:'hidden' }}>

          {/* Desktop table header */}
          <div className="vl-hide-m" style={{ display:'grid',
            gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 1fr 88px',
            padding:'11px 20px', background:C.bg, borderBottom:`1px solid ${C.border}` }}>
            {['Product','Qty','Cost/u','Sell/u','Revenue','Profit',''].map(h => (
              <p key={h} style={{ margin:0, fontSize:10, fontWeight:800, color:C.textSoft,
                textTransform:'uppercase', letterSpacing:.6 }}>{h}</p>
            ))}
          </div>

          {sales.map((s, i) => (
            <div key={s.id}>

              {/* Desktop row */}
              <div className="vl-hide-m"
                onClick={() => setExpandId(expandId === s.id ? null : s.id)}
                style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 1fr 88px',
                  padding:'13px 20px', borderBottom: expandId===s.id
                    ? `1px solid ${C.border}` : i<sales.length-1 ? `1px solid ${C.border}` : 'none',
                  alignItems:'center', cursor:'pointer', transition:'background .1s',
                  background: expandId===s.id ? C.amberL : i%2===0 ? '#fff' : '#FFFCF8' }}
                onMouseEnter={e => { if(expandId!==s.id) e.currentTarget.style.background=C.amberL+'88' }}
                onMouseLeave={e => { if(expandId!==s.id) e.currentTarget.style.background=i%2===0?'#fff':'#FFFCF8' }}>

                <div style={{ minWidth:0 }}>
                  <p style={{ margin:0, fontSize:13, fontWeight:700, color:C.text,
                    overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.product_name}</p>
                  <p style={{ margin:0, fontSize:10, color:C.textSoft }}>
                    {s.transaction_date} {s.notes ? `· ${s.notes}` : ''}
                    {s.photo_url && <span style={{ marginLeft:6, fontSize:10 }}>📷</span>}
                  </p>
                </div>
                <p style={{ margin:0, fontSize:13, color:C.textMid, fontWeight:600 }}>{s.quantity} {s.unit}</p>
                <p style={{ margin:0, fontSize:13, color:C.textMid }}>{fmt(s.cost_price)}</p>
                <p style={{ margin:0, fontSize:13, color:C.textMid }}>{fmt(s.selling_price)}</p>
                <p style={{ margin:0, fontSize:13, fontWeight:700, color:C.amber }}>{fmt(s.total_revenue)}</p>
                <span style={{ fontSize:11, fontWeight:700, padding:'3px 9px', borderRadius:99,
                  background:s.profit>=0?C.emeraldL:C.roseL, color:s.profit>=0?C.emerald:C.rose }}>
                  {s.profit>=0?'+':''}{fmt(s.profit)}
                </span>
                <div style={{ display:'flex', gap:6, justifyContent:'flex-end' }}>
                  <p style={{ margin:0, fontSize:11, color:C.textSoft }}>{expandId===s.id?'▲':'▼'}</p>
                </div>
              </div>

              {/* Mobile card */}
              <div className="vl-show-m"
                onClick={() => setExpandId(expandId === s.id ? null : s.id)}
                style={{ padding:'14px 16px', borderBottom:`1px solid ${C.border}`,
                  display:'flex', alignItems:'center', gap:12, cursor:'pointer',
                  background: expandId===s.id ? C.amberL : '#fff' }}>
                <div style={{ width:40, height:40, borderRadius:10, background:C.amberL,
                  display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>
                  {s.photo_url ? '📷' : '🛍️'}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <p style={{ margin:0, fontSize:13, fontWeight:700, color:C.text,
                    overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.product_name}</p>
                  <p style={{ margin:0, fontSize:11, color:C.textSoft }}>
                    {s.quantity} {s.unit} · {s.transaction_date}
                  </p>
                </div>
                <div style={{ textAlign:'right', flexShrink:0 }}>
                  <p className="vd" style={{ margin:0, fontSize:14, fontWeight:700, color:C.amber }}>
                    {fmt(s.total_revenue)}
                  </p>
                  <p style={{ margin:0, fontSize:11, fontWeight:700, color:s.profit>=0?C.emerald:C.rose }}>
                    {s.profit>=0?'+':''}{fmt(s.profit)}
                  </p>
                  <p style={{ margin:0, fontSize:10, color:C.textSoft }}>{expandId===s.id?'▲':'▼'}</p>
                </div>
              </div>

              {/* Expanded detail — shown on both desktop & mobile */}
              {expandId === s.id && (
                <div style={{ padding:'14px 20px', background:'#FFFDF7',
                  borderBottom: i<sales.length-1 ? `1px solid ${C.border}` : 'none' }}>

                  {/* Photo preview */}
                  {s.photo_url && (
                    <div style={{ marginBottom:12 }}>
                      <p style={{ margin:'0 0 6px', fontSize:10, fontWeight:800, color:C.textSoft,
                        textTransform:'uppercase', letterSpacing:.5 }}>Receipt / Photo</p>
                      <img src={s.photo_url} alt="sale receipt"
                        style={{ maxWidth:180, maxHeight:140, borderRadius:10,
                          border:`1px solid ${C.border}`, objectFit:'cover' }} />
                    </div>
                  )}

                  {/* Stats row */}
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:14 }}>
                    {[
                      ['Total Revenue',  fmt(s.total_revenue)],
                      ['Total Cost',     fmt(s.total_revenue - s.profit)],
                      ['Net Profit',     `${fmt(s.profit)} (${s.profit_margin?.toFixed(1)}%)`],
                      ['Sell Price/u',   fmt(s.selling_price)],
                    ].map(([lbl,val]) => (
                      <div key={lbl}>
                        <p style={{ margin:0, fontSize:10, color:C.textSoft, fontWeight:700,
                          textTransform:'uppercase', letterSpacing:.5 }}>{lbl}</p>
                        <p style={{ margin:'3px 0 0', fontSize:13, fontWeight:700, color:C.text }}>{val}</p>
                      </div>
                    ))}
                  </div>

                  {/* Edit / Delete buttons */}
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                    <button onClick={e => openEdit(e, s)}
                      style={{ padding:'8px 18px', background:C.amberL, color:C.amberD,
                        border:`1px solid ${C.amber}44`, borderRadius:9, fontSize:12, fontWeight:700,
                        cursor:'pointer', fontFamily:"'Nunito',sans-serif" }}>
                      ✏️ Edit
                    </button>
                    {deleteId === s.id ? (
                      <>
                        <button onClick={e => { e.stopPropagation(); handleDelete(s.id) }}
                          style={{ padding:'8px 18px', background:C.rose, color:'#fff',
                            border:'none', borderRadius:9, fontSize:12, fontWeight:700,
                            cursor:'pointer', fontFamily:"'Nunito',sans-serif" }}>
                          Confirm Delete
                        </button>
                        <button onClick={e => { e.stopPropagation(); setDeleteId(null) }}
                          style={{ padding:'8px 14px', background:C.border, color:C.textMid,
                            border:'none', borderRadius:9, fontSize:12, fontWeight:700,
                            cursor:'pointer', fontFamily:"'Nunito',sans-serif" }}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button onClick={e => { e.stopPropagation(); setDeleteId(s.id) }}
                        style={{ padding:'8px 18px', background:C.roseL, color:C.rose,
                          border:`1px solid ${C.roseL}`, borderRadius:9, fontSize:12, fontWeight:700,
                          cursor:'pointer', fontFamily:"'Nunito',sans-serif" }}>
                        🗑 Delete
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </Card>
      )}

      {showForm && (
        <SaleFormModal
          editItem={editItem}
          inventory={inventory}
          onClose={() => { setShowForm(false); setEditItem(null) }}
          onSave={() => { setShowForm(false); setEditItem(null); load() }}
          refreshBadge={refreshBadge}
        />
      )}
    </div>
  )
}

// ─── Sale Form Modal (Create + Edit + Autocomplete + Photo) ──────────────────
function SaleFormModal({ editItem, inventory, onClose, onSave, refreshBadge = async () => {} }) {
  const isEdit = !!editItem
  const [form, setForm] = useState({
    product_name:     editItem?.product_name    || '',
    quantity:         editItem?.quantity         || '',
    unit:             editItem?.unit             || 'pcs',
    cost_price:       editItem?.cost_price       || '',
    selling_price:    editItem?.selling_price    || '',
    notes:            editItem?.notes            || '',
    transaction_date: editItem?.transaction_date || new Date().toLocaleDateString('sv-SE'),
  })
  const [saving,      setSaving]      = useState(false)
  const [showDrop,    setShowDrop]    = useState(false)
  const [invInfo,     setInvInfo]     = useState(null)
  const [photoFile,   setPhotoFile]   = useState(null)   // File object
  const [photoPreview,setPhotoPreview]= useState(editItem?.photo_url || null)
  const dropRef  = useRef(null)
  const fileRef  = useRef(null)

  const qty     = parseFloat(form.quantity)      || 0
  const cost    = parseFloat(form.cost_price)    || 0
  const sell    = parseFloat(form.selling_price) || 0
  const revenue = qty * sell
  const profit  = revenue - qty * cost
  const margin  = revenue > 0 ? (profit/revenue*100).toFixed(1) : 0

  // ── Autocomplete suggestions from inventory ────────────────────────────────
  const allNames = [...new Set(inventory.map(i => i.item_name))]
  const suggestions = form.product_name.length >= 1
    ? allNames.filter(n => n.toLowerCase().includes(form.product_name.toLowerCase())).slice(0, 6)
    : []

  const pickSuggestion = name => {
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

  // ── Photo picker ───────────────────────────────────────────────────────────
  const handlePhotoChange = e => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { toast.error('Photo must be under 5 MB'); return }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const removePhoto = () => {
    setPhotoFile(null); setPhotoPreview(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  // ── Close dropdown on outside click ───────────────────────────────────────
  useEffect(() => {
    const h = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setShowDrop(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  // ── Submit ─────────────────────────────────────────────────────────────────
  const submit = async () => {
    if (!form.product_name.trim()) return toast.error('Product name required')
    if (!qty || qty <= 0)          return toast.error('Enter a valid quantity')
    if (!sell || sell <= 0)        return toast.error('Enter selling price')
    setSaving(true)
    try {
      // ── Offline path: queue locally ────────────────────────────────────────
      if (!navigator.onLine) {
        await queueSale({
          product_name:     form.product_name.trim(),
          quantity:         qty,
          unit:             form.unit,
          cost_price:       cost,
          selling_price:    sell,
          notes:            form.notes,
          transaction_date: form.transaction_date,
        })
        toast.success('💾 Sale saved offline — will sync when connected', { duration: 4000 })
        await refreshBadge()
        onSave()
        return
      }

      // ── Online path: submit normally ───────────────────────────────────────
      // Use FormData so we can attach the photo file
      const fd = new FormData()
      fd.append('product_name',     form.product_name.trim())
      fd.append('quantity',         qty)
      fd.append('unit',             form.unit)
      fd.append('cost_price',       cost)
      fd.append('selling_price',    sell)
      fd.append('notes',            form.notes)
      fd.append('transaction_date', form.transaction_date)
      if (photoFile) fd.append('photo', photoFile)

      if (isEdit) {
        await api.put(`/api/sales/${editItem.id}`, fd, { headers:{ 'Content-Type':'multipart/form-data' }})
        toast.success('Sale updated!')
      } else {
        const res = await api.post('/api/sales', fd, { headers:{ 'Content-Type':'multipart/form-data' }})
        toast.success('Sale recorded! 🎉')
        // Low-stock toast
        if (res.data.inventory_updated) {
          const inv = res.data.inventory_updated
          setTimeout(() => toast(
            inv.is_low_stock
              ? `⚠️ Only ${inv.remaining_qty} ${inv.unit} of ${inv.item_name} left!`
              : `📦 ${inv.item_name}: ${inv.remaining_qty} ${inv.unit} remaining`,
            { duration:4000 }
          ), 800)
        }
      }
      onSave()
    } catch (err) {
      // Network error mid-request → queue it
      if (!err.response) {
        try {
          await queueSale({
            product_name:     form.product_name.trim(),
            quantity:         qty,
            unit:             form.unit,
            cost_price:       cost,
            selling_price:    sell,
            notes:            form.notes,
            transaction_date: form.transaction_date,
          })
          toast.success('💾 Connection lost — sale saved offline', { duration: 4000 })
          await refreshBadge()
          onSave()
        } catch {
          toast.error('Failed to save sale even offline')
        }
      } else {
        toast.error(err?.response?.data?.error || 'Failed to save')
      }
    } finally { setSaving(false) }
  }

  return (
    <>
      <div onClick={onClose}
        style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.45)', zIndex:200, backdropFilter:'blur(3px)' }} />

      <div style={{ position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)',
        width:'min(500px,93vw)', maxHeight:'92vh', overflowY:'auto',
        background:'#fff', borderRadius:20, zIndex:201,
        boxShadow:'0 24px 64px rgba(0,0,0,.15)', fontFamily:"'Nunito',sans-serif" }}>

        <div style={{ padding:'24px 26px' }}>

          {/* Header */}
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
            <h3 className="vd" style={{ margin:0, fontSize:17, fontWeight:700, color:C.text }}>
              {isEdit ? '✏️ Edit Sale' : '💰 Record Sale'}
            </h3>
            <button onClick={onClose}
              style={{ width:30, height:30, borderRadius:'50%', border:`1px solid ${C.border}`,
                background:C.bg, color:C.textMid, cursor:'pointer', fontSize:13,
                display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
          </div>

          {/* Live profit preview */}
          {revenue > 0 && (
            <div style={{ background:`linear-gradient(135deg,${C.amberL},#FFF)`,
              border:`1px solid ${C.amber}44`, borderRadius:12,
              padding:'12px 16px', marginBottom:18,
              display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, textAlign:'center' }}>
              {[
                ['Revenue', fmt(revenue),   C.amber],
                ['Profit',  fmt(profit),    profit>=0?C.emerald:C.rose],
                ['Margin',  `${margin}%`,   parseFloat(margin)>20?C.emerald:C.coral],
              ].map(([l,v,col]) => (
                <div key={l}>
                  <p style={{ margin:0, fontSize:10, color:C.textSoft, fontWeight:600, textTransform:'uppercase' }}>{l}</p>
                  <p className="vd" style={{ margin:'3px 0 0', fontSize:16, fontWeight:700, color:col }}>{v}</p>
                </div>
              ))}
            </div>
          )}

          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>

            {/* ── Product name + autocomplete ── */}
            <div ref={dropRef} style={{ position:'relative' }}>
              <VLabel>Product Name *</VLabel>
              <div style={{ position:'relative' }}>
                <VInput value={form.product_name} autoFocus
                  placeholder="Type or select from inventory…"
                  onChange={v => { setForm(p=>({...p, product_name:v})); setShowDrop(true); setInvInfo(null) }}
                />
                {/* Spinner while no inventory loaded */}
              </div>

              {/* Dropdown */}
              {showDrop && suggestions.length > 0 && (
                <div style={{ position:'absolute', top:'100%', left:0, right:0, marginTop:4,
                  background:'#fff', border:`1.5px solid ${C.amber}55`, borderRadius:12,
                  boxShadow:`0 8px 24px ${C.amber}22`, zIndex:20, overflow:'hidden' }}>
                  {suggestions.map((name, i) => {
                    const inv = inventory.find(ii => ii.item_name.toLowerCase()===name.toLowerCase())
                    return (
                      <button key={i} type="button" onMouseDown={() => pickSuggestion(name)}
                        style={{ width:'100%', padding:'10px 14px', background:'#fff', border:'none',
                          borderBottom: i<suggestions.length-1?`1px solid ${C.border}`:'none',
                          cursor:'pointer', textAlign:'left', display:'flex',
                          justifyContent:'space-between', alignItems:'center',
                          fontFamily:"'Nunito',sans-serif" }}
                        onMouseEnter={e => e.currentTarget.style.background=C.amberL}
                        onMouseLeave={e => e.currentTarget.style.background='#fff'}>
                        <div>
                          <p style={{ margin:0, fontSize:13, fontWeight:700, color:C.text }}>{name}</p>
                          {inv && (
                            <p style={{ margin:'1px 0 0', fontSize:10, fontWeight:600,
                              color:inv.is_low_stock?C.amber:C.emerald }}>
                              {inv.is_low_stock?'⚠️':'📦'} {inv.quantity} {inv.unit} in stock
                            </p>
                          )}
                        </div>
                        {inv && (
                          <span style={{ fontSize:11, color:C.textSoft }}>
                            {fmt(inv.selling_price)}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Inventory info chip */}
              {invInfo && !showDrop && (
                <div style={{ marginTop:7, background:C.amberL, border:`1px solid ${C.amber}44`,
                  borderRadius:9, padding:'7px 12px', fontSize:12, color:C.amberD, fontWeight:600 }}>
                  📦 {invInfo.quantity} {invInfo.unit} available · Prices auto-filled
                </div>
              )}
              {!invInfo && form.product_name.length >= 2 && suggestions.length === 0 && !showDrop && (
                <p style={{ margin:'4px 0 0 2px', fontSize:11, color:C.textSoft }}>
                  📋 Not in inventory — recorded without stock deduction
                </p>
              )}
            </div>

            {/* ── Quantity + Unit ── */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div>
                <VLabel>Quantity *</VLabel>
                <VInput type="number" value={form.quantity} placeholder="0"
                  onChange={v => setForm(p=>({...p, quantity:v}))} />
              </div>
              <div>
                <VLabel>Unit</VLabel>
                <select value={form.unit} onChange={e=>setForm(p=>({...p,unit:e.target.value}))}
                  style={{ width:'100%', padding:'10px 12px', border:`1px solid ${C.border}`,
                    borderRadius:10, fontSize:13, color:C.text, background:'#fff',
                    outline:'none', fontFamily:"'Nunito',sans-serif", cursor:'pointer' }}>
                  {UNITS.map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
            </div>

            {/* ── Cost + Selling price ── */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div>
                <VLabel>Cost Price (per unit)</VLabel>
                <VInput type="number" value={form.cost_price} placeholder="NPR 0"
                  onChange={v => setForm(p=>({...p, cost_price:v}))} />
              </div>
              <div>
                <VLabel>Selling Price (per unit) *</VLabel>
                <VInput type="number" value={form.selling_price} placeholder="NPR 0"
                  onChange={v => setForm(p=>({...p, selling_price:v}))} />
              </div>
            </div>

            {/* ── Date ── */}
            <div>
              <VLabel>Date</VLabel>
              <VInput type="date" value={form.transaction_date}
                onChange={v => setForm(p=>({...p, transaction_date:v}))} />
            </div>

            {/* ── Notes ── */}
            <div>
              <VLabel>Notes (optional)</VLabel>
              <VInput value={form.notes} placeholder="Any notes…"
                onChange={v => setForm(p=>({...p, notes:v}))} />
            </div>

            {/* ── Photo attachment ── */}
            <div>
              <VLabel>Receipt / Product Photo (optional)</VLabel>
              {photoPreview ? (
                <div style={{ position:'relative', display:'inline-block' }}>
                  <img src={photoPreview} alt="preview"
                    style={{ width:'100%', maxHeight:160, objectFit:'cover',
                      borderRadius:12, border:`1px solid ${C.border}` }} />
                  <button onClick={removePhoto}
                    style={{ position:'absolute', top:8, right:8, width:26, height:26,
                      borderRadius:'50%', background:'rgba(0,0,0,.55)', border:'none',
                      color:'#fff', fontSize:13, cursor:'pointer',
                      display:'flex', alignItems:'center', justifyContent:'center' }}>
                    ✕
                  </button>
                </div>
              ) : (
                <button onClick={() => fileRef.current?.click()}
                  style={{ width:'100%', padding:'14px', border:`2px dashed ${C.amber}55`,
                    borderRadius:12, background:C.amberL+'66', cursor:'pointer',
                    display:'flex', flexDirection:'column', alignItems:'center', gap:6,
                    color:C.textMid, fontFamily:"'Nunito',sans-serif" }}>
                  <span style={{ fontSize:26 }}>📷</span>
                  <span style={{ fontSize:12, fontWeight:700 }}>Tap to attach a photo</span>
                  <span style={{ fontSize:10, color:C.textSoft }}>JPG, PNG · max 5 MB</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" capture="environment"
                onChange={handlePhotoChange}
                style={{ display:'none' }} />
            </div>

            {/* ── Submit ── */}
            <button onClick={submit} disabled={saving} className="vl-btn"
              style={{ padding:'13px',
                background:`linear-gradient(135deg,${C.amber},${C.coral})`,
                color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:14,
                display:'flex', alignItems:'center', justifyContent:'center', gap:8,
                boxShadow:`0 4px 14px ${C.amber}44`, opacity:saving?0.7:1 }}>
              {saving ? <Spin /> : (isEdit ? '✅ Save Changes' : '💰 Record Sale')}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Tiny helpers ─────────────────────────────────────────────────────────────
const VLabel = ({ children }) => (
  <label style={{ display:'block', fontSize:11, fontWeight:700, color:C.textMid,
    textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>{children}</label>
)

const VInput = ({ value, onChange, type='text', placeholder, autoFocus }) => (
  <input type={type} value={value} placeholder={placeholder} autoFocus={autoFocus}
    onChange={e => onChange(e.target.value)}
    style={{ width:'100%', padding:'10px 12px', border:`1px solid ${C.border}`,
      borderRadius:10, fontSize:13, color:C.text, outline:'none',
      fontFamily:"'Nunito',sans-serif", background:'#fff', boxSizing:'border-box',
      transition:'border .15s' }}
    onFocus={e => e.target.style.borderColor = C.amber}
    onBlur={e => e.target.style.borderColor = C.border}
  />
)

const Spin = () => (
  <span style={{ width:16, height:16, border:'2px solid #fff', borderTop:'2px solid transparent',
    borderRadius:'50%', animation:'vlSpin .6s linear infinite', display:'inline-block' }} />
)
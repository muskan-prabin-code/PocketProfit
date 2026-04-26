import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import SoloLayout, { SC, fmt, fmtN, SoloLoader, SoloCard } from './SoloLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────
const UNITS      = ['pcs','kg','g','litre','ml','dozen','pack','box','bag','bottle','bunch']
const STALE_DAYS = 7

const fmtDate = d => new Date(d+'T00:00:00').toLocaleDateString('en-NP',{
  month:'short', day:'numeric', year:'numeric',
})
const today = () => new Date().toISOString().split('T')[0]

const emptyForm = {
  item_name:'', quantity:'', unit:'pcs',
  cost_price:'', selling_price:'', reorder_level:'', expiry_date:'',
}

const EXPIRY_COLORS = {
  expired:       { bg:`#FEE2E2`, border:`#FCA5A5`, text:`#DC2626`, icon:'☠️' },
  today:         { bg:`#FEF2F2`, border:`#FCA5A5`, text:`#DC2626`, icon:'🚨' },
  urgent:        { bg:`#FFF7ED`, border:`#FED7AA`, text:`#C2410C`, icon:'⚠️' },
  expiring_soon: { bg:`#FEFCE8`, border:`#FDE68A`, text:`#A16207`, icon:'⏳' },
  ok:            { bg:`#F0FDF4`, border:`#BBF7D0`, text:`#15803D`, icon:'✅' },
}

// ─── Entry ────────────────────────────────────────────────────────────────────
export default function SoloInventoryPage() {
  return <SoloLayout title="Inventory"><InventoryContent /></SoloLayout>
}

function InventoryContent() {
  const navigate = useNavigate()
  const [items,      setItems]      = useState([])
  const [alerts,     setAlerts]     = useState([])
  const [allSales,   setAllSales]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [tab,        setTab]        = useState('stock')
  const [showForm,   setShowForm]   = useState(false)
  const [editItem,   setEditItem]   = useState(null)
  const [expandId,   setExpandId]   = useState(null)
  const [deleteId,   setDeleteId]   = useState(null)
  const [search,     setSearch]     = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [iRes, aRes, sRes] = await Promise.all([
        api.get('/api/inventory'),
        api.get('/api/inventory/alerts'),
        api.get('/api/sales'),
      ])
      setItems(iRes.data.inventory || [])
      setAlerts(aRes.data.alerts   || [])
      setAllSales(sRes.data.sales  || [])
    } catch { toast.error('Failed to load inventory') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const getSalesForItem = name =>
    allSales
      .filter(s => s.product_name.toLowerCase()===name.toLowerCase())
      .sort((a,b) => b.transaction_date.localeCompare(a.transaction_date))

  // ── Stock helpers ────────────────────────────────────────────────────────
  const stockStatus = item => {
    const qty = parseFloat(item.quantity), reorder = parseFloat(item.reorder_level||5)
    if (qty===0)       return { label:'Out of Stock', color:'#DC2626', bg:'#FEE2E2' }
    if (qty<=reorder)  return { label:'Low Stock',    color:'#D97706', bg:'#FEF3C7' }
    return                    { label:'In Stock',     color:'#059669', bg:'#D1FAE5' }
  }

  const staleMsg = item => {
    const { days_since_sold, days_in_stock } = item
    if (days_since_sold===null && days_in_stock>=STALE_DAYS)
      return `In stock ${days_in_stock} days — never sold`
    if (days_since_sold!==null && days_since_sold>=STALE_DAYS)
      return `Not sold in ${days_since_sold} day${days_since_sold!==1?'s':''}`
    return null
  }

  const handleDelete = async id => {
    try {
      await api.delete(`/api/inventory/${id}`)
      toast.success('Item deleted')
      setItems(p=>p.filter(i=>i.id!==id))
      setExpandId(null); setDeleteId(null)
    } catch { toast.error('Failed to delete') }
  }

  const resolveAlert = async alertId => {
    try {
      await api.patch(`/api/inventory/alerts/${alertId}/resolve`)
      setAlerts(p=>p.filter(a=>a.id!==alertId))
      toast.success('Alert dismissed')
    } catch { toast.error('Failed to resolve') }
  }

  const filtered      = items.filter(i=>i.item_name.toLowerCase().includes(search.toLowerCase()))
  const lowStockCount = items.filter(i=>i.is_low_stock).length
  const expiringCount = items.filter(i=>i.expiry_status&&i.expiry_status!=='ok').length
  const staleItems    = items.filter(i=>staleMsg(i))
  const totalValue    = items.reduce((a,i)=>(a + parseFloat(i.quantity||0)*parseFloat(i.cost_price||0)),0)
  const totalRetailVal= items.reduce((a,i)=>(a + parseFloat(i.quantity||0)*parseFloat(i.selling_price||0)),0)

  const TABS = [
    { key:'stock',  label:'📦 Stock',       badge: null               },
    { key:'alerts', label:'🔔 Alerts',      badge: alerts.length||null },
    { key:'value',  label:'💎 Stock Value', badge: null               },
    { key:'slow',   label:'⏰ Slow Moving', badge: staleItems.length||null },
  ]

  const tabBtn = key => ({
    padding:'8px 16px', border:'none', borderRadius:'8px 8px 0 0',
    fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:"'DM Sans',sans-serif",
    position:'relative', whiteSpace:'nowrap',
    background: tab===key ? SC.tealDeep : 'transparent',
    color:      tab===key ? '#fff'      : SC.textSoft,
    borderBottom: tab===key ? `2px solid ${SC.tealDeep}` : '2px solid transparent',
    transition:'all .15s',
  })

  return (
    <>
      <style>{`
        @keyframes soloSpin { to{transform:rotate(360deg)} }
        .si-row:hover { background:${SC.tealPale}!important }
        .si-tabs { display:flex; gap:4px; overflow-x:auto; scrollbar-width:none }
        .si-tabs::-webkit-scrollbar { display:none }
        .si-tab-sel { display:none }
        @media(max-width:620px){ .si-tabs{display:none} .si-tab-sel{display:block} }
        .si-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:14px }
        @media(max-width:600px){ .si-grid2{grid-template-columns:1fr} }
        .si-grid4 { display:grid; grid-template-columns:repeat(4,1fr); gap:12px }
        @media(max-width:900px){ .si-grid4{grid-template-columns:repeat(2,1fr)} }
        @media(max-width:480px){ .si-grid4{grid-template-columns:repeat(2,1fr); gap:8px} }
        .si-thead { display:grid; grid-template-columns:2fr 1fr 1fr 1fr 1fr 80px;
          padding:11px 16px; gap:8px; align-items:center }
        .si-trow  { display:grid; grid-template-columns:2fr 1fr 1fr 1fr 1fr 80px;
          padding:13px 16px; gap:8px; align-items:center }
        @media(max-width:800px){ .si-thead{display:none!important} .si-trow{display:none!important} }
        .si-mcard { display:none }
        @media(max-width:800px){ .si-mcard{display:flex!important} }
        .si-detail-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px }
        @media(max-width:580px){ .si-detail-grid{grid-template-columns:repeat(2,1fr)} }
        .si-form2 { display:grid; grid-template-columns:1fr 1fr; gap:12px }
        @media(max-width:420px){ .si-form2{grid-template-columns:1fr} }
      `}</style>

      {/* ── Header ── */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start',
        flexWrap:'wrap', gap:12, marginBottom:16 }}>
        <div>
          <p style={{ margin:0, fontSize:11, fontWeight:700, color:SC.teal,
            textTransform:'uppercase', letterSpacing:1.5 }}>Inventory Management</p>
          <h1 style={{ margin:'2px 0 0', fontSize:26, fontWeight:800, color:SC.tealDeep,
            fontFamily:"'DM Serif Display',serif", letterSpacing:'-.5px' }}>Inventory</h1>
          <p style={{ margin:'1px 0 0', fontSize:12, color:SC.textSoft }}>
            {items.length} items · {fmt(totalValue)} stock value
          </p>
        </div>
        <button onClick={() => { setEditItem(null); setShowForm(true) }}
          style={{ padding:'11px 22px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
            color:'#fff', border:'none', borderRadius:12, fontWeight:700, fontSize:13,
            cursor:'pointer', display:'flex', alignItems:'center', gap:8,
            boxShadow:`0 4px 14px ${SC.teal}44`, fontFamily:"'DM Sans',sans-serif",
            whiteSpace:'nowrap', flexShrink:0 }}>
          + Add Item
        </button>
      </div>

      {/* Summary strip */}
      <div className="si-grid4" style={{ marginBottom:22 }}>
        {[
          { l:'Total Items',    v:fmtN(items.length),          icon:'📦', color:SC.teal,    light:SC.tealLight  },
          { l:'Low Stock',      v:fmtN(lowStockCount),         icon:'⚠️', color:'#D97706',  light:'#FEF3C7'     },
          { l:'Stock Value',    v:fmt(totalValue),             icon:'💎', color:SC.sky,     light:SC.skyL       },
          { l:'Slow Moving',    v:fmtN(staleItems.length),     icon:'⏰', color:'#7C3AED',  light:'#EDE9FE'     },
        ].map(s=>(
          <SoloCard key={s.l} style={{ padding:'14px 16px' }}>
            <div style={{ width:34,height:34,borderRadius:9,background:s.light,
              display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,marginBottom:8 }}>
              {s.icon}
            </div>
            <p style={{ margin:0,fontSize:18,fontWeight:800,color:SC.text,letterSpacing:'-.5px' }}>{s.v}</p>
            <p style={{ margin:'2px 0 0',fontSize:11,color:SC.textSoft,fontWeight:600 }}>{s.l}</p>
          </SoloCard>
        ))}
      </div>

      {/* ── Tabs ── */}
      <div style={{ borderBottom:`1px solid ${SC.border}`, marginBottom:22 }}>
        <div className="si-tabs">
          {TABS.map(t=>(
            <button key={t.key} onClick={()=>setTab(t.key)} style={tabBtn(t.key)}>
              {t.label}
              {t.badge ? (
                <span style={{ position:'absolute',top:4,right:4,width:16,height:16,borderRadius:'50%',
                  background:'#E11D48',color:'#fff',fontSize:9,fontWeight:800,
                  display:'flex',alignItems:'center',justifyContent:'center' }}>
                  {t.badge}
                </span>
              ):null}
            </button>
          ))}
        </div>
        <div className="si-tab-sel" style={{ paddingBottom:8 }}>
          <select value={tab} onChange={e=>setTab(e.target.value)}
            style={{ width:'100%',padding:'9px 12px',border:`1.5px solid ${SC.teal}`,
              borderRadius:10,fontSize:13,fontWeight:700,color:SC.tealDeep,
              background:SC.tealPale,outline:'none',fontFamily:"'DM Sans',sans-serif" }}>
            {TABS.map(t=><option key={t.key} value={t.key}>{t.label}{t.badge?` (${t.badge})`:''}</option>)}
          </select>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: STOCK                                                          */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='stock'&&(
        <div>
          {/* Alert banners */}
          {lowStockCount>0&&(
            <div onClick={()=>setTab('alerts')} style={{ background:'#FEF3C7',border:'1px solid #FDE68A',
              borderRadius:14,padding:'12px 16px',marginBottom:10,cursor:'pointer',
              display:'flex',alignItems:'center',gap:12 }}>
              <span style={{ fontSize:22 }}>⚠️</span>
              <p style={{ margin:0,fontSize:13,fontWeight:700,color:'#92400E',flex:1 }}>
                {lowStockCount} item{lowStockCount>1?'s':''} running low on stock
              </p>
              <span style={{ fontSize:12,color:'#B45309',fontWeight:600 }}>View →</span>
            </div>
          )}
          {expiringCount>0&&(
            <div style={{ background:'#FEE2E2',border:'1px solid #FCA5A5',borderRadius:14,
              padding:'12px 16px',marginBottom:10,display:'flex',alignItems:'center',gap:12 }}>
              <span style={{ fontSize:22 }}>🗓️</span>
              <p style={{ margin:0,fontSize:13,fontWeight:700,color:'#991B1B' }}>
                {expiringCount} item{expiringCount>1?'s':''} expiring — sell fast!
              </p>
            </div>
          )}

          {/* Search */}
          <div style={{ position:'relative',marginBottom:18 }}>
            <span style={{ position:'absolute',left:12,top:'50%',transform:'translateY(-50%)',
              fontSize:14,color:SC.textSoft }}>🔍</span>
            <input value={search} onChange={e=>setSearch(e.target.value)}
              placeholder="Search items…"
              style={{ width:'100%',padding:'9px 12px 9px 36px',border:`1.5px solid ${SC.border}`,
                borderRadius:10,fontSize:13,color:SC.text,outline:'none',boxSizing:'border-box',
                fontFamily:"'DM Sans',sans-serif",background:SC.white,transition:'border .15s' }}
              onFocus={e=>e.target.style.borderColor=SC.teal}
              onBlur={e=>e.target.style.borderColor=SC.border}
            />
          </div>

          {loading?<SoloLoader/>:filtered.length===0?(
            <SoloCard style={{ padding:0 }}>
              <div style={{ textAlign:'center',padding:'60px 20px' }}>
                <p style={{ fontSize:44,marginBottom:10 }}>📦</p>
                <h3 style={{ margin:0,fontSize:17,fontWeight:700,color:SC.text }}>
                  {search?'No items found':'No inventory yet'}
                </h3>
                <p style={{ margin:'6px 0 20px',fontSize:13,color:SC.textSoft }}>
                  {search?'Try a different search':'Add items to start tracking your stock'}
                </p>
                {!search&&<button onClick={()=>setShowForm(true)}
                  style={{ padding:'11px 24px',background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                    color:'#fff',border:'none',borderRadius:12,fontWeight:700,fontSize:13,
                    cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>
                  + Add First Item
                </button>}
              </div>
            </SoloCard>
          ):(
            <SoloCard style={{ overflow:'hidden',padding:0 }}>
              {/* Desktop header */}
              <div className="si-thead" style={{ background:SC.tealPale,borderBottom:`1px solid ${SC.tealLight}` }}>
                {['Item','Stock','Cost/u','Sell/u','Value',''].map(h=>(
                  <p key={h} style={{ margin:0,fontSize:10,fontWeight:800,color:SC.tealDark,
                    textTransform:'uppercase',letterSpacing:.6 }}>{h}</p>
                ))}
              </div>

              {filtered.map((item,i)=>{
                const status   = stockStatus(item)
                const stale    = staleMsg(item)
                const expWarn  = item.expiry_status&&item.expiry_status!=='ok'
                const expanded = expandId===item.id
                const itemValue= parseFloat(item.quantity||0)*parseFloat(item.cost_price||0)
                const itemSales= expanded?getSalesForItem(item.item_name):[]
                const stats    = item.stats||{}

                return (
                  <div key={item.id}>
                    {/* Desktop row */}
                    <div className="si-trow si-row"
                      onClick={()=>setExpandId(expanded?null:item.id)}
                      style={{ cursor:'pointer',transition:'background .12s',
                        background:expanded?SC.tealPale:(i%2===0?SC.white:'#FAFFFE'),
                        borderBottom:i<filtered.length-1||expanded?`1px solid ${SC.border}`:'none' }}>
                      <div style={{ minWidth:0 }}>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text,
                          overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{item.item_name}</p>
                        <div style={{ display:'flex',gap:6,marginTop:3,flexWrap:'wrap' }}>
                          <span style={{ fontSize:10,fontWeight:700,padding:'2px 8px',borderRadius:99,
                            background:status.bg,color:status.color }}>{status.label}</span>
                          {stale&&<span style={{ fontSize:10,fontWeight:600,padding:'2px 8px',borderRadius:99,
                            background:'#EDE9FE',color:'#7C3AED' }}>⏰ Slow</span>}
                          {expWarn&&<span style={{ fontSize:10,fontWeight:600,padding:'2px 8px',borderRadius:99,
                            background:'#FEE2E2',color:'#DC2626' }}>
                            {EXPIRY_COLORS[item.expiry_status]?.icon} Expiring
                          </span>}
                        </div>
                      </div>
                      <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text }}>
                        {item.quantity} <span style={{ fontSize:11,color:SC.textSoft }}>{item.unit}</span>
                      </p>
                      <p style={{ margin:0,fontSize:13,color:SC.textMid }}>{fmt(item.cost_price)}</p>
                      <p style={{ margin:0,fontSize:13,color:SC.textMid }}>{fmt(item.selling_price)}</p>
                      <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.teal }}>{fmt(itemValue)}</p>
                      <div style={{ display:'flex',gap:6,alignItems:'center',justifyContent:'flex-end' }}>
                        <button onClick={e=>{e.stopPropagation();setEditItem(item);setShowForm(true)}}
                          style={{ padding:'5px 12px',background:SC.tealLight,color:SC.tealDeep,
                            border:'none',borderRadius:8,fontSize:11,fontWeight:700,cursor:'pointer',
                            fontFamily:"'DM Sans',sans-serif" }}>Edit</button>
                        <span style={{ fontSize:11,color:SC.textSoft }}>{expanded?'▲':'▼'}</span>
                      </div>
                    </div>

                    {/* Mobile card */}
                    <div className="si-mcard"
                      onClick={()=>setExpandId(expanded?null:item.id)}
                      style={{ padding:'13px 14px',cursor:'pointer',alignItems:'center',gap:12,
                        borderBottom:i<filtered.length-1?`1px solid ${SC.border}`:'none',
                        background:expanded?SC.tealPale:SC.white }}>
                      <div style={{ width:42,height:42,borderRadius:11,background:SC.tealLight,
                        display:'flex',alignItems:'center',justifyContent:'center',fontSize:20,flexShrink:0 }}>
                        📦
                      </div>
                      <div style={{ flex:1,minWidth:0 }}>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text,
                          overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{item.item_name}</p>
                        <div style={{ display:'flex',gap:6,marginTop:3 }}>
                          <span style={{ fontSize:10,fontWeight:700,padding:'2px 7px',borderRadius:99,
                            background:status.bg,color:status.color }}>{status.label}</span>
                          <span style={{ fontSize:11,color:SC.textSoft }}>{item.quantity} {item.unit}</span>
                        </div>
                      </div>
                      <div style={{ textAlign:'right',flexShrink:0 }}>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.teal }}>{fmt(itemValue)}</p>
                        <p style={{ margin:'1px 0 0',fontSize:10,color:SC.textSoft }}>{expanded?'▲':'▼'}</p>
                      </div>
                    </div>

                    {/* Expanded detail */}
                    {expanded&&(
                      <div style={{ padding:'16px',background:SC.tealPale,
                        borderBottom:i<filtered.length-1?`1px solid ${SC.border}`:'none' }}>

                        {/* Expiry warning */}
                        {expWarn&&(()=>{
                          const ec=EXPIRY_COLORS[item.expiry_status]
                          const d=item.days_until_expiry
                          const msg = item.expiry_status==='expired'?`Expired ${Math.abs(d)} days ago!`
                            :item.expiry_status==='today'?'Expires TODAY — sell immediately!'
                            :`Expires in ${d} day${d!==1?'s':''}!`
                          return (
                            <div style={{ background:ec.bg,border:`1px solid ${ec.border}`,borderRadius:11,
                              padding:'10px 14px',marginBottom:14,display:'flex',gap:10 }}>
                              <span style={{ fontSize:18 }}>{ec.icon}</span>
                              <div>
                                <p style={{ margin:0,fontSize:12,fontWeight:700,color:ec.text }}>{msg}</p>
                                {item.expiry_date&&<p style={{ margin:'2px 0 0',fontSize:11,color:SC.textSoft }}>
                                  Expiry: {fmtDate(item.expiry_date)}
                                </p>}
                              </div>
                            </div>
                          )
                        })()}

                        {/* Stale warning */}
                        {stale&&!expWarn&&(
                          <div style={{ background:'#EDE9FE',border:'1px solid #DDD6FE',borderRadius:11,
                            padding:'10px 14px',marginBottom:14,display:'flex',gap:10,alignItems:'center' }}>
                            <span style={{ fontSize:18 }}>⏰</span>
                            <div>
                              <p style={{ margin:0,fontSize:12,fontWeight:700,color:'#5B21B6' }}>{stale}</p>
                              <p style={{ margin:'2px 0 0',fontSize:11,color:'#7C3AED' }}>Consider running a promotion</p>
                            </div>
                          </div>
                        )}

                        {/* Performance stats */}
                        <p style={{ margin:'0 0 10px',fontSize:11,fontWeight:800,color:SC.tealDark,
                          textTransform:'uppercase',letterSpacing:.6 }}>📊 Performance</p>
                        <div className="si-detail-grid" style={{ marginBottom:16 }}>
                          {[
                            ['Invested',   fmt(stats.total_invested||0),  '#DC2626','#FEE2E2'],
                            ['Revenue',    fmt(stats.total_sold||0),      '#059669','#D1FAE5'],
                            ['Net Profit', fmt(stats.total_profit||0),   (stats.total_profit||0)>=0?'#059669':'#DC2626',(stats.total_profit||0)>=0?'#D1FAE5':'#FEE2E2'],
                            ['Qty Sold',   `${stats.qty_sold||0} ${item.unit}`, SC.sky, SC.skyL],
                          ].map(([l,v,c,bg])=>(
                            <div key={l} style={{ background:bg,border:`1px solid ${c}22`,
                              borderRadius:12,padding:'12px',textAlign:'center' }}>
                              <p style={{ margin:0,fontSize:10,fontWeight:700,color:c,
                                textTransform:'uppercase',letterSpacing:.5 }}>{l}</p>
                              <p style={{ margin:'4px 0 0',fontSize:15,fontWeight:800,color:c }}>{v}</p>
                            </div>
                          ))}
                        </div>

                        {/* Stock info */}
                        <p style={{ margin:'0 0 8px',fontSize:11,fontWeight:800,color:SC.tealDark,
                          textTransform:'uppercase',letterSpacing:.6 }}>📦 Stock Info</p>
                        <div style={{ background:SC.white,borderRadius:12,border:`1px solid ${SC.border}`,
                          padding:'12px 16px',marginBottom:16 }}>
                          {[
                            ['Remaining',      `${item.quantity} ${item.unit}`, SC.text],
                            ['Stock Value',    fmt(item.stock_value),           SC.teal],
                            ['Cost / unit',    fmt(item.cost_price),            SC.textMid],
                            ['Sell / unit',    fmt(item.selling_price),         SC.textMid],
                            ['Profit / unit',  fmt(item.selling_price-item.cost_price),
                              (item.selling_price-item.cost_price)>=0?SC.emerald:'#DC2626'],
                            ['Reorder at',     `${item.reorder_level} ${item.unit}`, SC.textSoft],
                            ['Days in stock',  `${item.days_in_stock} days`,    SC.textSoft],
                            ...(item.expiry_date?[['Expiry',fmtDate(item.expiry_date),
                              item.expiry_status==='ok'?SC.emerald:'#DC2626']]:[] ),
                          ].map(([l,v,c])=>(
                            <div key={l} style={{ display:'flex',justifyContent:'space-between',
                              alignItems:'center',padding:'5px 0',borderBottom:`1px solid ${SC.border}` }}>
                              <span style={{ fontSize:12,color:SC.textSoft }}>{l}</span>
                              <span style={{ fontSize:12,fontWeight:700,color:c||SC.text }}>{v}</span>
                            </div>
                          ))}
                        </div>

                        {/* Sales timeline */}
                        <p style={{ margin:'0 0 10px',fontSize:11,fontWeight:800,color:SC.tealDark,
                          textTransform:'uppercase',letterSpacing:.6 }}>🕐 Sales History</p>
                        {itemSales.length===0?(
                          <div style={{ background:SC.white,borderRadius:12,border:`1px solid ${SC.border}`,
                            padding:'20px',textAlign:'center' }}>
                            <p style={{ fontSize:28,margin:'0 0 6px' }}>📋</p>
                            <p style={{ margin:0,fontSize:13,fontWeight:600,color:SC.textMid }}>No sales yet</p>
                            <button onClick={()=>navigate('/sales')}
                              style={{ marginTop:8,fontSize:12,color:SC.teal,fontWeight:700,
                                background:'none',border:'none',cursor:'pointer',
                                fontFamily:"'DM Sans',sans-serif" }}>
                              Record a sale →
                            </button>
                          </div>
                        ):(
                          <div style={{ position:'relative',paddingLeft:24 }}>
                            <div style={{ position:'absolute',left:11,top:0,bottom:0,
                              width:2,background:SC.border }} />
                            {itemSales.map((sale,si)=>(
                              <div key={sale.id} style={{ display:'flex',gap:12,marginBottom:12,position:'relative' }}>
                                <div style={{ width:22,height:22,borderRadius:'50%',flexShrink:0,
                                  background:si===0?SC.teal:SC.border,color:'#fff',
                                  display:'flex',alignItems:'center',justifyContent:'center',
                                  fontSize:10,fontWeight:800,zIndex:1,
                                  position:'absolute',left:-22,top:4 }}>
                                  {si===0?'●':si+1}
                                </div>
                                <div style={{ flex:1,background:SC.white,borderRadius:10,
                                  border:`1px solid ${SC.border}`,padding:'9px 12px' }}>
                                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start' }}>
                                    <div>
                                      <p style={{ margin:0,fontSize:12,fontWeight:700,color:SC.text }}>
                                        Sold {sale.quantity} {sale.unit}
                                      </p>
                                      <p style={{ margin:'2px 0 0',fontSize:11,color:SC.textSoft }}>
                                        {fmtDate(sale.transaction_date)}
                                        {si===0&&<span style={{ marginLeft:6,color:SC.teal,fontWeight:700 }}>· Latest</span>}
                                      </p>
                                    </div>
                                    <div style={{ textAlign:'right' }}>
                                      <p style={{ margin:0,fontSize:12,fontWeight:700,color:SC.text }}>{fmt(sale.total_revenue)}</p>
                                      <p style={{ margin:'2px 0 0',fontSize:11,fontWeight:700,
                                        color:sale.profit>=0?SC.emerald:'#DC2626' }}>
                                        {sale.profit>=0?'+':''}{fmt(sale.profit)}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Edit / Delete */}
                        <div style={{ display:'flex',gap:8,marginTop:14,flexWrap:'wrap' }}>
                          <button onClick={e=>{e.stopPropagation();setEditItem(item);setShowForm(true)}}
                            style={{ padding:'9px 18px',background:SC.tealLight,color:SC.tealDeep,
                              border:`1px solid ${SC.tealLight}`,borderRadius:9,fontSize:12,fontWeight:700,
                              cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>✏️ Edit</button>
                          {deleteId===item.id?(
                            <>
                              <button onClick={e=>{e.stopPropagation();handleDelete(item.id)}}
                                style={{ padding:'9px 18px',background:'#DC2626',color:'#fff',
                                  border:'none',borderRadius:9,fontSize:12,fontWeight:700,
                                  cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>Confirm Delete</button>
                              <button onClick={e=>{e.stopPropagation();setDeleteId(null)}}
                                style={{ padding:'9px 14px',background:SC.border,color:SC.textMid,
                                  border:'none',borderRadius:9,fontSize:12,fontWeight:700,
                                  cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>Cancel</button>
                            </>
                          ):(
                            <button onClick={e=>{e.stopPropagation();setDeleteId(item.id)}}
                              style={{ padding:'9px 18px',background:'#FEE2E2',color:'#DC2626',
                                border:'1px solid #FEE2E2',borderRadius:9,fontSize:12,fontWeight:700,
                                cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>🗑 Delete</button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </SoloCard>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: ALERTS                                                         */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='alerts'&&(
        <div>
          {alerts.length===0?(
            <SoloCard style={{ padding:'60px 20px',textAlign:'center' }}>
              <p style={{ fontSize:44,marginBottom:10 }}>✅</p>
              <h3 style={{ margin:0,fontSize:17,fontWeight:700,color:SC.text }}>All clear!</h3>
              <p style={{ margin:'6px 0 0',fontSize:13,color:SC.textSoft }}>No low stock or expiry alerts</p>
            </SoloCard>
          ):(
            <div style={{ display:'flex',flexDirection:'column',gap:12 }}>
              <p style={{ margin:'0 0 4px',fontSize:11,fontWeight:700,color:SC.textSoft,
                textTransform:'uppercase',letterSpacing:.8 }}>
                {alerts.length} unresolved alert{alerts.length>1?'s':''}
              </p>
              {alerts.map(alert=>{
                const isExp=alert.alert_type==='expiry'
                return (
                  <div key={alert.id} style={{ background:isExp?'#FEF2F2':'#FEF3C7',
                    border:`1px solid ${isExp?'#FCA5A5':'#FDE68A'}`,borderRadius:16,padding:'16px' }}>
                    <div style={{ display:'flex',gap:12,alignItems:'flex-start',marginBottom:12 }}>
                      <span style={{ fontSize:24,flexShrink:0,marginTop:2 }}>{isExp?'🗓️':'⚠️'}</span>
                      <div style={{ flex:1 }}>
                        <p style={{ margin:0,fontSize:14,fontWeight:700,color:isExp?'#991B1B':'#92400E' }}>
                          {alert.item_name}
                        </p>
                        <p style={{ margin:'3px 0 0',fontSize:12,color:isExp?'#DC2626':'#B45309' }}>
                          {alert.message}
                        </p>
                        <p style={{ margin:'4px 0 0',fontSize:10,color:SC.textSoft }}>
                          {new Date(alert.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div style={{ display:'flex',gap:8 }}>
                      <button onClick={()=>{
                        const item=items.find(i=>i.item_name===alert.item_name)
                        if(item){setEditItem(item);setShowForm(true);setTab('stock')}
                      }} style={{ flex:1,padding:'9px',background:SC.tealDeep,color:'#fff',
                        border:'none',borderRadius:10,fontSize:12,fontWeight:700,
                        cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>
                        {isExp?'🛍 Update/Sell':'📦 Restock Now'}
                      </button>
                      <button onClick={()=>resolveAlert(alert.id)}
                        style={{ flex:1,padding:'9px',background:SC.white,border:`1px solid ${SC.border}`,
                          borderRadius:10,fontSize:12,fontWeight:700,color:SC.textMid,
                          cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>
                        Dismiss
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: STOCK VALUE REPORT                                             */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='value'&&(
        <div style={{ display:'flex',flexDirection:'column',gap:20 }}>
          {/* Hero */}
          <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
            borderRadius:16,padding:'20px 24px' }}>
            <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700,
              textTransform:'uppercase',letterSpacing:.8 }}>Stock Value Report</p>
            <p style={{ margin:'4px 0 16px',fontSize:28,fontWeight:800,color:'#fff',letterSpacing:'-.5px' }}>
              {fmt(totalValue)}
            </p>
            <div style={{ display:'flex',gap:24,flexWrap:'wrap' }}>
              {[
                ['Cost Value',   fmt(totalValue),      '#fff'],
                ['Retail Value', fmt(totalRetailVal),  SC.tealLight],
                ['Potential P',  fmt(totalRetailVal-totalValue), totalRetailVal>totalValue?SC.tealLight:'#FCA5A5'],
                ['Items',        fmtN(items.length),   SC.tealLight],
              ].map(([l,v,c])=>(
                <div key={l}>
                  <p style={{ margin:0,fontSize:10,color:'rgba(255,255,255,.55)',fontWeight:700,
                    textTransform:'uppercase',letterSpacing:.8 }}>{l}</p>
                  <p style={{ margin:'2px 0 0',fontSize:15,fontWeight:800,color:c }}>{v}</p>
                </div>
              ))}
            </div>
          </div>

          {items.length===0?(
            <SoloCard style={{ padding:'48px 20px',textAlign:'center' }}>
              <p style={{ fontSize:40,margin:'0 0 10px' }}>💎</p>
              <p style={{ margin:0,fontSize:15,fontWeight:700,color:SC.text }}>No inventory to value</p>
              <p style={{ margin:'6px 0 0',fontSize:13,color:SC.textSoft }}>Add items to see stock value breakdown</p>
            </SoloCard>
          ):(
            <>
              {/* Per-item table */}
              <SoloCard style={{ overflow:'hidden',padding:0 }}>
                <div style={{ padding:'14px 18px',borderBottom:`1px solid ${SC.border}`,
                  display:'flex',justifyContent:'space-between',alignItems:'center' }}>
                  <h3 style={{ margin:0,fontSize:14,fontWeight:700,color:SC.tealDeep }}>Per-Item Breakdown</h3>
                  <p style={{ margin:0,fontSize:11,color:SC.textSoft }}>{items.length} items</p>
                </div>

                {/* Table header */}
                <div style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr',
                  padding:'10px 18px',background:SC.tealPale,gap:8 }}>
                  {['Item','Qty','Cost/u','Cost Total','Retail Total'].map(h=>(
                    <p key={h} style={{ margin:0,fontSize:10,fontWeight:800,color:SC.tealDark,
                      textTransform:'uppercase',letterSpacing:.6 }}>{h}</p>
                  ))}
                </div>

                {[...items].sort((a,b)=>(parseFloat(b.quantity)*parseFloat(b.cost_price))-(parseFloat(a.quantity)*parseFloat(a.cost_price)))
                  .map((item,i)=>{
                    const cv=parseFloat(item.quantity)*parseFloat(item.cost_price)
                    const rv=parseFloat(item.quantity)*parseFloat(item.selling_price)
                    const pct=totalValue>0?((cv/totalValue)*100).toFixed(1):0
                    return (
                      <div key={item.id} style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr',
                        padding:'12px 18px',gap:8,alignItems:'center',
                        borderBottom:i<items.length-1?`1px solid ${SC.border}`:'none',
                        background:i%2===0?SC.white:'#FAFFFE' }}>
                        <div>
                          <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text }}>{item.item_name}</p>
                          <div style={{ marginTop:4,height:4,background:SC.border,borderRadius:99,overflow:'hidden' }}>
                            <div style={{ height:'100%',width:`${pct}%`,background:SC.teal,borderRadius:99 }} />
                          </div>
                          <p style={{ margin:'2px 0 0',fontSize:10,color:SC.textSoft }}>{pct}% of total</p>
                        </div>
                        <p style={{ margin:0,fontSize:13,color:SC.textMid }}>{item.quantity} {item.unit}</p>
                        <p style={{ margin:0,fontSize:13,color:SC.textMid }}>{fmt(item.cost_price)}</p>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.teal }}>{fmt(cv)}</p>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.emerald }}>{fmt(rv)}</p>
                      </div>
                    )
                  })}

                {/* Totals row */}
                <div style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr',
                  padding:'13px 18px',gap:8,alignItems:'center',
                  background:SC.tealPale,borderTop:`2px solid ${SC.teal}` }}>
                  <p style={{ margin:0,fontSize:12,fontWeight:800,color:SC.tealDeep }}>TOTAL</p>
                  <p style={{ margin:0,fontSize:12,color:SC.textSoft }}>{fmtN(items.length)} items</p>
                  <p style={{ margin:0 }} />
                  <p style={{ margin:0,fontSize:13,fontWeight:800,color:SC.teal }}>{fmt(totalValue)}</p>
                  <p style={{ margin:0,fontSize:13,fontWeight:800,color:SC.emerald }}>{fmt(totalRetailVal)}</p>
                </div>
              </SoloCard>

              {/* Insight callout */}
              <div style={{ background:SC.tealPale,border:`1px solid ${SC.tealLight}`,
                borderRadius:14,padding:'14px 18px',display:'flex',gap:12 }}>
                <span style={{ fontSize:22,flexShrink:0 }}>💡</span>
                <div>
                  <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.tealDeep }}>Capital Insight</p>
                  <p style={{ margin:'4px 0 0',fontSize:12,color:SC.textMid,lineHeight:1.6 }}>
                    You have <strong>{fmt(totalValue)}</strong> tied up in stock. If you sold all at retail price,
                    potential revenue is <strong>{fmt(totalRetailVal)}</strong> —
                    a potential profit of <strong>{fmt(totalRetailVal-totalValue)}</strong>.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: SLOW MOVING                                                    */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='slow'&&(
        <div style={{ display:'flex',flexDirection:'column',gap:20 }}>
          <div style={{ background:`linear-gradient(135deg,#4C1D95,#5B21B6)`,
            borderRadius:16,padding:'18px 24px' }}>
            <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700,
              textTransform:'uppercase',letterSpacing:.8 }}>Slow-Moving Items</p>
            <p style={{ margin:'4px 0 0',fontSize:26,fontWeight:800,color:'#fff' }}>
              {staleItems.length} item{staleItems.length!==1?'s':''}
            </p>
            <p style={{ margin:'4px 0 0',fontSize:12,color:'rgba(255,255,255,.6)' }}>
              Not sold in the past {STALE_DAYS}+ days — risk of overstocking
            </p>
          </div>

          {staleItems.length===0?(
            <SoloCard style={{ padding:'48px 20px',textAlign:'center' }}>
              <p style={{ fontSize:44,margin:'0 0 10px' }}>🎉</p>
              <p style={{ margin:0,fontSize:16,fontWeight:700,color:SC.text }}>All items are selling well!</p>
              <p style={{ margin:'6px 0 0',fontSize:13,color:SC.textSoft }}>
                No slow-moving stock detected in the last {STALE_DAYS} days
              </p>
            </SoloCard>
          ):(
            <>
              {/* Summary insight */}
              <div style={{ background:'#EDE9FE',border:'1px solid #DDD6FE',borderRadius:14,
                padding:'14px 18px',display:'flex',gap:12 }}>
                <span style={{ fontSize:22,flexShrink:0 }}>💡</span>
                <div>
                  <p style={{ margin:0,fontSize:13,fontWeight:700,color:'#4C1D95' }}>Reduce Overstock Risk</p>
                  <p style={{ margin:'4px 0 0',fontSize:12,color:'#6D28D9',lineHeight:1.6 }}>
                    {staleItems.length} items haven't sold in {STALE_DAYS}+ days.
                    Consider running a discount, bundling with fast-sellers, or reducing reorder quantities.
                    Locked capital: <strong>
                      {fmt(staleItems.reduce((a,i)=>a+parseFloat(i.quantity||0)*parseFloat(i.cost_price||0),0))}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Slow items list */}
              <SoloCard style={{ overflow:'hidden',padding:0 }}>
                <div style={{ padding:'12px 18px',background:SC.tealPale,borderBottom:`1px solid ${SC.tealLight}` }}>
                  <div style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 100px',gap:8 }}>
                    {['Item','Qty','Days Idle','Value','Action'].map(h=>(
                      <p key={h} style={{ margin:0,fontSize:10,fontWeight:800,color:SC.tealDark,
                        textTransform:'uppercase',letterSpacing:.6 }}>{h}</p>
                    ))}
                  </div>
                </div>
                {staleItems.map((item,i)=>{
                  const msg=staleMsg(item)
                  const val=parseFloat(item.quantity||0)*parseFloat(item.cost_price||0)
                  const daysIdle=item.days_since_sold??item.days_in_stock
                  return (
                    <div key={item.id} style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 100px',
                      padding:'13px 18px',gap:8,alignItems:'center',
                      borderBottom:i<staleItems.length-1?`1px solid ${SC.border}`:'none',
                      background:i%2===0?SC.white:'#FAFFFE' }}>
                      <div>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text }}>{item.item_name}</p>
                        <p style={{ margin:'2px 0 0',fontSize:11,color:'#7C3AED',fontStyle:'italic' }}>{msg}</p>
                      </div>
                      <p style={{ margin:0,fontSize:13,color:SC.textMid }}>{item.quantity} {item.unit}</p>
                      <p style={{ margin:0,fontSize:13,fontWeight:700,
                        color:daysIdle>30?'#DC2626':daysIdle>14?'#D97706':'#7C3AED' }}>
                        {daysIdle}d
                      </p>
                      <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.teal }}>{fmt(val)}</p>
                      <button onClick={()=>{setEditItem(item);setShowForm(true);setTab('stock')}}
                        style={{ padding:'7px 12px',background:'#EDE9FE',color:'#5B21B6',
                          border:'none',borderRadius:8,fontSize:11,fontWeight:700,
                          cursor:'pointer',fontFamily:"'DM Sans',sans-serif" }}>
                        Update
                      </button>
                    </div>
                  )
                })}
              </SoloCard>
            </>
          )}
        </div>
      )}

      {/* ── Add/Edit Form Modal ── */}
      {showForm&&(
        <InventoryFormModal
          editItem={editItem}
          onClose={()=>{setShowForm(false);setEditItem(null)}}
          onSave={()=>{setShowForm(false);setEditItem(null);load()}}
        />
      )}
    </>
  )
}

// ─── Form Modal ───────────────────────────────────────────────────────────────
function InventoryFormModal({ editItem, onClose, onSave }) {
  const isEdit = !!editItem
  const fl = v => parseFloat(v)||0
  const [form,   setForm]   = useState(editItem ? {
    item_name:     editItem.item_name,
    quantity:      String(editItem.quantity),
    unit:          editItem.unit,
    cost_price:    String(editItem.cost_price||''),
    selling_price: String(editItem.selling_price||''),
    reorder_level: String(editItem.reorder_level||'5'),
    expiry_date:   editItem.expiry_date||'',
  } : { item_name:'',quantity:'',unit:'pcs',cost_price:'',selling_price:'',reorder_level:'',expiry_date:'' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const expensePreview = fl(form.quantity)>0&&fl(form.cost_price)>0
    ? fl(form.quantity)*fl(form.cost_price) : null

  const validate = () => {
    const e={}
    if (!form.item_name.trim())                          e.item_name     = 'Required'
    if (form.quantity===''||fl(form.quantity)<0)         e.quantity      = 'Required'
    if (!fl(form.cost_price)||fl(form.cost_price)<=0)    e.cost_price    = 'Required'
    if (!fl(form.selling_price)||fl(form.selling_price)<=0) e.selling_price = 'Required'
    if (form.reorder_level===''||fl(form.reorder_level)<0) e.reorder_level = 'Required'
    setErrors(e); return Object.keys(e).length===0
  }

  const submit = async e => {
    e.preventDefault()
    if (!validate()) { toast.error('Please fill in all required fields'); return }
    setSaving(true)
    try {
      const payload = {
        item_name: form.item_name.trim(), quantity: fl(form.quantity), unit: form.unit,
        cost_price: fl(form.cost_price), selling_price: fl(form.selling_price),
        reorder_level: fl(form.reorder_level), expiry_date: form.expiry_date||null,
      }
      let res
      if (isEdit) { res=await api.put(`/api/inventory/${editItem.id}`,payload); toast.success('Item updated!') }
      else        { res=await api.post('/api/inventory',payload);               toast.success('Item added!') }
      if (res.data.expense_created) {
        const exp=res.data.expense_created
        setTimeout(()=>toast(`💸 Auto-expense: ${exp.description} — ${new Intl.NumberFormat('en-NP',{style:'currency',currency:'NPR',maximumFractionDigits:0}).format(exp.amount)}`,{duration:5000}),700)
      }
      onSave()
    } catch (err) { toast.error(err?.response?.data?.error||'Failed to save') }
    finally { setSaving(false) }
  }

  const F = ({name,type='text',placeholder,children,min,max,step}) => (
    <div>
      <label style={{ display:'block',fontSize:11,fontWeight:700,color:SC.textSoft,
        textTransform:'uppercase',letterSpacing:.5,marginBottom:5 }}>{children}</label>
      <input name={name} type={type} value={form[name]} placeholder={placeholder}
        min={min} max={max} step={step}
        onChange={e=>{setForm(p=>({...p,[name]:e.target.value}));if(errors[name])setErrors(p=>({...p,[name]:null}))}}
        style={{ width:'100%',padding:'10px 12px',border:`1.5px solid ${errors[name]?'#DC2626':SC.border}`,
          borderRadius:10,fontSize:13,color:SC.text,outline:'none',boxSizing:'border-box',
          background:'#fff',fontFamily:"'DM Sans',sans-serif",transition:'border .15s' }}
        onFocus={e=>e.target.style.borderColor=SC.teal}
        onBlur={e=>e.target.style.borderColor=errors[name]?'#DC2626':SC.border}
      />
      {errors[name]&&<p style={{ margin:'4px 0 0',fontSize:11,color:'#DC2626',fontWeight:600 }}>⚠ {errors[name]}</p>}
    </div>
  )

  return (
    <>
      <div onClick={onClose} style={{ position:'fixed',inset:0,background:'rgba(6,78,59,.35)',
        zIndex:200,backdropFilter:'blur(4px)' }} />
      <div style={{ position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
        width:'min(520px,94vw)',maxHeight:'93vh',overflowY:'auto',
        background:'#fff',borderRadius:20,zIndex:201,fontFamily:"'DM Sans',sans-serif",
        boxShadow:'0 24px 64px rgba(6,78,59,.2)' }}>

        <div style={{ display:'flex',justifyContent:'center',paddingTop:10 }}>
          <div style={{ width:36,height:4,background:'#E5E7EB',borderRadius:99 }} />
        </div>
        <div style={{ padding:'14px 22px 26px' }}>
          <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8 }}>
            <h3 style={{ margin:0,fontSize:17,fontWeight:800,color:SC.tealDeep,
              fontFamily:"'DM Serif Display',serif" }}>
              {isEdit?'✏️ Edit Item':'📦 Add Item'}
            </h3>
            <button onClick={onClose} style={{ width:30,height:30,borderRadius:'50%',border:`1px solid ${SC.border}`,
              background:SC.bg,color:SC.textMid,cursor:'pointer',fontSize:13,
              display:'flex',alignItems:'center',justifyContent:'center' }}>✕</button>
          </div>
          <p style={{ margin:'0 0 16px',fontSize:12,color:'#D97706',fontWeight:600 }}>
            💸 {isEdit?'Increasing quantity will auto-record a restock expense'
              :'Adding stock will auto-record an expense under Supplies'}
          </p>

          <form onSubmit={submit} style={{ display:'flex',flexDirection:'column',gap:14 }}>
            <F name="item_name" placeholder="e.g. Tomatoes, Rice…">Item Name *</F>

            <div className="si-form2">
              <F name="quantity" type="number" min="0" step="any" placeholder="0">Quantity *</F>
              <div>
                <label style={{ display:'block',fontSize:11,fontWeight:700,color:SC.textSoft,
                  textTransform:'uppercase',letterSpacing:.5,marginBottom:5 }}>Unit *</label>
                <select name="unit" value={form.unit}
                  onChange={e=>setForm(p=>({...p,unit:e.target.value}))}
                  style={{ width:'100%',padding:'10px 12px',border:`1.5px solid ${SC.border}`,
                    borderRadius:10,fontSize:13,color:SC.text,background:'#fff',
                    outline:'none',fontFamily:"'DM Sans',sans-serif",cursor:'pointer' }}>
                  {UNITS.map(u=><option key={u}>{u}</option>)}
                </select>
              </div>
            </div>

            {expensePreview&&(
              <div style={{ background:'#FEF3C7',border:'1px solid #FDE68A',borderRadius:11,
                padding:'9px 14px' }}>
                <p style={{ margin:0,fontSize:12,fontWeight:600,color:'#92400E' }}>
                  💸 Auto-expense will be logged: <strong>{fmt(expensePreview)}</strong> under Supplies
                </p>
              </div>
            )}

            <div className="si-form2">
              <F name="cost_price" type="number" min="0" step="any" placeholder="Per unit">Cost Price (NPR) *</F>
              <F name="selling_price" type="number" min="0" step="any" placeholder="Per unit">Selling Price (NPR) *</F>
            </div>

            <F name="reorder_level" type="number" min="0" step="any" placeholder="e.g. 5">
              Reorder Level * <span style={{ fontWeight:400,color:SC.textSoft }}>(alert below this qty)</span>
            </F>

            <div>
              <label style={{ display:'block',fontSize:11,fontWeight:700,color:SC.textSoft,
                textTransform:'uppercase',letterSpacing:.5,marginBottom:5 }}>
                Expiry Date <span style={{ fontWeight:400 }}>(optional)</span>
              </label>
              <input name="expiry_date" type="date" value={form.expiry_date}
                onChange={e=>setForm(p=>({...p,expiry_date:e.target.value}))}
                style={{ width:'100%',padding:'10px 12px',border:`1.5px solid ${SC.border}`,
                  borderRadius:10,fontSize:13,color:SC.text,outline:'none',boxSizing:'border-box',
                  background:'#fff',fontFamily:"'DM Sans',sans-serif" }} />
              {form.expiry_date&&(()=>{
                const days=Math.ceil((new Date(form.expiry_date)-new Date())/86400000)
                if(days<0)  return <p style={{ margin:'4px 0 0',fontSize:11,color:'#DC2626',fontWeight:600 }}>⚠ Date is in the past!</p>
                if(days<=3) return <p style={{ margin:'4px 0 0',fontSize:11,color:'#EA580C',fontWeight:600 }}>⚠ Only {days} day{days!==1?'s':''} until expiry!</p>
                if(days<=7) return <p style={{ margin:'4px 0 0',fontSize:11,color:'#D97706',fontWeight:600 }}>⏳ Expires in {days} days</p>
                return <p style={{ margin:'4px 0 0',fontSize:11,color:SC.emerald,fontWeight:600 }}>✅ Expires in {days} days</p>
              })()}
            </div>

            <button type="submit" disabled={saving}
              style={{ padding:'13px',background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                color:'#fff',border:'none',borderRadius:12,fontWeight:700,fontSize:14,
                cursor:saving?'not-allowed':'pointer',opacity:saving?.7:1,
                display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                boxShadow:`0 4px 14px ${SC.teal}44`,fontFamily:"'DM Sans',sans-serif" }}>
              {saving?<Spin/>:(isEdit?'✏️ Update Item':'📦 Add Item')}
            </button>
          </form>
        </div>
      </div>
    </>
  )
}

const Spin = () => (
  <span style={{ width:16,height:16,border:'2px solid rgba(255,255,255,.4)',
    borderTop:'2px solid #fff',borderRadius:'50%',
    animation:'soloSpin .6s linear infinite',display:'inline-block' }} />
)
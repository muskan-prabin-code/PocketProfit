import { useState, useEffect, useRef, useCallback } from 'react'
import SoloLayout, { SC, fmt, SoloCard } from './SoloLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────
const QUICK_QS = [
  { icon:'📈', text:'How are my sales this month?' },
  { icon:'💰', text:'What is my profit margin?' },
  { icon:'💸', text:'Where am I spending the most?' },
  { icon:'📦', text:'Which items need restocking?' },
  { icon:'🏆', text:'What is my best selling product?' },
  { icon:'🎯', text:'Give me pricing advice' },
  { icon:'📉', text:'Why is my profit low?' },
  { icon:'🔮', text:'What should I restock this week?' },
]

const TYPE_CFG = {
  revenue:  { icon:'📈', col:'#0284C7', bg:'#E0F2FE' },
  profit:   { icon:'💰', col:'#059669', bg:'#D1FAE5' },
  expense:  { icon:'💸', col:'#E11D48', bg:'#FFE4E6' },
  inventory:{ icon:'📦', col:'#D97706', bg:'#FEF3C7' },
  product:  { icon:'🏆', col:'#7C3AED', bg:'#EDE9FE' },
  pricing:  { icon:'🎯', col:SC.teal,   bg:SC.tealLight },
  forecast: { icon:'🔮', col:'#0891B2', bg:'#E0F9FA' },
  warning:  { icon:'⚠️', col:'#EA580C', bg:'#FFF7ED' },
  tip:      { icon:'💡', col:'#D97706', bg:'#FEF3C7' },
}

const CONF_META = {
  high:   { col:'#059669', bg:'#D1FAE5', label:'HIGH'   },
  medium: { col:'#D97706', bg:'#FEF3C7', label:'MED'    },
  low:    { col:'#6B7280', bg:'#F3F4F6', label:'LOW'    },
}

// Fallback tips when AI is unavailable
const FALLBACK_TIPS = [
  { type:'revenue',  confidence:'high', confidence_pct:92,
    title:'Track Daily Revenue',
    description:'Businesses that record sales daily make 34% better financial decisions. Your dashboard shows real-time revenue — review it every morning.',
    action:'Set a 5-minute daily check-in to review yesterday\'s sales before starting work.' },
  { type:'expense', confidence:'high', confidence_pct:88,
    title:'Review Your Top 3 Expenses',
    description:'For most small businesses, 80% of costs come from just 3 categories. Identifying and negotiating these can cut total costs by 10–15%.',
    action:'Go to Expenses → Category Breakdown to see your highest cost categories.' },
  { type:'inventory', confidence:'medium', confidence_pct:74,
    title:'Reduce Slow-Moving Stock',
    description:'Items sitting unsold for 7+ days tie up capital and increase spoilage risk. A targeted 10% discount can recover cash quickly.',
    action:'Go to Inventory → Slow Moving to see which items need a discount or promotion.' },
  { type:'pricing', confidence:'medium', confidence_pct:71,
    title:'Check Your Profit Margin',
    description:'A healthy retail profit margin is 20–30%. If yours is below 15%, review your selling prices — even a 5% price increase on top items boosts profit significantly.',
    action:'In Sales → Peak Analysis, identify your top products and verify their margins.' },
  { type:'forecast', confidence:'low', confidence_pct:60,
    title:'Plan Ahead with Forecasts',
    description:'Businesses that plan stock 2–4 weeks ahead reduce stockouts by 45%. Your Revenue Forecast tab shows projected monthly revenue based on your trends.',
    action:'Visit Reports → Forecast to see your projected revenue for the next 3 months.' },
  { type:'tip', confidence:'medium', confidence_pct:78,
    title:'Loyalty Drives Growth',
    description:'Returning customers spend 67% more than new ones. Simple loyalty tactics — a discount for repeat purchases or a WhatsApp reminder — significantly increase retention.',
    action:'Identify your top 5 customers by revenue and offer them an exclusive deal this week.' },
]

// ─── Entry ────────────────────────────────────────────────────────────────────
export default function SoloInsightsPage() {
  return (
    <SoloLayout title="AI Insights">
      <InsightsContent />
    </SoloLayout>
  )
}

function InsightsContent() {
  const [tab, setTab] = useState('insights')

  const TABS = [
    { key:'insights', label:'✦ AI Insights'    },
    { key:'chat',     label:'💬 Business Chat' },
    { key:'history',  label:'🕐 History'       },
  ]
  const tabBtn = key => ({
    padding:'10px 20px', borderRadius:11, border:'none', cursor:'pointer',
    fontWeight:700, fontSize:13, display:'flex', alignItems:'center', gap:7,
    fontFamily:"'DM Sans',sans-serif", transition:'all .2s',
    background: tab===key ? SC.tealDeep : 'transparent',
    color:       tab===key ? '#fff'      : SC.textSoft,
    boxShadow:   tab===key ? `0 2px 12px ${SC.tealDeep}44` : 'none',
  })

  return (
    <>
      <style>{`
        @keyframes soloSpin   { to{transform:rotate(360deg)} }
        @keyframes soloBounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-7px)} }
        @keyframes msgIn      { from{opacity:0;transform:translateY(5px) scale(.97)} to{opacity:1;transform:none} }
        .si-msg   { animation: msgIn .22s ease both }
        .si-chip  { transition:all .15s; cursor:pointer }
        .si-chip:hover { border-color:${SC.teal}!important; background:${SC.tealLight}!important }
        .si-ins:hover { transform:translateY(-2px); box-shadow:0 8px 24px rgba(13,148,136,.12)!important }
        .si-ins { transition:transform .18s, box-shadow .18s }
        .si-ins-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:14px }
        .si-snap { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:20px }
        @media(max-width:700px){ .si-snap{grid-template-columns:1fr 1fr} }
        .si-hist-grid { display:flex; flex-direction:column; gap:12px }
        .si-accept-bar { display:flex; gap:8px; margin-top:12px; flex-wrap:wrap }
      `}</style>

      {/* ── Tabs ── */}
      <div style={{ display:'flex', gap:3, marginBottom:24, background:SC.white,
        borderRadius:14, padding:4, border:`1px solid ${SC.border}`,
        width:'fit-content', boxShadow:'0 1px 4px rgba(13,148,136,.06)' }}>
        {TABS.map(t => <button key={t.key} onClick={()=>setTab(t.key)} style={tabBtn(t.key)}>{t.label}</button>)}
      </div>

      {tab==='insights' && <InsightsTab />}
      {tab==='chat'     && <ChatTab />}
      {tab==='history'  && <HistoryTab />}
    </>
  )
}

// ─── TAB 1: AI INSIGHTS ──────────────────────────────────────────────────────
function InsightsTab() {
  const [insights,  setInsights]  = useState(null)
  const [loading,   setLoading]   = useState(false)
  const [source,    setSource]    = useState(null)
  const [accepted,  setAccepted]  = useState({})   // id → 'accepted'|'rejected'
  const [explore,   setExplore]   = useState(null)
  const [activeType,setActiveType]= useState('all')

  // Load cached tips on mount
  useEffect(() => {
    api.get('/api/insights/tips').then(r => {
      if (r.data?.tips) {
        setInsights({
          insights: r.data.tips,
          source:   r.data.source || 'rule',
          overall_health: 'average',
        })
        setSource(r.data.source || 'rule')
      }
    }).catch(() => {})
  }, [])

  const generate = async () => {
    setLoading(true)
    try {
      const r = await api.get('/api/insights')
      setInsights(r.data)
      setSource(r.data.source)
      setAccepted({})
      toast.success(r.data.source==='ai' ? '✨ AI insights ready!' : '📊 Smart analysis ready!')
    } catch (err) {
      // If /api/insights fails, we still want history to be persisted.
      // /api/insights/tips is simpler and (importantly) saves to DB too.
      try {
        const tr = await api.get('/api/insights/tips')
        const finalTips = (tr.data?.tips || FALLBACK_TIPS).map((t, idx) => ({
          ...t,
          id: t.id || `fallback-${idx}` // Ensure even fallback tips have a temporary ID for local state
        }))

        setInsights({
          insights: finalTips,
          source: tr.data?.source || 'rule',
          overall_health: 'average',
        })
        setSource(tr.data?.source || 'rule')
        toast('📋 Showing saved rule-based tips', { icon:'ℹ️' })
      } catch {
        // Last resort: show built-in hardcoded tips
        const fallbackWithIds = FALLBACK_TIPS.map((t, idx) => ({ ...t, id: `fallback-${idx}` }))
        setInsights({ insights: fallbackWithIds, source:'rule', overall_health:'average' })
        setSource('rule')
        toast('📊 Showing built-in business tips (saving may be unavailable)', { icon:'ℹ️' })
      }
    } finally { setLoading(false) }
  }

  const handleFeedback = async (decision, insight) => {
    const id = insight?.id
    if (!id) {
      toast.error('This recommendation cannot be saved (missing id).')
      return
    }

    setAccepted(p => ({ ...p, [id]: decision }))
    try {
      await api.post('/api/insights/feedback', {
        id:         id,
        title:      insight.title,
        type:       insight.type,
        decision:  decision,
        confidence: insight.confidence,
      })
    } catch {
      toast.error('Could not save feedback. Please try again.')
    }
    toast(decision==='accepted' ? '✅ Recommendation accepted' : '👍 Dismissed — noted for future', { duration:2000 })
  }

  const biz      = insights?.business_data || {}
  const allIns   = insights?.insights || []
  const types    = ['all', ...new Set(allIns.map(i => i.type))]
  const filtered = activeType==='all' ? allIns : allIns.filter(i => i.type===activeType)

  return (
    <div style={{ animation:'msgIn .3s ease both' }}>
      {/* Hero */}
      <div style={{ background:`linear-gradient(135deg,${SC.tealDeep} 0%,${SC.tealDark} 60%,#1E6B5E 100%)`,
        borderRadius:20, padding:'24px 28px', marginBottom:20, position:'relative', overflow:'hidden' }}>
        <div style={{ position:'absolute', right:-20, top:-20, width:140, height:140,
          borderRadius:'50%', background:'rgba(255,255,255,.04)' }} />
        <div style={{ position:'relative', zIndex:1, display:'flex', alignItems:'center',
          justifyContent:'space-between', flexWrap:'wrap', gap:16 }}>
          <div>
            <p style={{ color:'rgba(255,255,255,.55)', fontSize:11, margin:'0 0 3px', fontWeight:600 }}>
              Powered by Llama 3.2 via Ollama
            </p>
            <h2 style={{ color:'#fff', margin:'0 0 4px', fontSize:20, fontWeight:800,
              fontFamily:"'DM Serif Display',serif" }}>AI Business Insights</h2>
            <p style={{ color:'rgba(255,255,255,.5)', fontSize:12, margin:0, maxWidth:340 }}>
              Analyses your real sales, expenses & inventory · Always falls back if AI is offline
            </p>
          </div>
          <button onClick={generate} disabled={loading}
            style={{ padding:'12px 24px', background:'rgba(255,255,255,.95)', color:SC.tealDeep,
              border:'none', borderRadius:13, fontWeight:800, fontSize:14, flexShrink:0,
              display:'flex', alignItems:'center', gap:9,
              boxShadow:'0 4px 20px rgba(0,0,0,.2)', opacity:loading?.75:1,
              cursor:loading?'not-allowed':'pointer', fontFamily:"'DM Sans',sans-serif" }}>
            {loading ? <><Spin col={SC.tealDeep}/> Analysing…</> : <>✦ Generate Insights</>}
          </button>
        </div>
      </div>

      {/* Loading dots */}
      {loading && <LoadingDots />}

      {/* Snapshot stats */}
      {biz.month_revenue!==undefined && !loading && (
        <div className="si-snap">
          {[
            { l:'Revenue',     v:fmt(biz.month_revenue),  c:'#0284C7', bg:'#E0F2FE' },
            { l:'Profit',      v:fmt(biz.month_profit),   c:'#059669', bg:'#D1FAE5' },
            { l:'Expenses',    v:fmt(biz.month_expenses), c:'#E11D48', bg:'#FFE4E6' },
            { l:'Net Profit',  v:fmt(biz.net_profit),     c:(biz.net_profit||0)>=0?'#059669':'#E11D48', bg:(biz.net_profit||0)>=0?'#D1FAE5':'#FFE4E6' },
            { l:'Margin',      v:`${biz.profit_margin||0}%`, c:SC.amber,  bg:SC.amberL },
            { l:'Transactions',v:String(biz.transaction_count||0), c:SC.teal,   bg:SC.tealLight },
          ].map(s => (
            <div key={s.l} style={{ background:s.bg, borderRadius:13, padding:'13px 15px',
              border:`1px solid ${s.c}22` }}>
              <p style={{ margin:0, fontSize:10, color:s.c, fontWeight:700,
                textTransform:'uppercase', letterSpacing:.5 }}>{s.l}</p>
              <p style={{ margin:'4px 0 0', fontSize:17, fontWeight:800, color:s.c,
                fontFamily:"'DM Serif Display',serif" }}>{s.v}</p>
            </div>
          ))}
        </div>
      )}

      {/* Health banner */}
      {insights?.overall_health && !loading && (
        <div style={{ display:'flex', alignItems:'center', gap:12, padding:'13px 18px',
          borderRadius:14, marginBottom:18,
          background: insights.overall_health==='good' ? '#D1FAE5' : insights.overall_health==='average' ? SC.amberL : '#FFE4E6',
          border:`1px solid ${insights.overall_health==='good'?'#059669':insights.overall_health==='average'?SC.amber:'#E11D48'}33` }}>
          <span style={{ fontSize:22 }}>
            {insights.overall_health==='good'?'✅':insights.overall_health==='average'?'📊':'⚠️'}
          </span>
          <div style={{ flex:1 }}>
            <p style={{ margin:0, fontSize:13, fontWeight:700,
              color:insights.overall_health==='good'?'#059669':insights.overall_health==='average'?SC.amber:'#E11D48' }}>
              Business is {insights.overall_health==='good'?'Healthy':insights.overall_health==='average'?'Average':'Needs Attention'}
            </p>
            {insights.summary && <p style={{ margin:'3px 0 0', fontSize:12, color:SC.textMid }}>{insights.summary}</p>}
          </div>
          {/* Source badge */}
          <span style={{ fontSize:10, fontWeight:800, padding:'3px 10px', borderRadius:99,
            background: source==='ai' ? `linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})` : SC.tealLight,
            color: source==='ai' ? '#fff' : SC.tealDark }}>
            {source==='ai' ? '✨ AI' : source==='rule' ? '📋 Rule-Based' : '📊 Smart'}
          </span>
        </div>
      )}

      {/* Filter pills by type */}
      {allIns.length > 0 && !loading && (
        <div style={{ display:'flex', gap:7, flexWrap:'wrap', marginBottom:16 }}>
          {types.map(t => (
            <button key={t} onClick={()=>setActiveType(t)}
              className="si-chip"
              style={{ padding:'5px 13px', border:`1.5px solid ${activeType===t?SC.teal:SC.border}`,
                borderRadius:99, fontSize:11, fontWeight:700, cursor:'pointer',
                background:activeType===t?SC.tealLight:'#fff',
                color:activeType===t?SC.tealDeep:SC.textSoft,
                fontFamily:"'DM Sans',sans-serif" }}>
              {t==='all' ? 'All' : `${TYPE_CFG[t]?.icon||'•'} ${t.charAt(0).toUpperCase()+t.slice(1)}`}
              {t==='all' && <span style={{ marginLeft:5,opacity:.6 }}>{allIns.length}</span>}
            </button>
          ))}
        </div>
      )}

      {/* Insight cards */}
      {!loading && filtered.length > 0 && (
        <div>
          <p style={{ margin:'0 0 14px', fontSize:13, fontWeight:700, color:SC.textMid }}>
            {filtered.length} {activeType==='all'?'Total':activeType} Insight{filtered.length!==1?'s':''}
            {source==='rule' && <span style={{ marginLeft:8, fontSize:11, color:SC.textSoft, fontWeight:400 }}>
              (rule-based — tap Generate for AI analysis)
            </span>}
          </p>
          <div className="si-ins-grid">
            {filtered.map((ins, i) => {
              const cfg  = TYPE_CFG[ins.type] || TYPE_CFG.tip
              const conf = CONF_META[ins.confidence] || CONF_META.medium
              const pct  = ins.confidence_pct || (ins.confidence==='high'?85:ins.confidence==='medium'?65:45)
              const dec  = ins?.id ? accepted[ins.id] : undefined
              const canSave = !!ins?.id

              return (
                <div key={i} className="si-ins"
                  style={{ background:cfg.bg, border:`1px solid ${cfg.col}22`,
                    borderRadius:16, padding:'18px 20px', borderLeft:`3px solid ${cfg.col}`,
                    opacity: dec==='rejected' ? .55 : 1,
                    transition:'opacity .2s' }}>

                  {/* Header row */}
                  <div style={{ display:'flex', gap:10, alignItems:'flex-start', marginBottom:10 }}>
                    <div style={{ width:38, height:38, borderRadius:10, background:'rgba(255,255,255,.8)',
                      display:'flex', alignItems:'center', justifyContent:'center',
                      fontSize:19, flexShrink:0 }}>
                      {cfg.icon}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text }}>{ins.title}</p>
                      <div style={{ display:'flex', gap:6, marginTop:4, flexWrap:'wrap', alignItems:'center' }}>
                        {/* Category tag */}
                        <span style={{ fontSize:9, fontWeight:800, padding:'2px 8px', borderRadius:99,
                          background:'rgba(255,255,255,.7)', color:cfg.col,
                          textTransform:'uppercase', letterSpacing:.5 }}>
                          {ins.type}
                        </span>
                        {/* Confidence badge with % */}
                        <span style={{ fontSize:9, fontWeight:800, padding:'2px 8px', borderRadius:99,
                          background:conf.bg, color:conf.col }}>
                          {conf.label} · {pct}%
                        </span>
                        {/* Accepted/rejected indicator */}
                        {dec && (
                          <span style={{ fontSize:9, fontWeight:800, padding:'2px 8px', borderRadius:99,
                            background: dec==='accepted'?'#D1FAE5':'#F3F4F6',
                            color: dec==='accepted'?'#059669':'#6B7280' }}>
                            {dec==='accepted'?'✅ Accepted':'✗ Dismissed'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Confidence bar */}
                  <div style={{ height:4, background:'rgba(255,255,255,.5)', borderRadius:99,
                    marginBottom:12, overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${pct}%`, background:cfg.col,
                      borderRadius:99, transition:'width .6s ease' }} />
                  </div>

                  {/* Description */}
                  <p style={{ margin:'0 0 10px', fontSize:12, color:SC.textMid, lineHeight:1.7 }}>
                    {ins.description}
                  </p>

                  {/* Action callout */}
                  {ins.action && (
                    <div style={{ background:'rgba(255,255,255,.65)', borderRadius:10,
                      padding:'9px 12px', borderLeft:`2px solid ${cfg.col}`, marginBottom:12 }}>
                      <p style={{ margin:0, fontSize:11, fontWeight:700, color:SC.text }}>
                        👉 {ins.action}
                      </p>
                    </div>
                  )}

                  {/* Accept / Reject buttons */}
                  {!dec ? (
                    <div className="si-accept-bar">
                      <button
                        onClick={()=>handleFeedback('accepted',ins)}
                        disabled={!canSave}
                        style={{ flex:1, padding:'8px 12px', background:SC.tealDeep, color:'#fff',
                          border:'none', borderRadius:9, fontSize:12, fontWeight:700,
                          opacity:canSave?1:0.6, cursor:canSave?'pointer':'not-allowed',
                          fontFamily:"'DM Sans',sans-serif",
                          display:'flex', alignItems:'center', justifyContent:'center', gap:5 }}>
                        ✅ Accept
                      </button>
                      <button
                        onClick={()=>handleFeedback('rejected',ins)}
                        disabled={!canSave}
                        style={{ flex:1, padding:'8px 12px', background:'rgba(255,255,255,.7)',
                          color:SC.textMid, border:`1px solid ${SC.border}`, borderRadius:9,
                          fontSize:12, fontWeight:700, cursor:'pointer',
                          opacity:canSave?1:0.6, cursor:canSave?'pointer':'not-allowed',
                          fontFamily:"'DM Sans',sans-serif" }}>
                        ✕ Dismiss
                      </button>
                      <button onClick={()=>setExplore(ins)}
                        style={{ flex:1, padding:'8px 12px', background:'#fff',
                          color:SC.tealDeep, border:`1px solid ${SC.teal}44`, borderRadius:9,
                          fontSize:12, fontWeight:700, cursor:'pointer',
                          fontFamily:"'DM Sans',sans-serif" }}>
                        🔎 Explore
                      </button>
                    </div>
                  ) : (
                    <div style={{ display:'flex', gap:8, marginTop:12 }}>
                      <button
                        onClick={()=>setAccepted(p => { const n = { ...p }; delete n[ins.id]; return n })}
                        style={{ flex:1, padding:'7px 12px', background:'transparent',
                          color:SC.textSoft, border:`1px dashed ${SC.border}`, borderRadius:9,
                          fontSize:11, fontWeight:600, cursor:'pointer',
                          fontFamily:"'DM Sans',sans-serif" }}>
                        Undo
                      </button>
                      <button onClick={()=>setExplore(ins)}
                        style={{ flex:1, padding:'7px 12px', background:'#fff',
                          color:SC.tealDeep, border:`1px solid ${SC.teal}44`, borderRadius:9,
                          fontSize:11, fontWeight:700, cursor:'pointer',
                          fontFamily:"'DM Sans',sans-serif" }}>
                        🔎 Explore
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Top products */}
      {!loading && biz.top_products?.length > 0 && (
        <SoloCard style={{ padding:'20px 22px', marginTop:20 }}>
          <h3 style={{ margin:'0 0 14px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
            🏆 Top Products This Month
          </h3>
          {biz.top_products.slice(0,5).map((p,i) => (
            <div key={i} style={{ display:'flex', alignItems:'center', gap:12, marginBottom:8,
              padding:'10px 12px', borderRadius:10, background:SC.tealPale }}>
              <span style={{ fontSize:18 }}>{['🥇','🥈','🥉','4️⃣','5️⃣'][i]}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text,
                  overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</p>
                <p style={{ margin:0, fontSize:10, color:SC.textSoft }}>{p.qty} units</p>
              </div>
              <div style={{ textAlign:'right' }}>
                <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.teal }}>{fmt(p.revenue)}</p>
                <p style={{ margin:0, fontSize:10, fontWeight:700,
                  color:p.profit>=0?SC.emerald:'#E11D48' }}>
                  {p.profit>=0?'+':''}{fmt(p.profit)}
                </p>
              </div>
            </div>
          ))}
        </SoloCard>
      )}

      {/* Empty CTA */}
      {!insights && !loading && (
        <SoloCard style={{ padding:'50px 20px', textAlign:'center' }}>
          <div style={{ fontSize:52, marginBottom:14 }}>🤖</div>
          <p style={{ margin:0, fontSize:17, fontWeight:800, color:SC.text,
            fontFamily:"'DM Serif Display',serif" }}>Ready to Analyse</p>
          <p style={{ margin:'8px auto 20px', fontSize:13, color:SC.textMid, maxWidth:320 }}>
            Generate personalised AI recommendations based on your real business data.
            If AI is offline, smart rule-based tips are always available.
          </p>
          <button onClick={generate}
            style={{ padding:'13px 28px', background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
              color:'#fff', border:'none', borderRadius:14, fontWeight:700, fontSize:14,
              cursor:'pointer', fontFamily:"'DM Sans',sans-serif",
              boxShadow:`0 4px 14px ${SC.teal}44` }}>
            ✦ Generate Now
          </button>
        </SoloCard>
      )}

      {insights && (
        <p style={{ textAlign:'center', fontSize:10, color:SC.textSoft, margin:'16px 0 0', fontWeight:600 }}>
          {source==='ai'
            ? '✨ Powered by Llama 3.2 via Ollama · Tap Accept/Dismiss to train your preferences'
            : '📋 Rule-based tips · Tap Generate for full AI insights'}
        </p>
      )}

      {/* Explore modal (Chapter 4: accept/dismiss/explore) */}
      {explore && (
        <div
          onClick={()=>setExplore(null)}
          style={{
            position:'fixed', inset:0, zIndex:9999,
            background:'rgba(0,0,0,.45)', backdropFilter:'blur(3px)',
            display:'flex', alignItems:'center', justifyContent:'center',
            padding:'18px'
          }}>
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width:'min(720px, 96vw)', maxHeight:'86vh', overflowY:'auto',
              background:'#fff', borderRadius:18, boxShadow:'0 24px 64px rgba(0,0,0,.22)',
              padding:18
            }}>
            {(() => {
              const mCfg = TYPE_CFG[explore.type] || TYPE_CFG.tip
              const mConf = CONF_META[explore.confidence] || CONF_META.medium
              const mPct = explore.confidence_pct || (explore.confidence==='high'?85:explore.confidence==='medium'?65:45)

              return (
                <>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:12, marginBottom:12 }}>
                    <div style={{ flex:1 }}>
                      <h3 style={{ margin:0, fontSize:16, fontWeight:900, color:SC.tealDeep }}>{explore.title}</h3>
                      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:8, alignItems:'center' }}>
                        <span style={{ fontSize:9, fontWeight:800, padding:'2px 8px', borderRadius:99,
                          background:'rgba(0,0,0,.03)', color:mCfg.col, textTransform:'uppercase', letterSpacing:.5 }}>
                          {explore.type}
                        </span>
                        <span style={{ fontSize:9, fontWeight:800, padding:'2px 8px', borderRadius:99,
                          background:mConf.bg, color:mConf.col }}>
                          {mConf.label} · {mPct}%
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={()=>setExplore(null)}
                      style={{ width:32, height:32, borderRadius:'50%', border:`1px solid ${SC.border}`,
                        background:SC.white, cursor:'pointer', fontWeight:900, color:SC.textMid }}>
                      ✕
                    </button>
                  </div>

                  {explore.description && (
                    <p style={{ margin:'8px 0 12px', color:SC.textMid, fontSize:13, lineHeight:1.8 }}>
                      {explore.description}
                    </p>
                  )}

                  {explore.action && (
                    <div style={{
                      background:'rgba(13,148,136,.06)',
                      border:`1px solid ${SC.teal}33`,
                      borderRadius:12, padding:'10px 12px',
                      marginBottom:12
                    }}>
                      <p style={{ margin:0, fontSize:12, color:SC.text, fontWeight:800 }}>
                        👉 Recommended action
                      </p>
                      <p style={{ margin:'4px 0 0', fontSize:12, color:SC.textMid, lineHeight:1.7 }}>
                        {explore.action}
                      </p>
                    </div>
                  )}

                  <div style={{ background:SC.tealPale, border:`1px solid ${SC.tealLight}`, borderRadius:12, padding:'10px 12px' }}>
                    <p style={{ margin:0, fontSize:12, color:SC.tealDeep, fontWeight:800 }}>
                      Next step
                    </p>
                    <p style={{ margin:'4px 0 0', fontSize:12, color:SC.textSoft, lineHeight:1.7 }}>
                      Use Accept or Dismiss on the card to save feedback to <code>AI_INSIGHTS</code>. Your preferences will be used in future AI generations.
                    </p>
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── TAB 2: BUSINESS CHAT ────────────────────────────────────────────────────
function ChatTab() {
  const [messages, setMessages] = useState([{
    role:'assistant',
    text:"Hi! 👋 I'm your AI business advisor. I have access to your real sales, expenses and inventory data. Ask me anything — or tap a quick question below!",
    ts: new Date(),
  }])
  const [input,   setInput]   = useState('')
  const [loading, setLoading] = useState(false)
  const [source,  setSource]  = useState(null)
  const bottomRef = useRef(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages])

  const send = async text => {
    const q = (text || input).trim()
    if (!q || loading) return
    setInput('')
    setMessages(prev => [...prev, { role:'user', text:q, ts:new Date() }])
    setLoading(true)
    try {
      const r = await api.post('/api/insights/chat', { message:q })
      setSource(r.data.source)
      setMessages(prev => [...prev, {
        role:'assistant', text:r.data.reply, ts:new Date(),
        isAI:r.data.source==='ai', source:r.data.source,
      }])
    } catch {
      setMessages(prev => [...prev, {
        role:'assistant',
        text:"Sorry, I couldn't connect right now. Make sure Ollama is running (`ollama serve`) and try again. In the meantime, try the AI Insights tab for smart business tips.",
        ts:new Date(), isError:true,
      }])
    } finally { setLoading(false) }
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'calc(100vh - 210px)', minHeight:480 }}>
      {source && (
        <div style={{ display:'flex', justifyContent:'center', marginBottom:12 }}>
          <span style={{ fontSize:11, fontWeight:700, padding:'4px 14px', borderRadius:99,
            background: source==='ai'?`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`:SC.tealLight,
            color: source==='ai'?'#fff':SC.tealDark }}>
            {source==='ai'?'✨ Powered by Llama AI':'📊 Smart rule-based analysis'}
          </span>
        </div>
      )}

      {/* Quick questions */}
      <div style={{ marginBottom:14 }}>
        <p style={{ margin:'0 0 9px', fontSize:11, fontWeight:700, color:SC.textSoft,
          textTransform:'uppercase', letterSpacing:.6 }}>Quick Questions</p>
        <div style={{ display:'flex', flexWrap:'wrap', gap:7 }}>
          {QUICK_QS.map((q,i) => (
            <button key={i} className="si-chip" onClick={()=>send(q.text)} disabled={loading}
              style={{ padding:'7px 13px', border:`1px solid ${SC.border}`, borderRadius:99,
                background:SC.white, fontSize:12, fontWeight:600, color:SC.textMid,
                display:'flex', alignItems:'center', gap:6, opacity:loading?.6:1,
                fontFamily:"'DM Sans',sans-serif" }}>
              <span style={{ fontSize:14 }}>{q.icon}</span>{q.text}
            </button>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex:1, overflowY:'auto', display:'flex', flexDirection:'column',
        gap:12, padding:'4px 2px', marginBottom:14 }}>
        {messages.map((m,i) => (
          <div key={i} className="si-msg"
            style={{ display:'flex', justifyContent:m.role==='user'?'flex-end':'flex-start', gap:10 }}>
            {m.role==='assistant' && (
              <div style={{ width:34, height:34, borderRadius:'50%', flexShrink:0, alignSelf:'flex-end',
                background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
                display:'flex', alignItems:'center', justifyContent:'center', fontSize:16 }}>🤖</div>
            )}
            <div style={{ maxWidth:'72%', padding:'12px 16px',
              borderRadius: m.role==='user'?'18px 18px 4px 18px':'18px 18px 18px 4px',
              background: m.role==='user'
                ? `linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`
                : m.isError ? '#FFE4E6' : SC.white,
              color:       m.role==='user' ? '#fff' : SC.text,
              border:      m.role==='user' ? 'none' : m.isError ? '1px solid #FCA5A5' : `1px solid ${SC.border}`,
              boxShadow:   m.role==='user' ? `0 4px 16px ${SC.tealDeep}44` : '0 1px 6px rgba(0,0,0,.05)' }}>
              <p style={{ margin:0, fontSize:13, lineHeight:1.65, whiteSpace:'pre-wrap' }}>{m.text}</p>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
                marginTop:6, gap:8 }}>
                <p style={{ margin:0, fontSize:9, opacity:.45, fontWeight:600 }}>
                  {m.ts?.toLocaleTimeString('en-NP',{hour:'2-digit',minute:'2-digit'})}
                </p>
                {m.isAI && (
                  <span style={{ fontSize:9, fontWeight:700, padding:'1px 6px', borderRadius:99,
                    background:SC.tealLight, color:SC.teal }}>AI</span>
                )}
                {m.source==='rule' && (
                  <span style={{ fontSize:9, fontWeight:700, padding:'1px 6px', borderRadius:99,
                    background:'#F3F4F6', color:'#6B7280' }}>Rule</span>
                )}
              </div>
            </div>
            {m.role==='user' && (
              <div style={{ width:34, height:34, borderRadius:'50%', flexShrink:0, alignSelf:'flex-end',
                background:`linear-gradient(135deg,${SC.teal},#14B8A6)`,
                display:'flex', alignItems:'center', justifyContent:'center', fontSize:16 }}>👤</div>
            )}
          </div>
        ))}
        {loading && (
          <div className="si-msg" style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:34, height:34, borderRadius:'50%',
              background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
              display:'flex', alignItems:'center', justifyContent:'center', fontSize:16 }}>🤖</div>
            <div style={{ background:SC.white, border:`1px solid ${SC.border}`,
              borderRadius:'18px 18px 18px 4px', padding:'12px 16px',
              display:'flex', gap:5, alignItems:'center' }}>
              {[0,1,2].map(ii => (
                <div key={ii} style={{ width:7, height:7, borderRadius:'50%', background:SC.teal,
                  animation:'soloBounce .8s ease infinite', animationDelay:`${ii*0.18}s` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ background:SC.white, border:`1px solid ${SC.border}`, borderRadius:16,
        padding:'12px 14px', display:'flex', gap:10, alignItems:'flex-end',
        boxShadow:`0 -2px 12px ${SC.teal}08` }}>
        <textarea value={input} onChange={e=>setInput(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}
          placeholder="Ask anything about your business…"
          rows={1} disabled={loading}
          style={{ flex:1, border:'none', outline:'none', resize:'none',
            fontFamily:"'DM Sans',sans-serif", fontSize:13, color:SC.text,
            background:'transparent', lineHeight:1.5, maxHeight:100, overflowY:'auto' }} />
        <button onClick={()=>send()} disabled={loading||!input.trim()}
          style={{ width:40, height:40, borderRadius:12, border:'none', flexShrink:0,
            background: input.trim()&&!loading
              ? `linear-gradient(135deg,${SC.teal},${SC.tealDeep})` : SC.border,
            color: input.trim()&&!loading?'#fff':SC.textSoft,
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:17, transition:'all .2s', cursor:input.trim()&&!loading?'pointer':'not-allowed' }}>
          {loading ? <Spin col='#fff'/> : '↑'}
        </button>
      </div>
      <p style={{ textAlign:'center', fontSize:10, color:SC.textSoft, margin:'6px 0 0', fontWeight:600 }}>
        Enter to send · Shift+Enter for new line
      </p>
    </div>
  )
}

// ─── TAB 3: AI INSIGHT HISTORY ───────────────────────────────────────────────
function HistoryTab() {
  const [history,  setHistory]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [filter,   setFilter]   = useState('all')  // all | accepted | rejected

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await api.get('/api/insights/history')
      setHistory(r.data.history || [])
    } catch {
      // If endpoint not yet built, show empty gracefully
      setHistory([])
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = filter==='all' ? history : history.filter(h => h.decision===filter)

  const FILTER_OPTS = [
    { k:'all',      l:'All'      },
    { k:'accepted', l:'✅ Accepted' },
    { k:'rejected', l:'✕ Dismissed' },
  ]

  const fmtRelative = iso => {
    const d = new Date(iso), now = new Date()
    const days = Math.floor((now-d)/86400000)
    if (days===0) return 'Today'
    if (days===1) return 'Yesterday'
    if (days<7)   return `${days} days ago`
    return d.toLocaleDateString('en-NP',{month:'short',day:'numeric'})
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center',
        marginBottom:18, flexWrap:'wrap', gap:10 }}>
        <div>
          <h2 style={{ margin:0, fontSize:18, fontWeight:800, color:SC.tealDeep,
            fontFamily:"'DM Serif Display',serif" }}>Insight History</h2>
          <p style={{ margin:'2px 0 0', fontSize:12, color:SC.textSoft }}>
            All past AI recommendations — accepted, dismissed, or pending
          </p>
        </div>
        <div style={{ display:'flex', gap:6 }}>
          {FILTER_OPTS.map(f => (
            <button key={f.k} onClick={()=>setFilter(f.k)}
              style={{ padding:'7px 14px', border:`1.5px solid ${filter===f.k?SC.teal:SC.border}`,
                borderRadius:9, fontSize:11, fontWeight:700, cursor:'pointer',
                background:filter===f.k?SC.tealLight:SC.white,
                color:filter===f.k?SC.tealDeep:SC.textSoft,
                fontFamily:"'DM Sans',sans-serif" }}>
              {f.l}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:200, gap:12 }}>
          <Spin col={SC.teal} size={22} />
          <span style={{ color:SC.textMid, fontSize:14, fontWeight:600 }}>Loading history…</span>
        </div>
      ) : filtered.length===0 ? (
        <SoloCard style={{ padding:'56px 20px', textAlign:'center' }}>
          <p style={{ fontSize:44, marginBottom:10 }}>🕐</p>
          <p style={{ margin:0, fontSize:16, fontWeight:700, color:SC.text }}>
            {filter==='all' ? 'No insight history yet' : `No ${filter} insights`}
          </p>
          <p style={{ margin:'6px 0 0', fontSize:13, color:SC.textSoft }}>
            {filter==='all'
              ? 'Generate AI insights and accept or dismiss them — they\'ll appear here'
              : 'Try changing the filter above'}
          </p>
        </SoloCard>
      ) : (
        <div className="si-hist-grid">
          {filtered.map((item, i) => {
            const cfg  = TYPE_CFG[item.type] || TYPE_CFG.tip
            const conf = CONF_META[item.confidence] || CONF_META.medium
            const pct  = item.confidence_pct || (item.confidence==='high'?85:item.confidence==='medium'?65:45)
            return (
              <SoloCard key={i} style={{ padding:'16px 18px',
                border:`1px solid ${item.decision==='accepted'?SC.teal+33:item.decision==='rejected'?'#E5E7EB':SC.border}`,
                background: item.decision==='accepted'?SC.tealPale:SC.white,
                opacity: item.decision==='rejected'?0.65:1 }}>
                <div style={{ display:'flex', gap:12, alignItems:'flex-start' }}>
                  <div style={{ width:36, height:36, borderRadius:10, background:cfg.bg,
                    display:'flex', alignItems:'center', justifyContent:'center',
                    fontSize:18, flexShrink:0 }}>
                    {cfg.icon}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', justifyContent:'space-between',
                      alignItems:'flex-start', gap:8, flexWrap:'wrap' }}>
                      <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text }}>{item.title}</p>
                      {item.decision && (
                        <span style={{ fontSize:10, fontWeight:800, padding:'2px 9px', borderRadius:99, flexShrink:0,
                          background:item.decision==='accepted'?SC.tealLight:'#F3F4F6',
                          color:item.decision==='accepted'?SC.tealDeep:'#6B7280' }}>
                          {item.decision==='accepted'?'✅ Accepted':'✕ Dismissed'}
                        </span>
                      )}
                    </div>
                    <div style={{ display:'flex', gap:7, marginTop:5, flexWrap:'wrap' }}>
                      <span style={{ fontSize:9, fontWeight:700, padding:'2px 8px', borderRadius:99,
                        background:cfg.bg, color:cfg.col, textTransform:'uppercase' }}>
                        {item.type}
                      </span>
                      <span style={{ fontSize:9, fontWeight:700, padding:'2px 8px', borderRadius:99,
                        background:conf.bg, color:conf.col }}>
                        {conf.label} · {pct}%
                      </span>
                      <span style={{ fontSize:9, fontWeight:600, color:SC.textSoft }}>
                        {item.source==='ai'?'✨ AI':'📋 Rule-Based'}
                      </span>
                      <span style={{ fontSize:9, fontWeight:600, color:SC.textSoft }}>
                        {fmtRelative(item.created_at||item.generated_at||new Date().toISOString())}
                      </span>
                    </div>
                    {item.description && (
                      <p style={{ margin:'8px 0 0', fontSize:12, color:SC.textMid, lineHeight:1.6 }}>
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>
              </SoloCard>
            )
          })}
        </div>
      )}

      {/* Backend note */}
      <div style={{ background:SC.tealPale, border:`1px solid ${SC.tealLight}`,
        borderRadius:12, padding:'12px 16px', marginTop:20, display:'flex', gap:10 }}>
        <span style={{ fontSize:18, flexShrink:0 }}>ℹ️</span>
        <p style={{ margin:0, fontSize:11, color:SC.tealDark, lineHeight:1.6 }}>
          History requires a <code>/api/insights/history</code> backend endpoint that reads from the{' '}
          <code>AI_INSIGHTS</code> table. Feedback (accept/reject) is saved via{' '}
          <code>POST /api/insights/feedback</code>. Both endpoints correspond to the ERD and class diagram in Chapter 4.
        </p>
      </div>
    </div>
  )
}

// ─── Shared helpers ───────────────────────────────────────────────────────────
const Spin = ({ col = SC.teal, size = 15 }) => (
  <span style={{ width:size, height:size,
    border:`2.5px solid ${col}44`, borderTop:`2.5px solid ${col}`,
    borderRadius:'50%', animation:'soloSpin .7s linear infinite', display:'inline-block' }} />
)

const LoadingDots = () => (
  <div style={{ background:SC.tealPale, border:`1px solid ${SC.tealLight}`, borderRadius:16,
    padding:'22px', marginBottom:20, textAlign:'center' }}>
    <div style={{ display:'flex', justifyContent:'center', gap:6, marginBottom:10 }}>
      {[0,1,2,3].map(i => (
        <div key={i} style={{ width:8, height:8, borderRadius:'50%', background:SC.teal,
          animation:'soloBounce .8s ease infinite', animationDelay:`${i*0.15}s` }} />
      ))}
    </div>
    <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.tealDeep }}>
      AI is analysing your business data…
    </p>
    <p style={{ margin:'4px 0 0', fontSize:11, color:SC.textSoft }}>
      This may take 15–30 seconds · Smart tips ready if AI is offline
    </p>
  </div>
)
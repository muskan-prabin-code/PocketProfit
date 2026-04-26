import { useState, useEffect, useCallback } from 'react'
import VendorLayout, { C, Card, SecTitle, Loader, fmt } from './VendorLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

const TYPE_CFG = {
  revenue:  { icon:'📈', col:C.amber,   bg:C.amberL   },
  profit:   { icon:'💰', col:C.emerald, bg:C.emeraldL  },
  expense:  { icon:'💸', col:C.rose,    bg:C.roseL     },
  inventory:{ icon:'📦', col:C.sky,     bg:C.skyL      },
  product:  { icon:'🏆', col:C.orange,  bg:C.orangeL   },
  warning:  { icon:'⚠️', col:C.orange,  bg:C.orangeL   },
  tip:      { icon:'💡', col:C.amber,   bg:C.amberL    },
  pricing:  { icon:'🎯', col:C.sky,     bg:C.skyL      },
  forecast: { icon:'🔮', col:C.emerald, bg:C.emeraldL  },
}

const ACTION_COLOR = { raise:'#dc2626', lower:'#2563eb', keep:'#059669' }
const ACTION_LABEL_EN = { raise:'Raise Price', lower:'Lower Price', keep:'Price OK' }
const ACTION_LABEL_NP = { raise:'मूल्य बढाउनुहोस्', lower:'मूल्य घटाउनुहोस्', keep:'मूल्य ठीक छ' }

export default function VendorInsightsPage() {
  return <VendorLayout title="AI Tips"><InsightsContent /></VendorLayout>
}

// ─────────────────────────────────────────────────────────────────────────────
function InsightsContent() {
  const [insights,  setInsights]  = useState(null)
  const [quickTips, setQuickTips] = useState([])
  const [tipsLoad,  setTipsLoad]  = useState(true)
  const [loading,   setLoading]   = useState(false)
  const [source,    setSource]    = useState(null)
  const [lang,      setLang]      = useState('en')    // 'en' | 'np'

  // Load quick tips whenever lang changes
  const loadTips = useCallback(async (l) => {
    setTipsLoad(true)
    try {
      const r = await api.get('/api/insights/tips', { params: { lang: l } })
      setQuickTips(r.data.tips || [])
    } catch { setQuickTips([]) }
    finally  { setTipsLoad(false) }
  }, [])

  useEffect(() => { loadTips(lang) }, [lang, loadTips])

  const generate = async () => {
    setLoading(true)
    setInsights(null)
    try {
      const r = await api.get('/api/insights', { params: { lang } })
      setInsights(r.data)
      setSource(r.data.source)
      const msg = lang === 'np'
        ? (r.data.source === 'ai' ? '✨ AI सुझाव तयार!' : '📊 स्मार्ट विश्लेषण तयार!')
        : (r.data.source === 'ai' ? '✨ AI insights ready!' : '📊 Smart analysis ready!')
      toast.success(msg)
    } catch {
      toast.error(lang === 'np' ? 'सुझाव लोड गर्न सकिएन' : 'Failed to generate insights')
    } finally {
      setLoading(false)
    }
  }

  const biz = insights?.business_data || {}
  const ne  = lang === 'np'

  return (
    <div className="vl-fade">

      {/* ── Header with language toggle ───────────────────────────────────── */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',
        marginBottom:20,flexWrap:'wrap',gap:12}}>
        <SecTitle sub={ne ? 'तपाईंको व्यापारको लागि AI सुझाव' : 'AI-powered tips for your business'}>
          ✦ {ne ? 'AI व्यापार सुझाव' : 'AI Business Tips'}
        </SecTitle>

        {/* Language toggle */}
        <div style={{display:'flex',gap:0,border:`1.5px solid ${C.border}`,borderRadius:10,overflow:'hidden'}}>
          {[
            { v:'en', label:'English' },
            { v:'np', label:'नेपाली'  },
          ].map(l => (
            <button key={l.v} onClick={() => setLang(l.v)}
              style={{
                padding:'9px 18px',border:'none',cursor:'pointer',fontSize:12,fontWeight:700,
                background: lang === l.v
                  ? `linear-gradient(135deg,${C.amber},${C.coral})`
                  : '#fff',
                color: lang === l.v ? '#fff' : C.textMid,
                transition:'all .15s',
              }}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Generate hero card ────────────────────────────────────────────── */}
      <div style={{
        background:`linear-gradient(135deg,${C.amberD} 0%,${C.amber} 55%,${C.coral} 100%)`,
        borderRadius:20,padding:'26px 28px',marginBottom:22,
        position:'relative',overflow:'hidden',
      }}>
        <div style={{position:'absolute',right:-20,top:-20,width:130,height:130,
          borderRadius:'50%',background:'rgba(255,255,255,.07)'}} />
        <div style={{position:'relative',zIndex:1,display:'flex',alignItems:'center',
          justifyContent:'space-between',flexWrap:'wrap',gap:16}}>
          <div>
            <p style={{color:'rgba(255,255,255,.65)',fontSize:12,margin:'0 0 4px',fontWeight:600}}>
              {ne ? 'Llama AI द्वारा संचालित' : 'Powered by Llama AI via Ollama'}
            </p>
            <h2 className="vd" style={{color:'#fff',margin:'0 0 5px',fontSize:20,fontWeight:700}}>
              {ne ? 'AI विश्लेषण' : 'AI Business Analysis'}
            </h2>
            <p style={{color:'rgba(255,255,255,.6)',fontSize:12,margin:0,maxWidth:320}}>
              {ne
                ? 'तपाईंको बिक्री, खर्च र स्टकको विश्लेषण गरेर व्यक्तिगत सुझाव दिन्छ'
                : 'Analyses your real sales, expenses & inventory for personalised tips'}
            </p>
          </div>
          <button onClick={generate} disabled={loading} className="vl-btn"
            style={{
              padding:'13px 24px',background:'rgba(255,255,255,.95)',
              color:C.amberD,border:'none',borderRadius:14,fontWeight:800,fontSize:14,
              flexShrink:0,cursor:'pointer',display:'flex',alignItems:'center',gap:9,
              boxShadow:'0 4px 20px rgba(0,0,0,.2)',opacity:loading ? .75 : 1,
              transition:'all .15s',
            }}>
            {loading ? (
              <>
                <Spin col={C.amberD} />
                {ne ? 'विश्लेषण गर्दैछ...' : 'Analysing...'}
              </>
            ) : (ne ? '✦ सुझाव प्राप्त गर्नुहोस्' : '✦ Generate Tips')}
          </button>
        </div>
      </div>

      {/* ── Loading animation ─────────────────────────────────────────────── */}
      {loading && (
        <Card style={{padding:'32px 20px',marginBottom:20,textAlign:'center',
          background:C.amberL,border:`1px solid ${C.amber}44`}}>
          <div style={{display:'flex',justifyContent:'center',gap:6,marginBottom:12}}>
            {[0,1,2,3].map(i => (
              <div key={i} style={{width:8,height:8,borderRadius:'50%',background:C.amber,
                animation:'viBounce .8s ease infinite',animationDelay:`${i*0.15}s`}} />
            ))}
          </div>
          <style>{`@keyframes viBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}`}</style>
          <p style={{margin:0,fontSize:13,fontWeight:700,color:C.amberD}}>
            {ne ? 'व्यापारको डाटा विश्लेषण गर्दैछ...' : 'Analysing your business data...'}
          </p>
          <p style={{margin:'4px 0 0',fontSize:11,color:C.textMid}}>
            {ne ? '१५-३० सेकेन्ड लाग्न सक्छ' : 'This may take 15–30 seconds'}
          </p>
        </Card>
      )}

      {/* ── Business snapshot ─────────────────────────────────────────────── */}
      {biz.month_revenue !== undefined && !loading && (
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:20}}
          className="vl-3col">
          {[
            { l: ne ? 'आम्दानी'     : 'Revenue',    v: fmt(biz.month_revenue),              col:C.amber,   bg:C.amberL   },
            { l: ne ? 'नाफा'        : 'Profit',     v: fmt(biz.month_profit),               col:C.emerald, bg:C.emeraldL },
            { l: ne ? 'खर्च'        : 'Expenses',   v: fmt(biz.month_expenses),             col:C.rose,    bg:C.roseL    },
            { l: ne ? 'शुद्ध नाफा' : 'Net Profit', v: fmt(biz.net_profit),
              col:(biz.net_profit||0)>=0?C.emerald:C.rose,
              bg: (biz.net_profit||0)>=0?C.emeraldL:C.roseL },
            { l: ne ? 'मार्जिन'    : 'Margin',      v:`${biz.profit_margin||0}%`,           col:C.orange,  bg:C.orangeL  },
            { l: ne ? 'बिक्री'     : 'Sales',       v:String(biz.transaction_count||0),     col:C.sky,     bg:C.skyL     },
          ].map(s => (
            <div key={s.l} style={{background:s.bg,borderRadius:14,padding:'13px 15px',
              border:`1px solid ${s.col}22`}}>
              <p style={{margin:0,fontSize:10,color:s.col,fontWeight:700,
                textTransform:'uppercase',letterSpacing:.4}}>{s.l}</p>
              <p className="vd" style={{margin:'4px 0 0',fontSize:16,fontWeight:700,color:s.col}}>{s.v}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Health banner ─────────────────────────────────────────────────── */}
      {insights?.overall_health && !loading && (
        <div style={{display:'flex',alignItems:'center',gap:12,padding:'14px 18px',borderRadius:14,
          marginBottom:18,
          background:insights.overall_health==='good'?C.emeraldL:
            insights.overall_health==='average'?C.amberL:C.roseL,
          border:`1px solid ${insights.overall_health==='good'?C.emerald:
            insights.overall_health==='average'?C.amber:C.rose}33`}}>
          <span style={{fontSize:24}}>
            {insights.overall_health==='good'?'✅':insights.overall_health==='average'?'📊':'⚠️'}
          </span>
          <div style={{flex:1}}>
            <p style={{margin:0,fontSize:13,fontWeight:700,
              color:insights.overall_health==='good'?C.emerald:
                insights.overall_health==='average'?C.amber:C.rose}}>
              {ne
                ? (insights.overall_health==='good'?'व्यापार राम्रो चलेको छ':
                   insights.overall_health==='average'?'व्यापार ठीकठाक छ':'व्यापार सुधार आवश्यक')
                : (insights.overall_health==='good'?'Business is Healthy':
                   insights.overall_health==='average'?'Business is Average':'Needs Attention')}
            </p>
            {insights.summary && (
              <p style={{margin:'3px 0 0',fontSize:12,color:C.textMid}}>{insights.summary}</p>
            )}
          </div>
          <span style={{fontSize:10,fontWeight:800,padding:'3px 10px',borderRadius:99,
            background:source==='ai'?`linear-gradient(135deg,${C.amberD},${C.amber})`:C.skyL,
            color:source==='ai'?'#fff':C.sky}}>
            {source==='ai'?'✨ AI':'📊 Rule'}
          </span>
        </div>
      )}

      {/* ── AI insight cards ──────────────────────────────────────────────── */}
      {!loading && (insights?.insights || []).length > 0 && (
        <div style={{marginBottom:24}}>
          <p className="vd" style={{margin:'0 0 14px',fontSize:15,fontWeight:700,color:C.text}}>
            {ne ? `${insights.insights.length} व्यक्तिगत सुझाव` : `${insights.insights.length} Personalised Insights`}
          </p>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))',gap:14}}>
            {insights.insights
              .filter(ins => ins.type !== 'pricing')
              .map((ins, i) => {
              const cfg = TYPE_CFG[ins.type] || TYPE_CFG.tip
              return (
                <div key={i} style={{background:cfg.bg,border:`1px solid ${cfg.col}22`,
                  borderRadius:16,padding:'18px 20px',borderLeft:`3px solid ${cfg.col}`}}>
                  <div style={{display:'flex',gap:12,alignItems:'flex-start',marginBottom:10}}>
                    <div style={{width:36,height:36,borderRadius:10,
                      background:'rgba(255,255,255,.75)',
                      display:'flex',alignItems:'center',justifyContent:'center',
                      fontSize:18,flexShrink:0}}>
                      {cfg.icon}
                    </div>
                    <div style={{flex:1}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                        <p style={{margin:0,fontSize:13,fontWeight:700,color:C.text}}>{ins.title}</p>
                        <span style={{fontSize:9,fontWeight:800,padding:'2px 7px',borderRadius:99,
                          background:ins.confidence==='high'?C.emeraldL:
                            ins.confidence==='medium'?C.amberL:C.skyL,
                          color:ins.confidence==='high'?C.emerald:
                            ins.confidence==='medium'?C.amber:C.sky}}>
                          {(ins.confidence||'medium').toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p style={{margin:'0 0 10px',fontSize:12,color:C.textMid,lineHeight:1.65}}>
                    {ins.description}
                  </p>
                  {ins.action && (
                    <div style={{background:'rgba(255,255,255,.65)',borderRadius:10,
                      padding:'9px 12px',borderLeft:`2px solid ${cfg.col}`}}>
                      <p style={{margin:0,fontSize:11,fontWeight:700,color:C.text}}>
                        👉 {ins.action}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Pricing suggestions section ───────────────────────────────────── */}
      {!loading && (insights?.pricing || []).length > 0 && (
        <div style={{marginBottom:24}}>
          <p className="vd" style={{margin:'0 0 14px',fontSize:15,fontWeight:700,color:C.text}}>
            🏷️ {ne ? 'मूल्य सुझाव' : 'Pricing Suggestions'}
          </p>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:12}}>
            {insights.pricing.map((p, i) => {
              const col = ACTION_COLOR[p.action] || C.amber
              const lbl = ne ? ACTION_LABEL_NP[p.action] : ACTION_LABEL_EN[p.action]
              return (
                <div key={i} style={{
                  background:'#fff',borderRadius:14,padding:'16px 18px',
                  border:`1.5px solid ${col}33`,
                  borderLeft:`3px solid ${col}`,
                }}>
                  <div style={{display:'flex',justifyContent:'space-between',
                    alignItems:'flex-start',marginBottom:8}}>
                    <p style={{margin:0,fontSize:13,fontWeight:700,color:C.text}}>
                      {p.icon} {p.item}
                    </p>
                    <span style={{fontSize:9,fontWeight:800,padding:'3px 8px',borderRadius:99,
                      background:col+'18',color:col}}>
                      {lbl}
                    </span>
                  </div>
                  <p style={{margin:'0 0 10px',fontSize:11,color:C.textMid,lineHeight:1.6}}>
                    {p.description}
                  </p>
                  {/* Current → Suggested price visual */}
                  <div style={{display:'flex',alignItems:'center',gap:10}}>
                    <div style={{flex:1,background:C.bg,borderRadius:8,padding:'7px 10px'}}>
                      <p style={{margin:0,fontSize:9,color:C.textSoft,fontWeight:700,
                        textTransform:'uppercase'}}>
                        {ne ? 'हालको' : 'Current'}
                      </p>
                      <p className="vd" style={{margin:'2px 0 0',fontSize:13,fontWeight:700,
                        color:C.textMid}}>
                        NPR {p.current_sell.toLocaleString()}
                      </p>
                    </div>
                    {p.action !== 'keep' && (
                      <>
                        <span style={{fontSize:16,color:col,fontWeight:800}}>→</span>
                        <div style={{flex:1,background:col+'12',borderRadius:8,padding:'7px 10px',
                          border:`1px solid ${col}33`}}>
                          <p style={{margin:0,fontSize:9,color:col,fontWeight:700,
                            textTransform:'uppercase'}}>
                            {ne ? 'सुझाव' : 'Suggested'}
                          </p>
                          <p className="vd" style={{margin:'2px 0 0',fontSize:13,fontWeight:700,color:col}}>
                            NPR {p.suggested.toLocaleString()}
                          </p>
                        </div>
                      </>
                    )}
                    <div style={{textAlign:'right',flexShrink:0}}>
                      <p style={{margin:0,fontSize:9,color:C.textSoft,fontWeight:600}}>
                        {ne ? 'मार्जिन' : 'Margin'}
                      </p>
                      <p className="vd" style={{margin:'2px 0 0',fontSize:12,fontWeight:700,
                        color: p.margin_now < 20 ? C.rose : C.emerald}}>
                        {p.margin_now}%
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Empty state (no insights generated yet) ───────────────────────── */}
      {!insights && !loading && (
        <Card style={{padding:'44px 20px',textAlign:'center',marginBottom:22}}>
          <div style={{fontSize:48,marginBottom:14}}>🤖</div>
          <p className="vd" style={{margin:0,fontSize:16,fontWeight:700,color:C.text}}>
            {ne ? 'विश्लेषणको लागि तयार' : 'Ready to Analyse'}
          </p>
          <p style={{margin:'8px 0 20px',fontSize:13,color:C.textMid,
            maxWidth:300,marginLeft:'auto',marginRight:'auto'}}>
            {ne
              ? 'Generate थिच्नुहोस् र तपाईंको व्यापारको लागि व्यक्तिगत सुझाव पाउनुहोस्'
              : 'Tap Generate to get personalised tips based on your real sales and expense data'}
          </p>
          <button onClick={generate} className="vl-btn"
            style={{padding:'12px 28px',
              background:`linear-gradient(135deg,${C.amber},${C.coral})`,
              color:'#fff',border:'none',borderRadius:14,fontWeight:700,fontSize:14,
              cursor:'pointer',boxShadow:`0 4px 14px ${C.amber}44`}}>
            {ne ? '✦ सुझाव प्राप्त गर्नुहोस्' : '✦ Generate Tips'}
          </button>
        </Card>
      )}

      {/* ── Quick daily tips — live from API, always visible ─────────────── */}
      <div>
        <p className="vd" style={{margin:'0 0 14px',fontSize:15,fontWeight:700,color:C.text}}>
          💡 {ne ? 'दैनिक सुझाव' : 'Quick Daily Tips'}
        </p>
        {tipsLoad ? <Loader /> : quickTips.length === 0 ? (
          <Card style={{padding:'24px',textAlign:'center'}}>
            <p style={{color:C.textSoft,fontSize:13}}>
              {ne
                ? 'बिक्री रेकर्ड गर्न सुरु गर्नुहोस् र व्यक्तिगत सुझाव पाउनुहोस्'
                : 'Start recording sales to get personalised tips'}
            </p>
          </Card>
        ) : (
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))',gap:12}}>
            {quickTips.map((tip, i) => (
              <Card key={i} style={{padding:'16px 18px',
                background: i%3===0 ? C.amberL : i%3===1 ? C.emeraldL : C.skyL,
                border:`1px solid ${i%3===0?C.amber:i%3===1?C.emerald:C.sky}22`}}>
                <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                  <span style={{fontSize:22,flexShrink:0}}>{tip.icon || '💡'}</span>
                  <div>
                    <p style={{margin:0,fontSize:12,fontWeight:700,color:C.text}}>
                      {tip.title}
                    </p>
                    <p style={{margin:'4px 0 0',fontSize:11,color:C.textMid,lineHeight:1.55}}>
                      {tip.description}
                    </p>
                    {tip.action && (
                      <p style={{margin:'6px 0 0',fontSize:10,color:C.amber,fontWeight:700}}>
                        👉 {tip.action}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Source footnote */}
      {insights && (
        <p style={{textAlign:'center',fontSize:10,color:C.textSoft,margin:'20px 0 0',fontWeight:600}}>
          {source==='ai'
            ? (ne?'✨ Llama 3.2 AI द्वारा संचालित':'✨ Powered by Llama 3.2 via Ollama')
            : (ne?'📊 नियम-आधारित विश्लेषण · पूर्ण AI सुझावका लागि Generate थिच्नुहोस्'
                 :'📊 Rule-based analysis · Tap Generate for full AI insights')}
        </p>
      )}
    </div>
  )
}

const Spin = ({ col = '#fff' }) => (
  <span style={{width:16,height:16,border:`2.5px solid ${col}44`,
    borderTop:`2.5px solid ${col}`,borderRadius:'50%',
    animation:'vlSpin .7s linear infinite',display:'inline-block'}} />
)
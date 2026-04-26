import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

/* ─── Fonts ─────────────────────────────────────────────────── */
const Fonts = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:wght@400;600;700;800&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap');
    .ep-root * { box-sizing: border-box; }
    .ep-root { font-family: 'Plus Jakarta Sans', sans-serif; }
    .ep-root .display { font-family: 'Fraunces', serif; }
    .fade { animation: epFade .4s ease both; }
    @keyframes epFade { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
    .ep-card-hover { transition: box-shadow .2s, transform .2s; cursor:pointer; }
    .ep-card-hover:hover { box-shadow: 0 10px 36px rgba(15,118,110,.12); transform: translateY(-2px); }
    .ep-btn-hover { transition: filter .15s, transform .1s; }
    .ep-btn-hover:hover { filter: brightness(1.06); }
    .ep-btn-hover:active { transform: scale(.97); }
    ::-webkit-scrollbar { width:5px; height:5px; }
    ::-webkit-scrollbar-track { background:#F0F4F3; }
    ::-webkit-scrollbar-thumb { background:#A7C4BC; border-radius:8px; }
  `}</style>
)

/* ─── Palette ───────────────────────────────────────────────── */
const C = {
  bg:       '#F5F7F5',
  sidebar:  '#0D3D36',
  sideHov:  '#164F46',
  sideAct:  '#0F766E',
  card:     '#FFFFFF',
  border:   '#E8EFED',
  teal:     '#0F766E',
  tealL:    '#CCFBF1',
  tealD:    '#0D3D36',
  gold:     '#D97706',
  goldL:    '#FEF9C3',
  rose:     '#E11D48',
  roseL:    '#FFF1F5',
  sky:      '#0284C7',
  skyL:     '#E0F2FE',
  violet:   '#7C3AED',
  violetL:  '#EDE9FE',
  amber:    '#F59E0B',
  amberL:   '#FFFBEB',
  text:     '#0D3D36',
  textMid:  '#5C7A74',
  textSoft: '#8FA8A3',
  white:    '#FFFFFF',
}

/* ─── Helpers ───────────────────────────────────────────────── */
const fmt  = n => new Intl.NumberFormat('en-NP',{style:'currency',currency:'NPR',maximumFractionDigits:0}).format(n||0)
const fmtN = n => new Intl.NumberFormat('en-NP').format(n||0)
const pct  = (a,b) => b>0 ? ((a-b)/b*100).toFixed(1) : null

const NAV = [
  { id:'overview',   icon:'◈',  label:'Overview',   path:'/dashboard'  },
  { id:'sales',      icon:'↗',  label:'Sales',      path:'/sales'      },
  { id:'expenses',   icon:'↙',  label:'Expenses',   path:'/expenses'   },
  { id:'inventory',  icon:'⬡',  label:'Inventory',  path:'/inventory'  },
  { id:'reports',    icon:'⊡',  label:'Reports',    path:'/reports'    },
  { id:'insights',   icon:'✦',  label:'AI Insights',path:'/insights'   },
  { id:'profile',    icon:'◎',  label:'Profile',    path:'/profile'    },
]

/* ══════════════════════════════════════════════════════════════
   ROOT
══════════════════════════════════════════════════════════════ */
export default function EntrepreneurDashboardPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)
  const [mobileNav, setMobileNav] = useState(false)
  const active = 'overview'

  const fetchDash = useCallback(async () => {
    try {
      const r = await api.get('/api/dashboard')
      setData(r.data)
    } catch { toast.error('Failed to load dashboard') }
    finally  { setLoading(false) }
  }, [])

  useEffect(() => { fetchDash() }, [fetchDash])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'

  return (
    <div className="ep-root" style={{display:'flex',minHeight:'100vh',background:C.bg}}>
      <Fonts />

      {/* ── Desktop Sidebar ── */}
      <aside style={{
        width:232,background:C.sidebar,display:'flex',flexDirection:'column',
        position:'fixed',top:0,left:0,height:'100vh',zIndex:100,
        boxShadow:'4px 0 28px rgba(13,61,54,.22)',
      }} className="ep-hide-mobile">
        <SidebarContent active={active} navigate={navigate} user={user} />
      </aside>

      {/* ── Mobile Sidebar overlay ── */}
      {mobileNav && (
        <>
          <div onClick={()=>setMobileNav(false)}
            style={{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',zIndex:200}} />
          <aside style={{
            width:256,background:C.sidebar,display:'flex',flexDirection:'column',
            position:'fixed',top:0,left:0,height:'100vh',zIndex:201,
            boxShadow:'6px 0 40px rgba(0,0,0,.25)',
          }}>
            <SidebarContent active={active} navigate={p=>{navigate(p);setMobileNav(false)}} user={user} />
          </aside>
        </>
      )}

      {/* ── Main ── */}
      <main style={{marginLeft:232,flex:1,minHeight:'100vh',paddingBottom:80}} className="ep-main">

        {/* Mobile topbar */}
        <div className="ep-show-mobile" style={{
          background:C.white,borderBottom:`1px solid ${C.border}`,
          padding:'13px 16px',display:'flex',alignItems:'center',
          justifyContent:'space-between',position:'sticky',top:0,zIndex:50,
        }}>
          <button onClick={()=>setMobileNav(true)}
            style={{background:'none',border:'none',fontSize:22,cursor:'pointer',color:C.text}}>
            ☰
          </button>
          <span className="display" style={{fontWeight:700,color:C.teal,fontSize:17}}>PocketProfit</span>
          <Avatar name={user?.name} size={34} />
        </div>

        {/* Content */}
        <div style={{padding:'28px 26px'}} className="ep-content">
          {loading ? <Loader /> : <DashContent data={data} user={user} navigate={navigate} greeting={greeting} fetchDash={fetchDash} />}
        </div>
      </main>

      {/* ── Mobile Bottom Nav ── */}
      <nav className="ep-show-mobile" style={{
        position:'fixed',bottom:0,left:0,right:0,background:C.white,
        borderTop:`1px solid ${C.border}`,display:'flex',zIndex:100,
        boxShadow:'0 -4px 20px rgba(15,118,110,.1)',
      }}>
        {NAV.slice(0,5).map(n=>{
          const isActive = window.location.pathname === n.path
          return (
            <button key={n.id} onClick={()=>navigate(n.path)}
              style={{
                flex:1,padding:'8px 0 10px',border:'none',background:'none',cursor:'pointer',
                display:'flex',flexDirection:'column',alignItems:'center',gap:2,
                color:isActive?C.teal:C.textSoft,
                borderTop:isActive?`2px solid ${C.teal}`:'2px solid transparent',
                transition:'color .15s',
              }}>
              <span style={{fontSize:17,fontWeight:600}}>{n.icon}</span>
              <span style={{fontSize:9,fontWeight:600,letterSpacing:.3}}>{n.label}</span>
            </button>
          )
        })}
      </nav>

      <style>{`
        @media(max-width:768px){
          .ep-hide-mobile{display:none!important}
          .ep-show-mobile{display:flex!important}
          .ep-main{margin-left:0!important}
          .ep-content{padding:14px 14px!important}
          .ep-2col{grid-template-columns:1fr!important}
          .ep-4col{grid-template-columns:1fr 1fr!important}
          .ep-3col{grid-template-columns:1fr 1fr!important}
        }
        @media(min-width:769px){
          .ep-show-mobile{display:none!important}
        }
      `}</style>
    </div>
  )
}

/* ── Sidebar ─────────────────────────────────────────────────── */
function SidebarContent({ active, navigate, user }) {
  return (
    <>
      {/* Logo */}
      <div style={{padding:'26px 20px 22px',borderBottom:'1px solid rgba(255,255,255,.07)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{
            width:38,height:38,borderRadius:10,flexShrink:0,
            background:`linear-gradient(135deg,${C.gold},#FCD34D)`,
            display:'flex',alignItems:'center',justifyContent:'center',
            fontSize:18,fontWeight:800,color:'#fff',
          }}>₱</div>
          <div>
            <p className="display" style={{color:'#fff',fontWeight:700,fontSize:15,margin:0}}>PocketProfit</p>
            <p style={{color:'rgba(255,255,255,.38)',fontSize:10,margin:0}}>Entrepreneur Hub</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{flex:1,padding:'18px 12px',overflowY:'auto'}}>
        <p style={{color:'rgba(255,255,255,.28)',fontSize:9,fontWeight:700,letterSpacing:1.6,
          padding:'0 8px',marginBottom:10,textTransform:'uppercase'}}>Menu</p>
        {NAV.map(n => {
          const isAct = window.location.pathname === n.path || (n.id==='overview' && window.location.pathname==='/dashboard')
          return (
            <button key={n.id} onClick={()=>navigate(n.path)}
              style={{
                width:'100%',display:'flex',alignItems:'center',gap:10,
                padding:'10px 12px',borderRadius:10,border:'none',cursor:'pointer',marginBottom:2,
                background:isAct ? C.sideAct : 'transparent',
                color:isAct ? '#fff' : 'rgba(255,255,255,.5)',
                fontFamily:"'Plus Jakarta Sans',sans-serif",
                fontWeight:isAct?600:400,fontSize:13,textAlign:'left',
                transition:'background .15s,color .15s',
              }}
              onMouseEnter={e=>{ if(!isAct) e.currentTarget.style.background=C.sideHov;e.currentTarget.style.color='rgba(255,255,255,.85)' }}
              onMouseLeave={e=>{ if(!isAct) e.currentTarget.style.background='transparent';e.currentTarget.style.color=isAct?'#fff':'rgba(255,255,255,.5)' }}>
              <span style={{fontSize:16,width:20,textAlign:'center',letterSpacing:0}}>{n.icon}</span>
              {n.label}
            </button>
          )
        })}
      </nav>

      {/* User */}
      <div style={{padding:'14px 12px',borderTop:'1px solid rgba(255,255,255,.07)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,
          padding:'11px 12px',borderRadius:10,background:'rgba(255,255,255,.05)'}}>
          <Avatar name={user?.name} size={34} />
          <div style={{flex:1,minWidth:0}}>
            <p style={{color:'#fff',fontSize:12,fontWeight:600,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {user?.name || 'Entrepreneur'}
            </p>
            <p style={{color:'rgba(255,255,255,.38)',fontSize:10,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {user?.business_name || 'Solo Entrepreneur'}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

/* ── Avatar ──────────────────────────────────────────────────── */
function Avatar({ name, size=36 }) {
  return (
    <div style={{
      width:size,height:size,borderRadius:'50%',flexShrink:0,
      background:`linear-gradient(135deg,${C.teal},#14B8A6)`,
      display:'flex',alignItems:'center',justifyContent:'center',
      color:'#fff',fontWeight:700,fontSize:size*0.38,
    }}>{(name||'E')[0].toUpperCase()}</div>
  )
}

/* ── Shared ──────────────────────────────────────────────────── */
function Card({ children, style={}, hover=false, onClick }) {
  return (
    <div className={hover?'ep-card-hover':''} onClick={onClick} style={{
      background:C.card,borderRadius:16,border:`1px solid ${C.border}`,
      boxShadow:'0 1px 6px rgba(15,118,110,.05)',...style,
    }}>{children}</div>
  )
}

function SecTitle({ children, sub, action }) {
  return (
    <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',marginBottom:18,flexWrap:'wrap',gap:8}}>
      <div>
        <h2 className="display" style={{margin:0,fontSize:19,fontWeight:700,color:C.text}}>{children}</h2>
        {sub && <p style={{margin:'3px 0 0',fontSize:12,color:C.textMid}}>{sub}</p>}
      </div>
      {action}
    </div>
  )
}

function GrowthPill({ val }) {
  if(val==null) return null
  const pos = parseFloat(val)>=0
  return (
    <span style={{
      fontSize:10,fontWeight:700,padding:'3px 8px',borderRadius:99,
      background:pos?C.tealL:C.roseL,color:pos?C.teal:C.rose,
    }}>{pos?'▲':'▼'} {Math.abs(val)}%</span>
  )
}

function Loader() {
  return (
    <div style={{display:'flex',justifyContent:'center',alignItems:'center',height:300,gap:12}}>
      <div style={{width:28,height:28,borderRadius:'50%',
        border:`3px solid ${C.tealL}`,borderTop:`3px solid ${C.teal}`,
        animation:'epSpin .7s linear infinite'}} />
      <style>{`@keyframes epSpin{to{transform:rotate(360deg)}}`}</style>
      <span style={{color:C.textMid,fontSize:14}}>Loading your dashboard...</span>
    </div>
  )
}

function MiniBar({ data, xKey, yKey, color, h=90 }) {
  if(!data?.length) return <p style={{color:C.textSoft,fontSize:12,textAlign:'center',padding:'20px 0'}}>No data yet</p>
  const max=Math.max(...data.map(d=>d[yKey]),1)
  return (
    <div style={{display:'flex',alignItems:'flex-end',gap:5,height:h}}>
      {data.map((d,i)=>(
        <div key={i} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:4,height:'100%',justifyContent:'flex-end'}}>
          <div style={{
            width:'100%',borderRadius:'4px 4px 0 0',minHeight:3,
            height:`${Math.max((d[yKey]/max)*78,3)}%`,
            background:typeof color==='function'?color(i,data.length):`linear-gradient(180deg,${color}cc,${color}66)`,
            transition:'height .5s ease',
          }} />
          <span style={{fontSize:9,color:C.textSoft}}>{d[xKey]}</span>
        </div>
      ))}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   MAIN DASHBOARD CONTENT
══════════════════════════════════════════════════════════════ */
function DashContent({ data, user, navigate, greeting, fetchDash }) {
  const today = {
    revenue: data?.today_revenue || 0,
    profit: data?.today_profit || 0,
    expenses: data?.today_expenses || 0,
    net_profit: data?.today_net_profit || 0,
    sales_count: data?.today_sales_count || 0,
  }
  const month = {
    revenue: data?.month_revenue || 0,
    profit: data?.month_profit || 0,
    expenses: data?.month_expenses || 0,
    net_profit: data?.month_net_profit || 0,
    margin: data?.month_margin || 0,
  }
  const growth = {
    revenue_growth: data?.revenue_growth,
    profit_growth: data?.profit_growth,
    expense_growth: data?.expense_growth,
  }
  const forecast = data?.forecast || {}
  const chart7 = data?.chart_data || []
  const chart6 = data?.monthly_trend || []
  const products = data?.top_products || []
  const budgets = data?.budgets || []
  const alerts = data?.alerts || []
  const lowStock = data?.low_stock_count || 0
  const recent = data?.recent_sales || []
  const expBreak = data?.expense_breakdown || []
  const daysElapsed = data?.days_elapsed || 0
  const daysInMonth = data?.days_in_month || 30
  const progress = daysInMonth > 0 ? daysElapsed / daysInMonth : 0

  const [chartMetric, setChartMetric] = useState('revenue')
  const [trendMetric, setTrendMetric] = useState('revenue')

  // Spend vs budget
  const totalBudget = budgets.reduce((s,b)=>s+(b.monthly_limit||0),0)
  const totalSpent  = budgets.reduce((s,b)=>s+(b.spent||0),0)
  const budgetPct   = totalBudget>0 ? Math.min((totalSpent/totalBudget)*100,100) : 0
  const overBudget  = budgets.filter(b=>b.spent>b.monthly_limit)

  // Business Health Score
  const marginScore = Math.min(Math.max(month.margin || 0, 0), 30)
  const growthScore = Math.min(Math.max((growth.revenue_growth || 0) / 2, -10), 10)
  let baseScore = 50 + marginScore + growthScore
  if (totalBudget > 0) {
    if (totalSpent > totalBudget) baseScore -= 10
    else if (totalSpent < totalBudget * 0.8) baseScore += 10
  }
  const healthScore = Math.floor(Math.min(Math.max(baseScore, 0), 100))
  const healthText  = healthScore >= 80 ? 'Excellent' : healthScore >= 60 ? 'Good' : healthScore >= 40 ? 'Fair' : 'Needs Attention'
  const healthColor = healthScore >= 80 ? '#A7F3D0' : healthScore >= 60 ? '#FCD34D' : healthScore >= 40 ? '#FDBA74' : '#FDA4AF'

  return (
    <div className="fade">
      {/* ── Hero header ── */}
      <div style={{
        background:`linear-gradient(135deg,${C.tealD} 0%,${C.sideAct} 60%,#0D9488 100%)`,
        borderRadius:20,padding:'28px 32px',marginBottom:24,
        position:'relative',overflow:'hidden',
      }}>
        {/* decorative circles */}
        <div style={{position:'absolute',right:-40,top:-40,width:180,height:180,borderRadius:'50%',
          background:'rgba(255,255,255,.05)'}} />
        <div style={{position:'absolute',right:60,bottom:-60,width:140,height:140,borderRadius:'50%',
          background:'rgba(255,255,255,.04)'}} />

        <div style={{position:'relative',zIndex:1}}>
          <p style={{color:'rgba(255,255,255,.6)',fontSize:13,margin:'0 0 4px',fontWeight:500}}>
            {greeting} 👋
          </p>
          <h1 className="display" style={{color:'#fff',margin:'0 0 4px',fontSize:24,fontWeight:700}}>
            {user?.business_name || user?.name || 'Entrepreneur'}
          </h1>
          <p style={{color:'rgba(255,255,255,.55)',fontSize:12,margin:'0 0 20px'}}>
            {new Date().toLocaleDateString('en-NP',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
          </p>

          {/* month progress & health score */}
          <div style={{display:'flex', gap:30, flexWrap:'wrap'}}>
            <div style={{flex:1, minWidth:200, maxWidth:340}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
                <span style={{color:'rgba(255,255,255,.7)',fontSize:11,fontWeight:600}}>Month Progress</span>
                <span style={{color:'rgba(255,255,255,.7)',fontSize:11}}>{Math.round(progress*100)}%</span>
              </div>
              <div style={{height:5,background:'rgba(255,255,255,.15)',borderRadius:99,overflow:'hidden'}}>
                <div style={{width:`${progress*100}%`,height:'100%',
                  background:'linear-gradient(90deg,#5EEAD4,#A7F3D0)',
                  borderRadius:99,transition:'width 1s ease'}} />
              </div>
            </div>

            <div style={{flex:1, minWidth:200, maxWidth:340}}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
                <span style={{color:'rgba(255,255,255,.7)',fontSize:11,fontWeight:600}}>Business Health Score</span>
                <span style={{color:healthColor,fontSize:11,fontWeight:700}}>{healthScore}/100 ({healthText})</span>
              </div>
              <div style={{height:5,background:'rgba(255,255,255,.15)',borderRadius:99,overflow:'hidden'}}>
                <div style={{width:`${healthScore}%`,height:'100%',
                  background:`linear-gradient(90deg,${healthColor},${healthColor}DD)`,
                  borderRadius:99,transition:'width 1s ease'}} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 4 stat cards ── */}
      <div className="ep-4col" style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:14,marginBottom:22}}>
        {[
          { label:'Today Revenue', value:fmt(today.revenue),  sub:`${today.sales_count||0} sales`,   icon:'💰', accent:C.teal,  growthKey:'revenue_growth' },
          { label:'Month Profit',  value:fmt(month.profit),   sub:`${Math.round(month.margin||0)}% margin`, icon:'📈', accent:C.gold,  growthKey:'profit_growth'  },
          { label:'Month Revenue', value:fmt(month.revenue),  sub:'This month',                       icon:'⬆', accent:C.sky,   growthKey:'revenue_growth' },
          { label:'Net Profit',    value:fmt(month.net_profit),sub:`Expenses: ${fmt(month.expenses)}`,icon:'✦', accent:C.violet,growthKey:'profit_growth'  },
        ].map(item=>(
          <Card key={item.label} style={{padding:'18px 20px'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:10}}>
              <div style={{width:38,height:38,borderRadius:10,background:item.accent+'18',
                display:'flex',alignItems:'center',justifyContent:'center',fontSize:18}}>
                {item.icon}
              </div>
              <GrowthPill val={growth[item.growthKey]} />
            </div>
            <p className="display" style={{margin:0,fontSize:22,fontWeight:700,color:C.text}}>{item.value}</p>
            <p style={{margin:'3px 0 0',fontSize:11,color:C.textMid,fontWeight:500}}>{item.label}</p>
            <p style={{margin:'2px 0 0',fontSize:10,color:C.textSoft}}>{item.sub}</p>
          </Card>
        ))}
      </div>

      {/* ── Charts row ── */}
      <div className="ep-2col" style={{display:'grid',gridTemplateColumns:'1.4fr 1fr',gap:18,marginBottom:20}}>

        {/* 7-day chart */}
        <Card style={{padding:'22px 24px'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14,flexWrap:'wrap',gap:8}}>
            <div>
              <p className="display" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>Last 7 Days</p>
              <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>Daily performance</p>
            </div>
            <div style={{display:'flex',gap:5}}>
              {['revenue','profit','expenses'].map(m=>(
                <button key={m} onClick={()=>setChartMetric(m)}
                  style={{padding:'5px 11px',border:`1px solid ${chartMetric===m?C.teal:C.border}`,
                    borderRadius:8,fontSize:11,fontWeight:600,cursor:'pointer',
                    background:chartMetric===m?C.tealL:'#fff',
                    color:chartMetric===m?C.teal:C.textMid,transition:'all .15s',
                    textTransform:'capitalize'}}>
                  {m}
                </button>
              ))}
            </div>
          </div>
          <MiniBar data={chart7} xKey="date" yKey={chartMetric}
            color={(i,n)=>{
              const colors={revenue:`linear-gradient(180deg,${C.teal}cc,${C.teal}44)`,
                profit:`linear-gradient(180deg,${C.gold}cc,${C.gold}44)`,
                expenses:`linear-gradient(180deg,${C.rose}cc,${C.rose}44)`}
              return colors[chartMetric]
            }} h={110} />
          {/* summary row */}
          <div style={{display:'flex',justifyContent:'space-around',marginTop:14,
            paddingTop:14,borderTop:`1px solid ${C.border}`}}>
            {['revenue','profit','expenses'].map(k=>{
              const total=(chart7||[]).reduce((s,d)=>s+(d[k]||0),0)
              return (
                <div key={k} style={{textAlign:'center'}}>
                  <p style={{margin:0,fontSize:10,color:C.textSoft,textTransform:'capitalize'}}>{k}</p>
                  <p className="display" style={{margin:'3px 0 0',fontSize:14,fontWeight:700,
                    color:k==='revenue'?C.teal:k==='profit'?C.gold:C.rose}}>
                    {fmt(total)}
                  </p>
                </div>
              )
            })}
          </div>
        </Card>

        {/* Forecast card */}
        <Card style={{padding:'22px 24px',background:`linear-gradient(145deg,#F0FDF9,#fff)`}}>
          <p className="display" style={{margin:'0 0 4px',fontSize:15,fontWeight:700,color:C.text}}>
            ✦ Next Month Forecast
          </p>
          <p style={{margin:'0 0 16px',fontSize:11,color:C.textMid}}>Weighted prediction</p>
          {[
            {label:'Predicted Revenue',  value:fmt(forecast.revenue),  color:C.teal,  icon:'💰'},
            {label:'Predicted Profit',   value:fmt(forecast.profit),   color:C.gold,  icon:'📈'},
            {label:'Predicted Expenses', value:fmt(forecast.expenses), color:C.rose,  icon:'💸'},
            {label:'Predicted Net',      value:fmt(forecast.net),      color:C.violet,icon:'✦'},
          ].map(item=>(
            <div key={item.label} style={{
              display:'flex',alignItems:'center',justifyContent:'space-between',
              padding:'10px 0',borderBottom:`1px solid ${C.border}`,
            }}>
              <span style={{fontSize:12,color:C.textMid,display:'flex',alignItems:'center',gap:6}}>
                <span>{item.icon}</span>{item.label}
              </span>
              <span className="display" style={{fontSize:14,fontWeight:700,color:item.color}}>
                {item.value}
              </span>
            </div>
          ))}
          {forecast.revenue_growth!=null && (
            <div style={{marginTop:12,textAlign:'center'}}>
              <GrowthPill val={forecast.revenue_growth} />
              <p style={{margin:'4px 0 0',fontSize:10,color:C.textSoft}}>vs this month</p>
            </div>
          )}
        </Card>
      </div>

      {/* ── 6-month trend ── */}
      <Card style={{padding:'22px 24px',marginBottom:20}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14,flexWrap:'wrap',gap:8}}>
          <div>
            <p className="display" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>6-Month Trend</p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>Historical performance</p>
          </div>
          <div style={{display:'flex',gap:5}}>
            {['revenue','profit','net','expenses'].map(m=>(
              <button key={m} onClick={()=>setTrendMetric(m)}
                style={{padding:'5px 11px',border:`1px solid ${trendMetric===m?C.teal:C.border}`,
                  borderRadius:8,fontSize:11,fontWeight:600,cursor:'pointer',
                  background:trendMetric===m?C.tealL:'#fff',
                  color:trendMetric===m?C.teal:C.textMid,transition:'all .15s',
                  textTransform:'capitalize'}}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <MiniBar data={chart6} xKey="month" yKey={trendMetric}
          color={(i,n)=>{
            const cols={revenue:`linear-gradient(180deg,${C.teal}cc,${C.teal}33)`,
              profit:`linear-gradient(180deg,${C.gold}cc,${C.gold}33)`,
              net:`linear-gradient(180deg,${C.violet}cc,${C.violet}33)`,
              expenses:`linear-gradient(180deg,${C.rose}cc,${C.rose}33)`}
            return cols[trendMetric]
          }} h={120} />
        {/* MoM % row */}
        <div style={{display:'flex',gap:4,marginTop:12,overflowX:'auto'}}>
          {chart6.map((m,i)=>{
            if(i===0) return <div key={i} style={{flex:1}} />
            const prev=chart6[i-1][trendMetric]||0
            const cur =m[trendMetric]||0
            const diff=prev>0?((cur-prev)/prev*100).toFixed(0):null
            return (
              <div key={i} style={{flex:1,textAlign:'center'}}>
                {diff!=null && (
                  <span style={{fontSize:9,fontWeight:700,
                    color:parseFloat(diff)>=0?C.teal:C.rose}}>
                    {parseFloat(diff)>=0?'+':''}{diff}%
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* ── Budget health + Top products ── */}
      <div className="ep-2col" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:18,marginBottom:20}}>

        {/* Budget health */}
        <Card style={{padding:'22px 24px'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
            <p className="display" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>Budget Health</p>
            <button onClick={()=>navigate('/expenses')}
              style={{fontSize:11,color:C.teal,background:C.tealL,border:'none',
                borderRadius:8,padding:'5px 10px',fontWeight:700,cursor:'pointer'}}>
              Manage →
            </button>
          </div>

          {budgets.length===0 ? (
            <div style={{textAlign:'center',padding:'24px 0'}}>
              <p style={{fontSize:28,marginBottom:8}}>🎯</p>
              <p style={{color:C.textMid,fontSize:13}}>No budgets set yet</p>
              <button onClick={()=>navigate('/expenses')}
                style={{marginTop:8,padding:'8px 18px',background:C.teal,color:'#fff',
                  border:'none',borderRadius:10,fontSize:12,fontWeight:700,cursor:'pointer'}}>
                Set Budget
              </button>
            </div>
          ) : (
            <>
              {/* Overall */}
              <div style={{background:C.bg,borderRadius:12,padding:'12px 14px',marginBottom:14}}>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
                  <span style={{fontSize:12,color:C.textMid,fontWeight:500}}>Overall</span>
                  <span style={{fontSize:12,fontWeight:700,color:budgetPct>90?C.rose:C.text}}>
                    {fmt(totalSpent)} / {fmt(totalBudget)}
                  </span>
                </div>
                <div style={{height:8,background:C.border,borderRadius:99,overflow:'hidden'}}>
                  <div style={{
                    width:`${budgetPct}%`,height:'100%',borderRadius:99,
                    background:budgetPct>90?`linear-gradient(90deg,${C.rose},#FB7185)`:
                               budgetPct>70?`linear-gradient(90deg,${C.gold},#FCD34D)`:
                               `linear-gradient(90deg,${C.teal},#2DD4BF)`,
                    transition:'width .5s ease',
                  }} />
                </div>
                {overBudget.length>0 && (
                  <p style={{margin:'6px 0 0',fontSize:11,color:C.rose,fontWeight:600}}>
                    ⚠ {overBudget.length} category over budget
                  </p>
                )}
              </div>

              {/* Per category */}
              {budgets.slice(0,4).map(b=>{
                const p=b.monthly_limit>0?Math.min((b.spent/b.monthly_limit)*100,100):0
                const over=b.spent>b.monthly_limit
                return (
                  <div key={b.category} style={{marginBottom:10}}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                      <span style={{fontSize:11,color:C.textMid,textTransform:'capitalize'}}>{b.category}</span>
                      <span style={{fontSize:11,fontWeight:600,color:over?C.rose:C.textSoft}}>
                        {fmt(b.spent)}<span style={{color:C.textSoft}}> / {fmt(b.monthly_limit)}</span>
                      </span>
                    </div>
                    <div style={{height:5,background:C.border,borderRadius:99,overflow:'hidden'}}>
                      <div style={{width:`${p}%`,height:'100%',borderRadius:99,
                        background:over?C.rose:p>70?C.gold:C.teal,transition:'width .5s'}} />
                    </div>
                  </div>
                )
              })}
            </>
          )}
        </Card>

        {/* Top products */}
        <Card style={{padding:'22px 24px'}}>
          <p className="display" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>
            🏆 Top Products
          </p>
          {products.length===0 ? (
            <div style={{textAlign:'center',padding:'24px 0'}}>
              <p style={{fontSize:28,marginBottom:8}}>📦</p>
              <p style={{color:C.textMid,fontSize:13}}>No sales recorded yet</p>
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:12}}>
              {products.slice(0,5).map((p,i)=>{
                const maxRev=products[0].revenue||1
                return (
                  <div key={p.name}>
                    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:5}}>
                      <div style={{
                        width:24,height:24,borderRadius:'50%',flexShrink:0,
                        background:i===0?C.goldL:i===1?'#F1F5F9':i===2?C.amberL:C.bg,
                        display:'flex',alignItems:'center',justifyContent:'center',
                        fontSize:10,fontWeight:800,
                        color:i===0?C.gold:i===1?'#475569':i===2?C.amber:C.textSoft,
                      }}>{i+1}</div>
                      <div style={{flex:1,minWidth:0}}>
                        <p style={{margin:0,fontSize:12,fontWeight:600,color:C.text,
                          overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                          {p.name}
                        </p>
                      </div>
                      <div style={{textAlign:'right',flexShrink:0}}>
                        <p className="display" style={{margin:0,fontSize:13,fontWeight:700,color:C.teal}}>{fmt(p.revenue)}</p>
                        <p style={{margin:0,fontSize:10,color:C.textSoft}}>{Math.round(p.margin||0)}% margin</p>
                      </div>
                    </div>
                    <div style={{height:4,background:C.border,borderRadius:99,overflow:'hidden'}}>
                      <div style={{width:`${(p.revenue/maxRev)*100}%`,height:'100%',borderRadius:99,
                        background:`linear-gradient(90deg,${C.teal},#2DD4BF)`,transition:'width .5s'}} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* ── Expense breakdown + Alerts ── */}
      <div className="ep-2col" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:18,marginBottom:20}}>

        {/* Expense breakdown */}
        <Card style={{padding:'22px 24px'}}>
          <p className="display" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>
            💸 Expense Breakdown
          </p>
          {expBreak.length===0 ? (
            <div style={{textAlign:'center',padding:'24px 0'}}>
              <p style={{color:C.textMid,fontSize:13}}>No expenses this month</p>
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:12}}>
              {(() => {
                const total=expBreak.reduce((s,e)=>s+e.amount,0)
                return expBreak.map(e=>{
                  const p=total>0?(e.amount/total*100):0
                  return (
                    <div key={e.category}>
                      <div style={{display:'flex',justifyContent:'space-between',marginBottom:5}}>
                        <span style={{fontSize:12,color:C.textMid,textTransform:'capitalize'}}>{e.category}</span>
                        <div style={{textAlign:'right'}}>
                          <span className="display" style={{fontSize:13,fontWeight:700,color:C.text}}>{fmt(e.amount)}</span>
                          <span style={{fontSize:10,color:C.textSoft,marginLeft:6}}>{p.toFixed(0)}%</span>
                        </div>
                      </div>
                      <div style={{height:6,background:C.border,borderRadius:99,overflow:'hidden'}}>
                        <div style={{width:`${p}%`,height:'100%',borderRadius:99,
                          background:`linear-gradient(90deg,${C.gold},#FCD34D)`,transition:'width .5s'}} />
                      </div>
                    </div>
                  )
                })
              })()}
            </div>
          )}
        </Card>

        {/* Alerts + Recent */}
        <div style={{display:'flex',flexDirection:'column',gap:14}}>
          {/* Alerts */}
          {(lowStock>0 || alerts.length>0) && (
            <Card style={{padding:'18px 20px',border:`1px solid ${C.gold}44`,background:C.amberL}}>
              <p className="display" style={{margin:'0 0 10px',fontSize:14,fontWeight:700,color:C.gold}}>
                ⚠ Alerts
              </p>
              {lowStock>0 && (
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8,
                  background:'#fff',borderRadius:10,padding:'9px 12px',cursor:'pointer'}}
                  onClick={()=>navigate('/inventory')}>
                  <span>📦</span>
                  <p style={{margin:0,fontSize:12,color:C.text,fontWeight:600}}>
                    {lowStock} items low on stock
                  </p>
                  <span style={{marginLeft:'auto',color:C.textSoft,fontSize:12}}>›</span>
                </div>
              )}
              {alerts.slice(0,2).map(a=>(
                <div key={a.id} style={{display:'flex',alignItems:'center',gap:8,
                  background:'#fff',borderRadius:10,padding:'9px 12px',marginBottom:6,cursor:'pointer'}}
                  onClick={()=>navigate('/inventory')}>
                  <span>🔔</span>
                  <p style={{margin:0,fontSize:12,color:C.text,fontWeight:500}}>{a.message||a.item_name}</p>
                </div>
              ))}
            </Card>
          )}

          {/* Recent sales */}
          <Card style={{padding:'18px 20px',flex:1}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
              <p className="display" style={{margin:0,fontSize:14,fontWeight:700,color:C.text}}>Recent Sales</p>
              <button onClick={()=>navigate('/sales')}
                style={{fontSize:11,color:C.teal,background:C.tealL,border:'none',
                  borderRadius:8,padding:'4px 10px',fontWeight:700,cursor:'pointer'}}>
                All →
              </button>
            </div>
            {recent.length===0 ? (
              <p style={{color:C.textMid,fontSize:12,textAlign:'center',padding:'12px 0'}}>No recent sales</p>
            ) : (
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                {recent.slice(0,4).map(s=>(
                  <div key={s.id} style={{display:'flex',alignItems:'center',gap:10,
                    padding:'8px 10px',borderRadius:10,background:C.bg}}>
                    <div style={{width:32,height:32,borderRadius:8,background:C.tealL,
                      display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,flexShrink:0}}>
                      🛍
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{margin:0,fontSize:12,fontWeight:600,color:C.text,
                        overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                        {s.product_name}
                      </p>
                      <p style={{margin:0,fontSize:10,color:C.textSoft}}>
                        {s.quantity} {s.unit}
                      </p>
                    </div>
                    <div style={{textAlign:'right',flexShrink:0}}>
                      <p className="display" style={{margin:0,fontSize:13,fontWeight:700,color:C.teal}}>
                        {fmt(s.total_revenue)}
                      </p>
                      <p style={{margin:0,fontSize:10,
                        color:s.profit>=0?C.teal:C.rose,fontWeight:600}}>
                        +{fmt(s.profit)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ── Quick actions ── */}
      <Card style={{padding:'22px 24px'}}>
        <p className="display" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>
          Quick Actions
        </p>
        <div className="ep-3col" style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:10}}>
          {[
            {icon:'💰',label:'Record Sale',    path:'/sales',      accent:C.teal   },
            {icon:'💸',label:'Add Expense',    path:'/expenses',   accent:C.gold   },
            {icon:'📦',label:'Inventory',      path:'/inventory',  accent:C.sky    },
            {icon:'📊',label:'Reports',        path:'/reports',    accent:C.violet },
            {icon:'🎯',label:'Budgets',        path:'/expenses',   accent:C.amber  },
            {icon:'✦', label:'AI Insights',   path:'/insights',   accent:C.rose   },
          ].map(item=>(
            <button key={item.label} className="ep-btn-hover"
              onClick={()=>navigate(item.path)}
              style={{
                padding:'14px 8px',border:`1px solid ${C.border}`,borderRadius:14,
                background:'#fff',cursor:'pointer',display:'flex',flexDirection:'column',
                alignItems:'center',gap:6,transition:'border-color .15s,background .15s',
              }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=item.accent;e.currentTarget.style.background=item.accent+'0d'}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.background='#fff'}}>
              <span style={{fontSize:22}}>{item.icon}</span>
              <span style={{fontSize:10,fontWeight:700,color:C.textMid,textAlign:'center',lineHeight:1.3}}>
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
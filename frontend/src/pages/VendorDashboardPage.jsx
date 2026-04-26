import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const Fonts = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Nunito:wght@400;500;600;700&display=swap');
    .vd-root * { box-sizing: border-box; }
    .vd-root   { font-family: 'Nunito', sans-serif; }
    .vd-root .vd-display { font-family: 'Sora', sans-serif; }
    .vd-fade { animation: vdFade .38s ease both; }
    @keyframes vdFade { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
    .vd-lift { transition: box-shadow .2s, transform .18s; }
    .vd-lift:hover { box-shadow: 0 10px 36px rgba(217,119,6,.14); transform: translateY(-2px); }
    .vd-btn { transition: filter .15s, transform .1s; cursor: pointer; }
    .vd-btn:hover  { filter: brightness(1.07); }
    .vd-btn:active { transform: scale(.96); }
    @keyframes vdSpin    { to { transform: rotate(360deg) } }
    @keyframes vdPulse   { 0%,100%{opacity:1} 50%{opacity:.3} }
    @keyframes vdSlideIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
    ::-webkit-scrollbar { width:5px; height:5px; }
    ::-webkit-scrollbar-track { background:#FFF7ED; }
    ::-webkit-scrollbar-thumb { background:#FCD34D; border-radius:8px; }
  `}</style>
)

const C = {
  bg: '#FFFBF5', sidebar: '#78350F', sideHov: '#92400E', sideAct: '#D97706',
  card: '#FFFFFF', border: '#FDE8C8',
  amber: '#D97706', amberL: '#FFFBEB', amberD: '#78350F',
  orange: '#EA580C', orangeL: '#FFF7ED', coral: '#F97316', coralL: '#FFEDD5',
  emerald: '#059669', emeraldL: '#ECFDF5',
  rose: '#E11D48', roseL: '#FFF1F5',
  sky: '#0284C7', skyL: '#E0F2FE',
  text: '#431407', textMid: '#92400E', textSoft: '#B45309', white: '#FFFFFF',
}

const NAV = [
  { id: 'overview', icon: '⊞', label: 'Dashboard', path: '/dashboard' },
  { id: 'sales', icon: '💰', label: 'Sales', path: '/sales' },
  { id: 'expenses', icon: '💸', label: 'Expenses', path: '/expenses' },
  { id: 'inventory', icon: '📦', label: 'Inventory', path: '/inventory' },
  { id: 'reports', icon: '📊', label: 'Reports', path: '/reports' },
  { id: 'insights', icon: '✦', label: 'AI Tips', path: '/insights' },
  { id: 'profile', icon: '◎', label: 'Profile', path: '/profile' },
]

const fmt = n => new Intl.NumberFormat('en-NP', { style: 'currency', currency: 'NPR', maximumFractionDigits: 0 }).format(n || 0)
const fmtN = n => new Intl.NumberFormat('en-NP').format(n || 0)

// ─── Offline sync hook ────────────────────────────────────────────────────────
function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  useEffect(() => {
    const up = () => setIsOnline(true)
    const down = () => setIsOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])
  return isOnline
}

export default function VendorDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isOnline = useOnlineStatus()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sideOpen, setSideOpen] = useState(false)
  const [lastRefresh, setLastRefresh] = useState(new Date())

  const load = useCallback(async () => {
    try {
      const r = await api.get('/api/dashboard')
      setData(r.data)
      setLastRefresh(new Date())
    } catch { toast.error('Failed to load dashboard') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const t = setInterval(() => { load() }, 60000)
    return () => clearInterval(t)
  }, [load])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'

  return (
    <div className="vd-root" style={{ display: 'flex', minHeight: '100vh', background: C.bg }}>
      <Fonts />

      {/* Desktop sidebar */}
      <aside style={{
        width: 228, background: C.sidebar, display: 'flex', flexDirection: 'column',
        position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 100,
        boxShadow: '4px 0 28px rgba(120,53,15,.28)',
      }} className="vd-hide-mobile">
        <SidebarInner navigate={navigate} user={user} />
      </aside>

      {/* Mobile drawer */}
      {sideOpen && (
        <>
          <div onClick={() => setSideOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 200 }} />
          <aside style={{
            width: 256, background: C.sidebar, display: 'flex', flexDirection: 'column',
            position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 201,
            boxShadow: '6px 0 40px rgba(0,0,0,.3)',
          }}>
            <SidebarInner navigate={p => { navigate(p); setSideOpen(false) }} user={user} />
          </aside>
        </>
      )}

      <main style={{ marginLeft: 228, flex: 1, minHeight: '100vh', paddingBottom: 80 }} className="vd-main">
        {/* Mobile top bar */}
        <div className="vd-show-mobile" style={{
          background: C.white, borderBottom: `1px solid ${C.border}`,
          padding: '12px 16px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50,
          boxShadow: '0 2px 12px rgba(217,119,6,.08)',
        }}>
          <button onClick={() => setSideOpen(true)}
            style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: C.amberD }}>☰</button>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span className="vd-display" style={{ fontWeight: 800, color: C.amber, fontSize: 17, letterSpacing: -.3 }}>
              PocketProfit
            </span>
            <span style={{ fontSize: 9, color: isOnline ? C.emerald : C.rose, fontWeight: 700 }}>
              {isOnline ? '● Sync active' : '○ Offline mode'}
            </span>
          </div>
          <Avi name={user?.name} size={34} />
        </div>

        <div style={{ padding: '26px 24px' }} className="vd-content">

          {/* ── Moved banners to Content for layout ── */}

          {loading ? <Loader /> : <Content data={data} user={user} navigate={navigate} greeting={greeting} isOnline={isOnline} />}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="vd-show-mobile" style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, background: C.white,
        borderTop: `1px solid ${C.border}`, display: 'flex', zIndex: 100,
        boxShadow: '0 -4px 20px rgba(217,119,6,.1)',
      }}>
        {NAV.slice(0, 6).map(n => {
          const isAct = window.location.pathname === n.path
          return (
            <button key={n.id} onClick={() => navigate(n.path)}
              style={{
                flex: 1, padding: '7px 0 9px', border: 'none', background: 'none', cursor: 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                color: isAct ? C.amber : C.textSoft,
                borderTop: isAct ? `2.5px solid ${C.amber}` : '2.5px solid transparent',
                transition: 'color .15s',
              }}>
              <span style={{ fontSize: 16 }}>{n.icon}</span>
              <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: .2 }}>{n.label}</span>
            </button>
          )
        })}
      </nav>

      <style>{`
        @media(max-width:768px){
          .vd-hide-mobile{display:none!important}
          .vd-show-mobile{display:flex!important}
          .vd-main{margin-left:0!important}
          .vd-content{padding:14px 14px!important}
          .vd-2col{grid-template-columns:1fr!important}
          .vd-4col{grid-template-columns:1fr 1fr!important}
          .vd-3col-today{grid-template-columns:1fr 1fr!important}
          .vd-6col{grid-template-columns:repeat(3,1fr)!important}
        }
        @media(min-width:769px){
          .vd-show-mobile{display:none!important}
        }
      `}</style>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function SidebarInner({ navigate, user }) {
  const path = window.location.pathname
  return (
    <>
      <div style={{ padding: '26px 20px 22px', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10, flexShrink: 0,
            background: `linear-gradient(135deg,${C.amber},#FCD34D)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 800, color: '#fff'
          }}>₱</div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <p className="vd-display" style={{ color: '#fff', fontWeight: 800, fontSize: 15, margin: 0, letterSpacing: -.3 }}>
                PocketProfit
              </p>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: navigator.onLine ? '#10B981' : '#EF4444' }} title={navigator.onLine ? 'Online' : 'Offline'} />
            </div>
            <p style={{ color: 'rgba(255,255,255,.38)', fontSize: 10, margin: 0, fontWeight: 600 }}>Street Vendor</p>
          </div>
        </div>
      </div>

      <nav style={{ flex: 1, padding: '16px 12px', overflowY: 'auto' }}>
        <p style={{
          color: 'rgba(255,255,255,.28)', fontSize: 9, fontWeight: 800, letterSpacing: 1.8,
          padding: '0 8px', marginBottom: 10, textTransform: 'uppercase'
        }}>Navigation</p>
        {NAV.map(n => {
          const isAct = path === n.path || (n.id === 'overview' && path === '/dashboard')
          return (
            <button key={n.id} onClick={() => navigate(n.path)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px', borderRadius: 10, border: 'none', cursor: 'pointer', marginBottom: 2,
                background: isAct ? C.sideAct : 'transparent',
                color: isAct ? '#fff' : 'rgba(255,255,255,.52)',
                fontFamily: "'Nunito',sans-serif", fontWeight: isAct ? 700 : 500,
                fontSize: 13, textAlign: 'left', transition: 'background .15s,color .15s'
              }}
              onMouseEnter={e => { if (!isAct) { e.currentTarget.style.background = C.sideHov; e.currentTarget.style.color = 'rgba(255,255,255,.85)' } }}
              onMouseLeave={e => { if (!isAct) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,.52)' } }}>
              <span style={{ fontSize: n.id === 'insights' ? 13 : 16, width: 20, textAlign: 'center' }}>{n.icon}</span>
              {n.label}
            </button>
          )
        })}
      </nav>

      <div style={{ padding: '14px 12px', borderTop: '1px solid rgba(255,255,255,.07)' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,.06)'
        }}>
          <Avi name={user?.name} size={34} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ color: '#fff', fontSize: 12, fontWeight: 700, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name || 'Vendor'}
            </p>
            <p style={{ color: 'rgba(255,255,255,.38)', fontSize: 10, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.business_name || 'My Shop'}
            </p>
          </div>
          <span style={{
            fontSize: 9, fontWeight: 800, padding: '3px 7px', borderRadius: 99,
            background: 'rgba(217,119,6,.4)', color: '#FCD34D', letterSpacing: .3
          }}>VENDOR</span>
        </div>
      </div>
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function Avi({ name, size = 36 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: `linear-gradient(135deg,${C.amber},${C.coral})`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 800, fontSize: size * 0.38
    }}>
      {(name || 'V')[0].toUpperCase()}
    </div>
  )
}

function Card({ children, style = {}, hover = false, onClick }) {
  return (
    <div className={hover ? 'vd-lift' : ''} onClick={onClick} style={{
      background: C.card, borderRadius: 16, border: `1px solid ${C.border}`,
      boxShadow: '0 1px 6px rgba(217,119,6,.06)', ...style,
    }}>{children}</div>
  )
}

function Loader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300, gap: 12 }}>
      <div style={{
        width: 28, height: 28, borderRadius: '50%',
        border: `3px solid ${C.amberL}`, borderTop: `3px solid ${C.amber}`,
        animation: 'vdSpin .7s linear infinite'
      }} />
      <span style={{ color: C.textMid, fontSize: 14, fontWeight: 600 }}>Loading your dashboard...</span>
    </div>
  )
}

// Bar chart — xKey uses "label" ("Mon","Tue"…) from chart_data
function MiniBar({ data, xKey = 'label', yKey, color, h = 100 }) {
  if (!data?.length) return (
    <p style={{ color: C.textSoft, fontSize: 12, textAlign: 'center', padding: '20px 0' }}>No data yet</p>
  )
  const max = Math.max(...data.map(d => d[yKey] || 0), 1)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: h }}>
      {data.map((d, i) => (
        <div key={i} style={{
          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
          height: '100%', justifyContent: 'flex-end'
        }}>
          <div title={`${d[xKey]}: ${fmt(d[yKey] || 0)}`}
            style={{
              width: '100%', borderRadius: '5px 5px 0 0', minHeight: 3,
              height: `${Math.max(((d[yKey] || 0) / max) * 80, 3)}%`,
              background: typeof color === 'function' ? color(i) : color,
              transition: 'height .5s ease', cursor: 'default'
            }} />
          <span style={{ fontSize: 9, color: C.textSoft, fontWeight: 600 }}>{d[xKey]}</span>
        </div>
      ))}
    </div>
  )
}

function GrowthBadge({ val }) {
  if (val == null) return null
  const pos = parseFloat(val) >= 0
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 99,
      background: pos ? C.emeraldL : C.roseL, color: pos ? C.emerald : C.rose
    }}>
      {pos ? '▲' : '▼'} {Math.abs(val)}%
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main content — all data mapping fixed here
// ─────────────────────────────────────────────────────────────────────────────
function Content({ data, user, navigate, greeting, isOnline }) {

  // ── Correct flat-key mapping from API ─────────────────────
  const today = {
    revenue: data?.today_revenue || 0,
    expenses: data?.today_expenses || 0,  // ← NEW
    profit: data?.today_profit || 0,
    net_profit: data?.today_net_profit || 0,  // ← NEW (profit − expenses)
    sales_count: data?.today_sales_count || 0,
  }
  const month = {
    revenue: data?.month_revenue || 0,
    profit: data?.month_profit || 0,
    expenses: data?.month_expenses || 0,
    net_profit: data?.month_net_profit || 0,
  }
  const growth = {
    revenue_growth: data?.revenue_growth,
    profit_growth: data?.profit_growth,
    expense_growth: data?.expense_growth,
  }
  const chart7 = data?.chart_data || []   // xKey = "label"
  const products = data?.top_products || []   // items have "name" key
  const lowStock = data?.low_stock_count || 0
  const alerts = data?.alerts || []   // ← full array now
  const recent = data?.recent_sales || []
  const expBreak = data?.expense_breakdown || []   // [{category, amount}]
  const daysElapsed = data?.days_elapsed || 0
  const daysInMonth = data?.days_in_month || 30
  const progress = daysInMonth > 0 ? daysElapsed / daysInMonth : 0

  const [metric, setMetric] = useState('revenue')

  return (
    <div className="vd-fade">

      {/* ── Global Banners ─────────────────────────────────────────────── */}
      <div style={{ marginBottom: 16 }}>
        {!isOnline && (
          <div style={{
            background: '#FEF3C7', border: `1px solid ${C.amber}`, borderRadius: 12,
            padding: '10px 16px', marginBottom: 10,
            display: 'flex', alignItems: 'center', gap: 10,
            animation: 'vdSlideIn .3s ease both',
          }}>
            <span style={{ fontSize: 18 }}>⚡</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.amberD }}>You're offline (Sync Paused)</p>
              <p style={{ margin: 0, fontSize: 11, color: C.textSoft }}>
                Any sales or expenses recorded now will sync automatically when you reconnect.
              </p>
            </div>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 99,
              background: C.amber + '22', color: C.amber
            }}>OFFLINE</span>
          </div>
        )}

        {(lowStock > 0 || alerts.length > 0) && (
          <div onClick={() => navigate('/inventory')} style={{
            background: C.roseL, border: `1px solid ${C.rose}`, borderRadius: 12,
            padding: '10px 16px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 10,
            animation: 'vdSlideIn .3s ease both',
          }}>
            <span style={{ fontSize: 18 }}>⚠️</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.rose }}>Low Stock Alert</p>
              <p style={{ margin: 0, fontSize: 11, color: C.textSoft }}>
                {lowStock > 0 ? `${lowStock} item(s) running low. ` : ''}
                {alerts.length > 0 ? alerts[0].message || alerts[0].item_name : ''}
              </p>
            </div>
            <span style={{ fontSize: 11, color: C.rose, fontWeight: 700 }}>Tap to View →</span>
          </div>
        )}
      </div>

      {/* ── Hero banner ─────────────────────────────────────────────────── */}
      <div style={{
        background: `linear-gradient(135deg,${C.amberD} 0%,${C.amber} 55%,${C.coral} 100%)`,
        borderRadius: 22, padding: '26px 30px', marginBottom: 22, position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', right: -30, top: -30, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,.06)' }} />
        <div style={{ position: 'absolute', right: 80, bottom: -50, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,.04)' }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <p style={{ color: 'rgba(255,255,255,.65)', fontSize: 12, margin: '0 0 3px', fontWeight: 600 }}>{greeting} 👋</p>
          <h1 className="vd-display" style={{ color: '#fff', margin: '0 0 3px', fontSize: 22, fontWeight: 800 }}>
            {user?.business_name || user?.name || 'My Shop'}
          </h1>
          <p style={{ color: 'rgba(255,255,255,.55)', fontSize: 11, margin: '0 0 18px' }}>
            {new Date().toLocaleDateString('en-NP', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>

          {/* ── Today's 4 KPI mini-cards ─────────────────────────────── */}
          <div className="vd-3col-today" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
            {[
              { label: "Today's Sales", value: fmt(today.revenue), sub: `${today.sales_count} transaction${today.sales_count !== 1 ? 's' : ''}`, icon: '💰' },
              { label: "Today's Expenses", value: fmt(today.expenses), sub: 'All costs today', icon: '💸' },
              { label: "Today's Profit", value: fmt(today.profit), sub: 'Gross on sales', icon: '📈' },
              {
                label: "Net Profit Today", value: fmt(today.net_profit), sub: 'After expenses',
                color: today.net_profit >= 0 ? '#6EE7B7' : '#FCA5A5', icon: '⭐'
              },
            ].map(item => (
              <div key={item.label} style={{
                background: 'rgba(255,255,255,.12)', borderRadius: 12,
                padding: '11px 14px', backdropFilter: 'blur(8px)',
              }}>
                <p style={{
                  margin: 0, color: 'rgba(255,255,255,.6)', fontSize: 9, fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: .6
                }}>{item.label}</p>
                <p className="vd-display" style={{ margin: '5px 0 0', color: item.color || '#fff', fontSize: 17, fontWeight: 700 }}>
                  {item.value}
                </p>
                <p style={{ margin: '2px 0 0', color: 'rgba(255,255,255,.45)', fontSize: 9, fontWeight: 600 }}>{item.sub}</p>
              </div>
            ))}
          </div>

          {/* Month progress bar */}
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
              <span style={{ color: 'rgba(255,255,255,.6)', fontSize: 10, fontWeight: 600 }}>Month Progress</span>
              <span style={{ color: 'rgba(255,255,255,.8)', fontSize: 10, fontWeight: 700 }}>
                Day {daysElapsed} of {daysInMonth} · {Math.round(progress * 100)}%
              </span>
            </div>
            <div style={{ height: 5, background: 'rgba(255,255,255,.15)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{
                width: `${Math.round(progress * 100)}%`, height: '100%', borderRadius: 99,
                background: 'linear-gradient(90deg,rgba(255,255,255,.6),rgba(255,255,255,.9))',
                transition: 'width .6s ease',
              }} />
            </div>
          </div>
        </div>
      </div>

      {/* ── 4 month stat cards ──────────────────────────────────────────── */}
      <div className="vd-4col" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Month Revenue', value: fmt(month.revenue), icon: '📈', bg: C.amberL, ic: C.amber, gKey: 'revenue_growth' },
          { label: 'Month Profit', value: fmt(month.profit), icon: '💰', bg: C.emeraldL, ic: C.emerald, gKey: 'profit_growth' },
          { label: 'Expenses', value: fmt(month.expenses), icon: '💸', bg: C.roseL, ic: C.rose, gKey: 'expense_growth' },
          { label: 'Net Profit', value: fmt(month.net_profit), icon: '⭐', bg: C.skyL, ic: C.sky, gKey: 'profit_growth' },
        ].map(s => (
          <Card key={s.label} hover style={{ padding: '18px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{
                width: 38, height: 38, borderRadius: 10, background: s.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18
              }}>{s.icon}</div>
              <GrowthBadge val={growth[s.gKey]} />
            </div>
            <p className="vd-display" style={{ margin: 0, fontSize: 21, fontWeight: 700, color: C.text }}>{s.value}</p>
            <p style={{ margin: '3px 0 0', fontSize: 11, color: C.textMid, fontWeight: 600 }}>{s.label}</p>
          </Card>
        ))}
      </div>

      {/* ── Quick Actions ────────────────────────────────────────────────── */}
      <Card style={{ padding: '20px 24px', marginBottom: 20 }}>
        <p className="vd-display" style={{ margin: '0 0 14px', fontSize: 14, fontWeight: 700, color: C.text }}>
          Quick Actions
        </p>
        <div className="vd-6col" style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 10 }}>
          {[
            { icon: '💰', label: 'Record Sale', path: '/sales', accent: C.amber },
            { icon: '💸', label: 'Add Expense', path: '/expenses', accent: C.orange },
            { icon: '📦', label: 'Inventory', path: '/inventory', accent: C.sky },
            { icon: '📊', label: 'Reports', path: '/reports', accent: C.emerald },
            { icon: '✦', label: 'AI Tips', path: '/insights', accent: '#8B5CF6' },
            { icon: '◎', label: 'Profile', path: '/profile', accent: C.coral },
          ].map(item => (
            <button key={item.label} className="vd-btn" onClick={() => navigate(item.path)}
              style={{
                padding: '14px 6px', border: `1px solid ${C.border}`, borderRadius: 14,
                background: '#fff', cursor: 'pointer', display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: 6
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = item.accent; e.currentTarget.style.background = item.accent + '12' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = '#fff' }}>
              <span style={{ fontSize: 22 }}>{item.icon}</span>
              <span style={{ fontSize: 9, fontWeight: 700, color: C.textMid, textAlign: 'center', lineHeight: 1.3 }}>
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </Card>

      {/* ── Sales trend chart + Top sellers ─────────────────────────────── */}
      <div className="vd-2col" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 18, marginBottom: 20 }}>

        {/* Sales Trend Chart */}
        <Card style={{ padding: '22px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <p className="vd-display" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: C.text }}>Sales Trend</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: C.textMid }}>Last 7 days daily performance</p>
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              {['revenue', 'profit', 'expenses'].map(m => (
                <button key={m} onClick={() => setMetric(m)}
                  style={{
                    padding: '5px 11px', border: `1px solid ${metric === m ? C.amber : C.border}`,
                    borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                    background: metric === m ? C.amberL : '#fff', color: metric === m ? C.amber : C.textMid,
                    transition: 'all .15s', textTransform: 'capitalize'
                  }}>{m}</button>
              ))}
            </div>
          </div>
          {/* xKey="label" maps to Mon/Tue/Wed from chart_data */}
          <MiniBar
            data={chart7} xKey="label" yKey={metric}
            color={() => ({
              revenue: `linear-gradient(180deg,${C.amber}cc,${C.amber}44)`,
              profit: `linear-gradient(180deg,${C.emerald}cc,${C.emerald}44)`,
              expenses: `linear-gradient(180deg,${C.rose}cc,${C.rose}44)`,
            })[metric]}
            h={130}
          />
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
            {['revenue', 'profit', 'expenses'].map(k => {
              const total = (chart7 || []).reduce((s, d) => s + (d[k] || 0), 0)
              return (
                <div key={k} style={{ textAlign: 'center' }}>
                  <p style={{ margin: 0, fontSize: 10, color: C.textSoft, textTransform: 'capitalize', fontWeight: 600 }}>{k}</p>
                  <p className="vd-display" style={{
                    margin: '3px 0 0', fontSize: 14, fontWeight: 700,
                    color: k === 'revenue' ? C.amber : k === 'profit' ? C.emerald : C.rose
                  }}>{fmt(total)}</p>
                </div>
              )
            })}
          </div>
        </Card>

        {/* Top Sellers */}
        <Card style={{ padding: '22px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <p className="vd-display" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: C.text }}>🏆 Top Sellers</p>
            <button onClick={() => navigate('/sales')}
              style={{
                fontSize: 11, color: C.amber, background: C.amberL, border: 'none',
                borderRadius: 8, padding: '5px 11px', fontWeight: 700, cursor: 'pointer'
              }}>All →</button>
          </div>
          {products.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 0' }}>
              <p style={{ fontSize: 32, marginBottom: 8 }}>🛍️</p>
              <p style={{ color: C.textMid, fontSize: 13, fontWeight: 600 }}>No sales yet</p>
              <button onClick={() => navigate('/sales')}
                style={{
                  marginTop: 10, padding: '8px 20px', background: C.amber, color: '#fff',
                  border: 'none', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer'
                }}>
                Record First Sale
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {products.slice(0, 5).map((p, i) => {
                const maxR = products[0].revenue || 1
                return (
                  <div key={p.name}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
                      <span style={{ fontSize: 16, flexShrink: 0 }}>
                        {['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{
                          margin: 0, fontSize: 12, fontWeight: 700, color: C.text,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                        }}>{p.name}</p>
                        <p style={{ margin: 0, fontSize: 10, color: C.textSoft, fontWeight: 600 }}>
                          {fmtN(p.qty)} units · {Math.round(p.margin || 0)}% margin
                        </p>
                      </div>
                      <p className="vd-display" style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.amber, flexShrink: 0 }}>
                        {fmt(p.revenue)}
                      </p>
                    </div>
                    <div style={{ height: 5, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{
                        width: `${(p.revenue / maxR) * 100}%`, height: '100%', borderRadius: 99,
                        background: `linear-gradient(90deg,${C.amber},${C.coral})`, transition: 'width .6s ease'
                      }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* ── Expenses breakdown + Alerts + Recent Transactions ───────────── */}
      <div className="vd-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 20 }}>

        {/* Expense breakdown */}
        <Card style={{ padding: '22px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <p className="vd-display" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: C.text }}>💸 Expenses</p>
            <button onClick={() => navigate('/expenses')}
              style={{
                fontSize: 11, color: C.orange, background: C.orangeL, border: 'none',
                borderRadius: 8, padding: '5px 11px', fontWeight: 700, cursor: 'pointer'
              }}>Manage →</button>
          </div>
          {expBreak.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <p style={{ fontSize: 28, marginBottom: 8 }}>📋</p>
              <p style={{ color: C.textMid, fontSize: 13, fontWeight: 600 }}>No expenses this month</p>
              <button onClick={() => navigate('/expenses')}
                style={{
                  marginTop: 8, padding: '7px 16px', background: C.orange, color: '#fff',
                  border: 'none', borderRadius: 10, fontSize: 11, fontWeight: 700, cursor: 'pointer'
                }}>
                Add Expense
              </button>
            </div>
          ) : (() => {
            const total = expBreak.reduce((s, e) => s + (e.amount || 0), 0)
            const palette = [C.amber, C.coral, C.orange, C.sky, C.emerald, C.rose]
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {expBreak.map((e, i) => {
                  const pct = total > 0 ? (e.amount / total * 100) : 0
                  return (
                    <div key={e.category}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, color: C.textMid, fontWeight: 600, textTransform: 'capitalize' }}>
                          {e.category}
                        </span>
                        <div>
                          <span className="vd-display" style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{fmt(e.amount)}</span>
                          <span style={{ fontSize: 10, color: C.textSoft, marginLeft: 5 }}>{pct.toFixed(0)}%</span>
                        </div>
                      </div>
                      <div style={{ height: 6, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{
                          width: `${pct}%`, height: '100%', borderRadius: 99,
                          background: `linear-gradient(90deg,${palette[i % palette.length]}cc,${palette[i % palette.length]}88)`,
                          transition: 'width .5s ease'
                        }} />
                      </div>
                    </div>
                  )
                })}
                <div style={{
                  paddingTop: 10, borderTop: `1px solid ${C.border}`,
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <span style={{ fontSize: 12, color: C.textMid, fontWeight: 700 }}>Month Total</span>
                  <span className="vd-display" style={{ fontSize: 15, fontWeight: 800, color: C.rose }}>{fmt(total)}</span>
                </div>
              </div>
            )
          })()}
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Banners moved to top. */}

          {/* Recent Transactions — last 5 */}
          <Card style={{ padding: '18px 20px', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <p className="vd-display" style={{ margin: 0, fontSize: 14, fontWeight: 700, color: C.text }}>
                Recent Transactions
              </p>
              <button onClick={() => navigate('/sales')}
                style={{
                  fontSize: 11, color: C.amber, background: C.amberL, border: 'none',
                  borderRadius: 8, padding: '4px 10px', fontWeight: 700, cursor: 'pointer'
                }}>All →</button>
            </div>
            {recent.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <p style={{ color: C.textMid, fontSize: 12, fontWeight: 600 }}>No transactions yet</p>
                <button onClick={() => navigate('/sales')}
                  style={{
                    marginTop: 8, padding: '7px 16px', background: C.amber, color: '#fff',
                    border: 'none', borderRadius: 10, fontSize: 11, fontWeight: 700, cursor: 'pointer'
                  }}>
                  + Record Sale
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {recent.slice(0, 5).map(s => (
                  <div key={s.id} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '9px 10px', borderRadius: 10, background: C.bg, border: `1px solid ${C.border}`
                  }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: 8, background: C.amberL,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0
                    }}>
                      {s.photo_url ? '📷' : '🛍️'}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{
                        margin: 0, fontSize: 12, fontWeight: 700, color: C.text,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                      }}>{s.product_name}</p>
                      <p style={{ margin: 0, fontSize: 10, color: C.textSoft, fontWeight: 600 }}>
                        {s.quantity} {s.unit} ·{' '}
                        {new Date(s.transaction_date).toLocaleDateString('en-NP', { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <p className="vd-display" style={{ margin: 0, fontSize: 13, fontWeight: 700, color: C.amber }}>
                        {fmt(s.total_revenue)}
                      </p>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: s.profit >= 0 ? C.emerald : C.rose }}>
                        {s.profit >= 0 ? '+' : ''}{fmt(s.profit)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
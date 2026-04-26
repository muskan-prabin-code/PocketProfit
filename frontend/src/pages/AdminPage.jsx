import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

/* ─── Fonts ─────────────────────────────────────────────────── */
const FontStyle = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap');
    *{box-sizing:border-box}
    .admin-root{font-family:'DM Sans',sans-serif}
    .admin-root h1,.admin-root h2,.admin-root h3,.admin-root .heading{font-family:'Outfit',sans-serif}
    .fade-in{animation:fadeUp .35s ease both}
    @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
    .card-hover{transition:box-shadow .2s,transform .2s}
    .card-hover:hover{box-shadow:0 8px 32px rgba(79,70,229,.13);transform:translateY(-2px)}
    ::-webkit-scrollbar{width:5px;height:5px}
    ::-webkit-scrollbar-track{background:#f1f1f7}
    ::-webkit-scrollbar-thumb{background:#c7c5e8;border-radius:8px}
  `}</style>
)

/* ─── Palette ────────────────────────────────────────────────── */
const C = {
  bg:'#F7F7FB', sidebar:'#1E1B4B', sideHover:'#2D2A6E', sideActive:'#4F46E5',
  card:'#FFFFFF', border:'#EBEBF5',
  indigo:'#4F46E5', indigoL:'#EEF2FF',
  amber:'#F59E0B', amberL:'#FFFBEB',
  rose:'#F43F5E', roseL:'#FFF1F3',
  emerald:'#10B981', emeraldL:'#ECFDF5',
  sky:'#0EA5E9', skyL:'#F0F9FF',
  violet:'#7C3AED', violetL:'#F5F3FF',
  text:'#1E1B4B', textMid:'#6B7280', textLight:'#9CA3AF',
}

/* ─── Helpers ────────────────────────────────────────────────── */
const fmt     = n => new Intl.NumberFormat('en-NP',{style:'currency',currency:'NPR',maximumFractionDigits:0}).format(n||0)
const fmtN    = n => new Intl.NumberFormat('en-NP').format(n||0)
const fmtDate = s => s ? new Date(s).toLocaleDateString('en-NP',{day:'numeric',month:'short',year:'numeric'}) : '—'
const ago     = s => {
  if(!s) return '—'
  const d = Math.floor((Date.now()-new Date(s))/86400000)
  return d===0?'Today':d===1?'Yesterday':`${d}d ago`
}
const ROLE_STYLE = {
  admin:             {bg:'#EEF2FF',color:'#4338CA',label:'Admin'},
  solo_entrepreneur: {bg:'#FDF4FF',color:'#9333EA',label:'Entrepreneur'},
  street_vendor:     {bg:'#ECFDF5',color:'#059669',label:'Vendor'},
}
const STATUS_STYLE = {
  open:        {bg:'#FFF1F3',color:'#F43F5E',label:'Open'},
  in_progress: {bg:'#FFFBEB',color:'#D97706',label:'In Progress'},
  resolved:    {bg:'#ECFDF5',color:'#059669',label:'Resolved'},
}

/* ── Shared components ───────────────────────────────────────── */
function Card({ children, style={}, hover=false }) {
  return (
    <div className={hover?'card-hover':''} style={{
      background:C.card,borderRadius:16,border:`1px solid ${C.border}`,
      boxShadow:'0 1px 8px rgba(79,70,229,.06)',...style}}>
      {children}
    </div>
  )
}
function SectionTitle({ children, sub }) {
  return (
    <div style={{marginBottom:20}}>
      <h2 className="heading" style={{margin:0,fontSize:20,fontWeight:700,color:C.text}}>{children}</h2>
      {sub && <p style={{margin:'4px 0 0',fontSize:13,color:C.textMid}}>{sub}</p>}
    </div>
  )
}
function StatCard({ icon, label, value, sub, accent, trend }) {
  return (
    <Card hover style={{padding:'20px 22px'}}>
      <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:12}}>
        <div style={{width:42,height:42,borderRadius:12,background:accent+'22',
          display:'flex',alignItems:'center',justifyContent:'center',fontSize:20}}>{icon}</div>
        {trend!=null && (
          <span style={{fontSize:11,fontWeight:600,padding:'3px 8px',borderRadius:99,
            background:trend>=0?C.emeraldL:C.roseL,color:trend>=0?C.emerald:C.rose}}>
            {trend>=0?'▲':'▼'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <p style={{margin:0,fontSize:26,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>{value}</p>
      <p style={{margin:'3px 0 0',fontSize:12,color:C.textMid,fontWeight:500}}>{label}</p>
      {sub && <p style={{margin:'2px 0 0',fontSize:11,color:C.textLight}}>{sub}</p>}
    </Card>
  )
}
function Loading() {
  return (
    <div style={{display:'flex',alignItems:'center',justifyContent:'center',padding:'60px 0',gap:12}}>
      <div style={{width:28,height:28,borderRadius:'50%',border:`3px solid ${C.indigoL}`,
        borderTop:`3px solid ${C.indigo}`,animation:'spin 0.8s linear infinite'}} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <span style={{color:C.textMid,fontSize:14}}>Loading...</span>
    </div>
  )
}
function RoleBadge({ role }) {
  const s = ROLE_STYLE[role] || ROLE_STYLE.street_vendor
  return <span style={{background:s.bg,color:s.color,borderRadius:99,fontSize:10,fontWeight:700,padding:'3px 9px'}}>{s.label}</span>
}
function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.open
  return <span style={{background:s.bg,color:s.color,borderRadius:99,fontSize:10,fontWeight:700,padding:'3px 10px'}}>{s.label}</span>
}
function BarChart({ data, xKey, yKey, color, height=100 }) {
  if(!data?.length) return <p style={{color:C.textLight,fontSize:12,textAlign:'center',padding:'20px 0'}}>No data yet</p>
  const max = Math.max(...data.map(d=>d[yKey]),1)
  return (
    <div style={{display:'flex',alignItems:'flex-end',gap:6,height,paddingTop:8}}>
      {data.map((d,i)=>(
        <div key={i} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:4,height:'100%',justifyContent:'flex-end'}}>
          <div style={{width:'100%',borderRadius:'4px 4px 0 0',height:`${Math.max((d[yKey]/max)*80,4)}%`,
            background:`linear-gradient(180deg,${color}dd,${color}88)`,transition:'height .4s ease'}} />
          <span style={{fontSize:9,color:C.textLight,fontWeight:500}}>{d[xKey]}</span>
        </div>
      ))}
    </div>
  )
}
function AdminInput({ label, value, onChange, type='text', placeholder='', disabled=false }) {
  return (
    <div style={{marginBottom:14}}>
      {label && <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,
        textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>{label}</label>}
      <input type={type} value={value} onChange={onChange} placeholder={placeholder} disabled={disabled}
        style={{width:'100%',padding:'11px 14px',border:`1px solid ${C.border}`,borderRadius:10,
          fontSize:13,color:C.text,outline:'none',fontFamily:'DM Sans',background:disabled?C.bg:'#fff',
          boxSizing:'border-box',transition:'border-color .15s'}}
        onFocus={e=>e.target.style.borderColor=C.indigo}
        onBlur={e=>e.target.style.borderColor=C.border} />
    </div>
  )
}
function Pill({ label, color, bg }) {
  return <span style={{background:bg||C.indigoL,color:color||C.indigo,borderRadius:99,fontSize:11,
    fontWeight:700,padding:'4px 12px'}}>{label}</span>
}

/* ══════════════════════════════════════════════════════════════
   ROOT
══════════════════════════════════════════════════════════════ */
export default function AdminPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()
  const [tab,setTab]           = useState('dashboard')
  const [sideOpen,setSideOpen] = useState(false)

  if(!user || user.role!=='admin') {
    return (
      <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:C.bg}}>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:56,marginBottom:16}}>🔒</div>
          <p style={{fontFamily:'Outfit',fontWeight:700,fontSize:20,color:C.text}}>Admin Access Only</p>
          <button onClick={()=>navigate('/dashboard')}
            style={{marginTop:16,padding:'10px 28px',background:C.indigo,color:'#fff',
              border:'none',borderRadius:12,fontWeight:700,cursor:'pointer'}}>
            Go Back
          </button>
        </div>
      </div>
    )
  }

  const NAV = [
    {id:'dashboard',  icon:'⊞',  label:'Overview'  },
    {id:'users',      icon:'👥',  label:'Users'     },
    {id:'analytics',  icon:'📈',  label:'Analytics' },
    {id:'system',     icon:'⚡',  label:'System'    },
    {id:'ai',         icon:'🤖',  label:'AI Model'  },
    {id:'config',     icon:'⚙️',  label:'Config'    },
    {id:'complaints', icon:'💬',  label:'Issues'    },
    {id:'profile',    icon:'👤',  label:'Profile'   },
  ]

  return (
    <div className="admin-root" style={{display:'flex',minHeight:'100vh',background:C.bg}}>
      <FontStyle />

      {/* Desktop Sidebar */}
      <aside style={{width:240,background:C.sidebar,display:'flex',flexDirection:'column',
        position:'fixed',top:0,left:0,height:'100vh',zIndex:100,
        boxShadow:'4px 0 24px rgba(30,27,75,.18)'}} className="hidden-mobile">
        <SidebarContent tab={tab} setTab={setTab} nav={NAV} user={user} navigate={navigate} />
      </aside>

      {/* Mobile sidebar overlay */}
      {sideOpen && (
        <>
          <div onClick={()=>setSideOpen(false)}
            style={{position:'fixed',inset:0,background:'rgba(0,0,0,.45)',zIndex:200}} />
          <aside style={{width:260,background:C.sidebar,display:'flex',flexDirection:'column',
            position:'fixed',top:0,left:0,height:'100vh',zIndex:201,boxShadow:'4px 0 32px rgba(0,0,0,.3)'}}>
            <SidebarContent tab={tab} setTab={t=>{setTab(t);setSideOpen(false)}} nav={NAV} user={user} navigate={navigate} />
          </aside>
        </>
      )}

      {/* Main */}
      <main style={{marginLeft:240,flex:1,minHeight:'100vh',paddingBottom:80}} className="admin-main">

        {/* Mobile topbar */}
        <div className="show-mobile" style={{background:'#fff',borderBottom:`1px solid ${C.border}`,
          padding:'12px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',
          position:'sticky',top:0,zIndex:50}}>
          <button onClick={()=>setSideOpen(true)}
            style={{background:'none',border:'none',fontSize:22,cursor:'pointer',color:C.text}}>☰</button>
          <span style={{fontFamily:'Outfit',fontWeight:700,color:C.text,fontSize:16}}>PocketProfit Admin</span>
          <div style={{width:34,height:34,borderRadius:'50%',background:`linear-gradient(135deg,${C.indigo},#818CF8)`,
            display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:700,fontSize:13}}>
            {(user.name||'A')[0].toUpperCase()}
          </div>
        </div>

        <div style={{padding:'28px 24px'}} className="admin-content">
          {tab==='dashboard'  && <OverviewTab />}
          {tab==='users'      && <UsersTab />}
          {tab==='analytics'  && <AnalyticsTab />}
          {tab==='system'     && <SystemTab />}
          {tab==='ai'         && <AITab />}
          {tab==='config'     && <ConfigTab />}
          {tab==='complaints' && <ComplaintsTab />}
          {tab==='profile'    && <ProfileTab user={user} />}
        </div>
      </main>

      {/* Mobile bottom nav — first 5 tabs only */}
      <nav className="show-mobile" style={{position:'fixed',bottom:0,left:0,right:0,background:'#fff',
        borderTop:`1px solid ${C.border}`,display:'flex',zIndex:100,
        boxShadow:'0 -4px 20px rgba(79,70,229,.08)'}}>
        {NAV.slice(0,5).map(n=>(
          <button key={n.id} onClick={()=>setTab(n.id)}
            style={{flex:1,padding:'8px 0 10px',border:'none',background:'none',cursor:'pointer',
              display:'flex',flexDirection:'column',alignItems:'center',gap:2,
              color:tab===n.id?C.indigo:C.textLight,
              borderTop:tab===n.id?`2px solid ${C.indigo}`:'2px solid transparent',
              transition:'color .15s'}}>
            <span style={{fontSize:18}}>{n.icon}</span>
            <span style={{fontSize:9,fontWeight:600,letterSpacing:.3}}>{n.label}</span>
          </button>
        ))}
      </nav>

      <style>{`
        @media(max-width:768px){
          .hidden-mobile{display:none!important}
          .show-mobile{display:flex!important}
          .admin-main{margin-left:0!important}
          .admin-content{padding:16px 14px!important}
          .stat-grid{grid-template-columns:1fr 1fr!important}
          .analytics-grid{grid-template-columns:1fr!important}
          .user-table{display:none!important}
          .user-cards{display:block!important}
          .form-row{flex-direction:column!important}
        }
        @media(min-width:769px){
          .show-mobile{display:none!important}
          .user-cards{display:none!important}
        }
      `}</style>
    </div>
  )
}

/* ── Sidebar ──────────────────────────────────────────────────── */
function SidebarContent({ tab, setTab, nav, user, navigate }) {
  return (
    <>
      <div style={{padding:'28px 20px 20px',borderBottom:'1px solid rgba(255,255,255,.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{width:38,height:38,borderRadius:10,background:`linear-gradient(135deg,${C.amber},#FCD34D)`,
            display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:800}}>₱</div>
          <div>
            <p style={{color:'#fff',fontFamily:'Outfit',fontWeight:700,fontSize:15,margin:0}}>PocketProfit</p>
            <p style={{color:'rgba(255,255,255,.4)',fontSize:10,margin:0,fontWeight:500}}>Admin Console</p>
          </div>
        </div>
      </div>
      <nav style={{flex:1,padding:'16px 12px',overflowY:'auto'}}>
        <p style={{color:'rgba(255,255,255,.3)',fontSize:9,fontWeight:700,letterSpacing:1.5,
          padding:'0 8px',marginBottom:8,textTransform:'uppercase'}}>Navigation</p>
        {nav.map(n=>(
          <button key={n.id} onClick={()=>setTab(n.id)}
            style={{width:'100%',display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
              borderRadius:10,border:'none',cursor:'pointer',marginBottom:3,
              background:tab===n.id?C.sideActive:'transparent',
              color:tab===n.id?'#fff':'rgba(255,255,255,.55)',
              fontFamily:'DM Sans',fontWeight:tab===n.id?600:400,fontSize:13,textAlign:'left',
              transition:'background .15s,color .15s'}}
            onMouseEnter={e=>{if(tab!==n.id) e.currentTarget.style.background=C.sideHover}}
            onMouseLeave={e=>{if(tab!==n.id) e.currentTarget.style.background='transparent'}}>
            <span style={{fontSize:16,width:20,textAlign:'center'}}>{n.icon}</span>
            {n.label}
            {n.id==='complaints' && <ComplaintBadge />}
          </button>
        ))}
      </nav>
      <div style={{padding:'16px 12px',borderTop:'1px solid rgba(255,255,255,.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
          borderRadius:10,background:'rgba(255,255,255,.05)'}}>
          <div style={{width:34,height:34,borderRadius:'50%',flexShrink:0,
            background:`linear-gradient(135deg,${C.indigo},#818CF8)`,
            display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:700,fontSize:13}}>
            {(user?.name||'A')[0].toUpperCase()}
          </div>
          <div style={{flex:1,minWidth:0}}>
            <p style={{color:'#fff',fontSize:12,fontWeight:600,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{user?.name||'Administrator'}</p>
            <p style={{color:'rgba(255,255,255,.4)',fontSize:10,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{user?.email}</p>
          </div>
        </div>
        <button onClick={()=>navigate('/dashboard')}
          style={{width:'100%',marginTop:8,padding:'9px',border:'1px solid rgba(255,255,255,.12)',
            borderRadius:10,background:'transparent',color:'rgba(255,255,255,.5)',
            fontSize:12,fontWeight:500,cursor:'pointer',transition:'all .15s'}}
          onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,.06)';e.currentTarget.style.color='#fff'}}
          onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,.5)'}}>
          ← Back to App
        </button>
      </div>
    </>
  )
}

function ComplaintBadge() {
  const [count,setCount]=useState(0)
  useEffect(()=>{
    api.get('/api/admin/complaints',{params:{status:'open'}})
       .then(r=>setCount(r.data.complaints?.length||0)).catch(()=>{})
  },[])
  if(!count) return null
  return <span style={{marginLeft:'auto',background:C.rose,color:'#fff',borderRadius:99,
    fontSize:9,fontWeight:700,padding:'2px 6px'}}>{count}</span>
}

/* ══════════════════════════════════════════════════════════════
   TAB 1 — OVERVIEW
══════════════════════════════════════════════════════════════ */
function OverviewTab() {
  const [data,setData]=useState(null)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    api.get('/api/admin/stats').then(r=>setData(r.data)).catch(()=>toast.error('Failed to load stats')).finally(()=>setLoading(false))
  },[])
  if(loading) return <Loading />
  const u=data?.users||{}, p=data?.platform||{}
  return (
    <div className="fade-in">
      <SectionTitle sub={new Date().toLocaleDateString('en-NP',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}>
        Good {new Date().getHours()<12?'Morning':new Date().getHours()<17?'Afternoon':'Evening'} 👋
      </SectionTitle>

      <div className="stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:16,marginBottom:24}}>
        <StatCard icon="👥" label="Total Users"    value={fmtN(u.total)}       accent={C.indigo}  />
        <StatCard icon="🟢" label="Active (7d)"    value={fmtN(u.active_7d)}   accent={C.emerald} />
        <StatCard icon="📅" label="Active (30d)"   value={fmtN(u.active_30d)}  accent={C.sky}     />
        <StatCard icon="💰" label="Total Revenue"  value={fmt(p.total_revenue)} accent={C.amber}   />
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}} className="analytics-grid">
        {/* User breakdown */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>User Breakdown</p>
          {[
            {label:'Solo Entrepreneurs', value:u.entrepreneurs, color:C.indigo,  icon:'💼'},
            {label:'Street Vendors',     value:u.vendors,       color:C.emerald, icon:'🛒'},
            {label:'Admins',             value:u.admins,        color:C.amber,   icon:'👑'},
            {label:'New This Week',      value:u.new_this_week, color:C.sky,     icon:'✨'},
          ].map(item=>{
            const pct=Math.round((item.value/(u.total||1))*100)
            return (
              <div key={item.label} style={{marginBottom:14}}>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:5}}>
                  <span style={{fontSize:12,color:C.textMid,display:'flex',alignItems:'center',gap:5}}>
                    {item.icon} {item.label}
                  </span>
                  <span style={{fontSize:13,fontWeight:700,color:C.text}}>{fmtN(item.value)}</span>
                </div>
                <div style={{height:6,background:C.border,borderRadius:99,overflow:'hidden'}}>
                  <div style={{width:`${pct}%`,height:'100%',background:item.color,borderRadius:99,transition:'width .5s ease'}} />
                </div>
              </div>
            )
          })}
        </Card>

        {/* Platform financials */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>Platform Financials</p>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14}}>
            {[
              {label:'Total Revenue',  value:fmt(p.total_revenue),   bg:C.indigoL, color:C.indigo },
              {label:'Total Profit',   value:fmt(p.total_profit),    bg:C.emeraldL,color:C.emerald},
              {label:'Total Sales',    value:fmtN(p.total_sales),    bg:C.amberL,  color:C.amber  },
              {label:'Total Expenses', value:fmtN(p.total_expenses), bg:C.roseL,   color:C.rose   },
            ].map(item=>(
              <div key={item.label} style={{background:item.bg,borderRadius:12,padding:'14px 16px'}}>
                <p style={{margin:0,fontSize:10,color:item.color,fontWeight:700,textTransform:'uppercase',letterSpacing:.5}}>{item.label}</p>
                <p style={{margin:'5px 0 0',fontSize:17,fontWeight:700,color:item.color,fontFamily:'Outfit'}}>{item.value}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card style={{padding:'22px 24px'}}>
        <p className="heading" style={{margin:'0 0 4px',fontSize:15,fontWeight:700,color:C.text}}>New User Signups</p>
        <p style={{margin:'0 0 16px',fontSize:12,color:C.textMid}}>Last 7 days</p>
        <BarChart data={data?.daily_signups||[]} xKey="date" yKey="count" color={C.indigo} height={110} />
      </Card>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 2 — USERS
══════════════════════════════════════════════════════════════ */
function UsersTab() {
  const [users,setUsers]       = useState([])
  const [total,setTotal]       = useState(0)
  const [loading,setLoading]   = useState(true)
  const [search,setSearch]     = useState('')
  const [roleF,setRoleF]       = useState('')
  const [page,setPage]         = useState(1)
  const [showCreate,setShowCreate] = useState(false)
  const [editUser,setEditUser] = useState(null)
  const [expanded,setExpanded] = useState(null)
  const [delConfirm,setDelConfirm] = useState(null)
  const [resetModal,setResetModal] = useState(null)   // user to reset pw for

  const fetchUsers=useCallback(async()=>{
    setLoading(true)
    try{
      const r=await api.get('/api/admin/users',{params:{search,role:roleF,page}})
      setUsers(r.data.users||[]); setTotal(r.data.total||0)
    }catch{ toast.error('Failed to load users') }
    finally{ setLoading(false) }
  },[search,roleF,page])

  useEffect(()=>{ fetchUsers() },[fetchUsers])

  const deleteUser=async uid=>{
    try{ await api.delete(`/api/admin/users/${uid}`); toast.success('User deleted'); setDelConfirm(null); fetchUsers() }
    catch{ toast.error('Failed to delete') }
  }

  const ActionButtons=({u,mobile=false})=>{
    const sz=mobile?{padding:'9px',borderRadius:10,fontSize:12}:{padding:'6px 12px',borderRadius:8,fontSize:11}
    return (
      <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
        <button onClick={()=>setEditUser(u)}
          style={{...sz,border:`1px solid ${C.indigo}`,background:C.indigoL,color:C.indigo,fontWeight:700,cursor:'pointer'}}>
          {mobile?'✏️ Edit':'Edit'}
        </button>
        <button onClick={()=>setResetModal(u)}
          style={{...sz,border:`1px solid ${C.amber}44`,background:C.amberL,color:C.amber,fontWeight:700,cursor:'pointer'}}>
          {mobile?'🔑 Reset PW':'🔑 PW'}
        </button>
        {delConfirm===u.id ? (
          <>
            <button onClick={()=>deleteUser(u.id)}
              style={{...sz,border:'none',background:C.rose,color:'#fff',fontWeight:700,cursor:'pointer'}}>Confirm</button>
            <button onClick={()=>setDelConfirm(null)}
              style={{...sz,border:`1px solid ${C.border}`,background:'#fff',color:C.textMid,fontWeight:700,cursor:'pointer'}}>Cancel</button>
          </>
        ) : (
          <button onClick={()=>setDelConfirm(u.id)}
            style={{...sz,border:`1px solid ${C.roseL}`,background:C.roseL,color:C.rose,fontWeight:700,cursor:'pointer'}}>
            {mobile?'🗑 Delete':'Delete'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="fade-in">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:20,flexWrap:'wrap',gap:12}}>
        <SectionTitle sub={`${fmtN(total)} users total`}>User Management</SectionTitle>
        <button onClick={()=>setShowCreate(true)}
          style={{padding:'10px 22px',background:C.indigo,color:'#fff',border:'none',borderRadius:12,
            fontWeight:700,fontSize:13,cursor:'pointer',display:'flex',alignItems:'center',gap:7,
            boxShadow:`0 4px 14px ${C.indigo}44`}}>
          + Create User
        </button>
      </div>

      <div className="form-row" style={{display:'flex',gap:12,marginBottom:20}}>
        <input value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}
          placeholder="🔍  Search by name, email, business..."
          style={{flex:1,padding:'11px 16px',border:`1px solid ${C.border}`,borderRadius:12,
            fontSize:13,color:C.text,background:'#fff',outline:'none',fontFamily:'DM Sans'}} />
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {[['','All'],['street_vendor','Vendors'],['solo_entrepreneur','Entrepreneurs'],['admin','Admins']].map(([v,l])=>(
            <button key={v} onClick={()=>{setRoleF(v);setPage(1)}}
              style={{padding:'10px 16px',border:`1px solid ${roleF===v?C.indigo:C.border}`,borderRadius:10,
                fontSize:12,fontWeight:600,cursor:'pointer',background:roleF===v?C.indigoL:'#fff',
                color:roleF===v?C.indigo:C.textMid,transition:'all .15s'}}>{l}</button>
          ))}
        </div>
      </div>

      {loading ? <Loading /> : (
        <>
          {/* Desktop table */}
          <Card className="user-table" style={{overflow:'hidden'}}>
            <table style={{width:'100%',borderCollapse:'collapse'}}>
              <thead>
                <tr style={{background:C.bg}}>
                  {['User','Business','Role','Revenue','Sales','Last Active','Actions'].map(h=>(
                    <th key={h} style={{padding:'12px 16px',textAlign:'left',fontSize:11,fontWeight:700,
                      color:C.textMid,textTransform:'uppercase',letterSpacing:.6,borderBottom:`1px solid ${C.border}`}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u,i)=>(
                  <tr key={u.id} style={{borderBottom:`1px solid ${C.border}`,background:i%2===0?'#fff':'#FAFAFA',transition:'background .1s'}}
                    onMouseEnter={e=>e.currentTarget.style.background=C.indigoL+'88'}
                    onMouseLeave={e=>e.currentTarget.style.background=i%2===0?'#fff':'#FAFAFA'}>
                    <td style={{padding:'13px 16px'}}>
                      <div style={{display:'flex',alignItems:'center',gap:10}}>
                        <div style={{width:34,height:34,borderRadius:'50%',flexShrink:0,
                          background:`linear-gradient(135deg,${C.indigo}55,${C.indigo}22)`,
                          display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,color:C.indigo,fontSize:13}}>
                          {(u.name||u.email)[0].toUpperCase()}
                        </div>
                        <div>
                          <p style={{margin:0,fontSize:13,fontWeight:600,color:C.text}}>{u.name||'—'}</p>
                          <p style={{margin:0,fontSize:11,color:C.textLight}}>{u.email}</p>
                          <p style={{margin:0,fontSize:10,color:C.textLight}}>Joined {fmtDate(u.created_at)}</p>
                        </div>
                      </div>
                    </td>
                    <td style={{padding:'13px 16px',fontSize:12,color:C.textMid}}>{u.business_name||'—'}</td>
                    <td style={{padding:'13px 16px'}}><RoleBadge role={u.role} /></td>
                    <td style={{padding:'13px 16px',fontSize:13,fontWeight:600,color:C.emerald}}>{fmt(u.total_revenue)}</td>
                    <td style={{padding:'13px 16px',fontSize:13,color:C.textMid}}>{fmtN(u.sales_count)}</td>
                    <td style={{padding:'13px 16px',fontSize:12,color:C.textLight}}>{ago(u.last_active)}</td>
                    <td style={{padding:'13px 16px'}}><ActionButtons u={u} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length===0 && (
              <div style={{padding:'48px',textAlign:'center'}}>
                <p style={{fontSize:32,marginBottom:8}}>🔍</p>
                <p style={{color:C.textMid,fontSize:14}}>No users found</p>
              </div>
            )}
          </Card>

          {/* Mobile cards */}
          <div className="user-cards" style={{display:'none'}}>
            {users.map(u=>(
              <Card key={u.id} style={{marginBottom:12,overflow:'hidden'}}>
                <button onClick={()=>setExpanded(expanded===u.id?null:u.id)}
                  style={{width:'100%',padding:'14px 16px',background:'none',border:'none',cursor:'pointer',textAlign:'left'}}>
                  <div style={{display:'flex',alignItems:'center',gap:10}}>
                    <div style={{width:40,height:40,borderRadius:'50%',flexShrink:0,
                      background:`linear-gradient(135deg,${C.indigo}44,${C.indigo}22)`,
                      display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,color:C.indigo,fontSize:14}}>
                      {(u.name||u.email)[0].toUpperCase()}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{margin:0,fontSize:14,fontWeight:700,color:C.text,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{u.name||'No name'}</p>
                      <p style={{margin:0,fontSize:11,color:C.textLight,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{u.email}</p>
                    </div>
                    <RoleBadge role={u.role} />
                  </div>
                </button>
                {expanded===u.id && (
                  <div style={{borderTop:`1px solid ${C.border}`,padding:'14px 16px',background:C.bg}}>
                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12}}>
                      {[['Revenue',fmt(u.total_revenue)],['Sales',fmtN(u.sales_count)],
                        ['Business',u.business_name||'—'],['Last Active',ago(u.last_active)]
                      ].map(([l,v])=>(
                        <div key={l} style={{background:'#fff',borderRadius:10,padding:'10px 12px'}}>
                          <p style={{margin:0,fontSize:10,color:C.textLight,textTransform:'uppercase',letterSpacing:.5}}>{l}</p>
                          <p style={{margin:'3px 0 0',fontSize:13,fontWeight:700,color:C.text}}>{v}</p>
                        </div>
                      ))}
                    </div>
                    <ActionButtons u={u} mobile />
                  </div>
                )}
              </Card>
            ))}
          </div>

          {total>20 && (
            <div style={{display:'flex',justifyContent:'center',alignItems:'center',gap:12,marginTop:20}}>
              <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1}
                style={{padding:'8px 18px',border:`1px solid ${C.border}`,borderRadius:10,
                  background:'#fff',color:C.textMid,fontSize:12,fontWeight:600,cursor:'pointer',opacity:page===1?.4:1}}>
                ← Prev
              </button>
              <span style={{fontSize:13,color:C.textMid}}>Page {page} of {Math.ceil(total/20)}</span>
              <button onClick={()=>setPage(p=>p+1)} disabled={users.length<20}
                style={{padding:'8px 18px',border:`1px solid ${C.border}`,borderRadius:10,
                  background:'#fff',color:C.textMid,fontSize:12,fontWeight:600,cursor:'pointer',opacity:users.length<20?.4:1}}>
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {showCreate && <UserModal onClose={()=>setShowCreate(false)} onSave={fetchUsers} />}
      {editUser   && <UserModal user={editUser} onClose={()=>setEditUser(null)} onSave={()=>{setEditUser(null);fetchUsers()}} />}
      {resetModal && <ResetPasswordModal user={resetModal} onClose={()=>setResetModal(null)} />}
    </div>
  )
}

/* ── Reset Password Modal ────────────────────────────────────── */
function ResetPasswordModal({ user, onClose }) {
  const [pw,setPw]         = useState('')
  const [saving,setSaving] = useState(false)
  const [result,setResult] = useState(null)

  const doReset=async()=>{
    setSaving(true)
    try{
      const r=await api.put(`/api/admin/users/${user.id}/reset-password`, pw?{new_password:pw}:{})
      setResult(r.data.temp_password)
      toast.success('Password reset!')
    }catch{ toast.error('Failed to reset password') }
    finally{ setSaving(false) }
  }

  return (
    <>
      <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.4)',zIndex:200,backdropFilter:'blur(3px)'}} />
      <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
        width:'min(420px,92vw)',background:'#fff',borderRadius:20,zIndex:201,
        boxShadow:'0 24px 64px rgba(0,0,0,.15)',padding:'26px 28px'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
          <h3 style={{margin:0,fontFamily:'Outfit',fontSize:17,fontWeight:700,color:C.text}}>🔑 Reset Password</h3>
          <button onClick={onClose} style={{width:32,height:32,borderRadius:'50%',border:`1px solid ${C.border}`,
            background:C.bg,cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
        </div>
        <div style={{background:C.amberL,borderRadius:10,padding:'10px 14px',marginBottom:16,fontSize:12,color:'#92400E'}}>
          Resetting password for <strong>{user.name||user.email}</strong>
        </div>
        {result ? (
          <>
            <div style={{background:C.emeraldL,borderRadius:12,padding:'16px',marginBottom:16,textAlign:'center'}}>
              <p style={{margin:'0 0 6px',fontSize:11,color:C.emerald,fontWeight:700,textTransform:'uppercase'}}>New Temporary Password</p>
              <p style={{margin:0,fontSize:22,fontWeight:800,color:C.text,fontFamily:'Outfit',letterSpacing:2}}>{result}</p>
              <p style={{margin:'6px 0 0',fontSize:11,color:C.textMid}}>Share this securely with the user</p>
            </div>
            <button onClick={onClose} style={{width:'100%',padding:'12px',background:C.indigo,color:'#fff',
              border:'none',borderRadius:12,fontWeight:700,cursor:'pointer'}}>Done</button>
          </>
        ) : (
          <>
            <AdminInput label="Custom Password (leave blank to auto-generate)"
              value={pw} onChange={e=>setPw(e.target.value)} type="password" placeholder="Leave blank to auto-generate" />
            <button onClick={doReset} disabled={saving}
              style={{width:'100%',padding:'12px',background:C.amber,color:'#fff',border:'none',
                borderRadius:12,fontWeight:700,cursor:'pointer',opacity:saving?.7:1,
                display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
              {saving
                ? <span style={{width:14,height:14,border:'2px solid #fff',borderTop:'2px solid transparent',
                    borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} />
                : '🔑 Reset Password'}
            </button>
          </>
        )}
      </div>
    </>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 3 — ANALYTICS
══════════════════════════════════════════════════════════════ */
function AnalyticsTab() {
  const [data,setData]           = useState(null)
  const [loading,setLoading]     = useState(true)
  const [period,setPeriod]       = useState('30')
  const [featureData,setFeature] = useState(null)
  const [benchmarks,setBench]    = useState(null)

  useEffect(()=>{
    api.get('/api/admin/analytics').then(r=>setData(r.data)).catch(()=>toast.error('Failed to load')).finally(()=>setLoading(false))
    api.get('/api/admin/benchmarks').then(r=>setBench(r.data)).catch(()=>{})
  },[])
  useEffect(()=>{
    api.get('/api/admin/feature-usage',{params:{period}}).then(r=>setFeature(r.data)).catch(()=>{})
  },[period])

  if(loading) return <Loading />
  const usage=featureData?.usage||[]
  const maxUse=Math.max(...usage.map(u=>u.count),1)

  return (
    <div className="fade-in">
      <SectionTitle sub="Platform-wide performance metrics">Analytics</SectionTitle>

      {/* Revenue trend */}
      <Card style={{padding:'22px 24px',marginBottom:20}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16,flexWrap:'wrap',gap:8}}>
          <div>
            <p className="heading" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>Revenue Trend</p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>Last 6 months</p>
          </div>
          <div style={{display:'flex',gap:16}}>
            {['revenue','profit','txns'].map(k=>{
              const total=(data?.monthly_trend||[]).reduce((s,r)=>s+r[k],0)
              return (
                <div key={k} style={{textAlign:'right'}}>
                  <p style={{margin:0,fontSize:10,color:C.textLight,textTransform:'uppercase',letterSpacing:.5}}>{k}</p>
                  <p style={{margin:'2px 0 0',fontSize:14,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>
                    {k==='txns'?fmtN(total):fmt(total)}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
        <BarChart data={data?.monthly_trend||[]} xKey="month" yKey="revenue" color={C.indigo} height={130} />
      </Card>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}} className="analytics-grid">
        {/* Top users */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>🏆 Top Users by Revenue</p>
          {(data?.top_users||[]).slice(0,6).map((u,i)=>(
            <div key={u.id} style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
              <div style={{width:26,height:26,borderRadius:'50%',flexShrink:0,display:'flex',
                alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,
                background:i===0?'#FEF9C3':i===1?'#F1F5F9':i===2?'#FEF3C7':C.bg,
                color:i===0?'#CA8A04':i===1?'#475569':i===2?'#B45309':C.textMid}}>{i+1}</div>
              <div style={{flex:1,minWidth:0}}>
                <p style={{margin:0,fontSize:12,fontWeight:600,color:C.text,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{u.name}</p>
                <RoleBadge role={u.role} />
              </div>
              <div style={{textAlign:'right'}}>
                <p style={{margin:0,fontSize:13,fontWeight:700,color:C.emerald}}>{fmt(u.revenue)}</p>
                <p style={{margin:0,fontSize:10,color:C.textLight}}>{fmtN(u.txns)} sales</p>
              </div>
            </div>
          ))}
        </Card>

        {/* Expense categories */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>💸 Expense Categories</p>
          {(data?.expense_by_category||[]).map(c=>{
            const maxE=Math.max(...(data?.expense_by_category||[]).map(x=>x.amount),1)
            return (
              <div key={c.category} style={{marginBottom:12}}>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                  <span style={{fontSize:12,color:C.textMid,textTransform:'capitalize'}}>{c.category}</span>
                  <span style={{fontSize:12,fontWeight:700,color:C.text}}>{fmt(c.amount)}</span>
                </div>
                <div style={{height:6,background:C.border,borderRadius:99,overflow:'hidden'}}>
                  <div style={{width:`${(c.amount/maxE)*100}%`,height:'100%',
                    background:`linear-gradient(90deg,${C.amber},#FCD34D)`,borderRadius:99,transition:'width .5s'}} />
                </div>
              </div>
            )
          })}
        </Card>
      </div>

      {/* Feature usage */}
      <Card style={{padding:'22px 24px',marginBottom:20}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16,flexWrap:'wrap',gap:8}}>
          <div>
            <p className="heading" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>🎯 Feature Usage Heatmap</p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>Most and least used features across all users</p>
          </div>
          <div style={{display:'flex',gap:6}}>
            {['7','30','90'].map(d=>(
              <button key={d} onClick={()=>setPeriod(d)}
                style={{padding:'6px 14px',border:`1px solid ${period===d?C.indigo:C.border}`,borderRadius:8,
                  fontSize:11,fontWeight:600,cursor:'pointer',background:period===d?C.indigoL:'#fff',
                  color:period===d?C.indigo:C.textMid,transition:'all .15s'}}>{d}d</button>
            ))}
          </div>
        </div>
        {usage.length===0 ? (
          <div style={{textAlign:'center',padding:'32px 0'}}>
            <p style={{fontSize:28,marginBottom:8}}>📊</p>
            <p style={{color:C.textMid,fontSize:13}}>No feature tracking data yet.</p>
          </div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            {usage.map((u,i)=>(
              <div key={u.feature}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:5}}>
                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontSize:16}}>
                      {{'dashboard':'🏠','sales':'💰','expenses':'💸','inventory':'📦','reports':'📊','insights':'🤖','profile':'👤'}[u.feature]||'📱'}
                    </span>
                    <span style={{fontSize:13,color:C.text,fontWeight:500,textTransform:'capitalize'}}>{u.feature.replace(/_/g,' ')}</span>
                    {i===0 && <Pill label="TOP" color={C.emerald} bg={C.emeraldL} />}
                    {i===usage.length-1&&usage.length>2 && <Pill label="LEAST" color={C.rose} bg={C.roseL} />}
                  </div>
                  <div style={{textAlign:'right'}}>
                    <span style={{fontSize:13,fontWeight:700,color:C.text}}>{fmtN(u.count)}</span>
                    <span style={{fontSize:11,color:C.textLight,marginLeft:6}}>{u.unique_users} users · {u.pct}%</span>
                  </div>
                </div>
                <div style={{height:7,background:C.border,borderRadius:99,overflow:'hidden'}}>
                  <div style={{width:`${(u.count/maxUse)*100}%`,height:'100%',borderRadius:99,transition:'width .5s ease',
                    background:i===0?`linear-gradient(90deg,${C.emerald},#34D399)`:
                               i===usage.length-1&&usage.length>2?`linear-gradient(90deg,${C.rose},#FB7185)`:
                               `linear-gradient(90deg,${C.indigo},#818CF8)`}} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Anonymized Benchmarking */}
      {benchmarks?.benchmarks?.length > 0 && (
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 4px',fontSize:15,fontWeight:700,color:C.text}}>📐 Anonymized Benchmarks</p>
          <p style={{margin:'0 0 16px',fontSize:11,color:C.textMid}}>Aggregate averages by user type — last 30 days, no individual data exposed</p>
          <div style={{display:'grid',gridTemplateColumns:`repeat(${benchmarks.benchmarks.length},1fr)`,gap:16}}>
            {benchmarks.benchmarks.map(b=>(
              <div key={b.role} style={{background:b.role==='street_vendor'?C.emeraldL:C.indigoL,
                borderRadius:14,padding:'18px 20px',border:`1px solid ${b.role==='street_vendor'?C.emerald:C.indigo}22`}}>
                <p style={{margin:'0 0 12px',fontSize:13,fontWeight:700,
                  color:b.role==='street_vendor'?C.emerald:C.indigo}}>
                  {b.role==='street_vendor'?'🛒 Street Vendors':'💼 Entrepreneurs'}
                  <span style={{fontWeight:400,color:C.textLight,marginLeft:6}}>({fmtN(b.user_count)} users)</span>
                </p>
                {[
                  ['Avg Revenue',   fmt(b.avg_revenue)],
                  ['Avg Profit',    fmt(b.avg_profit)],
                  ['Avg Margin',    `${b.avg_margin_pct}%`],
                  ['Median Revenue',fmt(b.median_revenue)],
                  ['Avg Txns/Month',String(b.avg_txns)],
                  ['Top Revenue',   fmt(b.top_revenue)],
                ].map(([l,v])=>(
                  <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',
                    borderBottom:`1px solid ${b.role==='street_vendor'?C.emerald:C.indigo}18`}}>
                    <span style={{fontSize:11,color:C.textMid}}>{l}</span>
                    <span style={{fontSize:12,fontWeight:700,color:C.text}}>{v}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 4 — SYSTEM HEALTH
══════════════════════════════════════════════════════════════ */
function SystemTab() {
  const [data,setData]     = useState(null)
  const [loading,setLoading] = useState(true)

  const refresh=()=>{
    setLoading(true)
    api.get('/api/admin/system').then(r=>setData(r.data)).catch(()=>toast.error('Failed')).finally(()=>setLoading(false))
  }
  useEffect(()=>{ refresh() },[])

  if(loading) return <Loading />
  const ai  = data?.ai||{}
  const met = data?.api_metrics||{}
  const healthy = data?.status==='healthy'

  return (
    <div className="fade-in">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20,flexWrap:'wrap',gap:12}}>
        <SectionTitle sub="Server, database, and AI service status">System Health</SectionTitle>
        <button onClick={refresh}
          style={{padding:'9px 20px',border:`1px solid ${C.border}`,borderRadius:10,background:'#fff',
            color:C.textMid,fontSize:13,fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',gap:6}}>
          🔄 Refresh
        </button>
      </div>

      {/* Status banner */}
      <div style={{background:healthy?C.emeraldL:C.roseL,border:`1px solid ${healthy?C.emerald+'44':C.rose+'44'}`,
        borderRadius:14,padding:'16px 20px',marginBottom:20,display:'flex',alignItems:'center',gap:12}}>
        <div style={{width:10,height:10,borderRadius:'50%',background:healthy?C.emerald:C.rose,
          boxShadow:`0 0 0 4px ${healthy?C.emerald:C.rose}33`,animation:healthy?'pulse 2s infinite':'none'}} />
        <style>{`@keyframes pulse{0%,100%{box-shadow:0 0 0 4px ${C.emerald}33}50%{box-shadow:0 0 0 8px ${C.emerald}11}}`}</style>
        <p style={{margin:0,fontSize:14,fontWeight:700,color:healthy?C.emerald:C.rose}}>
          System {healthy?'Operating Normally':'Degraded — AI service offline'}
        </p>
        <p style={{margin:0,fontSize:12,color:C.textMid,marginLeft:'auto'}}>Uptime: {data?.uptime}</p>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}} className="analytics-grid">
        {/* Server info */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>🖥️ Server Info</p>
          {[
            ['Uptime',        data?.uptime,             '🕐'],
            ['Python',        data?.python_version,     '🐍'],
            ['Platform',      data?.platform,           '💻'],
            ['Database Size', data?.database_size,      '🗄️'],
            ['DB Response',   `${data?.db_response_ms}ms`, '⚡'],
            ['Sales Today',   fmtN(data?.today_sales),  '💰'],
          ].map(([l,v,icon])=>(
            <div key={l} style={{display:'flex',justifyContent:'space-between',alignItems:'center',
              padding:'11px 0',borderBottom:`1px solid ${C.border}`}}>
              <span style={{fontSize:13,color:C.textMid,display:'flex',alignItems:'center',gap:7}}>{icon} {l}</span>
              <span style={{fontSize:13,fontWeight:700,color:C.text}}>{v||'—'}</span>
            </div>
          ))}
        </Card>

        {/* DB Table counts */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>🗄️ Database Tables</p>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
            {Object.entries(data?.table_counts||{}).map(([table,count])=>(
              <div key={table} style={{background:C.bg,borderRadius:12,padding:'12px 14px'}}>
                <p style={{margin:0,fontSize:10,color:C.textLight,textTransform:'uppercase',letterSpacing:.5,fontWeight:600}}>{table}</p>
                <p style={{margin:'4px 0 0',fontSize:20,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>{fmtN(count)}</p>
                <p style={{margin:0,fontSize:10,color:C.textLight}}>records</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}} className="analytics-grid">
        {/* AI Service Status */}
        <Card style={{padding:'22px 24px',border:`1.5px solid ${ai.status==='online'?C.emerald+'44':C.rose+'33'}`}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>🤖 AI Service</p>
          <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16,padding:'12px 16px',borderRadius:12,
            background:ai.status==='online'?C.emeraldL:C.roseL}}>
            <div style={{width:10,height:10,borderRadius:'50%',flexShrink:0,
              background:ai.status==='online'?C.emerald:C.rose}} />
            <div>
              <p style={{margin:0,fontSize:13,fontWeight:700,color:ai.status==='online'?C.emerald:C.rose}}>
                Ollama {ai.status==='online'?'Online':'Offline'}
              </p>
              <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>
                {ai.status==='online'?'LLM reachable at localhost:11434':'Running rule-based fallback mode'}
              </p>
            </div>
          </div>
          <div style={{padding:'10px 0',borderBottom:`1px solid ${C.border}`,display:'flex',justifyContent:'space-between'}}>
            <span style={{fontSize:12,color:C.textMid}}>Active Model</span>
            <span style={{fontSize:12,fontWeight:700,color:C.text}}>{ai.active_model||'—'}</span>
          </div>
          <div style={{padding:'10px 0',display:'flex',justifyContent:'space-between'}}>
            <span style={{fontSize:12,color:C.textMid}}>Available Models</span>
            <span style={{fontSize:12,fontWeight:700,color:C.text}}>{ai.available_models?.length||0}</span>
          </div>
          {ai.available_models?.length > 0 && (
            <div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:8}}>
              {ai.available_models.map(m=>(
                <Pill key={m} label={m} color={C.violet} bg={C.violetL} />
              ))}
            </div>
          )}
        </Card>

        {/* API Response Time + Error Rate */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>⚡ API Metrics (Last Hour)</p>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:16}}>
            {[
              {label:'Requests',   value:fmtN(met.requests_last_hour), bg:C.indigoL, col:C.indigo},
              {label:'Avg Response',value:`${met.avg_response_ms}ms`,  bg:C.amberL,  col:C.amber},
              {label:'Max Response',value:`${met.max_response_ms}ms`,  bg:C.skyL,    col:C.sky},
              {label:'4xx Errors', value:fmtN(met.errors_4xx),         bg:C.roseL,   col:C.rose},
              {label:'5xx Errors', value:fmtN(met.errors_5xx),         bg:C.roseL,   col:C.rose},
            ].map(s=>(
              <div key={s.label} style={{background:s.bg,borderRadius:10,padding:'10px 12px'}}>
                <p style={{margin:0,fontSize:10,color:s.col,fontWeight:700,textTransform:'uppercase',letterSpacing:.4}}>{s.label}</p>
                <p style={{margin:'4px 0 0',fontSize:16,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>{s.value}</p>
              </div>
            ))}
          </div>
          {met.top_errors?.length > 0 && (
            <>
              <p style={{margin:'0 0 8px',fontSize:11,fontWeight:700,color:C.textMid,textTransform:'uppercase',letterSpacing:.5}}>Top Error Endpoints</p>
              {met.top_errors.map(e=>(
                <div key={e.endpoint} style={{display:'flex',justifyContent:'space-between',padding:'5px 0',
                  borderBottom:`1px solid ${C.border}`,fontSize:12}}>
                  <span style={{color:C.textMid}}>{e.endpoint}</span>
                  <span style={{fontWeight:700,color:C.rose}}>{e.count} errors</span>
                </div>
              ))}
            </>
          )}
          {met.requests_last_hour===0 && (
            <p style={{fontSize:12,color:C.textLight,textAlign:'center',margin:'8px 0'}}>
              Metrics populate after admin API activity
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 5 — AI MODEL MANAGEMENT  (NEW)
══════════════════════════════════════════════════════════════ */
function AITab() {
  const [cfg,setCfg]         = useState(null)
  const [loading,setLoading] = useState(true)
  const [model,setModel]     = useState('')
  const [prompt,setPrompt]   = useState('')
  const [saving,setSaving]   = useState(false)

  const load=()=>{
    setLoading(true)
    api.get('/api/admin/ai/config').then(r=>{
      setCfg(r.data); setModel(r.data.active_model); setPrompt(r.data.system_prompt)
    }).catch(()=>toast.error('Failed to load AI config')).finally(()=>setLoading(false))
  }
  useEffect(()=>{ load() },[])

  const save=async()=>{
    setSaving(true)
    try{
      await api.put('/api/admin/ai/config',{active_model:model, system_prompt:prompt})
      toast.success('AI config saved!')
      load()
    }catch{ toast.error('Failed to save') }
    finally{ setSaving(false) }
  }

  if(loading) return <Loading />

  return (
    <div className="fade-in">
      <SectionTitle sub="Configure the LLM powering AI Insights across all users">AI Model Management</SectionTitle>

      {/* Status card */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:16,marginBottom:24}} className="stat-grid">
        <Card style={{padding:'18px 20px',border:`1.5px solid ${cfg.ollama_online?C.emerald+'44':C.rose+'33'}`}}>
          <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:8}}>
            <div style={{width:10,height:10,borderRadius:'50%',background:cfg.ollama_online?C.emerald:C.rose}} />
            <span style={{fontSize:13,fontWeight:700,color:cfg.ollama_online?C.emerald:C.rose}}>
              Ollama {cfg.ollama_online?'Online':'Offline'}
            </span>
          </div>
          <p style={{margin:0,fontSize:11,color:C.textMid}}>
            {cfg.ollama_online?'LLM reachable at localhost:11434':'Fallback rule-based mode active'}
          </p>
        </Card>
        <Card style={{padding:'18px 20px'}}>
          <p style={{margin:'0 0 6px',fontSize:11,color:C.textMid,fontWeight:700,textTransform:'uppercase',letterSpacing:.5}}>Active Model</p>
          <p style={{margin:0,fontSize:18,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>{cfg.active_model||'—'}</p>
        </Card>
        <Card style={{padding:'18px 20px'}}>
          <p style={{margin:'0 0 6px',fontSize:11,color:C.textMid,fontWeight:700,textTransform:'uppercase',letterSpacing:.5}}>Available Models</p>
          <p style={{margin:0,fontSize:18,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>{cfg.available_models?.length||0}</p>
        </Card>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}} className="analytics-grid">
        {/* Model selection */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>🔄 Switch AI Model</p>

          {cfg.available_models?.length > 0 ? (
            <>
              <p style={{margin:'0 0 12px',fontSize:12,color:C.textMid}}>Select from models installed in Ollama:</p>
              <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:16}}>
                {cfg.available_models.map(m=>(
                  <button key={m} onClick={()=>setModel(m)}
                    style={{padding:'12px 16px',borderRadius:12,border:`2px solid ${model===m?C.violet:C.border}`,
                      background:model===m?C.violetL:'#fff',cursor:'pointer',textAlign:'left',
                      display:'flex',alignItems:'center',gap:10,transition:'all .15s'}}>
                    <span style={{fontSize:18}}>🤖</span>
                    <div style={{flex:1}}>
                      <p style={{margin:0,fontSize:13,fontWeight:700,color:model===m?C.violet:C.text}}>{m}</p>
                    </div>
                    {model===m && <span style={{fontSize:16}}>✅</span>}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div style={{background:C.amberL,borderRadius:10,padding:'14px 16px',marginBottom:16,fontSize:12,color:'#92400E'}}>
              Ollama is offline or no models installed. You can still set a model name manually below — it will be used when Ollama comes back online.
            </div>
          )}

          <AdminInput label="Or type a model name manually"
            value={model} onChange={e=>setModel(e.target.value)} placeholder="e.g. llama3.2, mistral, phi3" />
        </Card>

        {/* Prompt editor */}
        <Card style={{padding:'22px 24px'}}>
          <p className="heading" style={{margin:'0 0 6px',fontSize:15,fontWeight:700,color:C.text}}>📝 System Prompt Template</p>
          <p style={{margin:'0 0 14px',fontSize:11,color:C.textMid}}>
            This prompt is sent to the LLM before every insight generation. Changes affect all users immediately.
          </p>
          <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} rows={9}
            style={{width:'100%',padding:'12px 14px',border:`1px solid ${C.border}`,borderRadius:12,
              fontSize:12,color:C.text,resize:'vertical',outline:'none',fontFamily:'DM Sans',
              background:'#fff',lineHeight:1.6,boxSizing:'border-box'}}
            onFocus={e=>e.target.style.borderColor=C.violet}
            onBlur={e=>e.target.style.borderColor=C.border} />
          <p style={{margin:'6px 0 0',fontSize:10,color:C.textLight}}>
            Tip: Include "When lang=ne, respond in Nepali (Devanagari)" for bilingual support.
          </p>
        </Card>
      </div>

      <div style={{display:'flex',gap:12,justifyContent:'flex-end'}}>
        <button onClick={load}
          style={{padding:'12px 24px',border:`1px solid ${C.border}`,borderRadius:12,background:'#fff',
            color:C.textMid,fontWeight:700,fontSize:13,cursor:'pointer'}}>
          ↺ Reset
        </button>
        <button onClick={save} disabled={saving}
          style={{padding:'12px 28px',background:C.violet,color:'#fff',border:'none',borderRadius:12,
            fontWeight:700,fontSize:13,cursor:'pointer',boxShadow:`0 4px 14px ${C.violet}44`,
            opacity:saving?.7:1,display:'flex',alignItems:'center',gap:8}}>
          {saving
            ? <span style={{width:14,height:14,border:'2px solid #fff',borderTop:'2px solid transparent',
                borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} />
            : '💾 Save AI Config'}
        </button>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 6 — CONTENT & CONFIGURATION  (NEW)
══════════════════════════════════════════════════════════════ */
function ConfigTab() {
  const [subTab,setSubTab]=useState('announcement')
  const tabs=[
    {id:'announcement', icon:'📢', label:'Announcement'},
    {id:'categories',   icon:'🏷️',  label:'Expense Categories'},
    {id:'units',        icon:'📏',  label:'Inventory Units'},
  ]
  return (
    <div className="fade-in">
      <SectionTitle sub="Manage platform-wide content and configuration">Content & Configuration</SectionTitle>
      <div style={{display:'flex',gap:8,marginBottom:24,flexWrap:'wrap'}}>
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setSubTab(t.id)}
            style={{padding:'10px 18px',border:`1px solid ${subTab===t.id?C.indigo:C.border}`,borderRadius:12,
              fontSize:13,fontWeight:600,cursor:'pointer',background:subTab===t.id?C.indigoL:'#fff',
              color:subTab===t.id?C.indigo:C.textMid,transition:'all .15s',
              display:'flex',alignItems:'center',gap:6}}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      {subTab==='announcement' && <AnnouncementConfig />}
      {subTab==='categories'   && <CategoriesConfig />}
      {subTab==='units'        && <UnitsConfig />}
    </div>
  )
}

function AnnouncementConfig() {
  const [text,setText]     = useState('')
  const [active,setActive] = useState(false)
  const [type,setType]     = useState('info')
  const [saving,setSaving] = useState(false)
  const [loading,setLoading]=useState(true)

  useEffect(()=>{
    api.get('/api/admin/announcement').then(r=>{
      setText(r.data.text||''); setActive(r.data.active||false); setType(r.data.type||'info')
    }).catch(()=>{}).finally(()=>setLoading(false))
  },[])

  const save=async()=>{
    setSaving(true)
    try{
      await api.put('/api/admin/announcement',{text,active,type})
      toast.success(active?'Announcement is now live!':'Announcement saved (inactive)')
    }catch{ toast.error('Failed to save') }
    finally{ setSaving(false) }
  }

  if(loading) return <Loading />

  const TYPE_COLORS = {info:{bg:'#EFF6FF',border:'#3B82F6',color:'#1D4ED8'},
                       warning:{bg:C.amberL,border:C.amber,color:'#92400E'},
                       success:{bg:C.emeraldL,border:C.emerald,color:'#065F46'}}
  const tc = TYPE_COLORS[type]||TYPE_COLORS.info

  return (
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}} className="analytics-grid">
      <Card style={{padding:'22px 24px'}}>
        <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>📢 Platform Announcement</p>
        <p style={{margin:'0 0 16px',fontSize:12,color:C.textMid}}>
          When active, this banner appears on all user dashboards (vendor + entrepreneur).
        </p>

        <div style={{marginBottom:14}}>
          <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,
            textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>Banner Type</label>
          <div style={{display:'flex',gap:8}}>
            {['info','warning','success'].map(t=>(
              <button key={t} onClick={()=>setType(t)}
                style={{flex:1,padding:'9px',border:`2px solid ${type===t?TYPE_COLORS[t].border:C.border}`,
                  borderRadius:10,background:type===t?TYPE_COLORS[t].bg:'#fff',
                  color:type===t?TYPE_COLORS[t].color:C.textMid,fontSize:12,fontWeight:700,cursor:'pointer',
                  textTransform:'capitalize',transition:'all .15s'}}>
                {t==='info'?'ℹ️':t==='warning'?'⚠️':'✅'} {t}
              </button>
            ))}
          </div>
        </div>

        <div style={{marginBottom:14}}>
          <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,
            textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>Announcement Text</label>
          <textarea value={text} onChange={e=>setText(e.target.value)} rows={4}
            placeholder="e.g. We will be performing scheduled maintenance on Sunday from 2–4 AM. Please save your work."
            style={{width:'100%',padding:'11px 14px',border:`1px solid ${C.border}`,borderRadius:10,
              fontSize:13,color:C.text,resize:'none',outline:'none',fontFamily:'DM Sans',
              background:'#fff',boxSizing:'border-box'}} />
        </div>

        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',
          padding:'12px 16px',borderRadius:12,background:active?C.emeraldL:C.roseL,
          border:`1px solid ${active?C.emerald+'33':C.rose+'33'}`,marginBottom:16}}>
          <div>
            <p style={{margin:0,fontSize:13,fontWeight:700,color:active?C.emerald:C.rose}}>
              {active?'🟢 Banner is Live':'🔴 Banner is Inactive'}
            </p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid}}>
              {active?'Visible on all user dashboards':'Not shown to any users'}
            </p>
          </div>
          <button onClick={()=>setActive(!active)}
            style={{padding:'8px 18px',border:`1px solid ${active?C.rose+'44':C.emerald+'44'}`,
              borderRadius:10,background:active?C.roseL:C.emeraldL,
              color:active?C.rose:C.emerald,fontWeight:700,fontSize:12,cursor:'pointer'}}>
            {active?'Deactivate':'Activate'}
          </button>
        </div>

        <button onClick={save} disabled={saving}
          style={{width:'100%',padding:'12px',background:C.indigo,color:'#fff',border:'none',
            borderRadius:12,fontWeight:700,fontSize:13,cursor:'pointer',
            display:'flex',alignItems:'center',justifyContent:'center',gap:8,
            boxShadow:`0 4px 14px ${C.indigo}44`,opacity:saving?.7:1}}>
          {saving
            ? <span style={{width:14,height:14,border:'2px solid #fff',borderTop:'2px solid transparent',
                borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} />
            : '💾 Save Announcement'}
        </button>
      </Card>

      {/* Live preview */}
      <div>
        <p style={{margin:'0 0 12px',fontSize:12,fontWeight:700,color:C.textMid,
          textTransform:'uppercase',letterSpacing:.5}}>Live Preview</p>
        {text ? (
          <div style={{background:tc.bg,border:`1px solid ${tc.border}44`,borderRadius:14,
            padding:'14px 18px',display:'flex',alignItems:'flex-start',gap:10}}>
            <span style={{fontSize:18,flexShrink:0}}>
              {type==='info'?'ℹ️':type==='warning'?'⚠️':'✅'}
            </span>
            <p style={{margin:0,fontSize:13,color:tc.color,lineHeight:1.6}}>{text}</p>
          </div>
        ) : (
          <div style={{background:C.bg,borderRadius:14,padding:'40px',textAlign:'center',
            border:`1.5px dashed ${C.border}`}}>
            <p style={{fontSize:24,marginBottom:6}}>📢</p>
            <p style={{color:C.textLight,fontSize:12}}>Preview will appear here as you type</p>
          </div>
        )}
        {!active && text && (
          <div style={{marginTop:12,padding:'10px 14px',borderRadius:10,background:'#FFFBEB',
            border:'1px solid #FCD34D',fontSize:11,color:'#92400E'}}>
            ⚠️ Banner is currently inactive — activate it above to make it visible to users.
          </div>
        )}
      </div>
    </div>
  )
}

function CategoriesConfig() {
  const [cats,setCats]     = useState([])
  const [loading,setLoading]=useState(true)
  const [newName,setNewName]=useState('')
  const [newIcon,setNewIcon]=useState('📦')
  const [adding,setAdding] = useState(false)
  const [editId,setEditId] = useState(null)
  const [editName,setEditName]=useState('')
  const [editIcon,setEditIcon]=useState('')

  const load=()=>{
    api.get('/api/admin/expense-categories').then(r=>setCats(r.data.categories||[])).catch(()=>{}).finally(()=>setLoading(false))
  }
  useEffect(()=>{ load() },[])

  const add=async()=>{
    if(!newName.trim()) return toast.error('Name required')
    setAdding(true)
    try{ await api.post('/api/admin/expense-categories',{name:newName.trim(),icon:newIcon}); toast.success('Category added'); setNewName(''); setNewIcon('📦'); load() }
    catch(err){ toast.error(err?.response?.data?.error||'Failed') }
    finally{ setAdding(false) }
  }
  const save=async id=>{
    try{ await api.put(`/api/admin/expense-categories/${id}`,{name:editName,icon:editIcon}); toast.success('Updated'); setEditId(null); load() }
    catch{ toast.error('Failed') }
  }
  const del=async id=>{
    try{ await api.delete(`/api/admin/expense-categories/${id}`); toast.success('Deleted'); load() }
    catch{ toast.error('Failed') }
  }
  const toggle=async(id,val)=>{
    try{ await api.put(`/api/admin/expense-categories/${id}`,{is_active:val}); load() }
    catch{ toast.error('Failed') }
  }

  if(loading) return <Loading />

  return (
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}} className="analytics-grid">
      <Card style={{padding:'22px 24px'}}>
        <p className="heading" style={{margin:'0 0 4px',fontSize:15,fontWeight:700,color:C.text}}>🏷️ Expense Categories</p>
        <p style={{margin:'0 0 16px',fontSize:11,color:C.textMid}}>These populate the category dropdown on all expense forms.</p>
        <div style={{display:'flex',flexDirection:'column',gap:8,maxHeight:320,overflowY:'auto'}}>
          {cats.map(c=>(
            <div key={c.id} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
              borderRadius:10,background:c.is_active?C.bg:'#f9f9f9',
              border:`1px solid ${c.is_active?C.border:'#e5e7eb'}`,opacity:c.is_active?1:.6}}>
              {editId===c.id ? (
                <>
                  <input value={editIcon} onChange={e=>setEditIcon(e.target.value)}
                    style={{width:36,padding:'6px',border:`1px solid ${C.border}`,borderRadius:8,textAlign:'center',fontSize:16}} />
                  <input value={editName} onChange={e=>setEditName(e.target.value)}
                    style={{flex:1,padding:'7px 10px',border:`1px solid ${C.border}`,borderRadius:8,fontSize:13,color:C.text,fontFamily:'DM Sans'}} />
                  <button onClick={()=>save(c.id)} style={{padding:'6px 12px',background:C.emerald,color:'#fff',border:'none',borderRadius:8,fontSize:11,fontWeight:700,cursor:'pointer'}}>Save</button>
                  <button onClick={()=>setEditId(null)} style={{padding:'6px 10px',background:C.bg,color:C.textMid,border:`1px solid ${C.border}`,borderRadius:8,fontSize:11,cursor:'pointer'}}>✕</button>
                </>
              ) : (
                <>
                  <span style={{fontSize:20}}>{c.icon}</span>
                  <span style={{flex:1,fontSize:13,fontWeight:600,color:C.text}}>{c.name}</span>
                  <button onClick={()=>toggle(c.id,!c.is_active)}
                    style={{padding:'4px 10px',border:`1px solid ${c.is_active?C.border:C.emerald+'44'}`,borderRadius:8,
                      background:c.is_active?'#fff':C.emeraldL,color:c.is_active?C.textMid:C.emerald,
                      fontSize:10,fontWeight:700,cursor:'pointer'}}>
                    {c.is_active?'Disable':'Enable'}
                  </button>
                  <button onClick={()=>{setEditId(c.id);setEditName(c.name);setEditIcon(c.icon)}}
                    style={{padding:'4px 10px',border:`1px solid ${C.border}`,borderRadius:8,background:'#fff',color:C.textMid,fontSize:10,fontWeight:700,cursor:'pointer'}}>Edit</button>
                  <button onClick={()=>del(c.id)}
                    style={{padding:'4px 8px',border:'none',borderRadius:8,background:C.roseL,color:C.rose,fontSize:11,cursor:'pointer'}}>🗑</button>
                </>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card style={{padding:'22px 24px'}}>
        <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>➕ Add New Category</p>
        <div style={{display:'flex',gap:8,marginBottom:14}}>
          <div>
            <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>Icon</label>
            <input value={newIcon} onChange={e=>setNewIcon(e.target.value)}
              style={{width:52,padding:'10px',border:`1px solid ${C.border}`,borderRadius:10,textAlign:'center',fontSize:20}} />
          </div>
          <div style={{flex:1}}>
            <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>Category Name</label>
            <input value={newName} onChange={e=>setNewName(e.target.value)} placeholder="e.g. Insurance"
              onKeyDown={e=>e.key==='Enter'&&add()}
              style={{width:'100%',padding:'11px 14px',border:`1px solid ${C.border}`,borderRadius:10,fontSize:13,color:C.text,fontFamily:'DM Sans',outline:'none',boxSizing:'border-box'}} />
          </div>
        </div>
        <button onClick={add} disabled={adding}
          style={{width:'100%',padding:'12px',background:C.indigo,color:'#fff',border:'none',borderRadius:12,
            fontWeight:700,fontSize:13,cursor:'pointer',opacity:adding?.7:1,
            display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
          {adding ? <span style={{width:14,height:14,border:'2px solid #fff',borderTop:'2px solid transparent',borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} /> : '➕ Add Category'}
        </button>
      </Card>
    </div>
  )
}

function UnitsConfig() {
  const [units,setUnits]   = useState([])
  const [loading,setLoading]=useState(true)
  const [newName,setNewName]=useState('')
  const [newAbbr,setNewAbbr]=useState('')
  const [adding,setAdding] = useState(false)
  const [editId,setEditId] = useState(null)
  const [editName,setEditName]=useState('')
  const [editAbbr,setEditAbbr]=useState('')

  const load=()=>{
    api.get('/api/admin/inventory-units').then(r=>setUnits(r.data.units||[])).catch(()=>{}).finally(()=>setLoading(false))
  }
  useEffect(()=>{ load() },[])

  const add=async()=>{
    if(!newName.trim()) return toast.error('Name required')
    setAdding(true)
    try{ await api.post('/api/admin/inventory-units',{name:newName.trim(),abbreviation:newAbbr.trim()}); toast.success('Unit added'); setNewName(''); setNewAbbr(''); load() }
    catch(err){ toast.error(err?.response?.data?.error||'Failed') }
    finally{ setAdding(false) }
  }
  const save=async id=>{
    try{ await api.put(`/api/admin/inventory-units/${id}`,{name:editName,abbreviation:editAbbr}); toast.success('Updated'); setEditId(null); load() }
    catch{ toast.error('Failed') }
  }
  const del=async id=>{
    try{ await api.delete(`/api/admin/inventory-units/${id}`); toast.success('Deleted'); load() }
    catch{ toast.error('Failed') }
  }
  const toggle=async(id,val)=>{
    try{ await api.put(`/api/admin/inventory-units/${id}`,{is_active:val}); load() }
    catch{ toast.error('Failed') }
  }

  if(loading) return <Loading />

  return (
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}} className="analytics-grid">
      <Card style={{padding:'22px 24px'}}>
        <p className="heading" style={{margin:'0 0 4px',fontSize:15,fontWeight:700,color:C.text}}>📏 Inventory Units</p>
        <p style={{margin:'0 0 16px',fontSize:11,color:C.textMid}}>Units available in the inventory module for all users.</p>
        <div style={{display:'flex',flexDirection:'column',gap:8,maxHeight:320,overflowY:'auto'}}>
          {units.map(u=>(
            <div key={u.id} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
              borderRadius:10,background:u.is_active?C.bg:'#f9f9f9',
              border:`1px solid ${u.is_active?C.border:'#e5e7eb'}`,opacity:u.is_active?1:.6}}>
              {editId===u.id ? (
                <>
                  <input value={editName} onChange={e=>setEditName(e.target.value)}
                    style={{flex:1,padding:'7px 10px',border:`1px solid ${C.border}`,borderRadius:8,fontSize:13,color:C.text,fontFamily:'DM Sans'}} />
                  <input value={editAbbr} onChange={e=>setEditAbbr(e.target.value)} placeholder="abbr"
                    style={{width:60,padding:'7px 10px',border:`1px solid ${C.border}`,borderRadius:8,fontSize:12,color:C.text,fontFamily:'DM Sans',textAlign:'center'}} />
                  <button onClick={()=>save(u.id)} style={{padding:'6px 12px',background:C.emerald,color:'#fff',border:'none',borderRadius:8,fontSize:11,fontWeight:700,cursor:'pointer'}}>Save</button>
                  <button onClick={()=>setEditId(null)} style={{padding:'6px 10px',background:C.bg,color:C.textMid,border:`1px solid ${C.border}`,borderRadius:8,fontSize:11,cursor:'pointer'}}>✕</button>
                </>
              ) : (
                <>
                  <span style={{flex:1,fontSize:13,fontWeight:600,color:C.text}}>{u.name}</span>
                  <Pill label={u.abbreviation||'—'} color={C.sky} bg={C.skyL} />
                  <button onClick={()=>toggle(u.id,!u.is_active)}
                    style={{padding:'4px 10px',border:`1px solid ${u.is_active?C.border:C.emerald+'44'}`,borderRadius:8,
                      background:u.is_active?'#fff':C.emeraldL,color:u.is_active?C.textMid:C.emerald,
                      fontSize:10,fontWeight:700,cursor:'pointer'}}>
                    {u.is_active?'Disable':'Enable'}
                  </button>
                  <button onClick={()=>{setEditId(u.id);setEditName(u.name);setEditAbbr(u.abbreviation||'')}}
                    style={{padding:'4px 10px',border:`1px solid ${C.border}`,borderRadius:8,background:'#fff',color:C.textMid,fontSize:10,fontWeight:700,cursor:'pointer'}}>Edit</button>
                  <button onClick={()=>del(u.id)}
                    style={{padding:'4px 8px',border:'none',borderRadius:8,background:C.roseL,color:C.rose,fontSize:11,cursor:'pointer'}}>🗑</button>
                </>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card style={{padding:'22px 24px'}}>
        <p className="heading" style={{margin:'0 0 16px',fontSize:15,fontWeight:700,color:C.text}}>➕ Add New Unit</p>
        <AdminInput label="Unit Name" value={newName} onChange={e=>setNewName(e.target.value)} placeholder="e.g. Quintal" />
        <AdminInput label="Abbreviation" value={newAbbr} onChange={e=>setNewAbbr(e.target.value)} placeholder="e.g. q" />
        <button onClick={add} disabled={adding}
          style={{width:'100%',padding:'12px',background:C.indigo,color:'#fff',border:'none',borderRadius:12,
            fontWeight:700,fontSize:13,cursor:'pointer',opacity:adding?.7:1,
            display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
          {adding ? <span style={{width:14,height:14,border:'2px solid #fff',borderTop:'2px solid transparent',borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} /> : '➕ Add Unit'}
        </button>
      </Card>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 7 — COMPLAINTS / ISSUES
══════════════════════════════════════════════════════════════ */
function ComplaintsTab() {
  const [complaints,setComplaints]=useState([])
  const [loading,setLoading]=useState(true)
  const [statusF,setStatusF]=useState('')
  const [selected,setSelected]=useState(null)
  const [notes,setNotes]=useState('')
  const [newStatus,setNewStatus]=useState('')
  const [saving,setSaving]=useState(false)

  const fetchC=useCallback(async()=>{
    setLoading(true)
    try{ const r=await api.get('/api/admin/complaints',{params:{status:statusF}}); setComplaints(r.data.complaints||[]) }
    catch{ toast.error('Failed to load') }
    finally{ setLoading(false) }
  },[statusF])

  useEffect(()=>{ fetchC() },[fetchC])

  const openDetail=c=>{ setSelected(c); setNotes(c.admin_notes||''); setNewStatus(c.status) }
  const save=async()=>{
    setSaving(true)
    try{ await api.put(`/api/admin/complaints/${selected.id}`,{status:newStatus,admin_notes:notes}); toast.success('Updated!'); setSelected(null); fetchC() }
    catch{ toast.error('Failed') }
    finally{ setSaving(false) }
  }

  const counts={
    open:        complaints.filter(c=>c.status==='open').length,
    in_progress: complaints.filter(c=>c.status==='in_progress').length,
    resolved:    complaints.filter(c=>c.status==='resolved').length,
  }

  return (
    <div className="fade-in">
      <SectionTitle sub="User-reported issues and feature requests">Issues & Complaints</SectionTitle>

      <div className="stat-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:14,marginBottom:20}}>
        {[{label:'Open Issues',icon:'🔴',value:counts.open,accent:C.rose,filter:'open'},
          {label:'In Progress',icon:'🟡',value:counts.in_progress,accent:C.amber,filter:'in_progress'},
          {label:'Resolved',   icon:'🟢',value:counts.resolved,accent:C.emerald,filter:'resolved'}
        ].map(item=>(
          <Card key={item.label} style={{padding:'16px 20px',cursor:'pointer',borderLeft:`3px solid ${item.accent}`}}
            onClick={()=>setStatusF(item.filter)}>
            <div style={{fontSize:22,marginBottom:6}}>{item.icon}</div>
            <p style={{margin:0,fontSize:24,fontWeight:700,color:C.text,fontFamily:'Outfit'}}>{fmtN(item.value)}</p>
            <p style={{margin:'2px 0 0',fontSize:11,color:C.textMid,fontWeight:500}}>{item.label}</p>
          </Card>
        ))}
      </div>

      <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
        {[['','All Complaints'],['open','Open'],['in_progress','In Progress'],['resolved','Resolved']].map(([v,l])=>(
          <button key={v} onClick={()=>setStatusF(v)}
            style={{padding:'8px 16px',border:`1px solid ${statusF===v?C.indigo:C.border}`,borderRadius:10,
              fontSize:12,fontWeight:600,cursor:'pointer',background:statusF===v?C.indigoL:'#fff',
              color:statusF===v?C.indigo:C.textMid,transition:'all .15s'}}>{l}</button>
        ))}
      </div>

      {loading ? <Loading /> : complaints.length===0 ? (
        <Card style={{padding:'56px',textAlign:'center'}}>
          <p style={{fontSize:40,marginBottom:12}}>📭</p>
          <p style={{color:C.textMid,fontSize:15,fontWeight:600}}>No complaints found</p>
        </Card>
      ) : (
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          {complaints.map(c=>(
            <Card key={c.id} hover style={{padding:'16px 20px',cursor:'pointer'}} onClick={()=>openDetail(c)}>
              <div style={{display:'flex',alignItems:'flex-start',gap:12}}>
                <StatusBadge status={c.status} />
                <div style={{flex:1,minWidth:0}}>
                  <p style={{margin:0,fontSize:14,fontWeight:700,color:C.text}}>{c.title}</p>
                  <p style={{margin:'3px 0 0',fontSize:12,color:C.textMid}}>{c.user_name} · {c.category} · {fmtDate(c.created_at)}</p>
                  <p style={{margin:'5px 0 0',fontSize:12,color:C.textLight,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{c.description}</p>
                </div>
                <span style={{color:C.textLight,fontSize:16,flexShrink:0}}>›</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selected && (
        <>
          <div onClick={()=>setSelected(null)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.4)',zIndex:200,backdropFilter:'blur(3px)'}} />
          <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
            width:'min(560px,92vw)',maxHeight:'85vh',overflowY:'auto',background:'#fff',borderRadius:20,zIndex:201,
            boxShadow:'0 24px 64px rgba(0,0,0,.15)',padding:'24px 28px'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
              <h3 style={{margin:0,fontFamily:'Outfit',fontSize:17,fontWeight:700,color:C.text}}>Complaint #{selected.id}</h3>
              <button onClick={()=>setSelected(null)} style={{width:32,height:32,borderRadius:'50%',border:`1px solid ${C.border}`,background:C.bg,cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
            </div>
            <div style={{background:C.bg,borderRadius:12,padding:'14px 16px',marginBottom:16}}>
              <p style={{margin:0,fontSize:14,fontWeight:700,color:C.text}}>{selected.user_name}</p>
              <p style={{margin:'2px 0 0',fontSize:12,color:C.textMid}}>{selected.user_email} · {selected.category}</p>
            </div>
            <p style={{margin:'0 0 6px',fontSize:14,fontWeight:700,color:C.text}}>{selected.title}</p>
            <p style={{margin:'0 0 20px',fontSize:13,color:C.textMid,lineHeight:1.6}}>{selected.description}</p>
            <div style={{marginBottom:14}}>
              <p style={{margin:'0 0 8px',fontSize:12,fontWeight:700,color:C.text}}>Update Status</p>
              <div style={{display:'flex',gap:8}}>
                {[['open','Open',C.rose],['in_progress','In Progress',C.amber],['resolved','Resolved',C.emerald]].map(([v,l,col])=>(
                  <button key={v} onClick={()=>setNewStatus(v)}
                    style={{flex:1,padding:'9px',border:`2px solid ${newStatus===v?col:C.border}`,borderRadius:10,
                      background:newStatus===v?col+'15':'#fff',color:newStatus===v?col:C.textMid,
                      fontSize:12,fontWeight:700,cursor:'pointer',transition:'all .15s'}}>{l}</button>
                ))}
              </div>
            </div>
            <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}
              placeholder="Add a note or response for the user..."
              style={{width:'100%',padding:'11px 14px',border:`1px solid ${C.border}`,borderRadius:12,
                fontSize:13,color:C.text,resize:'none',outline:'none',fontFamily:'DM Sans',
                background:C.bg,boxSizing:'border-box',marginBottom:16}} />
            <button onClick={save} disabled={saving}
              style={{width:'100%',padding:'13px',background:C.indigo,color:'#fff',border:'none',borderRadius:12,
                fontWeight:700,fontSize:14,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                boxShadow:`0 4px 14px ${C.indigo}44`,opacity:saving?.7:1}}>
              {saving?<span style={{width:16,height:16,border:'2px solid #fff',borderTop:'2px solid transparent',borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} />:'💾 Save Changes'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   TAB 8 — PROFILE
══════════════════════════════════════════════════════════════ */
function ProfileTab({ user }) {
  const { logout }=useAuth()
  const navigate=useNavigate()
  const [form,setForm]=useState({name:user?.name||'',email:user?.email||'',business_name:user?.business_name||''})
  const [pwForm,setPwForm]=useState({current:'',newPw:'',confirm:''})
  const [saving,setSaving]=useState(false)
  const [savingPw,setSavingPw]=useState(false)

  const saveProfile=async()=>{
    setSaving(true)
    try{ await api.put('/api/profile',form); toast.success('Profile updated!') }
    catch{ toast.error('Failed to update') }
    finally{ setSaving(false) }
  }
  const changePassword=async()=>{
    if(pwForm.newPw!==pwForm.confirm) return toast.error('Passwords do not match')
    if(pwForm.newPw.length<6) return toast.error('Password must be at least 6 characters')
    setSavingPw(true)
    try{ await api.put('/api/profile/change-password',{current_password:pwForm.current,new_password:pwForm.newPw}); toast.success('Password changed!'); setPwForm({current:'',newPw:'',confirm:''}) }
    catch(err){ toast.error(err?.response?.data?.error||'Failed') }
    finally{ setSavingPw(false) }
  }

  return (
    <div className="fade-in">
      <SectionTitle sub="Manage your admin account">Admin Profile</SectionTitle>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}} className="analytics-grid">
        <Card style={{padding:'28px 24px',textAlign:'center'}}>
          <div style={{width:80,height:80,borderRadius:'50%',background:`linear-gradient(135deg,${C.indigo},#818CF8)`,
            display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px',
            fontSize:32,fontWeight:800,color:'#fff',boxShadow:`0 8px 32px ${C.indigo}44`}}>
            {(user?.name||'A')[0].toUpperCase()}
          </div>
          <h3 style={{margin:0,fontFamily:'Outfit',fontSize:18,fontWeight:700,color:C.text}}>{user?.name||'Administrator'}</h3>
          <p style={{margin:'4px 0 12px',fontSize:13,color:C.textMid}}>{user?.email}</p>
          <Pill label="👑 Administrator" />
        </Card>
        <Card style={{padding:'24px'}}>
          <p className="heading" style={{margin:'0 0 18px',fontSize:15,fontWeight:700,color:C.text}}>Edit Profile</p>
          {[{label:'Full Name',key:'name',ph:'Your name'},{label:'Email',key:'email',ph:'admin@email.com'}].map(f=>(
            <AdminInput key={f.key} label={f.label} value={form[f.key]} placeholder={f.ph}
              onChange={e=>setForm(p=>({...p,[f.key]:e.target.value}))} />
          ))}
          <button onClick={saveProfile} disabled={saving}
            style={{padding:'11px 24px',background:C.indigo,color:'#fff',border:'none',borderRadius:10,
              fontWeight:700,fontSize:13,cursor:'pointer',boxShadow:`0 4px 14px ${C.indigo}33`,opacity:saving?.7:1}}>
            💾 Save
          </button>
        </Card>
      </div>
      <Card style={{padding:'24px',marginBottom:20}}>
        <p className="heading" style={{margin:'0 0 18px',fontSize:15,fontWeight:700,color:C.text}}>🔐 Change Password</p>
        <div className="form-row" style={{display:'flex',gap:14,alignItems:'flex-end'}}>
          {[{label:'Current Password',key:'current',val:pwForm.current},{label:'New Password',key:'newPw',val:pwForm.newPw},{label:'Confirm',key:'confirm',val:pwForm.confirm}].map(f=>(
            <div key={f.key} style={{flex:1}}>
              <AdminInput label={f.label} type="password" value={f.val} placeholder="••••••••"
                onChange={e=>setPwForm(p=>({...p,[f.key]:e.target.value}))} />
            </div>
          ))}
          <div style={{marginBottom:14}}>
            <button onClick={changePassword} disabled={savingPw}
              style={{padding:'11px 20px',background:C.amber,color:'#fff',border:'none',borderRadius:10,
                fontWeight:700,fontSize:13,cursor:'pointer',boxShadow:`0 4px 14px ${C.amber}44`,opacity:savingPw?.7:1,whiteSpace:'nowrap'}}>
              Update
            </button>
          </div>
        </div>
      </Card>
      <Card style={{padding:'20px 24px',border:`1px solid ${C.rose}33`}}>
        <p className="heading" style={{margin:'0 0 14px',fontSize:15,fontWeight:700,color:C.rose}}>⚠️ Session</p>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
          <div>
            <p style={{margin:0,fontSize:13,color:C.text,fontWeight:600}}>Sign Out</p>
            <p style={{margin:'2px 0 0',fontSize:12,color:C.textMid}}>You will be redirected to the login page.</p>
          </div>
          <button onClick={()=>{if(typeof logout==='function') logout(); navigate('/login')}}
            style={{padding:'10px 22px',background:C.roseL,color:C.rose,border:`1px solid ${C.rose}33`,
              borderRadius:10,fontWeight:700,fontSize:13,cursor:'pointer'}}>
            Sign Out →
          </button>
        </div>
      </Card>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   USER FORM MODAL
══════════════════════════════════════════════════════════════ */
function UserModal({ user, onClose, onSave }) {
  const isEdit=!!user
  const [form,setForm]=useState({name:user?.name||'',email:user?.email||'',
    business_name:user?.business_name||'',role:user?.role||'street_vendor',password:''})
  const [saving,setSaving]=useState(false)

  const submit=async()=>{
    if(!form.email) return toast.error('Email required')
    if(!isEdit&&!form.password) return toast.error('Password required')
    setSaving(true)
    try{
      if(isEdit) await api.put(`/api/admin/users/${user.id}`,form)
      else       await api.post('/api/admin/users',form)
      toast.success(isEdit?'User updated!':'User created!')
      onSave()
    }catch(err){ toast.error(err?.response?.data?.error||'Failed') }
    finally{ setSaving(false) }
  }

  return (
    <>
      <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.4)',zIndex:200,backdropFilter:'blur(3px)'}} />
      <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',
        width:'min(480px,92vw)',maxHeight:'90vh',overflowY:'auto',background:'#fff',borderRadius:20,zIndex:201,
        boxShadow:'0 24px 64px rgba(0,0,0,.15)',padding:'26px 28px'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:22}}>
          <h3 style={{margin:0,fontFamily:'Outfit',fontSize:17,fontWeight:700,color:C.text}}>
            {isEdit?'Edit User':'Create New User'}
          </h3>
          <button onClick={onClose} style={{width:32,height:32,borderRadius:'50%',border:`1px solid ${C.border}`,
            background:C.bg,cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
        </div>
        <AdminInput label="Full Name"       value={form.name}          onChange={e=>setForm(p=>({...p,name:e.target.value}))}          placeholder="John Doe" />
        <AdminInput label="Email Address"   value={form.email}         onChange={e=>setForm(p=>({...p,email:e.target.value}))}         placeholder="user@example.com" type="email" />
        <AdminInput label="Business Name"   value={form.business_name} onChange={e=>setForm(p=>({...p,business_name:e.target.value}))} placeholder="Shop name" />
        <AdminInput label={isEdit?'New Password (blank = keep)':'Password'} value={form.password} onChange={e=>setForm(p=>({...p,password:e.target.value}))} type="password" placeholder="••••••••" />
        <div style={{marginBottom:14}}>
          <label style={{display:'block',fontSize:11,fontWeight:700,color:C.textMid,textTransform:'uppercase',letterSpacing:.5,marginBottom:5}}>Role</label>
          <select value={form.role} onChange={e=>setForm(p=>({...p,role:e.target.value}))}
            style={{width:'100%',padding:'11px 14px',border:`1px solid ${C.border}`,borderRadius:10,
              fontSize:13,color:C.text,outline:'none',fontFamily:'DM Sans',background:'#fff',cursor:'pointer'}}>
            <option value="street_vendor">Street Vendor</option>
            <option value="solo_entrepreneur">Solo Entrepreneur</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <button onClick={submit} disabled={saving}
          style={{padding:'13px',background:C.indigo,color:'#fff',border:'none',borderRadius:12,fontWeight:700,
            fontSize:14,cursor:'pointer',width:'100%',marginTop:4,display:'flex',alignItems:'center',justifyContent:'center',gap:8,
            boxShadow:`0 4px 14px ${C.indigo}44`,opacity:saving?.7:1}}>
          {saving ? <span style={{width:16,height:16,border:'2px solid #fff',borderTop:'2px solid transparent',borderRadius:'50%',animation:'spin .6s linear infinite',display:'inline-block'}} />
                  : isEdit?'💾 Save Changes':'➕ Create User'}
        </button>
      </div>
    </>
  )
}
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export const C = {
  bg:'#FFFBF5', sidebar:'#78350F', sideHov:'#92400E', sideAct:'#D97706',
  card:'#FFFFFF', border:'#FDE8C8',
  amber:'#D97706', amberL:'#FFFBEB', amberD:'#78350F',
  orange:'#EA580C', orangeL:'#FFF7ED', coral:'#F97316', coralL:'#FFEDD5',
  emerald:'#059669', emeraldL:'#ECFDF5',
  rose:'#E11D48', roseL:'#FFF1F5',
  sky:'#0284C7', skyL:'#E0F2FE',
  text:'#431407', textMid:'#92400E', textSoft:'#B45309', white:'#FFFFFF',
}

export const NAV = [
  { id:'overview',  icon:'⊞', label:'Dashboard', path:'/dashboard' },
  { id:'sales',     icon:'💰', label:'Sales',     path:'/sales'     },
  { id:'expenses',  icon:'💸', label:'Expenses',  path:'/expenses'  },
  { id:'inventory', icon:'📦', label:'Inventory', path:'/inventory' },
  { id:'reports',   icon:'📊', label:'Reports',   path:'/reports'   },
  { id:'insights',  icon:'✦',  label:'AI Tips',   path:'/insights'  },
  { id:'profile',   icon:'◎',  label:'Profile',   path:'/profile'   },
]

export const fmt  = n => new Intl.NumberFormat('en-NP',{style:'currency',currency:'NPR',maximumFractionDigits:0}).format(n||0)
export const fmtN = n => new Intl.NumberFormat('en-NP').format(n||0)

export const Fonts = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Nunito:wght@400;500;600;700&display=swap');
    .vl-root*{box-sizing:border-box}
    .vl-root{font-family:'Nunito',sans-serif}
    .vl-root .vd{font-family:'Sora',sans-serif}
    .vl-fade{animation:vlFade .35s ease both}
    @keyframes vlFade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
    .vl-lift{transition:box-shadow .2s,transform .18s}
    .vl-lift:hover{box-shadow:0 8px 28px rgba(217,119,6,.14);transform:translateY(-2px)}
    .vl-btn{transition:filter .15s,transform .1s;cursor:pointer}
    .vl-btn:hover{filter:brightness(1.06)}
    .vl-btn:active{transform:scale(.97)}
    ::-webkit-scrollbar{width:5px;height:5px}
    ::-webkit-scrollbar-track{background:#FFF7ED}
    ::-webkit-scrollbar-thumb{background:#FCD34D;border-radius:8px}
    @media(max-width:768px){
      .vl-hide-m{display:none!important}
      .vl-show-m{display:flex!important}
      .vl-main{margin-left:0!important}
      .vl-pad{padding:14px 14px!important}
      .vl-2col{grid-template-columns:1fr!important}
      .vl-3col{grid-template-columns:1fr 1fr!important}
      .vl-4col{grid-template-columns:1fr 1fr!important}
    }
    @media(min-width:769px){.vl-show-m{display:none!important}}
  `}</style>
)

export function Avi({ name, size=36 }) {
  return (
    <div style={{
      width:size,height:size,borderRadius:'50%',flexShrink:0,
      background:`linear-gradient(135deg,${C.amber},${C.coral})`,
      display:'flex',alignItems:'center',justifyContent:'center',
      color:'#fff',fontWeight:800,fontSize:size*0.38,
    }}>{(name||'V')[0].toUpperCase()}</div>
  )
}

export function Card({ children, style={}, hover=false, onClick }) {
  return (
    <div className={hover?'vl-lift':''} onClick={onClick} style={{
      background:C.card,borderRadius:16,border:`1px solid ${C.border}`,
      boxShadow:'0 1px 6px rgba(217,119,6,.06)',...style,
    }}>{children}</div>
  )
}

export function SecTitle({ children, sub, action }) {
  return (
    <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',
      marginBottom:18,flexWrap:'wrap',gap:8}}>
      <div>
        <h2 className="vd" style={{margin:0,fontSize:19,fontWeight:700,color:C.text}}>{children}</h2>
        {sub && <p style={{margin:'3px 0 0',fontSize:12,color:C.textMid}}>{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function Loader() {
  return (
    <div style={{display:'flex',justifyContent:'center',alignItems:'center',height:260,gap:12}}>
      <div style={{width:26,height:26,borderRadius:'50%',
        border:`3px solid ${C.amberL}`,borderTop:`3px solid ${C.amber}`,
        animation:'vlSpin .7s linear infinite'}} />
      <style>{`@keyframes vlSpin{to{transform:rotate(360deg)}}`}</style>
      <span style={{color:C.textMid,fontSize:14,fontWeight:600}}>Loading...</span>
    </div>
  )
}

export function EmptyState({ icon, title, sub, action }) {
  return (
    <div style={{textAlign:'center',padding:'40px 20px'}}>
      <div style={{fontSize:40,marginBottom:12}}>{icon}</div>
      <p className="vd" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>{title}</p>
      {sub && <p style={{margin:'5px 0 12px',fontSize:13,color:C.textMid}}>{sub}</p>}
      {action}
    </div>
  )
}

function SidebarInner({ navigate, user }) {
  const path = window.location.pathname
  return (
    <>
      <div style={{padding:'26px 20px 22px',borderBottom:'1px solid rgba(255,255,255,.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{width:38,height:38,borderRadius:10,background:`linear-gradient(135deg,${C.amber},#FCD34D)`,
            display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:800,color:'#fff'}}>₱</div>
          <div>
            <p className="vd" style={{color:'#fff',fontWeight:800,fontSize:15,margin:0}}>PocketProfit</p>
            <p style={{color:'rgba(255,255,255,.38)',fontSize:10,margin:0,fontWeight:600}}>Street Vendor</p>
          </div>
        </div>
      </div>
      <nav style={{flex:1,padding:'16px 12px',overflowY:'auto'}}>
        <p style={{color:'rgba(255,255,255,.28)',fontSize:9,fontWeight:800,letterSpacing:1.8,
          padding:'0 8px',marginBottom:10,textTransform:'uppercase'}}>Navigation</p>
        {NAV.map(n => {
          const isAct = path===n.path||(n.id==='overview'&&path==='/dashboard')
          return (
            <button key={n.id} onClick={()=>navigate(n.path)}
              style={{width:'100%',display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
                borderRadius:10,border:'none',cursor:'pointer',marginBottom:2,
                background:isAct?C.sideAct:'transparent',
                color:isAct?'#fff':'rgba(255,255,255,.52)',
                fontFamily:"'Nunito',sans-serif",fontWeight:isAct?700:500,
                fontSize:13,textAlign:'left',transition:'background .15s,color .15s'}}
              onMouseEnter={e=>{if(!isAct){e.currentTarget.style.background=C.sideHov;e.currentTarget.style.color='rgba(255,255,255,.85)'}}}
              onMouseLeave={e=>{if(!isAct){e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,.52)'}}}>
              <span style={{fontSize:16,width:20,textAlign:'center'}}>{n.icon}</span>
              {n.label}
            </button>
          )
        })}
      </nav>
      <div style={{padding:'14px 12px',borderTop:'1px solid rgba(255,255,255,.07)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
          borderRadius:10,background:'rgba(255,255,255,.06)'}}>
          <Avi name={user?.name} size={32} />
          <div style={{flex:1,minWidth:0}}>
            <p style={{color:'#fff',fontSize:12,fontWeight:700,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {user?.name||'Vendor'}
            </p>
            <p style={{color:'rgba(255,255,255,.38)',fontSize:10,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
              {user?.business_name||'My Shop'}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

export default function VendorLayout({ children, title }) {
  const { user }   = useAuth()
  const navigate    = useNavigate()
  const [open, setOpen] = useState(false)

  return (
    <div className="vl-root" style={{display:'flex',minHeight:'100vh',background:C.bg}}>
      <Fonts />
      <aside style={{width:228,background:C.sidebar,display:'flex',flexDirection:'column',
        position:'fixed',top:0,left:0,height:'100vh',zIndex:100,
        boxShadow:'4px 0 28px rgba(120,53,15,.28)'}} className="vl-hide-m">
        <SidebarInner navigate={navigate} user={user} />
      </aside>

      {open && (
        <>
          <div onClick={()=>setOpen(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',zIndex:200}} />
          <aside style={{width:256,background:C.sidebar,display:'flex',flexDirection:'column',
            position:'fixed',top:0,left:0,height:'100vh',zIndex:201,boxShadow:'6px 0 40px rgba(0,0,0,.3)'}}>
            <SidebarInner navigate={p=>{navigate(p);setOpen(false)}} user={user} />
          </aside>
        </>
      )}

      <main style={{marginLeft:228,flex:1,minHeight:'100vh',paddingBottom:80}} className="vl-main">
        <div className="vl-show-m" style={{
          background:C.white,borderBottom:`1px solid ${C.border}`,padding:'12px 16px',
          display:'flex',alignItems:'center',justifyContent:'space-between',
          position:'sticky',top:0,zIndex:50,boxShadow:`0 2px 12px rgba(217,119,6,.08)`}}>
          <button onClick={()=>setOpen(true)} style={{background:'none',border:'none',fontSize:22,cursor:'pointer',color:C.amberD}}>☰</button>
          <span className="vd" style={{fontWeight:800,color:C.amber,fontSize:17}}>{title||'PocketProfit'}</span>
          <Avi name={user?.name} size={34} />
        </div>

        <div style={{padding:'26px 24px'}} className="vl-pad">{children}</div>
      </main>

      <nav className="vl-show-m" style={{position:'fixed',bottom:0,left:0,right:0,background:C.white,
        borderTop:`1px solid ${C.border}`,display:'flex',zIndex:100,
        boxShadow:'0 -4px 20px rgba(217,119,6,.1)'}}>
        {NAV.slice(0,6).map(n => {
          const isAct = window.location.pathname===n.path
          return (
            <button key={n.id} onClick={()=>navigate(n.path)}
              style={{flex:1,padding:'7px 0 9px',border:'none',background:'none',cursor:'pointer',
                display:'flex',flexDirection:'column',alignItems:'center',gap:2,
                color:isAct?C.amber:C.textSoft,
                borderTop:isAct?`2.5px solid ${C.amber}`:'2.5px solid transparent',
                transition:'color .15s'}}>
              <span style={{fontSize:16}}>{n.icon}</span>
              <span style={{fontSize:8,fontWeight:700,letterSpacing:.2}}>{n.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
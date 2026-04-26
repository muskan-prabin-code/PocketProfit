import { useState, useEffect } from 'react'
import { useNavigate }         from 'react-router-dom'
import { useAuth }             from '../context/AuthContext'
import api                     from '../services/api'
import toast                   from 'react-hot-toast'

/* ─── Vendor colour palette (matches VendorLayout) ─────────── */
const C = {
  bg:      '#FFFBF5',
  sidebar: '#78350F',
  sideAct: '#D97706',
  card:    '#FFFFFF',
  border:  '#FDE8C8',
  amber:   '#D97706',
  amberL:  '#FFFBEB',
  amberD:  '#78350F',
  coral:   '#F97316',
  orange:  '#EA580C',
  emerald: '#059669',
  emeraldL:'#ECFDF5',
  rose:    '#E11D48',
  roseL:   '#FFF1F5',
  text:    '#431407',
  textMid: '#92400E',
  textSoft:'#B45309',
  white:   '#FFFFFF',
}

const NAV = [
  { id:'overview',  icon:'⊞', label:'Dashboard', path:'/dashboard' },
  { id:'sales',     icon:'💰', label:'Sales',     path:'/sales'     },
  { id:'expenses',  icon:'💸', label:'Expenses',  path:'/expenses'  },
  { id:'inventory', icon:'📦', label:'Inventory', path:'/inventory' },
  { id:'reports',   icon:'📊', label:'Reports',   path:'/reports'   },
  { id:'insights',  icon:'✦',  label:'AI Tips',   path:'/insights'  },
  { id:'profile',   icon:'◎',  label:'Profile',   path:'/profile'   },
]

const Fonts = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Nunito:wght@400;500;600;700&display=swap');
    .vp-root *{box-sizing:border-box}
    .vp-root{font-family:'Nunito',sans-serif;color:${C.text}}
    .vp-root .ff{font-family:'Sora',sans-serif}
    .vp-fade{animation:vpFade .3s ease both}
    @keyframes vpFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    .vp-btn{transition:all .15s ease;cursor:pointer}
    .vp-btn:hover{filter:brightness(1.07)}
    .vp-btn:active{transform:scale(.97)}
    .vp-input{
      width:100%;padding:12px 14px;border:1.5px solid ${C.border};
      border-radius:12px;font-size:14px;font-family:'Nunito',sans-serif;
      background:${C.white};color:${C.text};outline:none;
      transition:border-color .15s;
    }
    .vp-input:focus{border-color:${C.amber};box-shadow:0 0 0 3px ${C.amberL}}
    .vp-input:disabled{background:#FAF5EE;color:${C.textSoft};cursor:not-allowed}
    .vp-label{display:block;font-size:12px;font-weight:700;
      color:${C.textMid};text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px}
    @media(max-width:768px){
      .vp-hide-m{display:none!important}
      .vp-show-m{display:flex!important}
      .vp-main{margin-left:0!important}
      .vp-pad{padding:16px!important}
    }
    @media(min-width:769px){.vp-show-m{display:none!important}}
  `}</style>
)

/* ─── Avatar initials ───────────────────────────────────────── */
function Avi({ name, size = 60 }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase()
  return (
    <div style={{
      width:size, height:size, borderRadius:'50%', flexShrink:0,
      background:`linear-gradient(135deg,${C.amber},${C.coral})`,
      display:'flex', alignItems:'center', justifyContent:'center',
      color:'#fff', fontWeight:800, fontSize:size*0.38,
      fontFamily:"'Sora',sans-serif",
      boxShadow:`0 4px 16px ${C.amber}55`,
    }}>{initials}</div>
  )
}

/* ─── Section card ──────────────────────────────────────────── */
function Section({ title, icon, children }) {
  return (
    <div style={{background:C.card, borderRadius:18, border:`1px solid ${C.border}`,
      padding:'20px 22px', boxShadow:'0 2px 10px rgba(120,53,15,.05)'}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:18,
        paddingBottom:14,borderBottom:`1px solid ${C.border}`}}>
        <div style={{width:34,height:34,borderRadius:10,
          background:`linear-gradient(135deg,${C.amber},${C.coral})`,
          display:'flex',alignItems:'center',justifyContent:'center',fontSize:17}}>
          {icon}
        </div>
        <h3 className="ff" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>{title}</h3>
      </div>
      {children}
    </div>
  )
}

/* ─── Field group ───────────────────────────────────────────── */
function Field({ label, children }) {
  return (
    <div style={{marginBottom:16}}>
      <label className="vp-label">{label}</label>
      {children}
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════ */
export default function VendorProfilePage() {
  const { user, logout } = useAuth()
  const navigate          = useNavigate()
  const [sideOpen, setSideOpen] = useState(false)

  /* Profile form */
  const [profile, setProfile]   = useState({ name:'', email:'', business_name:'' })
  const [saving,  setSaving]    = useState(false)
  const [editMode,setEditMode]  = useState(false)

  /* Password form */
  const [pwForm,  setPwForm]    = useState({ current_password:'', new_password:'', confirm:'' })
  const [pwSaving,setPwSaving]  = useState(false)
  const [showPw,  setShowPw]    = useState({ cur:false, new:false, con:false })

  /* Stats */
  const [stats, setStats] = useState(null)

  /* Language preference */
  const [lang,     setLang]     = useState('en')   // 'en' | 'np'
  const [langSaving, setLangSaving] = useState(false)

  useEffect(() => {
    api.get('/api/profile').then(r => {
      setProfile({
        name:          r.data.name          || '',
        email:         r.data.email         || '',
        business_name: r.data.business_name || '',
      })
      // Load saved language preference
      if (r.data.language) setLang(r.data.language)
    }).catch(() => {})

    api.get('/api/dashboard').then(r => {
      setStats(r.data)
    }).catch(() => {})
  }, [])

  /* ── Save profile ── */
  const saveProfile = async () => {
    if (!profile.name.trim())  return toast.error('Name cannot be empty')
    if (!profile.email.trim()) return toast.error('Email cannot be empty')
    setSaving(true)
    try {
      await api.put('/api/profile', profile)
      toast.success('Profile updated!')
      setEditMode(false)
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to update profile')
    } finally { setSaving(false) }
  }

  /* ── Change password ── */
  const changePassword = async () => {
    if (!pwForm.current_password) return toast.error('Enter current password')
    if (!pwForm.new_password)     return toast.error('Enter new password')
    if (pwForm.new_password.length < 6) return toast.error('Password must be at least 6 characters')
    if (pwForm.new_password !== pwForm.confirm) return toast.error('Passwords do not match')
    setPwSaving(true)
    try {
      await api.put('/api/profile/change-password', {
        current_password: pwForm.current_password,
        new_password:     pwForm.new_password,
      })
      toast.success('Password changed!')
      setPwForm({ current_password:'', new_password:'', confirm:'' })
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to change password')
    } finally { setPwSaving(false) }
  }

  /* ── Save language preference ── */
  const saveLang = async (newLang) => {
    setLang(newLang)
    setLangSaving(true)
    try {
      await api.put('/api/profile/preferences', { language: newLang })
      toast.success(newLang === 'np' ? 'भाषा सेभ भयो! 🇳🇵' : 'Language saved!')
    } catch {
      toast.error('Failed to save language preference')
    } finally { setLangSaving(false) }
  }

  /* ── Logout ── */
  const handleLogout = () => {
    logout()
    navigate('/login')
    toast('Logged out', { icon: '👋' })
  }

  /* ── Role label ── */
  const roleLabel = user?.role === 'street_vendor' ? '🛒 Street Vendor' : user?.role === 'solo_entrepreneur' ? '💼 Solo Entrepreneur' : user?.role

  const fmt = n => new Intl.NumberFormat('en-NP',{style:'currency',currency:'NPR',maximumFractionDigits:0}).format(n||0)

  return (
    <div className="vp-root vp-fade" style={{display:'flex',minHeight:'100vh',background:C.bg}}>
      <Fonts />

      {/* ── Desktop sidebar ── */}
      <aside style={{width:232,background:C.sidebar,display:'flex',flexDirection:'column',
        position:'fixed',top:0,left:0,height:'100vh',zIndex:100,
        boxShadow:'4px 0 24px rgba(120,53,15,.22)'}} className="vp-hide-m">
        <SidebarInner navigate={navigate} />
      </aside>

      {/* ── Mobile sidebar overlay ── */}
      {sideOpen && (
        <>
          <div onClick={()=>setSideOpen(false)}
            style={{position:'fixed',inset:0,background:'rgba(0,0,0,.5)',zIndex:200}} />
          <aside style={{width:256,background:C.sidebar,display:'flex',flexDirection:'column',
            position:'fixed',top:0,left:0,height:'100vh',zIndex:201,
            boxShadow:'6px 0 40px rgba(0,0,0,.3)'}}>
            <SidebarInner navigate={p=>{navigate(p);setSideOpen(false)}} />
          </aside>
        </>
      )}

      {/* ── Main content ── */}
      <main style={{marginLeft:232,flex:1,minHeight:'100vh',paddingBottom:80}} className="vp-main">

        {/* Mobile topbar */}
        <div className="vp-show-m" style={{background:C.white,borderBottom:`1px solid ${C.border}`,
          padding:'12px 16px',alignItems:'center',justifyContent:'space-between',
          position:'sticky',top:0,zIndex:50,boxShadow:`0 2px 10px ${C.amber}15`}}>
          <button onClick={()=>setSideOpen(true)}
            style={{background:'none',border:'none',fontSize:22,cursor:'pointer',color:C.amberD}}>☰</button>
          <span className="ff" style={{fontWeight:700,color:C.amberD,fontSize:17}}>My Profile</span>
          <div style={{width:32}} />
        </div>

        <div style={{padding:'28px 28px'}} className="vp-pad">

          {/* ── Hero banner ── */}
          <div style={{
            background:`linear-gradient(135deg,${C.amberD} 0%,${C.amber} 55%,${C.coral} 100%)`,
            borderRadius:20, padding:'26px 28px', marginBottom:24,
            position:'relative', overflow:'hidden',
          }}>
            <div style={{position:'absolute',right:-30,top:-30,width:150,height:150,
              borderRadius:'50%',background:'rgba(255,255,255,.07)'}} />
            <div style={{position:'absolute',right:40,bottom:-40,width:100,height:100,
              borderRadius:'50%',background:'rgba(255,255,255,.05)'}} />
            <div style={{position:'relative',zIndex:1,display:'flex',alignItems:'center',gap:18,flexWrap:'wrap'}}>
              <Avi name={profile.name || user?.name} size={68} />
              <div style={{flex:1,minWidth:0}}>
                <p style={{color:'rgba(255,255,255,.65)',fontSize:11,margin:'0 0 2px',fontWeight:700,letterSpacing:.5}}>
                  {roleLabel}
                </p>
                <h2 className="ff" style={{color:'#fff',margin:'0 0 3px',fontSize:22,fontWeight:800,
                  overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                  {profile.name || 'Your Name'}
                </h2>
                {profile.business_name && (
                  <p style={{color:'rgba(255,255,255,.7)',fontSize:13,margin:'0 0 6px',fontWeight:600}}>
                    🏪 {profile.business_name}
                  </p>
                )}
                <p style={{color:'rgba(255,255,255,.55)',fontSize:12,margin:0}}>
                  ✉️ {profile.email}
                </p>
              </div>
              <button className="vp-btn" onClick={()=>setEditMode(!editMode)}
                style={{padding:'10px 20px',background:'rgba(255,255,255,.18)',
                  border:'1.5px solid rgba(255,255,255,.35)',borderRadius:12,
                  color:'#fff',fontWeight:700,fontSize:13,flexShrink:0,
                  backdropFilter:'blur(6px)'}}>
                {editMode ? '✕ Cancel' : '✏️ Edit'}
              </button>
            </div>
          </div>

          {/* ── Month stats strip ── */}
          {stats && (
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:24}}>
              {[
                {label:'This Month Revenue',  value:fmt(stats.month_revenue),  col:C.amber,   bg:C.amberL  },
                {label:'This Month Expenses', value:fmt(stats.month_expenses), col:C.rose,    bg:C.roseL   },
                {label:'This Month Profit',   value:fmt(stats.month_profit),   col:C.emerald, bg:C.emeraldL},
              ].map(s=>(
                <div key={s.label} style={{background:s.bg,borderRadius:14,padding:'14px 16px',
                  border:`1px solid ${s.col}22`,textAlign:'center'}}>
                  <p className="ff" style={{margin:0,fontSize:17,fontWeight:700,color:s.col}}>{s.value}</p>
                  <p style={{margin:'3px 0 0',fontSize:10,color:C.textSoft,fontWeight:700,
                    textTransform:'uppercase',letterSpacing:.4}}>{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* ── Profile info ── */}
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:20}}
            className="vp-2col">
            <style>{`@media(max-width:640px){.vp-2col{grid-template-columns:1fr!important}}`}</style>

            <Section title="Personal Info" icon="👤">
              <Field label="Full Name">
                <input className="vp-input" value={profile.name}
                  disabled={!editMode}
                  onChange={e=>setProfile(p=>({...p,name:e.target.value}))}
                  placeholder="Your full name" />
              </Field>
              <Field label="Email Address">
                <input className="vp-input" value={profile.email} type="email"
                  disabled={!editMode}
                  onChange={e=>setProfile(p=>({...p,email:e.target.value}))}
                  placeholder="your@email.com" />
              </Field>
              <Field label="Business Name">
                <input className="vp-input" value={profile.business_name}
                  disabled={!editMode}
                  onChange={e=>setProfile(p=>({...p,business_name:e.target.value}))}
                  placeholder="Your shop or business name" />
              </Field>
              <Field label="Account Role">
                <input className="vp-input" value={roleLabel} disabled />
              </Field>

              {editMode && (
                <button className="vp-btn" onClick={saveProfile} disabled={saving}
                  style={{width:'100%',padding:'13px',borderRadius:13,border:'none',
                    background:`linear-gradient(135deg,${C.amber},${C.coral})`,
                    color:'#fff',fontWeight:800,fontSize:14,
                    display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                    boxShadow:`0 4px 16px ${C.amber}44`,opacity:saving?.75:1}}>
                  {saving
                    ? <><span style={{width:16,height:16,border:'2.5px solid rgba(255,255,255,.4)',
                        borderTop:'2.5px solid #fff',borderRadius:'50%',
                        animation:'vpSpin .7s linear infinite',display:'inline-block'}} />
                        Saving...</>
                    : '💾 Save Changes'}
                </button>
              )}
              <style>{`@keyframes vpSpin{to{transform:rotate(360deg)}}`}</style>
            </Section>

            <Section title="Change Password" icon="🔐">
              <Field label="Current Password">
                <div style={{position:'relative'}}>
                  <input className="vp-input" type={showPw.cur?'text':'password'}
                    value={pwForm.current_password}
                    onChange={e=>setPwForm(p=>({...p,current_password:e.target.value}))}
                    placeholder="Enter current password"
                    style={{paddingRight:44}} />
                  <button onClick={()=>setShowPw(p=>({...p,cur:!p.cur}))}
                    style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',
                      background:'none',border:'none',cursor:'pointer',fontSize:16,color:C.textSoft}}>
                    {showPw.cur?'🙈':'👁️'}
                  </button>
                </div>
              </Field>
              <Field label="New Password">
                <div style={{position:'relative'}}>
                  <input className="vp-input" type={showPw.new?'text':'password'}
                    value={pwForm.new_password}
                    onChange={e=>setPwForm(p=>({...p,new_password:e.target.value}))}
                    placeholder="At least 6 characters"
                    style={{paddingRight:44}} />
                  <button onClick={()=>setShowPw(p=>({...p,new:!p.new}))}
                    style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',
                      background:'none',border:'none',cursor:'pointer',fontSize:16,color:C.textSoft}}>
                    {showPw.new?'🙈':'👁️'}
                  </button>
                </div>
              </Field>
              <Field label="Confirm New Password">
                <div style={{position:'relative'}}>
                  <input className="vp-input" type={showPw.con?'text':'password'}
                    value={pwForm.confirm}
                    onChange={e=>setPwForm(p=>({...p,confirm:e.target.value}))}
                    placeholder="Repeat new password"
                    style={{paddingRight:44}} />
                  <button onClick={()=>setShowPw(p=>({...p,con:!p.con}))}
                    style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',
                      background:'none',border:'none',cursor:'pointer',fontSize:16,color:C.textSoft}}>
                    {showPw.con?'🙈':'👁️'}
                  </button>
                </div>
                {/* Match indicator */}
                {pwForm.confirm && (
                  <p style={{margin:'6px 0 0',fontSize:11,fontWeight:700,
                    color:pwForm.new_password===pwForm.confirm?C.emerald:C.rose}}>
                    {pwForm.new_password===pwForm.confirm?'✅ Passwords match':'❌ Passwords do not match'}
                  </p>
                )}
              </Field>
              <button className="vp-btn" onClick={changePassword} disabled={pwSaving}
                style={{width:'100%',padding:'13px',borderRadius:13,border:'none',
                  background:C.amberD,color:'#fff',fontWeight:800,fontSize:14,
                  display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                  boxShadow:`0 4px 16px ${C.amberD}44`,opacity:pwSaving?.75:1}}>
                {pwSaving
                  ? <><span style={{width:16,height:16,border:'2.5px solid rgba(255,255,255,.4)',
                      borderTop:'2.5px solid #fff',borderRadius:'50%',
                      animation:'vpSpin .7s linear infinite',display:'inline-block'}} />
                      Changing...</>
                  : '🔒 Change Password'}
              </button>
            </Section>
          </div>

          {/* ── Language Preference ─────────────────────────────────── */}
          <div style={{background:C.card,borderRadius:18,border:`1px solid ${C.border}`,
            padding:'20px 22px',marginBottom:20,
            boxShadow:'0 2px 10px rgba(120,53,15,.05)'}}>
            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:18,
              paddingBottom:14,borderBottom:`1px solid ${C.border}`}}>
              <div style={{width:34,height:34,borderRadius:10,
                background:`linear-gradient(135deg,${C.amber},${C.coral})`,
                display:'flex',alignItems:'center',justifyContent:'center',fontSize:17}}>🌐</div>
              <div style={{flex:1}}>
                <h3 className="ff" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>
                  Language / भाषा
                </h3>
                <p style={{margin:'2px 0 0',fontSize:11,color:C.textSoft,fontWeight:600}}>
                  Choose the language for AI tips and suggestions
                </p>
              </div>
              {langSaving && (
                <span style={{fontSize:11,color:C.textSoft,fontWeight:600}}>Saving…</span>
              )}
            </div>

            <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
              {[
                { code:'en', flag:'🇬🇧', label:'English',   sub:'English'    },
                { code:'np', flag:'🇳🇵', label:'नेपाली',    sub:'Nepali'     },
              ].map(l => {
                const active = lang === l.code
                return (
                  <button key={l.code}
                    onClick={() => { if (!active) saveLang(l.code) }}
                    disabled={langSaving}
                    style={{
                      flex:1, minWidth:140,
                      padding:'16px 18px',
                      borderRadius:14,
                      border:`2px solid ${active ? C.amber : C.border}`,
                      background: active
                        ? `linear-gradient(135deg,${C.amberL},#FFF)`
                        : C.white,
                      cursor: active ? 'default' : 'pointer',
                      display:'flex', alignItems:'center', gap:12,
                      transition:'all .15s',
                      boxShadow: active ? `0 4px 14px ${C.amber}22` : 'none',
                      opacity: langSaving ? .7 : 1,
                    }}>
                    <span style={{fontSize:28}}>{l.flag}</span>
                    <div style={{textAlign:'left'}}>
                      <p style={{margin:0, fontSize:14, fontWeight:800,
                        color: active ? C.amber : C.text,
                        fontFamily:"'Sora',sans-serif"}}>
                        {l.label}
                      </p>
                      <p style={{margin:'2px 0 0', fontSize:10, color:C.textSoft, fontWeight:600}}>
                        {l.sub}
                      </p>
                    </div>
                    {active && (
                      <span style={{marginLeft:'auto',fontSize:18}}>✅</span>
                    )}
                  </button>
                )
              })}
            </div>

            <p style={{margin:'14px 0 0',fontSize:11,color:C.textSoft,lineHeight:1.6}}>
              {lang === 'np'
                ? '✅ AI सुझाव र सल्लाहहरू नेपाली भाषामा देखाइनेछ।'
                : '✅ AI tips and insights will be shown in English.'}
            </p>
          </div>

          {/* ── Quick actions ── */}
          <div style={{background:C.card,borderRadius:18,border:`1px solid ${C.border}`,
            padding:'20px 22px',marginBottom:20,
            boxShadow:'0 2px 10px rgba(120,53,15,.05)'}}>
            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16,
              paddingBottom:14,borderBottom:`1px solid ${C.border}`}}>
              <div style={{width:34,height:34,borderRadius:10,
                background:`linear-gradient(135deg,${C.amber},${C.coral})`,
                display:'flex',alignItems:'center',justifyContent:'center',fontSize:17}}>⚡</div>
              <h3 className="ff" style={{margin:0,fontSize:15,fontWeight:700,color:C.text}}>Quick Actions</h3>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(130px,1fr))',gap:12}}>
              {[
                {icon:'💰',label:'Record Sale',   path:'/sales',     bg:C.emeraldL,  col:C.emerald },
                {icon:'💸',label:'Add Expense',   path:'/expenses',  bg:'#FFF5EE',   col:C.coral   },
                {icon:'📦',label:'Inventory',      path:'/inventory', bg:C.amberL,    col:C.amber   },
                {icon:'📊',label:'Reports',        path:'/reports',   bg:'#EEF2FF',   col:'#4F46E5' },
                {icon:'✦', label:'AI Tips',        path:'/insights',  bg:'#F5F3FF',   col:'#7C3AED' },
                {icon:'🏠',label:'Dashboard',      path:'/dashboard', bg:'#F0FDF4',   col:C.emerald },
              ].map(a=>(
                <button key={a.path} className="vp-btn" onClick={()=>navigate(a.path)}
                  style={{padding:'14px 12px',borderRadius:14,border:`1.5px solid ${a.col}22`,
                    background:a.bg,display:'flex',flexDirection:'column',
                    alignItems:'center',gap:6,cursor:'pointer'}}>
                  <span style={{fontSize:22}}>{a.icon}</span>
                  <span style={{fontSize:11,fontWeight:700,color:a.col,textAlign:'center'}}>{a.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Danger zone ── */}
          <div style={{background:C.roseL||'#FFF1F5',borderRadius:18,
            border:'1.5px solid #FECDD3',padding:'20px 22px'}}>
            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16,
              paddingBottom:14,borderBottom:'1px solid #FECDD3'}}>
              <div style={{width:34,height:34,borderRadius:10,background:'#FFE4E6',
                display:'flex',alignItems:'center',justifyContent:'center',fontSize:17}}>⚠️</div>
              <h3 className="ff" style={{margin:0,fontSize:15,fontWeight:700,color:C.rose||'#E11D48'}}>
                Account Actions
              </h3>
            </div>
            <p style={{margin:'0 0 16px',fontSize:13,color:C.textMid}}>
              Sign out of your PocketProfit account on this device.
            </p>
            <button className="vp-btn" onClick={handleLogout}
              style={{padding:'13px 26px',borderRadius:13,
                background:'linear-gradient(135deg,#E11D48,#BE123C)',
                border:'none',color:'#fff',fontWeight:800,fontSize:14,
                display:'flex',alignItems:'center',gap:8,
                boxShadow:'0 4px 16px rgba(225,29,72,.3)'}}>
              🚪 Sign Out
            </button>
          </div>

        </div>
      </main>

      {/* ── Mobile bottom nav ── */}
      <nav className="vp-show-m" style={{position:'fixed',bottom:0,left:0,right:0,
        background:C.white,borderTop:`1px solid ${C.border}`,display:'flex',zIndex:100,
        boxShadow:`0 -4px 16px ${C.amber}15`}}>
        {NAV.slice(0,6).map(n=>{
          const isAct = window.location.pathname === n.path
          return (
            <button key={n.id} onClick={()=>navigate(n.path)}
              style={{flex:1,padding:'7px 0 9px',border:'none',background:'none',cursor:'pointer',
                display:'flex',flexDirection:'column',alignItems:'center',gap:2,
                color:isAct?C.amber:C.textSoft,
                borderTop:isAct?`2.5px solid ${C.amber}`:'2.5px solid transparent',
                transition:'color .15s'}}>
              <span style={{fontSize:16}}>{n.icon}</span>
              <span style={{fontSize:8,fontWeight:700}}>{n.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

/* ── Sidebar inner ─────────────────────────────────────────── */
function SidebarInner({ navigate }) {
  const path = window.location.pathname
  return (
    <>
      <div style={{padding:'26px 20px 22px',borderBottom:'1px solid rgba(255,255,255,.08)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{width:38,height:38,borderRadius:10,flexShrink:0,
            background:`linear-gradient(135deg,#D97706,#F97316)`,
            display:'flex',alignItems:'center',justifyContent:'center',
            fontSize:18,fontWeight:800,color:'#fff',fontFamily:"'Sora',sans-serif"}}>₱</div>
          <div>
            <p style={{color:'#fff',fontWeight:700,fontSize:15,margin:0,fontFamily:"'Sora',sans-serif"}}>PocketProfit</p>
            <p style={{color:'rgba(255,255,255,.35)',fontSize:10,margin:0,fontWeight:600}}>Street Vendor</p>
          </div>
        </div>
      </div>
      <nav style={{flex:1,padding:'16px 12px',overflowY:'auto'}}>
        <p style={{color:'rgba(255,255,255,.25)',fontSize:9,fontWeight:800,letterSpacing:1.8,
          padding:'0 8px',marginBottom:10,textTransform:'uppercase'}}>Navigation</p>
        {NAV.map(n=>{
          const isAct = path === n.path
          return (
            <button key={n.id} onClick={()=>navigate(n.path)}
              style={{width:'100%',display:'flex',alignItems:'center',gap:10,padding:'10px 12px',
                borderRadius:10,border:'none',cursor:'pointer',marginBottom:2,
                background:isAct?'#D97706':'transparent',
                color:isAct?'#fff':'rgba(255,255,255,.5)',
                fontFamily:"'Nunito',sans-serif",fontWeight:isAct?700:500,
                fontSize:13,textAlign:'left',transition:'all .15s'}}
              onMouseEnter={e=>{if(!isAct){e.currentTarget.style.background='rgba(255,255,255,.08)';e.currentTarget.style.color='rgba(255,255,255,.85)'}}}
              onMouseLeave={e=>{if(!isAct){e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,.5)'}}}>
              <span style={{fontSize:15,width:20,textAlign:'center'}}>{n.icon}</span>
              {n.label}
            </button>
          )
        })}
      </nav>
    </>
  )
}
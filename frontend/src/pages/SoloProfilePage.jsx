import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import SoloLayout, { SC, fmt, SoloCard } from './SoloLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

// ─── Translations ─────────────────────────────────────────────────────────────
const T = {
  en: {
    title:'My Profile', profile:'Profile Info', password:'Password',
    settings:'Settings', dangerZone:'Account',
    fullName:'Full Name', businessName:'Business Name', email:'Email Address',
    role:'Role', memberSince:'Member since',
    bizNameHint:"Appears on your dashboard greeting",
    roleHint:'Role cannot be changed',
    saveProfile:'Save Profile', saving:'Saving…',
    currentPw:'Current Password', newPw:'New Password', confirmPw:'Confirm Password',
    pwMismatch:'Passwords do not match',
    changePw:'Change Password',
    logout:'Logout',
    thisMonth:"This Month's Performance",
    revenue:'Revenue', expenses:'Expenses', netProfit:'Net Profit',
    transactions:'Transactions',
    language:'Language Preference',
    langEn:'English', langNp:'Nepali (नेपाली)',
    langSaved:'Language preference saved!',
    notifications:'Notification Preferences',
    notifLowStock:'Low Stock Alerts',
    notifLowStockDesc:'Alert when items fall below reorder level',
    notifDailySummary:'Daily Summary',
    notifDailySummaryDesc:'End-of-day sales & expense digest',
    notifAiInsights:'AI Insights Digest',
    notifAiInsightsDesc:'Weekly AI recommendations delivered to email',
    notifSaved:'Notification preferences saved!',
    profileUpdated:'Profile updated!',
    pwChanged:'Password changed!',
  },
  np: {
    title:'मेरो प्रोफाइल', profile:'प्रोफाइल', password:'पासवर्ड',
    settings:'सेटिङ', dangerZone:'खाता',
    fullName:'पूरा नाम', businessName:'व्यवसायको नाम', email:'इमेल ठेगाना',
    role:'भूमिका', memberSince:'सदस्य भएको मिति',
    bizNameHint:"तपाईंको ड्यासबोर्डमा देखिन्छ",
    roleHint:'भूमिका परिवर्तन गर्न सकिँदैन',
    saveProfile:'प्रोफाइल सुरक्षित गर्नुहोस्', saving:'सुरक्षित गर्दै…',
    currentPw:'हालको पासवर्ड', newPw:'नयाँ पासवर्ड', confirmPw:'पासवर्ड पुष्टि गर्नुहोस्',
    pwMismatch:'पासवर्ड मेल खाँदैन',
    changePw:'पासवर्ड परिवर्तन गर्नुहोस्',
    logout:'लगआउट',
    thisMonth:"यो महिनाको प्रदर्शन",
    revenue:'राजस्व', expenses:'खर्च', netProfit:'शुद्ध नाफा',
    transactions:'कारोबार',
    language:'भाषा प्राथमिकता',
    langEn:'अंग्रेजी', langNp:'नेपाली',
    langSaved:'भाषा प्राथमिकता सुरक्षित भयो!',
    notifications:'सूचना प्राथमिकता',
    notifLowStock:'कम स्टक सूचना',
    notifLowStockDesc:'पुनः अर्डर स्तर भन्दा कम भएमा सूचना',
    notifDailySummary:'दैनिक सारांश',
    notifDailySummaryDesc:'दिनको अन्त्यमा बिक्री र खर्चको संक्षेप',
    notifAiInsights:'AI सुझाव डाइजेस्ट',
    notifAiInsightsDesc:'साप्ताहिक AI सिफारिसहरू इमेलमा',
    notifSaved:'सूचना प्राथमिकता सुरक्षित भयो!',
    profileUpdated:'प्रोफाइल अपडेट भयो!',
    pwChanged:'पासवर्ड परिवर्तन भयो!',
  },
}

// ─── Entry ────────────────────────────────────────────────────────────────────
export default function SoloProfilePage() {
  const [lang, setLang] = useState(() => localStorage.getItem('pp_lang') || 'en')
  const t = T[lang] || T.en

  return (
    <SoloLayout title={t.title}>
      <ProfileContent lang={lang} setLang={setLang} t={t} />
    </SoloLayout>
  )
}

function ProfileContent({ lang, setLang, t }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [profile,  setProfile]  = useState(null)
  const [stats,    setStats]    = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [tab,      setTab]      = useState('profile')

  const [form, setForm] = useState({ name:'', email:'', business_name:'' })
  const [pwForm, setPwForm]   = useState({ current_password:'', new_password:'', confirm_password:'' })
  const [showPw, setShowPw]   = useState({ current:false, new:false, confirm:false })
  const [notifs, setNotifs]   = useState({
    low_stock:     true,
    daily_summary: false,
    ai_insights:   true,
  })
  const [savingNotifs, setSavingNotifs] = useState(false)
  const [savingLang,   setSavingLang]   = useState(false)

  useEffect(() => {
    Promise.all([
      api.get('/api/profile'),
      api.get('/api/reports/summary?period=month').catch(() => null),
    ]).then(([pRes, sRes]) => {
      setProfile(pRes.data)
      setForm({
        name:          pRes.data.name          || '',
        email:         pRes.data.email         || '',
        business_name: pRes.data.business_name || '',
      })
      if (pRes.data.notification_prefs) {
        setNotifs(p => ({ ...p, ...pRes.data.notification_prefs }))
      }
      if (sRes?.data) setStats(sRes.data)
    }).catch(() => toast.error('Failed to load profile'))
    .finally(() => setLoading(false))
  }, [])

  const roleLabel = user?.role === 'solo_entrepreneur' ? '💼 Solo Entrepreneur'
    : user?.role === 'street_vendor' ? '🛒 Street Vendor'
    : user?.role === 'admin'         ? '🔐 Admin' : user?.role

  // ── Handlers ────────────────────────────────────────────────────────────
  const saveProfile = async e => {
    e.preventDefault()
    if (!form.name.trim())  return toast.error(lang==='np'?'नाम आवश्यक छ':'Name is required')
    if (!form.email.trim()) return toast.error(lang==='np'?'इमेल आवश्यक छ':'Email is required')
    setSaving(true)
    try {
      await api.put('/api/profile', form)
      toast.success(t.profileUpdated)
    } catch (err) { toast.error(err?.response?.data?.error || 'Failed to update') }
    finally { setSaving(false) }
  }

  const savePassword = async e => {
    e.preventDefault()
    if (!pwForm.current_password) return toast.error(t.currentPw+' required')
    if (!pwForm.new_password)     return toast.error(t.newPw+' required')
    if (pwForm.new_password !== pwForm.confirm_password) return toast.error(t.pwMismatch)
    setSaving(true)
    try {
      await api.put('/api/profile/change-password', {
        current_password: pwForm.current_password,
        new_password:     pwForm.new_password,
      })
      toast.success(t.pwChanged)
      setPwForm({ current_password:'', new_password:'', confirm_password:'' })
    } catch (err) { toast.error(err?.response?.data?.error || 'Failed to change password') }
    finally { setSaving(false) }
  }

  const saveLanguage = async newLang => {
    setSavingLang(true)
    setLang(newLang)
    localStorage.setItem('pp_lang', newLang)
    try { await api.put('/api/profile/preferences', { language: newLang }) } catch {}
    toast.success(newLang==='np' ? 'भाषा सुरक्षित भयो!' : 'Language preference saved!')
    setSavingLang(false)
  }

  const saveNotifs = async () => {
    setSavingNotifs(true)
    try {
      await api.put('/api/profile/preferences', { notification_prefs: notifs })
      toast.success(t.notifSaved)
    } catch { toast.error('Failed to save') }
    finally { setSavingNotifs(false) }
  }

  const handleLogout = () => { logout(); navigate('/login') }

  const initials = (profile?.name || user?.name || '?').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()

  // ── Derived stats ────────────────────────────────────────────────────────
  const revenue  = stats?.total_revenue  || stats?.revenue  || 0
  const expenses = stats?.total_expenses || stats?.expenses || 0
  const profit   = stats?.net_profit     || stats?.profit   || (revenue - expenses)
  const txns     = stats?.transaction_count || stats?.transactions || 0

  // ── Password strength ────────────────────────────────────────────────────
  const pwStrength = pw => {
    if (!pw) return { pct:0, label:'', col:'#E5E7EB' }
    let score = 0
    if (pw.length >= 8)        score++
    if (/[A-Z]/.test(pw))      score++
    if (/[0-9]/.test(pw))      score++
    if (/[^A-Za-z0-9]/.test(pw)) score++
    const map = [
      { pct:0,   label:'',          col:'#E5E7EB' },
      { pct:25,  label:'Weak',      col:'#DC2626' },
      { pct:50,  label:'Fair',      col:'#D97706' },
      { pct:75,  label:'Good',      col:SC.teal   },
      { pct:100, label:'Strong',    col:'#059669' },
    ]
    return map[score]
  }
  const strength = pwStrength(pwForm.new_password)

  const TABS = [
    { key:'profile',  label:tab==='profile'?'👤 '+t.profile:'👤 '+t.profile },
    { key:'password', label:'🔒 '+t.password   },
    { key:'settings', label:'⚙️ '+t.settings   },
  ]
  const tabBtn = key => ({
    flex:1, padding:'9px 4px', border:'none', borderRadius:10, cursor:'pointer',
    fontWeight:700, fontSize:12, fontFamily:"'DM Sans',sans-serif", transition:'all .15s',
    background: tab===key ? SC.tealDeep : 'transparent',
    color:       tab===key ? '#fff'     : SC.textSoft,
    boxShadow:   tab===key ? `0 2px 10px ${SC.tealDeep}33` : 'none',
  })

  const Field = ({ name, label, type='text', hint, readOnly, value, onChange, placeholder }) => (
    <div>
      <label style={{ display:'block', fontSize:12, fontWeight:700, color:SC.textSoft,
        textTransform:'uppercase', letterSpacing:.5, marginBottom:6 }}>{label}</label>
      <input name={name} type={type} value={value} onChange={onChange}
        placeholder={placeholder} readOnly={readOnly} autoComplete="off"
        style={{ width:'100%', padding:'11px 14px',
          border:`1.5px solid ${readOnly?'transparent':SC.border}`,
          borderRadius:11, fontSize:13, color:readOnly?SC.textSoft:SC.text,
          background:readOnly?SC.bg:'#fff', outline:'none', boxSizing:'border-box',
          fontFamily:"'DM Sans',sans-serif", transition:'border .15s',
          cursor:readOnly?'not-allowed':'text' }}
        onFocus={e=>!readOnly&&(e.target.style.borderColor=SC.teal)}
        onBlur={e=>!readOnly&&(e.target.style.borderColor=SC.border)}
      />
      {hint && <p style={{ margin:'4px 0 0', fontSize:11, color:SC.textSoft }}>{hint}</p>}
    </div>
  )

  const PwField = ({ name, label, field }) => (
    <div>
      <label style={{ display:'block', fontSize:12, fontWeight:700, color:SC.textSoft,
        textTransform:'uppercase', letterSpacing:.5, marginBottom:6 }}>{label}</label>
      <div style={{ position:'relative' }}>
        <input name={name} type={showPw[field]?'text':'password'} value={pwForm[name]}
          onChange={e=>setPwForm(p=>({...p,[name]:e.target.value}))}
          placeholder="••••••••" autoComplete="new-password"
          style={{ width:'100%', padding:'11px 44px 11px 14px',
            border:`1.5px solid ${SC.border}`, borderRadius:11,
            fontSize:13, color:SC.text, background:'#fff',
            outline:'none', boxSizing:'border-box', fontFamily:"'DM Sans',sans-serif" }}
          onFocus={e=>e.target.style.borderColor=SC.teal}
          onBlur={e=>e.target.style.borderColor=SC.border}
        />
        <button type="button"
          onClick={()=>setShowPw(p=>({...p,[field]:!p[field]}))}
          style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)',
            background:'none', border:'none', cursor:'pointer', fontSize:14, color:SC.textSoft }}>
          {showPw[field]?'🙈':'👁'}
        </button>
      </div>
    </div>
  )

  const Toggle = ({ checked, onChange }) => (
    <button type="button" onClick={onChange}
      style={{ width:44, height:24, borderRadius:99, border:'none', cursor:'pointer',
        background:checked?SC.teal:'#D1D5DB', position:'relative', transition:'background .2s',
        flexShrink:0 }}>
      <span style={{ position:'absolute', top:3, left:checked?21:3, width:18, height:18,
        borderRadius:'50%', background:'#fff', transition:'left .2s',
        boxShadow:'0 1px 3px rgba(0,0,0,.2)' }} />
    </button>
  )

  return (
    <>
      <style>{`
        @keyframes soloSpin{to{transform:rotate(360deg)}}
        .sp-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
        @media(max-width:520px){.sp-grid2{grid-template-columns:1fr 1fr}}
        .sp-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px}
        @media(max-width:700px){.sp-stats{grid-template-columns:repeat(2,1fr)}}
      `}</style>

      {/* ── Avatar hero card ── */}
      <div style={{ background:`linear-gradient(135deg,${SC.tealDeep} 0%,${SC.tealDark} 60%,#1E6B5E 100%)`,
        borderRadius:20, padding:'22px 24px', marginBottom:24, position:'relative', overflow:'hidden' }}>
        <div style={{ position:'absolute', right:-24, top:-24, width:160, height:160,
          borderRadius:'50%', background:'rgba(255,255,255,.04)' }} />
        <div style={{ position:'absolute', right:40, bottom:-30, width:90, height:90,
          borderRadius:'50%', background:'rgba(255,255,255,.03)' }} />
        <div style={{ position:'relative', zIndex:1, display:'flex', alignItems:'center', gap:16, flexWrap:'wrap' }}>
          <div style={{ width:64, height:64, borderRadius:18, flexShrink:0,
            background:'rgba(255,255,255,.18)', backdropFilter:'blur(4px)',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:24, fontWeight:800, color:'#fff',
            fontFamily:"'DM Serif Display',serif", border:'2px solid rgba(255,255,255,.25)' }}>
            {initials}
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <p style={{ margin:0, fontSize:19, fontWeight:800, color:'#fff',
              fontFamily:"'DM Serif Display',serif",
              overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {profile?.name || user?.name}
            </p>
            <p style={{ margin:'2px 0 0', fontSize:13, color:'rgba(255,255,255,.65)' }}>
              {profile?.business_name || (lang==='np'?'व्यवसायको नाम राखिएको छैन':'No business name set')}
            </p>
            <div style={{ display:'flex', gap:8, marginTop:6, flexWrap:'wrap' }}>
              <span style={{ fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:99,
                background:'rgba(255,255,255,.15)', color:'rgba(255,255,255,.85)' }}>
                {roleLabel}
              </span>
              {lang === 'np' && (
                <span style={{ fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:99,
                  background:'rgba(255,255,255,.15)', color:'rgba(255,255,255,.85)' }}>
                  🇳🇵 नेपाली
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Month Performance Stats ── */}
      {!loading && (
        <div>
          <p style={{ margin:'0 0 10px', fontSize:11, fontWeight:700, color:SC.tealDark,
            textTransform:'uppercase', letterSpacing:1 }}>
            📊 {t.thisMonth}
          </p>
          <div className="sp-stats">
            {[
              { l:t.revenue,      v:fmt(revenue),  icon:'💰', c:'#0284C7', bg:'#E0F2FE' },
              { l:t.expenses,     v:fmt(expenses), icon:'💸', c:'#E11D48', bg:'#FFE4E6' },
              { l:t.netProfit,    v:fmt(profit),   icon:'📈', c:profit>=0?'#059669':'#E11D48', bg:profit>=0?'#D1FAE5':'#FFE4E6' },
              { l:t.transactions, v:String(txns),  icon:'🧾', c:SC.teal,   bg:SC.tealLight },
            ].map(s => (
              <SoloCard key={s.l} style={{ padding:'14px 16px' }}>
                <div style={{ width:32, height:32, borderRadius:8, background:s.bg,
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:15, marginBottom:7 }}>{s.icon}</div>
                <p style={{ margin:0, fontSize:17, fontWeight:800, color:s.c,
                  letterSpacing:'-.5px' }}>{s.v}</p>
                <p style={{ margin:'2px 0 0', fontSize:10, color:SC.textSoft, fontWeight:600 }}>{s.l}</p>
              </SoloCard>
            ))}
          </div>
        </div>
      )}

      {/* ── Tabs ── */}
      <div style={{ display:'flex', background:SC.tealPale, borderRadius:13, padding:4,
        marginBottom:22, border:`1px solid ${SC.tealLight}` }}>
        {TABS.map(tt => (
          <button key={tt.key} onClick={()=>setTab(tt.key)} style={tabBtn(tt.key)}>
            {tt.key==='profile'?`👤 ${t.profile}`:tt.key==='password'?`🔒 ${t.password}`:`⚙️ ${t.settings}`}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: PROFILE INFO                                                   */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='profile' && (
        loading ? <ProfileSkeleton /> : (
          <form onSubmit={saveProfile}>
            <SoloCard style={{ padding:'22px', marginBottom:16 }}>
              <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                <Field name="name" label={t.fullName+' *'} value={form.name}
                  placeholder="Your full name"
                  onChange={e=>setForm(p=>({...p,name:e.target.value}))} />
                <Field name="business_name" label={t.businessName} value={form.business_name}
                  placeholder="e.g. Ramesh Traders" hint={t.bizNameHint}
                  onChange={e=>setForm(p=>({...p,business_name:e.target.value}))} />
                <Field name="email" label={t.email+' *'} type="email" value={form.email}
                  placeholder="your@email.com"
                  onChange={e=>setForm(p=>({...p,email:e.target.value}))} />
                <Field name="role" label={t.role} value={roleLabel} readOnly hint={t.roleHint} />
                {profile?.created_at && (
                  <p style={{ margin:0, fontSize:12, color:SC.textSoft }}>
                    {t.memberSince}: <strong>{new Date(profile.created_at).toLocaleDateString('en-NP',{
                      year:'numeric', month:'long', day:'numeric' })}</strong>
                  </p>
                )}
              </div>
            </SoloCard>

            <SaveButton saving={saving} label={t.saveProfile} savingLabel={t.saving} />
          </form>
        )
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: PASSWORD                                                        */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='password' && (
        <form onSubmit={savePassword}>
          <SoloCard style={{ padding:'22px', marginBottom:16 }}>
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <PwField name="current_password" label={t.currentPw} field="current" />
              <div>
                <PwField name="new_password" label={t.newPw} field="new" />
                {pwForm.new_password && (
                  <div style={{ marginTop:6 }}>
                    <div style={{ height:4, background:'#E5E7EB', borderRadius:99, overflow:'hidden' }}>
                      <div style={{ height:'100%', width:`${strength.pct}%`,
                        background:strength.col, borderRadius:99, transition:'width .3s' }} />
                    </div>
                    {strength.label && (
                      <p style={{ margin:'3px 0 0', fontSize:11, fontWeight:700, color:strength.col }}>
                        {strength.label}
                      </p>
                    )}
                  </div>
                )}
              </div>
              <PwField name="confirm_password" label={t.confirmPw} field="confirm" />
              {pwForm.new_password && pwForm.confirm_password &&
               pwForm.new_password !== pwForm.confirm_password && (
                <p style={{ margin:0, fontSize:12, color:'#DC2626', fontWeight:700 }}>⚠ {t.pwMismatch}</p>
              )}
            </div>
          </SoloCard>
          <SaveButton saving={saving} label={t.changePw} savingLabel={t.saving} teal={false} />
        </form>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* TAB: SETTINGS                                                        */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {tab==='settings' && (
        <div style={{ display:'flex', flexDirection:'column', gap:18 }}>

          {/* Language Preference */}
          <SoloCard style={{ padding:'20px 22px' }}>
            <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
              🌐 {t.language}
            </h3>
            <p style={{ margin:'0 0 16px', fontSize:12, color:SC.textSoft }}>
              Choose your display language for PocketProfit
            </p>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
              {[
                { k:'en', flag:'🇬🇧', label:t.langEn   },
                { k:'np', flag:'🇳🇵', label:t.langNp   },
              ].map(opt => (
                <button key={opt.k} onClick={()=>saveLanguage(opt.k)} disabled={savingLang}
                  style={{ flex:1, minWidth:140, padding:'14px 18px',
                    border:`2px solid ${lang===opt.k?SC.teal:SC.border}`,
                    borderRadius:13, cursor:'pointer', transition:'all .15s',
                    background:lang===opt.k?SC.tealPale:'#fff',
                    display:'flex', alignItems:'center', gap:10,
                    fontFamily:"'DM Sans',sans-serif" }}>
                  <span style={{ fontSize:22 }}>{opt.flag}</span>
                  <div style={{ textAlign:'left' }}>
                    <p style={{ margin:0, fontSize:13, fontWeight:700,
                      color:lang===opt.k?SC.tealDeep:SC.textMid }}>{opt.label}</p>
                    {lang===opt.k && (
                      <p style={{ margin:0, fontSize:10, color:SC.teal, fontWeight:600 }}>✓ Active</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </SoloCard>

          {/* Notification Preferences */}
          <SoloCard style={{ padding:'20px 22px' }}>
            <h3 style={{ margin:'0 0 4px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
              🔔 {t.notifications}
            </h3>
            <p style={{ margin:'0 0 16px', fontSize:12, color:SC.textSoft }}>
              Choose which alerts you want to receive
            </p>

            <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
              {[
                {
                  key:'low_stock', icon:'📦',
                  label:t.notifLowStock, desc:t.notifLowStockDesc,
                },
                {
                  key:'daily_summary', icon:'📋',
                  label:t.notifDailySummary, desc:t.notifDailySummaryDesc,
                },
                {
                  key:'ai_insights', icon:'✦',
                  label:t.notifAiInsights, desc:t.notifAiInsightsDesc,
                },
              ].map((item, i, arr) => (
                <div key={item.key}
                  style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 0',
                    borderBottom: i<arr.length-1 ? `1px solid ${SC.border}` : 'none' }}>
                  <div style={{ width:38, height:38, borderRadius:10, flexShrink:0,
                    background:notifs[item.key]?SC.tealLight:SC.bg,
                    display:'flex', alignItems:'center', justifyContent:'center',
                    fontSize:18, transition:'background .2s' }}>
                    {item.icon}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ margin:0, fontSize:13, fontWeight:700, color:SC.text }}>
                      {item.label}
                    </p>
                    <p style={{ margin:'2px 0 0', fontSize:11, color:SC.textSoft }}>
                      {item.desc}
                    </p>
                  </div>
                  <Toggle
                    checked={notifs[item.key]}
                    onChange={()=>setNotifs(p=>({...p,[item.key]:!p[item.key]}))}
                  />
                </div>
              ))}
            </div>

            <button onClick={saveNotifs} disabled={savingNotifs}
              style={{ width:'100%', marginTop:16, padding:'12px',
                background:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                color:'#fff', border:'none', borderRadius:11, fontWeight:700, fontSize:13,
                cursor:savingNotifs?'not-allowed':'pointer', opacity:savingNotifs?.7:1,
                display:'flex', alignItems:'center', justifyContent:'center', gap:8,
                fontFamily:"'DM Sans',sans-serif",
                boxShadow:`0 4px 14px ${SC.teal}44` }}>
              {savingNotifs ? <><Spin /> Saving…</> : '💾 Save Notification Preferences'}
            </button>
          </SoloCard>

          {/* App Info */}
          <SoloCard style={{ padding:'18px 22px' }}>
            <h3 style={{ margin:'0 0 12px', fontSize:14, fontWeight:700, color:SC.tealDeep }}>
              ℹ️ App Info
            </h3>
            {[
              ['App',     'PocketProfit'],
              ['Version', '1.0.0'],
              ['Role',    roleLabel],
              ['User ID', `#${user?.id || '—'}`],
            ].map(([l,v]) => (
              <div key={l} style={{ display:'flex', justifyContent:'space-between',
                padding:'7px 0', borderBottom:`1px solid ${SC.border}` }}>
                <span style={{ fontSize:12, color:SC.textSoft }}>{l}</span>
                <span style={{ fontSize:12, fontWeight:700, color:SC.text }}>{v}</span>
              </div>
            ))}
          </SoloCard>
        </div>
      )}

      {/* ── Danger Zone ── */}
      <div style={{ marginTop:24, background:'#fff', borderRadius:16,
        border:'1px solid #FEE2E2', padding:'18px 22px' }}>
        <p style={{ margin:'0 0 12px', fontSize:12, fontWeight:700, color:'#DC2626',
          textTransform:'uppercase', letterSpacing:.5 }}>⚠️ {t.dangerZone}</p>
        <button onClick={handleLogout}
          style={{ width:'100%', padding:'12px', background:'#FEF2F2',
            border:'1px solid #FEE2E2', borderRadius:11, color:'#DC2626',
            fontWeight:700, fontSize:13, cursor:'pointer',
            fontFamily:"'DM Sans',sans-serif", transition:'background .15s' }}
          onMouseEnter={e=>e.target.style.background='#FEE2E2'}
          onMouseLeave={e=>e.target.style.background='#FEF2F2'}>
          🚪 {t.logout}
        </button>
      </div>
    </>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────
const SaveButton = ({ saving, label, savingLabel, teal=true }) => (
  <button type="submit" disabled={saving}
    style={{ width:'100%', padding:'13px',
      background:saving?(teal?SC.tealLight:'#DBEAFE'):teal
        ?`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`
        :'linear-gradient(135deg,#0284C7,#0369A1)',
      color:saving?(teal?SC.tealDark:'#1D4ED8'):'#fff',
      border:'none', borderRadius:12, fontWeight:700, fontSize:14,
      cursor:saving?'not-allowed':'pointer',
      display:'flex', alignItems:'center', justifyContent:'center', gap:8,
      fontFamily:"'DM Sans',sans-serif",
      boxShadow:saving?'none':`0 4px 14px ${teal?SC.teal:'#0284C7'}44`,
      transition:'all .2s' }}>
    {saving ? <><Spin /> {savingLabel}</> : label}
  </button>
)

const ProfileSkeleton = () => (
  <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
    {[1,2,3].map(i => (
      <div key={i} style={{ background:'#fff', borderRadius:12, padding:'16px',
        border:`1px solid ${SC.border}` }}>
        <div style={{ height:12, background:SC.border, borderRadius:99, width:'30%', marginBottom:10 }} />
        <div style={{ height:40, background:SC.bg, borderRadius:11 }} />
      </div>
    ))}
  </div>
)

const Spin = () => (
  <span style={{ width:15, height:15,
    border:`2.5px solid rgba(255,255,255,.4)`,
    borderTop:`2.5px solid #fff`,
    borderRadius:'50%',
    animation:'soloSpin .7s linear infinite',
    display:'inline-block' }} />
)
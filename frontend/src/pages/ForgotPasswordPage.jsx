import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authAPI } from '../services/api'
import toast from 'react-hot-toast'

// ─── Styles (reuses LoginPage amber palette) ──────────────────────────────
const Styles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,300;1,9..144,400&family=DM+Sans:wght@300;400;500;600&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    html,body{height:100%}
    .fp-root{min-height:100vh;display:flex;font-family:'DM Sans',sans-serif;background:#FDF8F2;color:#1C0A00}
    .fp-panel{
      width:48%;position:relative;overflow:hidden;
      background:linear-gradient(145deg,#78350F 0%,#1C0A00 40%,#0D1F0A 100%);
      display:flex;flex-direction:column;justify-content:flex-end;padding:52px 48px;
    }
    .fp-grid{
      position:absolute;inset:0;
      background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),
                       linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);
      background-size:48px 48px;
    }
    .fp-orb{position:absolute;border-radius:50%;animation:fpFloat 8s ease-in-out infinite}
    @keyframes fpFloat{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-18px) scale(1.04)}}
    .fp-form-wrap{flex:1;display:flex;align-items:center;justify-content:center;padding:48px 40px;position:relative}
    .fp-form-box{width:100%;max-width:400px;animation:fpUp .55s cubic-bezier(.22,.68,0,1.2) both}
    @keyframes fpUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
    .fp-input{
      width:100%;padding:14px 16px;border:1.5px solid #EFE0C8;border-radius:14px;
      font-size:14.5px;font-family:'DM Sans',sans-serif;background:#FFF;color:#1C0A00;outline:none;
      transition:border-color .2s,box-shadow .2s;
    }
    .fp-input::placeholder{color:#C4A882}
    .fp-input:focus{border-color:#D97706;box-shadow:0 0 0 4px rgba(217,119,6,.1)}
    .fp-btn{
      width:100%;padding:15px;border:none;border-radius:14px;
      background:linear-gradient(135deg,#92400E,#D97706 60%,#F59E0B);
      color:#fff;font-family:'DM Sans',sans-serif;font-weight:600;font-size:15px;
      cursor:pointer;letter-spacing:.3px;position:relative;overflow:hidden;
      transition:transform .15s,box-shadow .2s;box-shadow:0 6px 24px rgba(217,119,6,.35);
      display:flex;align-items:center;justify-content:center;gap:8px;
    }
    .fp-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 32px rgba(217,119,6,.45)}
    .fp-btn:active:not(:disabled){transform:translateY(1px)}
    .fp-btn:disabled{opacity:.65;cursor:not-allowed}
    .fp-spin{width:18px;height:18px;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;
      border-radius:50%;animation:fpspin .65s linear infinite;display:inline-block}
    @keyframes fpspin{to{transform:rotate(360deg)}}
    .fp-strength{height:4px;border-radius:99px;transition:width .3s,background .3s}
    @media(max-width:768px){.fp-panel{display:none}.fp-form-wrap{padding:32px 24px}}
  `}</style>
)

// ─── Password strength helper ─────────────────────────────────────────────
function passStrength(p) {
  if (!p) return { label: '', pct: 0, color: '#E5E7EB' }
  let score = 0
  if (p.length >= 8)           score++
  if (/[A-Z]/.test(p))         score++
  if (/[0-9]/.test(p))         score++
  if (/[^A-Za-z0-9]/.test(p))  score++
  const map = [
    { label: 'Weak',   pct: 25,  color: '#EF4444' },
    { label: 'Fair',   pct: 50,  color: '#F97316' },
    { label: 'Good',   pct: 75,  color: '#EAB308' },
    { label: 'Strong', pct: 100, color: '#22C55E' },
  ]
  return map[score - 1] || map[0]
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 1 — Enter email to request reset link
// ─────────────────────────────────────────────────────────────────────────────
function RequestStep({ onNext }) {
  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async e => {
    e.preventDefault()
    if (!email.trim()) return toast.error('Please enter your email')
    setLoading(true)
    try {
      const res = await authAPI.forgotPassword(email.trim().toLowerCase())
      // In dev mode the backend may return the token directly in the response
      // so we pass it along for demo purposes; in production it's sent by email only.
      const devToken = res.data?.reset_token   // undefined in production
      toast.success('Check your email for the reset link!')
      onNext(email, devToken)
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Email not found')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fp-form-box">
      {/* Back to login */}
      <Link to="/login" style={{
        display:'inline-flex',alignItems:'center',gap:6,
        color:'#B45309',fontSize:13,fontWeight:600,textDecoration:'none',marginBottom:28,
      }}>
        ← Back to login
      </Link>

      <div style={{ marginBottom:32 }}>
        <p style={{ fontSize:12,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#D97706',marginBottom:8 }}>
          Password Reset
        </p>
        <h1 style={{ fontFamily:"'Fraunces',serif",fontSize:30,fontWeight:600,color:'#1C0A00',lineHeight:1.2,letterSpacing:'-.5px' }}>
          Forgot your<br/>password?
        </h1>
        <p style={{ color:'#B45309',fontSize:14,lineHeight:1.6,marginTop:10 }}>
          Enter your email and we'll send you a link to reset your password.
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ display:'flex',flexDirection:'column',gap:16 }}>
        <div>
          <label style={{ display:'block',fontSize:12,fontWeight:600,color:'#78350F',letterSpacing:.3,textTransform:'uppercase',marginBottom:7 }}>
            Email address
          </label>
          <input
            type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com" className="fp-input"
            autoFocus autoComplete="email"
          />
        </div>
        <button type="submit" disabled={loading} className="fp-btn">
          {loading
            ? <><span className="fp-spin"/>Sending...</>
            : <>Send Reset Link <span style={{ fontSize:17 }}>→</span></>
          }
        </button>
      </form>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 2 — Enter reset token + new password
// ─────────────────────────────────────────────────────────────────────────────
function ResetStep({ email, devToken }) {
  const navigate    = useNavigate()
  const [searchParams] = useSearchParams()

  // Token may come from: URL param (?token=xxx), devToken from step 1 response, or manual entry
  const urlToken = searchParams.get('token') || ''

  const [form, setForm] = useState({
    token:    devToken || urlToken || '',
    password: '',
    confirm:  '',
  })
  const [showPass,   setShowPass]   = useState(false)
  const [loading,    setLoading]    = useState(false)

  const strength = passStrength(form.password)

  const handleChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.token.trim())    return toast.error('Please enter the reset token from your email')
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    if (form.password !== form.confirm) return toast.error('Passwords do not match')

    setLoading(true)
    try {
      await authAPI.resetPassword(form.token.trim(), form.password)
      toast.success('Password reset! Please sign in.')
      navigate('/login')
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Reset failed — token may be expired')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fp-form-box">
      <Link to="/login" style={{
        display:'inline-flex',alignItems:'center',gap:6,
        color:'#B45309',fontSize:13,fontWeight:600,textDecoration:'none',marginBottom:28,
      }}>
        ← Back to login
      </Link>

      <div style={{ marginBottom:28 }}>
        <p style={{ fontSize:12,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#D97706',marginBottom:8 }}>
          Set New Password
        </p>
        <h1 style={{ fontFamily:"'Fraunces',serif",fontSize:30,fontWeight:600,color:'#1C0A00',lineHeight:1.2 }}>
          Create a new<br/>password
        </h1>
        {email && (
          <p style={{ color:'#B45309',fontSize:13,marginTop:8 }}>
            Resetting password for <strong>{email}</strong>
          </p>
        )}
      </div>

      {/* Dev-mode notice: token shown if returned from API */}
      {devToken && (
        <div style={{
          background:'#FFFBEB',border:'1px solid #FCD34D',borderRadius:12,
          padding:'10px 14px',marginBottom:16,fontSize:13,color:'#78350F',
        }}>
          <strong>Dev mode:</strong> Your reset token is{' '}
          <code style={{ background:'#FEF3C7',borderRadius:4,padding:'1px 6px' }}>{devToken}</code>
          <br/><span style={{ fontSize:11,color:'#B45309' }}>
            (In production this is sent to your email only)
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display:'flex',flexDirection:'column',gap:16 }}>
        {/* Reset token input — hidden if already pre-filled via URL/devToken */}
        {!urlToken && !devToken && (
          <div>
            <label style={{ display:'block',fontSize:12,fontWeight:600,color:'#78350F',letterSpacing:.3,textTransform:'uppercase',marginBottom:7 }}>
              Reset Token (from email)
            </label>
            <input
              name="token" value={form.token} onChange={handleChange}
              placeholder="Paste the token from your email"
              className="fp-input" autoFocus
            />
          </div>
        )}

        {/* New password */}
        <div>
          <label style={{ display:'block',fontSize:12,fontWeight:600,color:'#78350F',letterSpacing:.3,textTransform:'uppercase',marginBottom:7 }}>
            New Password
          </label>
          <div style={{ position:'relative' }}>
            <input
              name="password" type={showPass ? 'text' : 'password'}
              value={form.password} onChange={handleChange}
              placeholder="Min. 6 characters" className="fp-input"
              style={{ paddingRight:52 }} autoComplete="new-password"
            />
            <button type="button" onClick={() => setShowPass(p => !p)}
              style={{ position:'absolute',right:14,top:'50%',transform:'translateY(-50%)',
                background:'none',border:'none',cursor:'pointer',color:'#B45309',
                fontSize:12,fontWeight:600,fontFamily:"'DM Sans',sans-serif" }}>
              {showPass ? 'Hide' : 'Show'}
            </button>
          </div>
          {/* Strength bar */}
          {form.password && (
            <div style={{ marginTop:8 }}>
              <div style={{ height:4,borderRadius:99,background:'#EFE0C8',overflow:'hidden' }}>
                <div className="fp-strength" style={{ width:`${strength.pct}%`,background:strength.color }} />
              </div>
              <p style={{ fontSize:11,color:strength.color,fontWeight:600,marginTop:3 }}>{strength.label}</p>
            </div>
          )}
        </div>

        {/* Confirm password */}
        <div>
          <label style={{ display:'block',fontSize:12,fontWeight:600,color:'#78350F',letterSpacing:.3,textTransform:'uppercase',marginBottom:7 }}>
            Confirm Password
          </label>
          <input
            name="confirm" type={showPass ? 'text' : 'password'}
            value={form.confirm} onChange={handleChange}
            placeholder="Repeat new password" className="fp-input"
            autoComplete="new-password"
          />
          {form.confirm && form.password !== form.confirm && (
            <p style={{ fontSize:11,color:'#EF4444',marginTop:4,fontWeight:600 }}>Passwords do not match</p>
          )}
          {form.confirm && form.password === form.confirm && form.password && (
            <p style={{ fontSize:11,color:'#22C55E',marginTop:4,fontWeight:600 }}>✓ Passwords match</p>
          )}
        </div>

        <button type="submit" disabled={loading} className="fp-btn">
          {loading
            ? <><span className="fp-spin"/>Resetting...</>
            : <>Reset Password <span style={{ fontSize:17 }}>→</span></>
          }
        </button>
      </form>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page — step 1 unless ?token= is in URL
// ─────────────────────────────────────────────────────────────────────────────
export default function ForgotPasswordPage() {
  const [searchParams]  = useSearchParams()
  const urlToken        = searchParams.get('token')

  // Start on step 2 if opened via a reset link with ?token=
  const [step,     setStep]     = useState(urlToken ? 2 : 1)
  const [email,    setEmail]    = useState('')
  const [devToken, setDevToken] = useState(urlToken || '')

  return (
    <div className="fp-root">
      <Styles />

      {/* Left decorative panel */}
      <div className="fp-panel">
        <div className="fp-grid" />
        <div className="fp-orb" style={{ width:220,height:220,top:'8%',right:'-60px',
          background:'radial-gradient(circle,rgba(217,119,6,.22),transparent 70%)',animationDelay:'0s' }}/>
        <div className="fp-orb" style={{ width:140,height:140,top:'35%',left:'-40px',
          background:'radial-gradient(circle,rgba(5,150,105,.18),transparent 70%)',animationDelay:'3s' }}/>
        <div className="fp-orb" style={{ width:100,height:100,top:'60%',right:'20%',
          background:'radial-gradient(circle,rgba(251,191,36,.15),transparent 70%)',animationDelay:'5s' }}/>

        <div style={{ position:'relative',zIndex:1 }}>
          <div style={{ display:'flex',alignItems:'center',gap:12,marginBottom:32 }}>
            <div style={{ width:44,height:44,borderRadius:13,
              background:'linear-gradient(135deg,#D97706,#F59E0B)',
              display:'flex',alignItems:'center',justifyContent:'center',
              fontSize:22,boxShadow:'0 6px 20px rgba(217,119,6,.4)' }}>₱</div>
            <span style={{ color:'#fff',fontFamily:"'Fraunces',serif",fontSize:22,fontWeight:600 }}>PocketProfit</span>
          </div>
          <h2 style={{ fontFamily:"'Fraunces',serif",fontStyle:'italic',fontSize:34,fontWeight:300,
            lineHeight:1.25,color:'#fff',marginBottom:16 }}>
            {step === 1 ? <>Locked out?<br/><span style={{ color:'#FCD34D' }}>We've got you.</span></>
                        : <>Almost there.<br/><span style={{ color:'#FCD34D' }}>New password.</span></>}
          </h2>
          <p style={{ color:'rgba(255,255,255,.45)',fontSize:14,lineHeight:1.7,maxWidth:300 }}>
            {step === 1
              ? "Enter your email and we'll send you a secure reset link."
              : "Paste the token from your email and set a strong new password."}
          </p>

          {/* Step indicator */}
          <div style={{ display:'flex',gap:8,marginTop:28 }}>
            {[1, 2].map(s => (
              <div key={s} style={{
                height:4,borderRadius:99,transition:'all .3s',
                background: s <= step ? '#D97706' : 'rgba(255,255,255,.15)',
                width: s === step ? 32 : 16,
              }} />
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="fp-form-wrap">
        {step === 1
          ? <RequestStep onNext={(em, tok) => {
              setEmail(em)
              if (tok) setDevToken(tok)
              setStep(2)
            }} />
          : <ResetStep email={email} devToken={devToken} />
        }
      </div>
    </div>
  )
}
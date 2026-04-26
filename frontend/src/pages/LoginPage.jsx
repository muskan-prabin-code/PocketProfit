import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

const Styles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,300;1,9..144,400&family=DM+Sans:wght@300;400;500;600&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    html,body{height:100%}
    .lp-root{min-height:100vh;display:flex;font-family:'DM Sans',sans-serif;background:#FDF8F2;color:#1C0A00}
    .lp-panel{
      width:48%;position:relative;overflow:hidden;
      background:linear-gradient(145deg,#78350F 0%,#1C0A00 40%,#0D1F0A 100%);
      display:flex;flex-direction:column;justify-content:flex-end;padding:52px 48px;
    }
    .lp-panel::before{
      content:'';position:absolute;inset:0;
      background:
        radial-gradient(ellipse 80% 60% at 30% 20%,rgba(217,119,6,.25) 0%,transparent 60%),
        radial-gradient(ellipse 60% 80% at 80% 80%,rgba(5,150,105,.12) 0%,transparent 60%);
    }
    .lp-orb{position:absolute;border-radius:50%;animation:lpFloat 8s ease-in-out infinite}
    @keyframes lpFloat{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-18px) scale(1.04)}}
    .lp-grid{
      position:absolute;inset:0;
      background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),
                       linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);
      background-size:48px 48px;
    }
    .lp-form-wrap{flex:1;display:flex;align-items:center;justify-content:center;padding:48px 40px;position:relative;overflow:hidden}
    .lp-form-wrap::before{
      content:'';position:absolute;top:-120px;right:-120px;width:380px;height:380px;border-radius:50%;
      background:radial-gradient(circle,rgba(217,119,6,.06) 0%,transparent 70%);pointer-events:none;
    }
    .lp-form-box{width:100%;max-width:400px;animation:lpUp .55s cubic-bezier(.22,.68,0,1.2) both}
    @keyframes lpUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
    .lp-input{
      width:100%;padding:14px 16px;border:1.5px solid #EFE0C8;border-radius:14px;
      font-size:14.5px;font-family:'DM Sans',sans-serif;background:#FFF;color:#1C0A00;outline:none;
      transition:border-color .2s,box-shadow .2s;
    }
    .lp-input::placeholder{color:#C4A882}
    .lp-input:focus{border-color:#D97706;box-shadow:0 0 0 4px rgba(217,119,6,.1)}
    .lp-btn{
      width:100%;padding:15px;border:none;border-radius:14px;
      background:linear-gradient(135deg,#92400E,#D97706 60%,#F59E0B);
      color:#fff;font-family:'DM Sans',sans-serif;font-weight:600;font-size:15px;
      cursor:pointer;letter-spacing:.3px;position:relative;overflow:hidden;
      transition:transform .15s,box-shadow .2s;box-shadow:0 6px 24px rgba(217,119,6,.35);
      display:flex;align-items:center;justify-content:center;gap:8px;
    }
    .lp-btn::after{content:'';position:absolute;inset:0;background:linear-gradient(135deg,rgba(255,255,255,.15),transparent);pointer-events:none}
    .lp-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 32px rgba(217,119,6,.45)}
    .lp-btn:active:not(:disabled){transform:translateY(1px)}
    .lp-btn:disabled{opacity:.7;cursor:not-allowed}
    .lp-check{width:18px;height:18px;border-radius:6px;border:2px solid #D97706;background:#fff;
      appearance:none;cursor:pointer;flex-shrink:0;transition:background .15s;position:relative}
    .lp-check:checked{background:#D97706}
    .lp-check:checked::after{content:'✓';position:absolute;top:50%;left:50%;
      transform:translate(-50%,-50%);color:#fff;font-size:11px;font-weight:700}
    .lp-spin{width:18px;height:18px;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;
      border-radius:50%;animation:lspn .65s linear infinite;display:inline-block}
    @keyframes lspn{to{transform:rotate(360deg)}}
    @media(max-width:768px){.lp-panel{display:none}.lp-form-wrap{padding:32px 24px}}
  `}</style>
)

function FloatCard({ style, delay, children }) {
  return (
    <div style={{
      position:'absolute',background:'rgba(255,255,255,.07)',backdropFilter:'blur(12px)',
      border:'1px solid rgba(255,255,255,.1)',borderRadius:16,padding:'12px 18px',
      animation:`lpFloat 7s ease-in-out ${delay} infinite`,zIndex:1,...style,
    }}>{children}</div>
  )
}

export default function LoginPage() {
  const { login }  = useAuth()
  const navigate    = useNavigate()
  const [form, setForm]       = useState({ email:'', password:'', remember_me:false })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  const handleChange = e => {
    const { name, value, type, checked } = e.target
    setForm(p => ({ ...p, [name]: type==='checkbox' ? checked : value }))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.email || !form.password) return toast.error('Please fill in all fields')
    setLoading(true)
    try {
      await login(form.email, form.password, form.remember_me)
      toast.success('Welcome back!')
      navigate('/onboarding')
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Login failed')
    } finally { setLoading(false) }
  }

  return (
    <div className="lp-root">
      <Styles />

      {/* Left panel */}
      <div className="lp-panel">
        <div className="lp-grid" />
        <div className="lp-orb" style={{width:220,height:220,top:'8%',right:'-60px',background:'radial-gradient(circle,rgba(217,119,6,.22),transparent 70%)',animationDelay:'0s'}}/>
        <div className="lp-orb" style={{width:140,height:140,top:'35%',left:'-40px',background:'radial-gradient(circle,rgba(5,150,105,.18),transparent 70%)',animationDelay:'3s'}}/>
        <div className="lp-orb" style={{width:100,height:100,top:'60%',right:'20%',background:'radial-gradient(circle,rgba(251,191,36,.15),transparent 70%)',animationDelay:'5s'}}/>

        <FloatCard delay="0s" style={{top:'18%',left:'18%'}}>
          <p style={{color:'rgba(255,255,255,.45)',fontSize:9,fontWeight:600,letterSpacing:1.2,textTransform:'uppercase',marginBottom:3}}>Today's Profit</p>
          <p style={{color:'#FCD34D',fontSize:22,fontWeight:700,fontFamily:"'Fraunces',serif"}}>NPR 4,280</p>
          <p style={{color:'rgba(110,231,183,.7)',fontSize:10,marginTop:2}}>&#9650; 12% from yesterday</p>
        </FloatCard>

        <FloatCard delay="2.5s" style={{top:'46%',right:'8%'}}>
          <p style={{color:'rgba(255,255,255,.45)',fontSize:9,fontWeight:600,letterSpacing:1.2,textTransform:'uppercase',marginBottom:3}}>Revenue</p>
          <p style={{color:'#6EE7B7',fontSize:20,fontWeight:700,fontFamily:"'Fraunces',serif"}}>+32% &#8593;</p>
        </FloatCard>

        <div style={{position:'relative',zIndex:1}}>
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:32}}>
            <div style={{width:44,height:44,borderRadius:13,background:'linear-gradient(135deg,#D97706,#F59E0B)',
              display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,boxShadow:'0 6px 20px rgba(217,119,6,.4)'}}>&#8369;</div>
            <span style={{color:'#fff',fontFamily:"'Fraunces',serif",fontSize:22,fontWeight:600}}>PocketProfit</span>
          </div>
          <h2 style={{fontFamily:"'Fraunces',serif",fontStyle:'italic',fontSize:38,fontWeight:300,lineHeight:1.2,color:'#fff',marginBottom:16}}>
            Track every rupee.<br/><span style={{color:'#FCD34D'}}>Grow every day.</span>
          </h2>
          <p style={{color:'rgba(255,255,255,.45)',fontSize:14,lineHeight:1.7,maxWidth:320}}>
            Your pocket-sized business intelligence. Sales, expenses, inventory and AI-powered insights.
          </p>
          <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:28}}>
            {['📊 Analytics','🤖 AI Insights','📦 Inventory','💸 Expenses'].map(f=>(
              <span key={f} style={{background:'rgba(255,255,255,.08)',border:'1px solid rgba(255,255,255,.12)',
                borderRadius:99,padding:'6px 14px',fontSize:11,fontWeight:500,color:'rgba(255,255,255,.7)'}}>
                {f}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="lp-form-wrap">
        <div className="lp-form-box">
          <div style={{marginBottom:32}}>
            <p style={{fontSize:12,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#D97706',marginBottom:8}}>Welcome back</p>
            <h1 style={{fontFamily:"'Fraunces',serif",fontSize:32,fontWeight:600,color:'#1C0A00',lineHeight:1.2,letterSpacing:-.5}}>
              Sign in to your<br/>account
            </h1>
          </div>

          <form onSubmit={handleSubmit} style={{display:'flex',flexDirection:'column',gap:16}}>
            <div>
              <label style={{display:'block',fontSize:12,fontWeight:600,color:'#78350F',letterSpacing:.3,textTransform:'uppercase',marginBottom:7}}>Email address</label>
              <input name="email" type="email" value={form.email} onChange={handleChange}
                placeholder="you@example.com" className="lp-input" autoComplete="email" />
            </div>
            <div>
              <label style={{display:'block',fontSize:12,fontWeight:600,color:'#78350F',letterSpacing:.3,textTransform:'uppercase',marginBottom:7}}>Password</label>
              <div style={{position:'relative'}}>
                <input name="password" type={showPass?'text':'password'} value={form.password}
                  onChange={handleChange} placeholder="••••••••" className="lp-input"
                  style={{paddingRight:52}} autoComplete="current-password" />
                <button type="button" onClick={()=>setShowPass(p=>!p)}
                  style={{position:'absolute',right:14,top:'50%',transform:'translateY(-50%)',
                    background:'none',border:'none',cursor:'pointer',color:'#B45309',fontSize:12,fontWeight:600,fontFamily:"'DM Sans',sans-serif"}}>
                  {showPass?'Hide':'Show'}
                </button>
              </div>
            </div>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>
                <input name="remember_me" type="checkbox" checked={form.remember_me}
                  onChange={handleChange} className="lp-check" />
                <span style={{fontSize:13,color:'#92400E'}}>Remember me</span>
              </label>
              <Link to="/forgot-password" style={{background:'none',border:'none',cursor:'pointer',fontSize:13,color:'#D97706',fontWeight:600,fontFamily:"'DM Sans',sans-serif",textDecoration:'none'}}>
                Forgot password?
              </Link>
            </div>
            <button type="submit" disabled={loading} className="lp-btn">
              {loading ? <><span className="lp-spin"/>Signing in...</> : <>Sign In <span style={{fontSize:17}}>&#8594;</span></>}
            </button>
          </form>

          <div style={{display:'flex',alignItems:'center',gap:12,margin:'22px 0'}}>
            <div style={{flex:1,height:1,background:'#EFE0C8'}}/>
            <span style={{fontSize:12,color:'#C4A882'}}>New to PocketProfit?</span>
            <div style={{flex:1,height:1,background:'#EFE0C8'}}/>
          </div>

          <Link to="/register" style={{textDecoration:'none'}}>
            <button style={{width:'100%',padding:'14px',borderRadius:14,border:'1.5px solid #EFE0C8',
              background:'transparent',color:'#78350F',fontFamily:"'DM Sans',sans-serif",fontWeight:600,
              fontSize:14,cursor:'pointer',transition:'all .2s'}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor='#D97706';e.currentTarget.style.background='#FFFBEB'}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor='#EFE0C8';e.currentTarget.style.background='transparent'}}>
              Create an account
            </button>
          </Link>
        </div>
      </div>
    </div>
  )
}
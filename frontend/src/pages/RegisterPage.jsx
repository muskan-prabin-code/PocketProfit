import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

const Styles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,300;1,9..144,400&family=DM+Sans:wght@300;400;500;600&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    .rp-root{min-height:100vh;display:flex;font-family:'DM Sans',sans-serif;background:#FDF8F2;color:#1C0A00}
    .rp-panel{
      width:42%;position:sticky;top:0;height:100vh;overflow:hidden;
      background:linear-gradient(160deg,#1C0A00 0%,#78350F 50%,#92400E 100%);
      display:flex;flex-direction:column;justify-content:center;padding:52px 44px;
    }
    .rp-panel::before{
      content:'';position:absolute;inset:0;
      background:radial-gradient(ellipse 70% 50% at 20% 30%,rgba(217,119,6,.2) 0%,transparent 60%),
                 radial-gradient(ellipse 50% 70% at 90% 70%,rgba(5,150,105,.1) 0%,transparent 60%);
    }
    .rp-grid{position:absolute;inset:0;
      background-image:linear-gradient(rgba(255,255,255,.03) 1px,transparent 1px),
                       linear-gradient(90deg,rgba(255,255,255,.03) 1px,transparent 1px);
      background-size:44px 44px;}
    .rp-float{animation:rpFloat 7s ease-in-out infinite}
    @keyframes rpFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
    .rp-step{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;
      justify-content:center;font-size:11px;font-weight:700;transition:all .3s}
    .rp-form-wrap{flex:1;overflow-y:auto;display:flex;align-items:flex-start;justify-content:center;padding:48px 40px}
    .rp-form-box{width:100%;max-width:420px;animation:rpUp .5s cubic-bezier(.22,.68,0,1.2) both}
    @keyframes rpUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
    .rp-input{width:100%;padding:13px 16px;border:1.5px solid #EFE0C8;border-radius:13px;
      font-size:14px;font-family:'DM Sans',sans-serif;background:#FFF;color:#1C0A00;outline:none;
      transition:border-color .2s,box-shadow .2s;}
    .rp-input::placeholder{color:#C4A882}
    .rp-input:focus{border-color:#D97706;box-shadow:0 0 0 4px rgba(217,119,6,.09)}
    .rp-label{display:block;font-size:11px;font-weight:600;color:#78350F;letter-spacing:.4px;text-transform:uppercase;margin-bottom:6px}
    .rp-role{width:100%;padding:16px 18px;border-radius:16px;border:1.5px solid #EFE0C8;background:#FFF;
      cursor:pointer;text-align:left;transition:all .22s;display:flex;align-items:center;gap:14px;}
    .rp-role:hover{border-color:#D97706;background:#FFFBEB}
    .rp-role.active{border-color:#D97706;background:linear-gradient(135deg,#FFFBEB,#FEF3C7);box-shadow:0 4px 20px rgba(217,119,6,.18)}
    .rp-btn{width:100%;padding:15px;border:none;border-radius:14px;
      background:linear-gradient(135deg,#92400E,#D97706 60%,#F59E0B);color:#fff;
      font-family:'DM Sans',sans-serif;font-weight:600;font-size:15px;cursor:pointer;
      position:relative;overflow:hidden;transition:transform .15s,box-shadow .2s;
      box-shadow:0 6px 24px rgba(217,119,6,.35);display:flex;align-items:center;justify-content:center;gap:8px;}
    .rp-btn::after{content:'';position:absolute;inset:0;background:linear-gradient(135deg,rgba(255,255,255,.15),transparent);pointer-events:none}
    .rp-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 32px rgba(217,119,6,.45)}
    .rp-btn:active:not(:disabled){transform:translateY(1px)}
    .rp-btn:disabled{opacity:.6;cursor:not-allowed}
    .rp-spin{width:18px;height:18px;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;
      border-radius:50%;animation:rspin .65s linear infinite;display:inline-block}
    @keyframes rspin{to{transform:rotate(360deg)}}
    @keyframes slideIn{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}
    @media(max-width:768px){.rp-panel{display:none}.rp-form-wrap{padding:28px 20px}}
  `}</style>
)

const ROLES = [
  {
    value:'street_vendor', icon:'🛒', title:'Street Vendor',
    desc:'Daily sales, inventory & basic reports',
    badge:'Simple', badgeColor:'#059669',
    features:['Daily sales log','Inventory alerts','Expense tracking','AI tips'],
  },
  {
    value:'solo_entrepreneur', icon:'💼', title:'Solo Entrepreneur',
    desc:'AI insights, forecasting & analytics',
    badge:'Advanced', badgeColor:'#7C3AED',
    features:['AI insights & chat','Trend prediction','PDF/CSV exports','Profit analysis'],
  },
]

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name:'', email:'', password:'', business_name:'', role:'' })
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [step, setStep] = useState(1)

  const pw = form.password
  const pwStrength = pw.length===0?0:pw.length<4?1:pw.length<6?2:pw.length<10?3:4
  const pwColors  = ['','#E11D48','#F59E0B','#D97706','#059669']
  const pwLabels  = ['','Too short','Weak','Good','Strong ✓']
  const pwWidths  = ['0%','25%','50%','75%','100%']

  const handleChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  const goNext = () => {
    if (!form.name.trim())        return toast.error('Enter your name')
    if (!form.email.trim())       return toast.error('Enter your email')
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    setStep(2)
  }

  const handleSubmit = async () => {
    if (!form.role) return toast.error('Please choose your role')
    setLoading(true)
    try {
      await register({ name:form.name.trim(), email:form.email.trim(), password:form.password, business_name:form.business_name.trim(), role:form.role })
      toast.success('Welcome to PocketProfit!')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Registration failed')
    } finally { setLoading(false) }
  }

  return (
    <div className="rp-root">
      <Styles />

      {/* Left panel */}
      <div className="rp-panel">
        <div className="rp-grid" />
        <div className="rp-float" style={{position:'absolute',top:'8%',right:'-30px',width:180,height:180,
          borderRadius:'50%',background:'radial-gradient(circle,rgba(217,119,6,.2),transparent 70%)',animationDelay:'0s'}}/>
        <div className="rp-float" style={{position:'absolute',bottom:'15%',left:'-20px',width:130,height:130,
          borderRadius:'50%',background:'radial-gradient(circle,rgba(5,150,105,.15),transparent 70%)',animationDelay:'3.5s'}}/>

        <div style={{position:'relative',zIndex:1}}>
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:40}}>
            <div style={{width:42,height:42,borderRadius:12,background:'linear-gradient(135deg,#D97706,#F59E0B)',
              display:'flex',alignItems:'center',justifyContent:'center',fontSize:21,boxShadow:'0 6px 20px rgba(217,119,6,.4)'}}>&#8369;</div>
            <span style={{color:'#fff',fontFamily:"'Fraunces',serif",fontSize:21,fontWeight:600}}>PocketProfit</span>
          </div>

          <h2 style={{fontFamily:"'Fraunces',serif",fontStyle:'italic',fontSize:34,fontWeight:300,lineHeight:1.25,color:'#fff',marginBottom:14}}>
            Your business.<br/><span style={{color:'#FCD34D'}}>Understood.</span>
          </h2>
          <p style={{color:'rgba(255,255,255,.45)',fontSize:13.5,lineHeight:1.75,marginBottom:36,maxWidth:280}}>
            Join vendors and entrepreneurs who trust PocketProfit to manage their money smartly.
          </p>

          {/* Testimonial */}
          <div style={{background:'rgba(255,255,255,.07)',backdropFilter:'blur(10px)',
            border:'1px solid rgba(255,255,255,.1)',borderRadius:16,padding:'18px 20px',marginBottom:24}}>
            <div style={{display:'flex',gap:3,marginBottom:7}}>
              {[...Array(5)].map((_,i)=><span key={i} style={{color:'#FCD34D',fontSize:12}}>★</span>)}
            </div>
            <p style={{color:'rgba(255,255,255,.65)',fontSize:12.5,lineHeight:1.65,
              fontStyle:'italic',fontFamily:"'Fraunces',serif"}}>
              "PocketProfit changed how I run my stall. I know exactly what I earn every day."
            </p>
            <p style={{color:'rgba(255,255,255,.32)',fontSize:11,marginTop:8,fontWeight:500}}>
              — Sunita K., Street Vendor, Kathmandu
            </p>
          </div>

          {/* Step indicator */}
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            {[{n:1,label:'Your Info'},{n:2,label:'Choose Role'}].map((s,i)=>(
              <div key={s.n} style={{display:'flex',alignItems:'center',gap:8}}>
                <div className="rp-step" style={{
                  background:step>=s.n?'#D97706':'rgba(255,255,255,.15)',
                  color:step>=s.n?'#fff':'rgba(255,255,255,.4)',
                  border:step===s.n?'2px solid #FCD34D':'2px solid transparent',
                }}>{step>s.n?'✓':s.n}</div>
                <span style={{fontSize:11,color:step>=s.n?'rgba(255,255,255,.65)':'rgba(255,255,255,.28)',fontWeight:step===s.n?600:400}}>
                  {s.label}
                </span>
                {i<1 && <div style={{width:22,height:1,background:'rgba(255,255,255,.15)',margin:'0 2px'}}/>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="rp-form-wrap">
        <div className="rp-form-box">

          {/* STEP 1 */}
          {step===1 && (
            <div style={{animation:'slideIn .4s ease both'}}>
              <div style={{marginBottom:26}}>
                <p style={{fontSize:11,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#D97706',marginBottom:7}}>Step 1 of 2</p>
                <h1 style={{fontFamily:"'Fraunces',serif",fontSize:30,fontWeight:600,letterSpacing:-.4,lineHeight:1.2,color:'#1C0A00'}}>
                  Create your<br/>account
                </h1>
              </div>

              <div style={{display:'flex',flexDirection:'column',gap:13}}>
                <div>
                  <label className="rp-label">Full Name *</label>
                  <input name="name" value={form.name} onChange={handleChange}
                    placeholder="Maya Sharma" className="rp-input" autoFocus />
                </div>
                <div>
                  <label className="rp-label">Email Address *</label>
                  <input name="email" type="email" value={form.email} onChange={handleChange}
                    placeholder="maya@example.com" className="rp-input" />
                </div>
                <div>
                  <label className="rp-label">Password *</label>
                  <div style={{position:'relative'}}>
                    <input name="password" type={showPass?'text':'password'}
                      value={form.password} onChange={handleChange}
                      placeholder="Min. 6 characters" className="rp-input" style={{paddingRight:52}} />
                    <button type="button" onClick={()=>setShowPass(p=>!p)}
                      style={{position:'absolute',right:14,top:'50%',transform:'translateY(-50%)',
                        background:'none',border:'none',cursor:'pointer',color:'#B45309',
                        fontSize:11,fontWeight:600,fontFamily:"'DM Sans',sans-serif"}}>
                      {showPass?'Hide':'Show'}
                    </button>
                  </div>
                  {pw.length>0 && (
                    <div style={{marginTop:7}}>
                      <div style={{height:3,borderRadius:99,background:'#EFE0C8',overflow:'hidden'}}>
                        <div style={{height:'100%',borderRadius:99,transition:'width .3s,background .3s',
                          width:pwWidths[pwStrength],background:pwColors[pwStrength]}}/>
                      </div>
                      <p style={{fontSize:10,marginTop:3,color:pwColors[pwStrength],fontWeight:600}}>{pwLabels[pwStrength]}</p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="rp-label">
                    Business Name <span style={{color:'#C4A882',textTransform:'none',fontWeight:400,fontSize:10}}>optional</span>
                  </label>
                  <input name="business_name" value={form.business_name} onChange={handleChange}
                    placeholder="e.g. Maya's Grocery Stall" className="rp-input" />
                </div>
                <button type="button" onClick={goNext} className="rp-btn" style={{marginTop:4}}>
                  Continue <span style={{fontSize:16}}>&#8594;</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step===2 && (
            <div style={{animation:'slideIn .4s ease both'}}>
              <button type="button" onClick={()=>setStep(1)}
                style={{background:'none',border:'none',cursor:'pointer',display:'flex',
                  alignItems:'center',gap:5,color:'#B45309',fontSize:12,fontWeight:600,
                  fontFamily:"'DM Sans',sans-serif",marginBottom:16,padding:0}}>
                &#8592; Back
              </button>
              <div style={{marginBottom:22}}>
                <p style={{fontSize:11,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:'#D97706',marginBottom:7}}>Step 2 of 2</p>
                <h1 style={{fontFamily:"'Fraunces',serif",fontSize:30,fontWeight:600,letterSpacing:-.4,lineHeight:1.2,color:'#1C0A00'}}>
                  I am a...
                </h1>
                <p style={{color:'#92400E',fontSize:13,marginTop:5}}>Choose how you use PocketProfit</p>
              </div>

              <div style={{display:'flex',flexDirection:'column',gap:12,marginBottom:22}}>
                {ROLES.map(r=>(
                  <button key={r.value} type="button"
                    onClick={()=>setForm(p=>({...p,role:r.value}))}
                    className={`rp-role${form.role===r.value?' active':''}`}>
                    <div style={{width:46,height:46,borderRadius:13,flexShrink:0,
                      background:form.role===r.value?'linear-gradient(135deg,#D97706,#F59E0B)':'#FDF3E3',
                      display:'flex',alignItems:'center',justifyContent:'center',
                      fontSize:22,transition:'all .22s'}}>
                      {r.icon}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                        <p style={{fontSize:14,fontWeight:600,color:form.role===r.value?'#78350F':'#1C0A00'}}>{r.title}</p>
                        <span style={{fontSize:9,fontWeight:700,padding:'2px 7px',borderRadius:99,
                          background:r.badgeColor+'18',color:r.badgeColor}}>{r.badge}</span>
                      </div>
                      <p style={{fontSize:12,color:'#92400E',lineHeight:1.4}}>{r.desc}</p>
                      {form.role===r.value && (
                        <div style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:8}}>
                          {r.features.map(f=>(
                            <span key={f} style={{fontSize:10,background:'rgba(217,119,6,.1)',
                              color:'#92400E',borderRadius:99,padding:'3px 9px',fontWeight:500}}>
                              &#10003; {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{width:22,height:22,borderRadius:'50%',flexShrink:0,
                      background:form.role===r.value?'#D97706':'transparent',
                      border:form.role===r.value?'none':'2px solid #EFE0C8',
                      display:'flex',alignItems:'center',justifyContent:'center',
                      color:'#fff',fontSize:12,transition:'all .2s'}}>
                      {form.role===r.value?'✓':''}
                    </div>
                  </button>
                ))}
              </div>

              <button type="button" onClick={handleSubmit} disabled={loading||!form.role} className="rp-btn">
                {loading ? <><span className="rp-spin"/>Creating account...</> : <>Create Account &#127881;</>}
              </button>
              {!form.role && <p style={{textAlign:'center',fontSize:11,color:'#C4A882',marginTop:8}}>Select a role to continue</p>}
            </div>
          )}

          <p style={{textAlign:'center',marginTop:24,fontSize:13,color:'#92400E'}}>
            Already have an account?{' '}
            <Link to="/login" style={{color:'#D97706',fontWeight:600,textDecoration:'none'}}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
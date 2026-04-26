import { useState, useEffect, useCallback } from 'react'
import SoloLayout, { SC, fmt, fmtN, SoloLoader, SoloCard } from './SoloLayout'
import api from '../services/api'
import toast from 'react-hot-toast'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, Cell,
} from 'recharts'

// ─── Constants ───────────────────────────────────────────────────────────────
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const fl     = v => parseFloat(v)||0
const today  = () => new Date().toISOString().split('T')[0]
const thisMonth = () => today().slice(0,7)

const PERIOD_OPTS = [
  {k:'day',   l:'Today'},
  {k:'week',  l:'This Week'},
  {k:'month', l:'This Month'},
  {k:'year',  l:'This Year'},
]

const PROD_COLORS = [SC.teal,'#059669','#0284C7','#7C3AED','#D97706','#DC2626','#EA580C','#0891B2']

// ─── Chart tooltip ────────────────────────────────────────────────────────────
const ChartTip = ({ active, payload, label }) => {
  if (!active||!payload?.length) return null
  return (
    <div style={{ background:'#fff',border:`1px solid ${SC.tealLight}`,borderRadius:10,
      padding:'10px 14px',boxShadow:'0 8px 24px rgba(13,148,136,.15)' }}>
      {label&&<p style={{ margin:'0 0 5px',fontSize:11,fontWeight:700,color:SC.tealDeep,
        textTransform:'uppercase' }}>{label}</p>}
      {payload.map(p=>(
        <p key={p.name} style={{ margin:'2px 0',fontSize:12,fontWeight:600,color:p.color||SC.teal }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  )
}

// ─── Entry ────────────────────────────────────────────────────────────────────
export default function SoloReportsPage() {
  return <SoloLayout title="Reports"><ReportsContent /></SoloLayout>
}

function ReportsContent() {
  const [sales,    setSales]    = useState([])
  const [expenses, setExpenses] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [tab,      setTab]      = useState('overview')
  const [period,   setPeriod]   = useState('month')
  const [exporting,setExporting]= useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [sRes,eRes] = await Promise.all([api.get('/api/sales'),api.get('/api/expenses')])
      setSales(sRes.data.sales   ||[])
      setExpenses(eRes.data.expenses||[])
    } catch { toast.error('Failed to load data') }
    finally { setLoading(false) }
  },[])
  useEffect(()=>{load()},[load])

  // ── Period filter ─────────────────────────────────────────────────────────
  const getStart = p => {
    const now=new Date()
    if(p==='day')   return today()
    if(p==='week')  { const d=new Date(now);d.setDate(d.getDate()-6); return d.toISOString().split('T')[0] }
    if(p==='month') { const d=new Date(now);d.setDate(1); return d.toISOString().split('T')[0] }
    if(p==='year')  { const d=new Date(now);d.setMonth(0);d.setDate(1); return d.toISOString().split('T')[0] }
    return null
  }
  const start = getStart(period)
  const filtS  = sales.filter(s=> !start||s.transaction_date>=start)
  const filtE  = expenses.filter(e=> !start||e.expense_date>=start)

  // ── Core metrics ─────────────────────────────────────────────────────────
  const totalRevenue  = filtS.reduce((a,s)=>a+fl(s.total_revenue),0)
  const totalCOGS     = filtS.reduce((a,s)=>a+fl(s.total_revenue)-fl(s.profit),0)
  const grossProfit   = totalRevenue - totalCOGS
  const totalOpEx     = filtE.reduce((a,e)=>a+fl(e.amount),0)
  const netProfit     = grossProfit - totalOpEx
  const grossMargin   = totalRevenue>0?(grossProfit/totalRevenue*100).toFixed(1):0
  const netMargin     = totalRevenue>0?(netProfit/totalRevenue*100).toFixed(1):0
  const avgOrderValue = filtS.length>0?totalRevenue/filtS.length:0

  // ── 6-month trend data ────────────────────────────────────────────────────
  const trendData = (()=>{
    const now=new Date(),map={}
    for(let i=5;i>=0;i--){
      const d=new Date(now.getFullYear(),now.getMonth()-i,1)
      const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
      map[k]={month:MONTHS[d.getMonth()],revenue:0,profit:0,expenses:0,transactions:0}
    }
    sales.forEach(s=>{
      const k=s.transaction_date.slice(0,7)
      if(map[k]){map[k].revenue+=fl(s.total_revenue);map[k].profit+=fl(s.profit);map[k].transactions++}
    })
    expenses.forEach(e=>{
      const k=e.expense_date.slice(0,7)
      if(map[k])map[k].expenses+=fl(e.amount)
    })
    return Object.values(map)
  })()

  // ── Revenue forecast (linear regression on last 6 months) ─────────────────
  const forecastData = (()=>{
    const hist=trendData.filter(d=>d.revenue>0)
    if(hist.length<2) return []
    const n=hist.length
    const xBar=(n-1)/2
    const yBar=hist.reduce((a,d)=>a+d.revenue,0)/n
    let num=0,den=0
    hist.forEach((d,i)=>{num+=(i-xBar)*(d.revenue-yBar);den+=(i-xBar)**2})
    const slope=den>0?num/den:0
    const intercept=yBar-slope*xBar

    const now=new Date()
    const result=[...trendData.map(d=>({...d,forecast:null}))]
    for(let i=1;i<=3;i++){
      const d=new Date(now.getFullYear(),now.getMonth()+i,1)
      const projRev=Math.max(intercept+slope*(n-1+i),0)
      const avgMarginPct=hist.length?hist.reduce((a,d)=>a+(d.revenue>0?d.profit/d.revenue:0),0)/hist.length:0
      result.push({
        month:MONTHS[d.getMonth()]+' (est)',
        revenue:null,profit:null,expenses:null,transactions:0,
        forecast:Math.round(projRev),
        forecastProfit:Math.round(projRev*avgMarginPct),
      })
    }
    return result
  })()

  // ── Expense trend data ────────────────────────────────────────────────────
  const expTrend = trendData.map(d=>{
    const catMap={}
    expenses
      .filter(e=>e.expense_date.startsWith(trendData.find(t=>t.month===d.month||d.month.includes(t.month?.slice(0,3)))?.month?
        expenses.find(ee=>ee.expense_date.slice(0,7)===d.month)?.expense_date?.slice(0,7)||'':d.month.slice(0,3)||''))
    return d
  })
  // simpler: just use trendData (already has expenses)
  const expTrendClean = trendData

  // ── Top products ─────────────────────────────────────────────────────────
  const topProducts = (()=>{
    const map={}
    filtS.forEach(s=>{
      if(!map[s.product_name]) map[s.product_name]={name:s.product_name,revenue:0,profit:0,count:0}
      map[s.product_name].revenue+=fl(s.total_revenue)
      map[s.product_name].profit+=fl(s.profit)
      map[s.product_name].count++
    })
    return Object.values(map).sort((a,b)=>b.revenue-a.revenue).slice(0,8)
  })()

  // ── MoM comparison ────────────────────────────────────────────────────────
  const last2=trendData.slice(-2)
  const momRev=last2.length===2&&last2[0].revenue>0
    ?((last2[1].revenue-last2[0].revenue)/last2[0].revenue*100).toFixed(1):null
  const momExp=last2.length===2&&last2[0].expenses>0
    ?((last2[1].expenses-last2[0].expenses)/last2[0].expenses*100).toFixed(1):null

  // ── Export handlers ───────────────────────────────────────────────────────
  const exportCSV = async () => {
    setExporting('csv')
    try {
      const res=await api.get('/api/reports/export/csv',{params:{period},responseType:'blob'})
      const url=URL.createObjectURL(new Blob([res.data]))
      const a=document.createElement('a')
      a.href=url; a.download=`pocketprofit_report_${period}_${today()}.csv`; a.click()
      URL.revokeObjectURL(url)
      toast.success('CSV downloaded!')
    } catch {
      // Fallback: build CSV client-side
      const rows=[['Date','Product','Qty','Revenue','Profit','Margin%']]
      filtS.forEach(s=>rows.push([s.transaction_date,s.product_name,s.quantity,
        s.total_revenue,s.profit,(fl(s.profit_margin)||0).toFixed(1)]))
      rows.push([])
      rows.push(['Date','Category','Description','Amount'])
      filtE.forEach(e=>rows.push([e.expense_date,e.category,e.description,e.amount]))
      const csv=rows.map(r=>r.join(',')).join('\n')
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
      const a=document.createElement('a'); a.href=url
      a.download=`pocketprofit_${period}_${today()}.csv`; a.click()
      URL.revokeObjectURL(url)
      toast.success('CSV downloaded!')
    }
    finally { setExporting('') }
  }

  const exportPDF = async () => {
    setExporting('pdf')
    try {
      const res=await api.get('/api/reports/export/pdf',{params:{period},responseType:'blob'})
      const url=URL.createObjectURL(new Blob([res.data],{type:'application/pdf'}))
      const a=document.createElement('a')
      a.href=url; a.download=`pocketprofit_report_${period}_${today()}.pdf`; a.click()
      URL.revokeObjectURL(url)
      toast.success('PDF downloaded!')
    } catch { toast.error('PDF export failed — check your backend /api/reports/export/pdf') }
    finally { setExporting('') }
  }

  // ─────────────────────────────────────────────────────────────────────────
  const TABS=[
    {key:'overview',   label:'📊 Overview'},
    {key:'pl',         label:'📑 P&L'},
    {key:'forecast',   label:'🔮 Forecast'},
    {key:'exptrend',   label:'💸 Exp Trends'},
    {key:'products',   label:'🏆 Top Products'},
    {key:'export',     label:'📥 Export'},
  ]
  const tabBtn=key=>({
    padding:'8px 16px',border:'none',borderRadius:'8px 8px 0 0',
    fontSize:12,fontWeight:700,cursor:'pointer',fontFamily:"'DM Sans',sans-serif",whiteSpace:'nowrap',
    background:tab===key?SC.tealDeep:'transparent',
    color:tab===key?'#fff':SC.textSoft,
    borderBottom:tab===key?`2px solid ${SC.tealDeep}`:'2px solid transparent',
    transition:'all .15s',
  })

  return (
    <>
      <style>{`
        @keyframes soloSpin{to{transform:rotate(360deg)}}
        .sr-tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
        .sr-tabs::-webkit-scrollbar{display:none}
        .sr-tab-sel{display:none}
        @media(max-width:680px){.sr-tabs{display:none}.sr-tab-sel{display:block}}
        .sr-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:22px}
        @media(max-width:1000px){.sr-kpi{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:480px){.sr-kpi{gap:10px}}
        .sr-chart2{display:grid;grid-template-columns:1fr 1fr;gap:18px}
        @media(max-width:900px){.sr-chart2{grid-template-columns:1fr}}
        .sr-period{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:20px}
      `}</style>

      {/* ── Header ── */}
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',
        flexWrap:'wrap',gap:12,marginBottom:16 }}>
        <div>
          <p style={{ margin:0,fontSize:11,fontWeight:700,color:SC.teal,
            textTransform:'uppercase',letterSpacing:1.5 }}>Analytics & Reports</p>
          <h1 style={{ margin:'2px 0 0',fontSize:26,fontWeight:800,color:SC.tealDeep,
            fontFamily:"'DM Serif Display',serif",letterSpacing:'-.5px' }}>Reports</h1>
        </div>
        <button onClick={exportCSV} disabled={!!exporting}
          style={{ padding:'10px 18px',background:exporting?SC.border:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
            color:exporting?SC.textSoft:'#fff',border:'none',borderRadius:11,fontWeight:700,fontSize:13,
            cursor:exporting?'not-allowed':'pointer',display:'flex',alignItems:'center',gap:7,
            fontFamily:"'DM Sans',sans-serif",flexShrink:0 }}>
          {exporting==='csv'?<Spin/>:'📥'} Quick CSV Export
        </button>
      </div>

      {/* Period filter */}
      <div className="sr-period">
        {PERIOD_OPTS.map(f=>(
          <button key={f.k} onClick={()=>setPeriod(f.k)}
            style={{ padding:'7px 16px',border:`1.5px solid ${period===f.k?SC.teal:SC.border}`,
              borderRadius:9,fontSize:12,fontWeight:700,cursor:'pointer',
              background:period===f.k?SC.tealLight:SC.white,
              color:period===f.k?SC.tealDeep:SC.textSoft,
              fontFamily:"'DM Sans',sans-serif",transition:'all .15s' }}>
            {f.l}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ borderBottom:`1px solid ${SC.border}`,marginBottom:22 }}>
        <div className="sr-tabs">
          {TABS.map(t=><button key={t.key} onClick={()=>setTab(t.key)} style={tabBtn(t.key)}>{t.label}</button>)}
        </div>
        <div className="sr-tab-sel" style={{ paddingBottom:8 }}>
          <select value={tab} onChange={e=>setTab(e.target.value)}
            style={{ width:'100%',padding:'9px 12px',border:`1.5px solid ${SC.teal}`,
              borderRadius:10,fontSize:13,fontWeight:700,color:SC.tealDeep,
              background:SC.tealPale,outline:'none',fontFamily:"'DM Sans',sans-serif" }}>
            {TABS.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {loading?<SoloLoader/>:(
        <>
          {/* KPI strip — shown on all tabs */}
          <div className="sr-kpi">
            {[
              {l:'Revenue',    v:fmt(totalRevenue),     icon:'💰', c:SC.teal,    bg:SC.tealLight},
              {l:'Net Profit', v:fmt(netProfit),         icon:'📈', c:netProfit>=0?SC.emerald:'#DC2626', bg:netProfit>=0?SC.emeraldL:'#FEE2E2'},
              {l:'Transactions',v:fmtN(filtS.length),   icon:'🧾', c:SC.sky,     bg:SC.skyL    },
              {l:'Net Margin', v:`${netMargin}%`,        icon:'%',  c:SC.amber,   bg:SC.amberL  },
            ].map(s=>(
              <SoloCard key={s.l} style={{ padding:'14px 16px' }}>
                <div style={{ width:34,height:34,borderRadius:9,background:s.bg,
                  display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,marginBottom:8 }}>
                  {s.icon}
                </div>
                <p style={{ margin:0,fontSize:19,fontWeight:800,color:SC.text,letterSpacing:'-.5px' }}>{s.v}</p>
                <p style={{ margin:'2px 0 0',fontSize:11,color:SC.textSoft,fontWeight:600 }}>{s.l}</p>
              </SoloCard>
            ))}
          </div>

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: OVERVIEW                                                  */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {tab==='overview'&&(
            <div style={{ display:'flex',flexDirection:'column',gap:20 }}>
              {/* MoM banner */}
              {momRev!==null&&(
                <div style={{ background:parseFloat(momRev)>=0
                    ?`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`
                    :'linear-gradient(135deg,#7F1D1D,#991B1B)',
                  borderRadius:16,padding:'16px 22px',display:'flex',alignItems:'center',gap:16,flexWrap:'wrap' }}>
                  <span style={{ fontSize:32 }}>{parseFloat(momRev)>=0?'📈':'📉'}</span>
                  <div>
                    <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700 }}>
                      Month-over-month revenue
                    </p>
                    <p style={{ margin:'2px 0 0',fontSize:26,fontWeight:800,color:'#fff' }}>
                      {parseFloat(momRev)>=0?'+':''}{momRev}%
                    </p>
                    <p style={{ margin:'3px 0 0',fontSize:11,color:'rgba(255,255,255,.6)' }}>
                      vs {trendData[trendData.length-2]?.month}
                    </p>
                  </div>
                  {momExp!==null&&(
                    <div style={{ marginLeft:'auto' }}>
                      <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700 }}>
                        Expenses MoM
                      </p>
                      <p style={{ margin:'2px 0 0',fontSize:20,fontWeight:800,
                        color:parseFloat(momExp)>0?'#FCA5A5':SC.tealLight }}>
                        {parseFloat(momExp)>0?'+':''}{momExp}%
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Charts */}
              <div className="sr-chart2">
                <SoloCard style={{ padding:'20px 18px' }}>
                  <h3 style={{ margin:'0 0 3px',fontSize:14,fontWeight:700,color:SC.tealDeep }}>
                    6-Month Revenue vs Profit
                  </h3>
                  <p style={{ margin:'0 0 16px',fontSize:11,color:SC.textSoft }}>Monthly comparison</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={trendData} barGap={3} barSize={16}>
                      <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false}/>
                      <XAxis dataKey="month" tick={{fontSize:11,fill:SC.textSoft,fontFamily:"'DM Sans',sans-serif"}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fontSize:10,fill:SC.textSoft}} axisLine={false} tickLine={false}
                        tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} width={36}/>
                      <Tooltip content={<ChartTip/>}/>
                      <Legend wrapperStyle={{fontSize:11,fontFamily:"'DM Sans',sans-serif"}}/>
                      <Bar dataKey="revenue" name="Revenue" fill={SC.teal}    radius={[4,4,0,0]}/>
                      <Bar dataKey="profit"  name="Profit"  fill={SC.emerald} radius={[4,4,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>
                </SoloCard>

                <SoloCard style={{ padding:'20px 18px' }}>
                  <h3 style={{ margin:'0 0 3px',fontSize:14,fontWeight:700,color:SC.tealDeep }}>
                    Revenue vs Expenses
                  </h3>
                  <p style={{ margin:'0 0 16px',fontSize:11,color:SC.textSoft }}>Cash flow overview</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false}/>
                      <XAxis dataKey="month" tick={{fontSize:11,fill:SC.textSoft}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fontSize:10,fill:SC.textSoft}} axisLine={false} tickLine={false}
                        tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} width={36}/>
                      <Tooltip content={<ChartTip/>}/>
                      <Legend wrapperStyle={{fontSize:11}}/>
                      <Line type="monotone" dataKey="revenue"  name="Revenue"  stroke={SC.teal}  strokeWidth={2.5} dot={{r:3}} activeDot={{r:5}}/>
                      <Line type="monotone" dataKey="expenses" name="Expenses" stroke="#E11D48"  strokeWidth={2.5} dot={{r:3}} activeDot={{r:5}} strokeDasharray="4 2"/>
                    </LineChart>
                  </ResponsiveContainer>
                </SoloCard>
              </div>

              {/* Summary table */}
              <SoloCard style={{ overflow:'hidden',padding:0 }}>
                <div style={{ padding:'14px 18px',borderBottom:`1px solid ${SC.border}` }}>
                  <h3 style={{ margin:0,fontSize:14,fontWeight:700,color:SC.tealDeep }}>Monthly Summary Table</h3>
                </div>
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%',borderCollapse:'collapse',fontSize:13,minWidth:500 }}>
                    <thead>
                      <tr style={{ background:SC.tealPale }}>
                        {['Month','Revenue','Expenses','Gross Profit','Transactions'].map(h=>(
                          <th key={h} style={{ padding:'10px 16px',textAlign:'left',fontSize:10,
                            fontWeight:800,color:SC.tealDark,textTransform:'uppercase',letterSpacing:.6 }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[...trendData].reverse().map((row,i)=>(
                        <tr key={row.month} style={{ borderBottom:`1px solid ${SC.border}`,
                          background:i%2===0?SC.white:'#FAFFFE' }}>
                          <td style={{ padding:'11px 16px',fontWeight:700,color:SC.text }}>{row.month}</td>
                          <td style={{ padding:'11px 16px',fontWeight:600,color:SC.teal }}>{fmt(row.revenue)}</td>
                          <td style={{ padding:'11px 16px',color:'#E11D48' }}>{fmt(row.expenses)}</td>
                          <td style={{ padding:'11px 16px',fontWeight:700,
                            color:(row.profit)>=0?SC.emerald:'#DC2626' }}>{fmt(row.profit)}</td>
                          <td style={{ padding:'11px 16px',color:SC.textMid }}>{fmtN(row.transactions)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SoloCard>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: P&L STATEMENT                                            */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {tab==='pl'&&(
            <div style={{ display:'flex',flexDirection:'column',gap:18 }}>
              {/* Header */}
              <SoloCard style={{ padding:'24px' }}>
                <div style={{ textAlign:'center',marginBottom:24,paddingBottom:18,
                  borderBottom:`1px solid ${SC.border}` }}>
                  <p style={{ margin:0,fontSize:11,fontWeight:700,color:SC.textSoft,
                    textTransform:'uppercase',letterSpacing:1.5 }}>Profit & Loss Statement</p>
                  <p style={{ margin:'4px 0 2px',fontSize:20,fontWeight:800,color:SC.tealDeep,
                    fontFamily:"'DM Serif Display',serif" }}>PocketProfit</p>
                  <p style={{ margin:0,fontSize:12,color:SC.textSoft }}>
                    Period: {PERIOD_OPTS.find(p=>p.k===period)?.l} · Generated {today()}
                  </p>
                </div>

                {/* Revenue section */}
                <PLSection title="REVENUE" color={SC.teal}>
                  <PLRow label="Gross Sales Revenue" value={totalRevenue} bold />
                  <PLRow label="Number of Transactions" value={`${fmtN(filtS.length)} sales`} isText />
                  <PLRow label="Average Order Value"    value={avgOrderValue} />
                </PLSection>

                {/* COGS */}
                <PLSection title="COST OF GOODS SOLD (COGS)" color="#DC2626">
                  <PLRow label="Total Cost of Stock Sold" value={totalCOGS} negative />
                  <PLSeparator />
                  <PLRow label="GROSS PROFIT" value={grossProfit} bold
                    color={grossProfit>=0?SC.emerald:'#DC2626'} />
                  <PLRow label="Gross Margin" value={`${grossMargin}%`} isText
                    color={parseFloat(grossMargin)>30?SC.emerald:SC.amber} />
                </PLSection>

                {/* Operating expenses */}
                <PLSection title="OPERATING EXPENSES" color="#7C3AED">
                  {(()=>{
                    const catMap={}
                    filtE.forEach(e=>{catMap[e.category]=(catMap[e.category]||0)+fl(e.amount)})
                    return Object.entries(catMap).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
                      <PLRow key={cat} label={`  ${cat.charAt(0).toUpperCase()+cat.slice(1)}`} value={amt} negative />
                    ))
                  })()}
                  <PLSeparator />
                  <PLRow label="TOTAL OPERATING EXPENSES" value={totalOpEx} negative bold />
                </PLSection>

                {/* Net */}
                <div style={{ borderTop:`2px solid ${SC.tealDeep}`,paddingTop:16,marginTop:8 }}>
                  <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',
                    padding:'14px 0',borderBottom:`1px solid ${SC.border}` }}>
                    <p style={{ margin:0,fontSize:16,fontWeight:800,color:SC.tealDeep,
                      fontFamily:"'DM Serif Display',serif" }}>NET PROFIT / (LOSS)</p>
                    <p style={{ margin:0,fontSize:20,fontWeight:800,
                      color:netProfit>=0?SC.emerald:'#DC2626' }}>{fmt(netProfit)}</p>
                  </div>
                  <div style={{ display:'flex',gap:24,marginTop:14,flexWrap:'wrap' }}>
                    {[
                      ['Gross Margin', `${grossMargin}%`, SC.teal],
                      ['Net Margin',   `${netMargin}%`,   netProfit>=0?SC.emerald:'#DC2626'],
                      ['Op. Expense Ratio', totalRevenue>0?`${(totalOpEx/totalRevenue*100).toFixed(1)}%`:'—', '#7C3AED'],
                    ].map(([l,v,c])=>(
                      <div key={l}>
                        <p style={{ margin:0,fontSize:10,fontWeight:700,color:SC.textSoft,
                          textTransform:'uppercase',letterSpacing:.5 }}>{l}</p>
                        <p style={{ margin:'2px 0 0',fontSize:16,fontWeight:800,color:c }}>{v}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </SoloCard>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: REVENUE FORECAST                                         */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {tab==='forecast'&&(
            <div style={{ display:'flex',flexDirection:'column',gap:20 }}>
              <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
                borderRadius:16,padding:'18px 24px' }}>
                <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700,
                  textTransform:'uppercase',letterSpacing:.8 }}>6-Month Revenue Forecast</p>
                <p style={{ margin:'4px 0 6px',fontSize:22,fontWeight:800,color:'#fff' }}>
                  Predictive Analytics
                </p>
                <p style={{ margin:0,fontSize:12,color:'rgba(255,255,255,.6)' }}>
                  Based on linear trend of your last 6 months of sales data.
                  Dashed bars = projected estimates.
                </p>
              </div>

              {forecastData.length<4?(
                <SoloCard style={{ padding:'48px 20px',textAlign:'center' }}>
                  <p style={{ fontSize:40,margin:'0 0 10px' }}>🔮</p>
                  <p style={{ margin:0,fontSize:15,fontWeight:700,color:SC.text }}>Not enough data yet</p>
                  <p style={{ margin:'6px 0 0',fontSize:13,color:SC.textSoft }}>
                    Record sales for at least 2 months to generate a forecast
                  </p>
                </SoloCard>
              ):(
                <>
                  <SoloCard style={{ padding:'20px 18px' }}>
                    <h3 style={{ margin:'0 0 3px',fontSize:14,fontWeight:700,color:SC.tealDeep }}>
                      Revenue Forecast — 3 Month Projection
                    </h3>
                    <p style={{ margin:'0 0 16px',fontSize:11,color:SC.textSoft }}>
                      Actual (solid) vs Forecast (shaded)
                    </p>
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={forecastData} barGap={3} barSize={20}>
                        <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false}/>
                        <XAxis dataKey="month" tick={{fontSize:10,fill:SC.textSoft,fontFamily:"'DM Sans',sans-serif"}} axisLine={false} tickLine={false}/>
                        <YAxis tick={{fontSize:10,fill:SC.textSoft}} axisLine={false} tickLine={false}
                          tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} width={36}/>
                        <Tooltip content={<ChartTip/>}/>
                        <Legend wrapperStyle={{fontSize:11}}/>
                        <Bar dataKey="revenue"  name="Actual Revenue"     fill={SC.teal}    radius={[4,4,0,0]}/>
                        <Bar dataKey="forecast" name="Forecasted Revenue" fill={SC.tealLight} radius={[4,4,0,0]} stroke={SC.teal} strokeWidth={1} strokeDasharray="3 3"/>
                      </BarChart>
                    </ResponsiveContainer>
                  </SoloCard>

                  {/* Forecast table */}
                  <SoloCard style={{ overflow:'hidden',padding:0 }}>
                    <div style={{ padding:'14px 18px',borderBottom:`1px solid ${SC.border}` }}>
                      <h3 style={{ margin:0,fontSize:14,fontWeight:700,color:SC.tealDeep }}>Forecast Details</h3>
                    </div>
                    {forecastData.filter(d=>d.forecast!==null).map((d,i)=>(
                      <div key={i} style={{ display:'flex',justifyContent:'space-between',
                        alignItems:'center',padding:'14px 18px',
                        borderBottom:i<2?`1px solid ${SC.border}`:'none',
                        background:SC.tealPale }}>
                        <div>
                          <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text }}>{d.month}</p>
                          <p style={{ margin:'2px 0 0',fontSize:11,color:SC.textSoft }}>Projected estimate</p>
                        </div>
                        <div style={{ textAlign:'right' }}>
                          <p style={{ margin:0,fontSize:16,fontWeight:800,color:SC.tealDeep }}>{fmt(d.forecast)}</p>
                          <p style={{ margin:'2px 0 0',fontSize:11,color:SC.emerald }}>
                            ~profit: {fmt(d.forecastProfit)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </SoloCard>

                  <div style={{ background:'#FEF3C7',border:'1px solid #FDE68A',borderRadius:14,
                    padding:'14px 18px',display:'flex',gap:12 }}>
                    <span style={{ fontSize:22,flexShrink:0 }}>⚠️</span>
                    <p style={{ margin:0,fontSize:12,color:'#92400E',lineHeight:1.6 }}>
                      <strong>Disclaimer:</strong> Forecasts are based on a linear trend from 6 months of data.
                      Seasonal fluctuations, market changes, or business events may cause actual results to differ.
                      Use as a planning guide only.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: EXPENSE TRENDS                                           */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {tab==='exptrend'&&(
            <div style={{ display:'flex',flexDirection:'column',gap:20 }}>
              {/* MoM expense change */}
              {momExp!==null&&(
                <div style={{ background:parseFloat(momExp)>0
                    ?'linear-gradient(135deg,#7F1D1D,#991B1B)'
                    :`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
                  borderRadius:16,padding:'16px 22px',display:'flex',alignItems:'center',gap:16,flexWrap:'wrap' }}>
                  <span style={{ fontSize:32 }}>{parseFloat(momExp)>0?'📈':'📉'}</span>
                  <div>
                    <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700 }}>
                      Expense month-over-month
                    </p>
                    <p style={{ margin:'2px 0 0',fontSize:26,fontWeight:800,color:'#fff' }}>
                      {parseFloat(momExp)>0?'+':''}{momExp}%
                    </p>
                    <p style={{ margin:'3px 0 0',fontSize:11,color:'rgba(255,255,255,.6)' }}>
                      {parseFloat(momExp)>0?'Expenses increased — review costs':'Expenses decreased — good control!'}
                    </p>
                  </div>
                </div>
              )}

              <SoloCard style={{ padding:'20px 18px' }}>
                <h3 style={{ margin:'0 0 3px',fontSize:14,fontWeight:700,color:SC.tealDeep }}>
                  6-Month Expense Trend
                </h3>
                <p style={{ margin:'0 0 16px',fontSize:11,color:SC.textSoft }}>
                  Monthly expenses vs revenue — track cost control
                </p>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={expTrendClean}>
                    <CartesianGrid strokeDasharray="3 3" stroke={SC.border} vertical={false}/>
                    <XAxis dataKey="month" tick={{fontSize:11,fill:SC.textSoft}} axisLine={false} tickLine={false}/>
                    <YAxis tick={{fontSize:10,fill:SC.textSoft}} axisLine={false} tickLine={false}
                      tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v} width={36}/>
                    <Tooltip content={<ChartTip/>}/>
                    <Legend wrapperStyle={{fontSize:11}}/>
                    <Line type="monotone" dataKey="revenue"  name="Revenue"  stroke={SC.teal}  strokeWidth={2.5} dot={{r:3}} activeDot={{r:5}}/>
                    <Line type="monotone" dataKey="expenses" name="Expenses" stroke="#E11D48"  strokeWidth={2.5} dot={{r:3}} activeDot={{r:5}} strokeDasharray="4 2"/>
                    <Line type="monotone" dataKey="profit"   name="Net"      stroke={SC.emerald} strokeWidth={2} dot={{r:3}} activeDot={{r:5}}/>
                  </LineChart>
                </ResponsiveContainer>
              </SoloCard>

              {/* Month table */}
              <SoloCard style={{ overflow:'hidden',padding:0 }}>
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%',borderCollapse:'collapse',fontSize:13,minWidth:480 }}>
                    <thead>
                      <tr style={{ background:SC.tealPale }}>
                        {['Month','Revenue','Expenses','Net','Exp Ratio'].map(h=>(
                          <th key={h} style={{ padding:'10px 16px',textAlign:'left',fontSize:10,
                            fontWeight:800,color:SC.tealDark,textTransform:'uppercase',letterSpacing:.5 }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[...expTrendClean].reverse().map((row,i)=>{
                        const ratio=row.revenue>0?(row.expenses/row.revenue*100).toFixed(0):0
                        return (
                          <tr key={row.month} style={{ borderBottom:`1px solid ${SC.border}`,
                            background:i%2===0?SC.white:'#FAFFFE' }}>
                            <td style={{ padding:'11px 16px',fontWeight:700,color:SC.text }}>{row.month}</td>
                            <td style={{ padding:'11px 16px',color:SC.teal,fontWeight:600 }}>{fmt(row.revenue)}</td>
                            <td style={{ padding:'11px 16px',color:'#E11D48' }}>{fmt(row.expenses)}</td>
                            <td style={{ padding:'11px 16px',fontWeight:700,
                              color:row.profit>=0?SC.emerald:'#DC2626' }}>{fmt(row.profit)}</td>
                            <td style={{ padding:'11px 16px' }}>
                              <span style={{ padding:'3px 9px',borderRadius:99,fontSize:11,fontWeight:700,
                                background:ratio>80?'#FEE2E2':ratio>50?'#FEF3C7':SC.emeraldL,
                                color:ratio>80?'#DC2626':ratio>50?'#D97706':SC.emerald }}>
                                {ratio}%
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </SoloCard>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: TOP PRODUCTS                                             */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {tab==='products'&&(
            <div style={{ display:'flex',flexDirection:'column',gap:20 }}>
              {topProducts.length===0?(
                <SoloCard style={{ padding:'48px 20px',textAlign:'center' }}>
                  <p style={{ fontSize:40,margin:'0 0 10px' }}>🏆</p>
                  <p style={{ margin:0,fontSize:15,fontWeight:700,color:SC.text }}>No sales data yet</p>
                </SoloCard>
              ):(
                <>
                  {/* Top product hero */}
                  {topProducts[0]&&(
                    <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
                      borderRadius:16,padding:'18px 24px',display:'flex',gap:16,alignItems:'center',flexWrap:'wrap' }}>
                      <span style={{ fontSize:36 }}>🥇</span>
                      <div>
                        <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700,
                          textTransform:'uppercase' }}>Top Revenue Product</p>
                        <p style={{ margin:'2px 0 4px',fontSize:22,fontWeight:800,color:'#fff' }}>
                          {topProducts[0].name}
                        </p>
                        <p style={{ margin:0,fontSize:13,color:SC.tealLight }}>
                          {fmt(topProducts[0].revenue)} revenue · {topProducts[0].count} sales ·{' '}
                          {fmt(topProducts[0].profit)} profit
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Bar chart */}
                  <SoloCard style={{ padding:'20px 18px' }}>
                    <h3 style={{ margin:'0 0 3px',fontSize:14,fontWeight:700,color:SC.tealDeep }}>
                      Revenue by Product
                    </h3>
                    <p style={{ margin:'0 0 16px',fontSize:11,color:SC.textSoft }}>
                      Top {topProducts.length} products by total revenue
                    </p>
                    <ResponsiveContainer width="100%" height={Math.max(topProducts.length*38+40,200)}>
                      <BarChart data={topProducts} layout="vertical" barSize={18}>
                        <CartesianGrid strokeDasharray="3 3" stroke={SC.border} horizontal={false}/>
                        <XAxis type="number" tick={{fontSize:10,fill:SC.textSoft}} axisLine={false} tickLine={false}
                          tickFormatter={v=>v>=1000?`${(v/1000).toFixed(0)}k`:v}/>
                        <YAxis type="category" dataKey="name" width={90}
                          tick={{fontSize:11,fill:SC.textSoft,fontFamily:"'DM Sans',sans-serif"}} axisLine={false} tickLine={false}/>
                        <Tooltip content={<ChartTip/>}/>
                        <Bar dataKey="revenue" name="Revenue" radius={[0,5,5,0]}>
                          {topProducts.map((_,i)=><Cell key={i} fill={PROD_COLORS[i%PROD_COLORS.length]}/>)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </SoloCard>

                  {/* Ranked list */}
                  <SoloCard style={{ overflow:'hidden',padding:0 }}>
                    <div style={{ padding:'12px 18px',background:SC.tealPale,borderBottom:`1px solid ${SC.tealLight}`,
                      display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr',gap:8 }}>
                      {['Product','Revenue','Profit','Sales'].map(h=>(
                        <p key={h} style={{ margin:0,fontSize:10,fontWeight:800,color:SC.tealDark,
                          textTransform:'uppercase',letterSpacing:.6 }}>{h}</p>
                      ))}
                    </div>
                    {topProducts.map((p,i)=>(
                      <div key={p.name} style={{ display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr',
                        padding:'12px 18px',gap:8,alignItems:'center',
                        borderBottom:i<topProducts.length-1?`1px solid ${SC.border}`:'none',
                        background:i%2===0?SC.white:'#FAFFFE' }}>
                        <div style={{ display:'flex',alignItems:'center',gap:10,minWidth:0 }}>
                          <span style={{ width:22,height:22,borderRadius:6,flexShrink:0,
                            background:PROD_COLORS[i%PROD_COLORS.length]+'22',
                            display:'flex',alignItems:'center',justifyContent:'center',
                            fontSize:11,fontWeight:800,color:PROD_COLORS[i%PROD_COLORS.length] }}>
                            {i+1}
                          </span>
                          <p style={{ margin:0,fontSize:13,fontWeight:700,color:SC.text,
                            overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{p.name}</p>
                        </div>
                        <p style={{ margin:0,fontSize:13,fontWeight:700,color:PROD_COLORS[i%PROD_COLORS.length] }}>
                          {fmt(p.revenue)}
                        </p>
                        <p style={{ margin:0,fontSize:13,color:p.profit>=0?SC.emerald:'#DC2626',fontWeight:600 }}>
                          {fmt(p.profit)}
                        </p>
                        <p style={{ margin:0,fontSize:13,color:SC.textMid }}>{fmtN(p.count)}</p>
                      </div>
                    ))}
                  </SoloCard>
                </>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: EXPORT                                                   */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {tab==='export'&&(
            <div style={{ display:'flex',flexDirection:'column',gap:16 }}>
              <div style={{ background:`linear-gradient(135deg,${SC.tealDeep},${SC.tealDark})`,
                borderRadius:16,padding:'18px 24px' }}>
                <p style={{ margin:0,fontSize:11,color:'rgba(255,255,255,.6)',fontWeight:700,
                  textTransform:'uppercase',letterSpacing:.8 }}>Export Reports</p>
                <p style={{ margin:'4px 0 4px',fontSize:22,fontWeight:800,color:'#fff' }}>
                  Download Your Data
                </p>
                <p style={{ margin:0,fontSize:12,color:'rgba(255,255,255,.6)' }}>
                  Period: <strong style={{ color:SC.tealLight }}>{PERIOD_OPTS.find(p=>p.k===period)?.l}</strong> ·
                  {fmtN(filtS.length)} sales · {fmtN(filtE.length)} expenses
                </p>
              </div>

              {/* Export cards */}
              {[
                {
                  icon:'📊', title:'Export as CSV',
                  desc:'Raw transaction data for spreadsheet analysis (Excel, Google Sheets). Includes all sales and expenses.',
                  badge:'DATA EXPORT', badgeColor:SC.teal,
                  action:exportCSV, key:'csv', btnLabel:'📥 Download CSV',
                },
                {
                  icon:'📑', title:'Export as PDF',
                  desc:'Professional formatted report with P&L, charts summary, and transaction list. Ideal for records or advisors.',
                  badge:'PDF REPORT', badgeColor:'#7C3AED',
                  action:exportPDF, key:'pdf', btnLabel:'📥 Download PDF',
                },
              ].map(card=>(
                <SoloCard key={card.key} style={{ padding:'20px 22px' }}>
                  <div style={{ display:'flex',gap:16,alignItems:'flex-start',marginBottom:16 }}>
                    <span style={{ fontSize:36,flexShrink:0 }}>{card.icon}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ display:'flex',alignItems:'center',gap:10,marginBottom:4 }}>
                        <h3 style={{ margin:0,fontSize:15,fontWeight:800,color:SC.tealDeep,
                          fontFamily:"'DM Serif Display',serif" }}>{card.title}</h3>
                        <span style={{ fontSize:9,fontWeight:800,padding:'2px 8px',borderRadius:99,
                          background:card.badgeColor+'15',color:card.badgeColor,
                          letterSpacing:1,textTransform:'uppercase' }}>{card.badge}</span>
                      </div>
                      <p style={{ margin:0,fontSize:13,color:SC.textMid,lineHeight:1.6 }}>{card.desc}</p>
                    </div>
                  </div>
                  <button onClick={card.action} disabled={!!exporting}
                    style={{ width:'100%',padding:'12px',
                      background:exporting?SC.border:`linear-gradient(135deg,${SC.teal},${SC.tealDeep})`,
                      color:exporting?SC.textSoft:'#fff',border:'none',borderRadius:11,
                      fontWeight:700,fontSize:14,cursor:exporting?'not-allowed':'pointer',
                      display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                      boxShadow:exporting?'none':`0 4px 14px ${SC.teal}44`,
                      fontFamily:"'DM Sans',sans-serif",transition:'all .2s' }}>
                    {exporting===card.key?<><Spin/> Generating…</>:card.btnLabel}
                  </button>
                </SoloCard>
              ))}

              {/* Automated report note */}
              <div style={{ background:'#EDE9FE',border:'1px solid #DDD6FE',borderRadius:14,
                padding:'14px 18px',display:'flex',gap:12 }}>
                <span style={{ fontSize:22,flexShrink:0 }}>📧</span>
                <div>
                  <p style={{ margin:0,fontSize:13,fontWeight:700,color:'#4C1D95' }}>
                    Automated Monthly Report Email
                  </p>
                  <p style={{ margin:'4px 0 0',fontSize:12,color:'#6D28D9',lineHeight:1.6 }}>
                    Coming soon — the system will automatically email your monthly performance summary
                    on the 1st of each month. Configure your email in Profile &gt; Settings.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

// ─── P&L row helpers ──────────────────────────────────────────────────────────
function PLSection({ title, color, children }) {
  return (
    <div style={{ marginBottom:20 }}>
      <p style={{ margin:'0 0 10px',fontSize:11,fontWeight:800,color,
        textTransform:'uppercase',letterSpacing:.8,paddingBottom:6,
        borderBottom:`2px solid ${color}33` }}>{title}</p>
      {children}
    </div>
  )
}
function PLRow({ label, value, bold, negative, isText, color }) {
  return (
    <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',
      padding:'6px 0',borderBottom:`1px solid ${SC.border}` }}>
      <p style={{ margin:0,fontSize:13,fontWeight:bold?700:400,color:SC.text }}>{label}</p>
      <p style={{ margin:0,fontSize:13,fontWeight:bold?800:600,
        color:color||(negative?'#DC2626':bold?SC.tealDeep:SC.textMid) }}>
        {isText?value:(negative?`(${fmt(Math.abs(value))})`:fmt(value))}
      </p>
    </div>
  )
}
function PLSeparator() {
  return <div style={{ height:1,background:SC.border,margin:'4px 0' }} />
}

const Spin = () => (
  <span style={{ width:16,height:16,border:'2px solid rgba(255,255,255,.4)',
    borderTop:'2px solid #fff',borderRadius:'50%',
    animation:'soloSpin .6s linear infinite',display:'inline-block' }} />
)
import { useState, useEffect } from 'react'
import VendorLayout, { C, Card, SecTitle, Loader, fmt, fmtN } from './VendorLayout'
import api from '../services/api'
import toast from 'react-hot-toast'

const PERIODS = [
  { v:'today',   l:'Today'      },
  { v:'week',    l:'This Week'  },
  { v:'month',   l:'This Month' },
  { v:'quarter', l:'Quarter'    },
  { v:'year',    l:'This Year'  },
]

export default function VendorReportsPage() {
  return <VendorLayout title="Reports"><ReportsContent /></VendorLayout>
}

// ─────────────────────────────────────────────────────────────────────────────
function ReportsContent() {
  const [data,      setData]      = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [period,    setPeriod]    = useState('month')
  const [chartMode, setChartMode] = useState('revenue')   // revenue | profit | expenses
  const [exporting, setExporting] = useState(null)        // null | 'csv' | 'pdf'

  useEffect(() => {
    setLoading(true)
    api.get('/api/reports/summary', { params: { period } })
       .then(r  => setData(r.data))
       .catch(() => toast.error('Failed to load reports'))
       .finally(() => setLoading(false))
  }, [period])

  // ── Export handlers ────────────────────────────────────────────────────────
  const exportCSV = async () => {
    setExporting('csv')
    try {
      const r = await api.get('/api/reports/export', {
        params: { period, format: 'csv' }, responseType: 'blob',
      })
      const url = window.URL.createObjectURL(new Blob([r.data]))
      const a   = document.createElement('a')
      a.href    = url
      a.download = `pocketprofit-report-${period}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
      toast.success('CSV downloaded!')
    } catch { toast.error('CSV export failed') }
    finally  { setExporting(null) }
  }

  const exportPDF = async () => {
    setExporting('pdf')
    try {
      const r = await api.get('/api/reports/export', {
        params: { period, format: 'pdf' }, responseType: 'blob',
      })
      // Open the HTML report in a new tab — user prints / saves as PDF from browser
      const blob = new Blob([r.data], { type: 'text/html' })
      const url  = window.URL.createObjectURL(blob)
      window.open(url, '_blank')
      toast.success('Report opened — use browser Print to save as PDF', { duration: 5000 })
    } catch { toast.error('PDF export failed') }
    finally  { setExporting(null) }
  }

  if (loading) return <div className="vl-fade"><Loader /></div>

  // ── Safely read from data.summary wrapper ─────────────────────────────────
  const sum  = data?.summary || {}
  const daily = data?.daily  || []

  return (
    <div className="vl-fade">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',
        marginBottom:20,flexWrap:'wrap',gap:12}}>
        <SecTitle sub="Your financial performance overview">Reports</SecTitle>
        <div style={{display:'flex',gap:8}}>
          <button className="vl-btn" onClick={exportCSV}
            disabled={!!exporting}
            style={{padding:'10px 18px',border:`1px solid ${C.border}`,borderRadius:11,
              background:'#fff',color:C.textMid,fontSize:12,fontWeight:700,
              display:'flex',alignItems:'center',gap:6,opacity:exporting?0.6:1}}>
            {exporting==='csv' ? '⏳ Exporting…' : '📄 Export CSV'}
          </button>
          <button className="vl-btn" onClick={exportPDF}
            disabled={!!exporting}
            style={{padding:'10px 18px',
              background:`linear-gradient(135deg,${C.amber},${C.coral})`,
              border:'none',borderRadius:11,color:'#fff',fontSize:12,fontWeight:700,
              boxShadow:`0 4px 14px ${C.amber}44`,display:'flex',alignItems:'center',gap:6,
              opacity:exporting?0.6:1}}>
            {exporting==='pdf' ? '⏳ Opening…' : '📊 Export PDF'}
          </button>
        </div>
      </div>

      {/* ── Period selector ───────────────────────────────────────────────── */}
      <div style={{display:'flex',gap:8,marginBottom:22,flexWrap:'wrap'}}>
        {PERIODS.map(({ v, l }) => (
          <button key={v} onClick={() => setPeriod(v)}
            style={{padding:'9px 18px',border:`1px solid ${period===v?C.amber:C.border}`,
              borderRadius:10,fontSize:12,fontWeight:700,cursor:'pointer',
              background:period===v?C.amberL:'#fff',color:period===v?C.amber:C.textMid,
              transition:'all .15s'}}>
            {l}
          </button>
        ))}
      </div>

      {/* ── Key metric cards ─────────────────────────────────────────────── */}
      <div className="vl-4col" style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',
        gap:14,marginBottom:22}}>
        {[
          { label:'Revenue',    value:fmt(sum.revenue),    icon:'💰', col:C.amber,   bg:C.amberL   },
          { label:'Profit',     value:fmt(sum.profit),     icon:'📈', col:C.emerald, bg:C.emeraldL },
          { label:'Expenses',   value:fmt(sum.expenses),   icon:'💸', col:C.rose,    bg:C.roseL    },
          { label:'Net Profit', value:fmt(sum.net_profit), icon:'✦',  col: sum.net_profit >= 0 ? C.sky : C.rose,
            bg: sum.net_profit >= 0 ? C.skyL : C.roseL },
        ].map(s => (
          <Card key={s.label} style={{padding:'18px 20px'}}>
            <div style={{width:38,height:38,borderRadius:10,background:s.bg,
              display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,marginBottom:10}}>
              {s.icon}
            </div>
            <p className="vd" style={{margin:0,fontSize:21,fontWeight:700,color:s.col}}>{s.value}</p>
            <p style={{margin:'3px 0 0',fontSize:11,color:C.textMid,fontWeight:600}}>{s.label}</p>
          </Card>
        ))}
      </div>

      {/* ── P&L Summary card ──────────────────────────────────────────────── */}
      <Card style={{padding:'22px 24px',marginBottom:20}}>
        <p className="vd" style={{margin:'0 0 16px',fontSize:14,fontWeight:700,color:C.text}}>
          📋 Profit & Loss Summary
        </p>
        <div style={{display:'flex',flexDirection:'column',gap:0}}>
          {[
            { label:'Total Sales Revenue',     value:sum.revenue,              color:C.amber,   prefix:''  },
            { label:'Less: Cost of Goods Sold',value:-(sum.revenue-sum.profit-0), color:C.rose, prefix:'−',
              value2: sum.revenue - sum.profit                                                              },
            { label:'Gross Profit',            value:sum.profit,               color:C.emerald, prefix:''  },
            { label:'Less: Operating Expenses',value:-sum.expenses,            color:C.rose,    prefix:'−',
              value2: sum.expenses                                                                           },
          ].map((row, i) => {
            const displayVal = row.value2 !== undefined ? row.value2 : row.value
            return (
              <div key={i} style={{display:'flex',justifyContent:'space-between',
                padding:'10px 0',borderBottom:`1px solid ${C.border}`,alignItems:'center'}}>
                <span style={{fontSize:12,color:C.textMid,fontWeight:600}}>{row.label}</span>
                <span className="vd" style={{fontSize:13,fontWeight:700,color:row.color}}>
                  {row.prefix}{fmt(displayVal || 0)}
                </span>
              </div>
            )
          })}
          {/* Net Profit — highlight row */}
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',
            padding:'14px 0 0',marginTop:2}}>
            <span className="vd" style={{fontSize:15,fontWeight:800,color:C.text}}>Net Profit</span>
            <span className="vd" style={{fontSize:18,fontWeight:800,
              color:sum.net_profit >= 0 ? C.emerald : C.rose}}>
              {fmt(sum.net_profit || 0)}
            </span>
          </div>
          <p style={{margin:'4px 0 0',fontSize:11,color:C.textSoft,fontWeight:600}}>
            {sum.sales_count || 0} transaction{sum.sales_count !== 1 ? 's' : ''} in period
          </p>
        </div>
      </Card>

      {/* ── Sales Chart ───────────────────────────────────────────────────── */}
      <Card style={{padding:'22px 24px',marginBottom:20}}>
        {/* Chart header + toggle */}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',
          marginBottom:16,flexWrap:'wrap',gap:10}}>
          <div>
            <p className="vd" style={{margin:0,fontSize:14,fontWeight:700,color:C.text}}>
              Sales Trend Chart
            </p>
            <p style={{margin:'3px 0 0',fontSize:11,color:C.textMid}}>
              {period === 'year' ? 'Monthly totals' : period === 'today' ? 'Last 7 days' :
               period === 'week' ? 'This week by day' : 'Daily breakdown'}
            </p>
          </div>
          <div style={{display:'flex',gap:6}}>
            {[
              {k:'revenue',  l:'Revenue',  col:C.amber   },
              {k:'profit',   l:'Profit',   col:C.emerald },
              {k:'expenses', l:'Expenses', col:C.rose    },
            ].map(m => (
              <button key={m.k} onClick={() => setChartMode(m.k)}
                style={{padding:'5px 12px',border:`1px solid ${chartMode===m.k?m.col:C.border}`,
                  borderRadius:8,fontSize:10,fontWeight:800,cursor:'pointer',
                  background:chartMode===m.k?m.col+'18':'#fff',
                  color:chartMode===m.k?m.col:C.textSoft,transition:'all .15s'}}>
                {m.l}
              </button>
            ))}
          </div>
        </div>

        <BarChart
          data={daily}
          yKey={chartMode}
          color={chartMode==='revenue' ? C.amber : chartMode==='profit' ? C.emerald : C.rose}
          height={130}
        />
      </Card>

      {/* ── Product performance + Expense breakdown ───────────────────────── */}
      <div className="vl-2col" style={{display:'grid',gridTemplateColumns:'1.3fr 1fr',
        gap:18,marginBottom:20}}>

        {/* Top products table */}
        <Card style={{padding:'22px 24px'}}>
          <p className="vd" style={{margin:'0 0 16px',fontSize:14,fontWeight:700,color:C.text}}>
            🏆 Top-Selling Products
          </p>
          {(data?.top_products || []).length === 0 ? (
            <p style={{color:C.textSoft,fontSize:13,textAlign:'center',padding:'24px 0'}}>
              No sales in this period
            </p>
          ) : (
            <div style={{overflowX:'auto'}}>
              <table style={{width:'100%',borderCollapse:'collapse'}}>
                <thead>
                  <tr style={{background:C.bg}}>
                    {['#','Product','Qty','Revenue','Profit','Margin'].map(h => (
                      <th key={h} style={{padding:'8px 10px',textAlign:'left',fontSize:10,
                        fontWeight:800,color:C.textSoft,textTransform:'uppercase',letterSpacing:.5,
                        borderBottom:`1px solid ${C.border}`,whiteSpace:'nowrap'}}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.top_products || []).map((p, i) => (
                    <tr key={i} style={{borderBottom:`1px solid ${C.border}`}}
                      onMouseEnter={e => e.currentTarget.style.background = C.amberL+'55'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <td style={{padding:'9px 10px',fontSize:11,color:C.textSoft,fontWeight:700}}>
                        {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i+1}`}
                      </td>
                      <td style={{padding:'9px 10px',fontSize:12,fontWeight:700,color:C.text,
                        maxWidth:120,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                        {p.name}
                      </td>
                      <td style={{padding:'9px 10px',fontSize:11,color:C.textMid}}>
                        {fmtN(p.qty)} {p.unit}
                      </td>
                      <td style={{padding:'9px 10px',fontSize:12,fontWeight:700,color:C.amber}}>
                        {fmt(p.revenue)}
                      </td>
                      <td style={{padding:'9px 10px',fontSize:12,fontWeight:700,
                        color:p.profit >= 0 ? C.emerald : C.rose}}>
                        {fmt(p.profit)}
                      </td>
                      <td style={{padding:'9px 10px'}}>
                        <span style={{fontSize:10,fontWeight:700,padding:'3px 8px',borderRadius:99,
                          background:p.margin >= 20 ? C.emeraldL : p.margin >= 10 ? C.amberL : C.roseL,
                          color:p.margin >= 20 ? C.emerald : p.margin >= 10 ? C.amber : C.rose}}>
                          {Math.round(p.margin || 0)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Expense breakdown */}
        <Card style={{padding:'22px 24px'}}>
          <p className="vd" style={{margin:'0 0 16px',fontSize:14,fontWeight:700,color:C.text}}>
            💸 Expense Breakdown
          </p>
          {(data?.expense_breakdown || []).length === 0 ? (
            <p style={{color:C.textSoft,fontSize:13,textAlign:'center',padding:'24px 0'}}>
              No expenses in this period
            </p>
          ) : (() => {
            const total = (data.expense_breakdown || []).reduce((s, e) => s + (e.amount || 0), 0)
            const palette = [C.amber, C.coral, C.orange, C.sky, C.emerald, C.rose, '#8B5CF6', '#EC4899']
            return (data.expense_breakdown || []).map((e, i) => {
              const pct = total > 0 ? (e.amount / total * 100) : 0
              return (
                <div key={e.category} style={{marginBottom:13}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                    <span style={{fontSize:12,color:C.textMid,fontWeight:600,
                      textTransform:'capitalize'}}>{e.category}</span>
                    <span>
                      <span className="vd" style={{fontSize:13,fontWeight:700,color:C.text}}>
                        {fmt(e.amount)}
                      </span>
                      <span style={{fontSize:10,color:C.textSoft,marginLeft:5}}>
                        {pct.toFixed(0)}%
                      </span>
                    </span>
                  </div>
                  <div style={{height:6,background:C.border,borderRadius:99,overflow:'hidden'}}>
                    <div style={{
                      width:`${pct}%`,height:'100%',borderRadius:99,
                      background:`linear-gradient(90deg,${palette[i%palette.length]}cc,${palette[i%palette.length]}55)`,
                      transition:'width .6s ease',
                    }} />
                  </div>
                </div>
              )
            })
          })()}
        </Card>
      </div>

      {/* ── Profit margin health bar ──────────────────────────────────────── */}
      <Card style={{padding:'22px 24px'}}>
        <p className="vd" style={{margin:'0 0 6px',fontSize:14,fontWeight:700,color:C.text}}>
          Profit Margin Health
        </p>
        <p style={{margin:'0 0 14px',fontSize:11,color:C.textMid}}>
          Current margin: <strong>{(sum.margin || 0).toFixed(1)}%</strong>
          {(sum.margin || 0) >= 20 ? '  ·  🟢 Healthy — keep it up!'
            : (sum.margin || 0) >= 10 ? '  ·  🟡 Average — room to improve'
            : '  ·  🔴 Low — review pricing or cut costs'}
        </p>
        <div style={{height:18,background:C.border,borderRadius:99,overflow:'hidden',marginBottom:8}}>
          <div style={{
            width:`${Math.min(sum.margin || 0, 100)}%`,height:'100%',borderRadius:99,
            background: (sum.margin||0) >= 20
              ? `linear-gradient(90deg,${C.emerald},#34D399)`
              : (sum.margin||0) >= 10
                ? `linear-gradient(90deg,${C.amber},#FCD34D)`
                : `linear-gradient(90deg,${C.rose},#FB7185)`,
            transition:'width .8s ease',
          }} />
        </div>
        <div style={{display:'flex',justifyContent:'space-between',
          fontSize:10,color:C.textSoft,fontWeight:600}}>
          <span>0% Loss</span>
          <span>10% Break-even</span>
          <span>20%+ Profitable</span>
        </div>
      </Card>

    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Bar chart component — uses data[].label for x-axis (short text from backend)
// ─────────────────────────────────────────────────────────────────────────────
function BarChart({ data, yKey, color, height = 120 }) {
  if (!data?.length) return (
    <p style={{color:C.textSoft,fontSize:12,textAlign:'center',padding:'24px 0'}}>
      No data for this period
    </p>
  )
  const vals = data.map(d => d[yKey] || 0)
  const max  = Math.max(...vals, 1)
  const hasData = vals.some(v => v > 0)

  if (!hasData) return (
    <p style={{color:C.textSoft,fontSize:12,textAlign:'center',padding:'24px 0'}}>
      No {yKey} data yet
    </p>
  )

  return (
    <div>
      <div style={{display:'flex',alignItems:'flex-end',gap:4,height,paddingBottom:20}}>
        {data.map((d, i) => {
          const pct = Math.max(((d[yKey] || 0) / max) * 85, d[yKey] > 0 ? 4 : 0)
          return (
            <div key={i} title={`${d.label}: ${fmt(d[yKey] || 0)}`}
              style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',
                gap:3,height:'100%',justifyContent:'flex-end',cursor:'default'}}>
              {/* Value label on hover via title, show on tall bars */}
              {pct > 25 && (
                <span style={{fontSize:8,color:'#fff',fontWeight:800,
                  position:'relative',zIndex:1,marginBottom:-12,letterSpacing:.2}}>
                  {fmt(d[yKey] || 0).replace('NPR ','')}
                </span>
              )}
              <div style={{
                width:'100%',borderRadius:'4px 4px 0 0',minHeight:3,
                height:`${pct}%`,
                background:`linear-gradient(180deg,${color}dd,${color}66)`,
                transition:'height .6s ease',
                boxShadow:`0 -2px 6px ${color}44`,
              }} />
              <span style={{fontSize:9,color:C.textSoft,fontWeight:700,
                whiteSpace:'nowrap',position:'absolute',
                transform:'translateY(16px)'}}>
                {d.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
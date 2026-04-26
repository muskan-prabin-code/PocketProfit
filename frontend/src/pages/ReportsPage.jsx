import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const fmt = n => new Intl.NumberFormat('en-NP', {
  style: 'currency', currency: 'NPR', maximumFractionDigits: 0
}).format(n || 0)

const fmtShort = d => new Date(d + 'T00:00:00').toLocaleDateString('en-NP', {
  month: 'short', day: 'numeric'
})

const PERIODS = [
  { key: 'daily',   label: 'Today'       },
  { key: 'weekly',  label: 'This Week'   },
  { key: 'monthly', label: 'This Month'  },
  { key: 'yearly',  label: 'This Year'   },
]

const EXPENSE_CATS = {
  rent: '🏠', supplies: '📦', transport: '🚗', food: '🍜',
  utilities: '💡', salary: '👷', marketing: '📣', maintenance: '🔧', other: '📋'
}

function MiniBar({ label, value, max, color }) {
  const pct = max > 0 ? Math.max(4, (value / max) * 100) : 4
  return (
    <div className="flex items-end gap-1 flex-col" style={{ width: '13%' }}>
      <div className="w-full rounded-t-sm" style={{
        height: `${pct}%`, minHeight: '4px',
        backgroundColor: color, maxHeight: '100%'
      }} />
      <p className="text-[9px] text-gray-400 text-center w-full truncate">{label}</p>
    </div>
  )
}

export default function ReportsPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  const [period,   setPeriod]   = useState('monthly')
  const [data,     setData]     = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [exporting,setExporting]= useState(false)
  const [chartTab, setChartTab] = useState('revenue') // 'revenue' | 'profit' | 'expenses'

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get(`/api/reports/summary?period=${period}`)
      setData(res.data)
    } catch { toast.error('Failed to load report') }
    finally  { setLoading(false) }
  }, [period])

  useEffect(() => { fetchReport() }, [fetchReport])

  const handleExport = async () => {
    setExporting(true)
    try {
      const res = await api.get(`/api/reports/export/csv?period=${period}`, {
        responseType: 'blob'
      })
      const url  = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href  = url
      link.setAttribute('download', `pocketprofit_${period}_report.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('CSV downloaded!')
    } catch { toast.error('Export failed') }
    finally  { setExporting(false) }
  }

  const chartData = data?.chart_data || []
  const maxVal    = Math.max(...chartData.map(d =>
    chartTab === 'revenue'  ? d.revenue  :
    chartTab === 'profit'   ? Math.max(d.profit, 0) :
    d.expenses
  ), 1)

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto">

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-lg font-bold text-gray-900">Reports</h1>
            <p className="text-xs text-gray-400">Financial summary</p>
          </div>
          <button onClick={handleExport} disabled={exporting || !data}
                  className="bg-green-600 text-white px-3 py-2 rounded-xl text-xs font-bold
                             hover:bg-green-700 active:scale-95 disabled:opacity-50 flex items-center gap-1.5">
            {exporting
              ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : '⬇️'} Export CSV
          </button>
        </div>

        {/* Period filter */}
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
                    className={`flex-shrink-0 px-4 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      period === p.key
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-gray-600 border-gray-200'
                    }`}>
              {p.label}
            </button>
          ))}
        </div>
      </header>

      <div className="px-4 py-4 pb-28">
        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="bg-white rounded-2xl p-4 animate-pulse">
                <div className="h-4 bg-gray-100 rounded w-32 mb-3" />
                <div className="h-8 bg-gray-100 rounded w-48" />
              </div>
            ))}
          </div>
        ) : !data ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <p className="text-5xl mb-4">📊</p>
            <p className="text-lg font-bold text-gray-700">No data yet</p>
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-green-50 border border-green-100 rounded-2xl p-3">
                <p className="text-[10px] text-green-600 font-bold uppercase">Revenue</p>
                <p className="text-lg font-bold text-green-700">{fmt(data.total_revenue)}</p>
                <p className="text-[10px] text-green-500 mt-0.5">{data.sales_count} sales</p>
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-3">
                <p className="text-[10px] text-blue-600 font-bold uppercase">Gross Profit</p>
                <p className="text-lg font-bold text-blue-700">{fmt(data.total_profit)}</p>
                <p className="text-[10px] text-blue-500 mt-0.5">{data.profit_margin?.toFixed(1)}% margin</p>
              </div>
              <div className="bg-red-50 border border-red-100 rounded-2xl p-3">
                <p className="text-[10px] text-red-500 font-bold uppercase">Expenses</p>
                <p className="text-lg font-bold text-red-600">{fmt(data.total_expenses)}</p>
                <p className="text-[10px] text-red-400 mt-0.5">Operating costs</p>
              </div>
              <div className={`border rounded-2xl p-3 ${
                data.net_profit >= 0
                  ? 'bg-emerald-50 border-emerald-100'
                  : 'bg-orange-50 border-orange-100'
              }`}>
                <p className={`text-[10px] font-bold uppercase ${
                  data.net_profit >= 0 ? 'text-emerald-600' : 'text-orange-500'
                }`}>Net Profit</p>
                <p className={`text-lg font-bold ${
                  data.net_profit >= 0 ? 'text-emerald-700' : 'text-orange-600'
                }`}>{fmt(data.net_profit)}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">After expenses</p>
              </div>
            </div>

            {/* Bar chart */}
            {chartData.length > 0 && (
              <div className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-gray-700">Trend</p>
                  <div className="flex gap-1">
                    {[
                      { key: 'revenue',  label: 'Revenue',  color: '#16a34a' },
                      { key: 'profit',   label: 'Profit',   color: '#2563eb' },
                      { key: 'expenses', label: 'Expenses', color: '#ef4444' },
                    ].map(c => (
                      <button key={c.key} onClick={() => setChartTab(c.key)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all ${
                                chartTab === c.key ? 'text-white' : 'text-gray-500 bg-gray-100'
                              }`}
                              style={chartTab === c.key ? { backgroundColor: c.color } : {}}>
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-end gap-1 h-28">
                  {chartData.map((d, i) => {
                    const val = chartTab === 'revenue'  ? d.revenue  :
                                chartTab === 'profit'   ? Math.max(d.profit, 0) : d.expenses
                    const color = chartTab === 'revenue'  ? '#16a34a' :
                                  chartTab === 'profit'   ? '#2563eb' : '#ef4444'
                    return (
                      <MiniBar
                        key={i}
                        label={fmtShort(d.date).split(' ')[0]}
                        value={val}
                        max={maxVal}
                        color={color}
                      />
                    )
                  })}
                </div>
              </div>
            )}

            {/* Top products */}
            {data.top_products?.length > 0 && (
              <div className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
                <p className="text-sm font-bold text-gray-700 mb-3">🏆 Top Products</p>
                <div className="space-y-2">
                  {data.top_products.map((p, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center
                                      text-xs font-bold flex-shrink-0 ${
                        i === 0 ? 'bg-yellow-100 text-yellow-700' :
                        i === 1 ? 'bg-gray-100 text-gray-600'     :
                        i === 2 ? 'bg-amber-100 text-amber-700'   :
                        'bg-gray-50 text-gray-500'
                      }`}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{p.product_name}</p>
                        <p className="text-xs text-gray-400">Qty sold: {p.qty}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-bold text-gray-800">{fmt(p.revenue)}</p>
                        <p className={`text-xs font-semibold ${p.profit >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {p.profit >= 0 ? '+' : ''}{fmt(p.profit)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Expense breakdown by category */}
            {Object.keys(data.expense_by_cat || {}).length > 0 && (
              <div className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
                <p className="text-sm font-bold text-gray-700 mb-3">💸 Expenses by Category</p>
                <div className="space-y-2">
                  {Object.entries(data.expense_by_cat)
                    .sort((a, b) => b[1] - a[1])
                    .map(([cat, amount]) => {
                      const pct = data.total_expenses > 0
                        ? ((amount / data.total_expenses) * 100).toFixed(0)
                        : 0
                      return (
                        <div key={cat}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-semibold text-gray-700 capitalize">
                              {EXPENSE_CATS[cat] || '📋'} {cat}
                            </span>
                            <span className="text-gray-500">{fmt(amount)} · {pct}%</span>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-1.5">
                            <div className="bg-red-400 h-1.5 rounded-full"
                                 style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            )}

            {/* Empty state */}
            {data.sales_count === 0 && (
              <div className="bg-white rounded-2xl p-6 text-center border border-gray-100">
                <p className="text-4xl mb-3">📋</p>
                <p className="text-base font-bold text-gray-600">No sales recorded</p>
                <p className="text-sm text-gray-400 mt-1">for this period</p>
                <button onClick={() => navigate('/sales')}
                        className="mt-4 bg-green-600 text-white px-5 py-2 rounded-xl
                                   text-sm font-bold hover:bg-green-700 transition-all">
                  Record a Sale
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white
                      border-t border-gray-100 flex items-center justify-around safe-bottom z-50 shadow-lg">
        {[
          { to: '/dashboard', icon: '🏠', label: 'Home'     },
          { to: '/sales',     icon: '💰', label: 'Sales'    },
          { to: '/expenses',  icon: '💸', label: 'Expenses' },
          { to: '/inventory', icon: '📦', label: 'Stock'    },
          user?.role === 'solo_entrepreneur'
            ? { to: '/insights', icon: '🤖', label: 'AI'      }
            : { to: '/reports',  icon: '📊', label: 'Reports' },
        ].map(t => (
          <button key={t.to} onClick={() => navigate(t.to)}
                  className={`flex flex-col items-center justify-center py-2 px-3 flex-1
                              min-h-[56px] transition-all
                              ${window.location.pathname === t.to ? 'text-green-600' : 'text-gray-400'}`}>
            <span className="text-xl">{t.icon}</span>
            <span className="text-[10px] font-semibold mt-0.5">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
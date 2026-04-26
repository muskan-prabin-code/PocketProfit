import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const fmt = n => new Intl.NumberFormat('en-NP', {
    style: 'currency', currency: 'NPR', maximumFractionDigits: 0
}).format(n || 0)

export default function AdminDashboard() {
    const { user } = useAuth()
    const navigate = useNavigate()

    const [stats, setStats] = useState(null)
    const [health, setHealth] = useState(null)
    const [loading, setLoading] = useState(true)

    const fetchData = useCallback(async () => {
        try {
            const [statsRes, healthRes] = await Promise.all([
                api.get('/api/admin/stats'),
                api.get('/api/admin/health'),
            ])
            setStats(statsRes.data)
            setHealth(healthRes.data)
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Failed to load admin data')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { fetchData() }, [fetchData])

    if (loading) return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
                <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-gray-500 font-medium">Loading admin panel...</p>
            </div>
        </div>
    )

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="bg-gradient-to-br from-gray-800 via-gray-900 to-black
                          text-white px-5 pt-6 pb-8 rounded-b-3xl shadow-lg md:rounded-none md:px-8">
                <div className="flex items-center justify-between mb-4 max-w-5xl mx-auto">
                    <div>
                        <p className="text-gray-400 text-xs font-medium">Admin Panel</p>
                        <h1 className="text-xl font-bold mt-0.5">System Dashboard</h1>
                    </div>
                    <button onClick={() => navigate('/admin/users')}
                        className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-xl
                             text-sm font-bold transition-all">
                        👥 Users
                    </button>
                </div>

                {/* System Health */}
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 max-w-5xl mx-auto">
                    <p className="text-gray-300 text-xs font-semibold uppercase tracking-wider mb-3">System Health</p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${health?.database === 'connected' ? 'bg-green-400' : 'bg-red-400'}`} />
                            <span className="text-sm">Database: {health?.database}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${health?.ai_service === 'connected' ? 'bg-green-400' : 'bg-amber-400'}`} />
                            <span className="text-sm">AI Service: {health?.ai_service}</span>
                        </div>
                        {health?.ai_models && (
                            <div className="flex items-center gap-2 col-span-2 md:col-span-1">
                                <span className="text-xs text-gray-400">Models: {health.ai_models.join(', ')}</span>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Content */}
            <div className="px-4 -mt-4 pb-28 md:pb-8 md:px-8 max-w-5xl mx-auto space-y-4">

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                        { label: 'Total Users', value: stats?.total_users || 0, icon: '👥', color: 'text-blue-600' },
                        { label: 'Total Sales', value: stats?.total_sales || 0, icon: '💰', color: 'text-green-600' },
                        { label: 'Total Revenue', value: fmt(stats?.total_revenue), icon: '📈', color: 'text-emerald-600' },
                        { label: 'Total Profit', value: fmt(stats?.total_profit), icon: '🎯', color: 'text-purple-600' },
                    ].map(card => (
                        <div key={card.label} className="bg-white rounded-2xl border border-gray-100
                                              p-4 shadow-sm">
                            <span className="text-2xl">{card.icon}</span>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide mt-2">
                                {card.label}
                            </p>
                            <p className={`text-lg font-black mt-1 ${card.color}`}>
                                {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Role Distribution */}
                {stats?.role_counts && (
                    <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Users by Role</p>
                        <div className="grid grid-cols-3 gap-3">
                            {Object.entries(stats.role_counts).map(([role, count]) => (
                                <div key={role} className="bg-gray-50 rounded-xl p-3 text-center">
                                    <p className="text-lg font-black text-gray-800">{count}</p>
                                    <p className="text-[10px] font-bold text-gray-400 capitalize mt-0.5">
                                        {role.replace('_', ' ')}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Recent Users */}
                {stats?.recent_users?.length > 0 && (
                    <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Recent Users</p>
                            <button onClick={() => navigate('/admin/users')}
                                className="text-[10px] font-bold text-green-600">
                                View All →
                            </button>
                        </div>
                        <div className="space-y-2">
                            {stats.recent_users.map(u => (
                                <div key={u.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50">
                                    <div className="w-9 h-9 bg-green-50 rounded-lg flex items-center justify-center text-sm flex-shrink-0">
                                        👤
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-gray-800 truncate">{u.name}</p>
                                        <p className="text-[10px] text-gray-400">{u.email}</p>
                                    </div>
                                    <span className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full capitalize">
                                        {u.role?.replace('_', ' ')}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Quick Actions */}
                <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Quick Actions</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {[
                            { icon: '👥', label: 'Manage Users', to: '/admin/users' },
                            { icon: '🏠', label: 'Dashboard', to: '/dashboard' },
                            { icon: '📊', label: 'Reports', to: '/reports' },
                            { icon: '👤', label: 'My Profile', to: '/profile' },
                        ].map(a => (
                            <button key={a.to} onClick={() => navigate(a.to)}
                                className="flex flex-col items-center gap-1.5 py-3 rounded-xl
                                 bg-gray-50 hover:bg-gray-100 transition-all active:scale-95">
                                <span className="text-2xl">{a.icon}</span>
                                <span className="text-[10px] font-bold text-gray-500">{a.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bottom Nav - mobile only */}
            <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white
                      border-t border-gray-100 flex items-center justify-around safe-bottom z-50 shadow-lg md:hidden">
                {[
                    { to: '/admin', icon: '⚙️', label: 'Admin' },
                    { to: '/admin/users', icon: '👥', label: 'Users' },
                    { to: '/dashboard', icon: '🏠', label: 'Home' },
                    { to: '/reports', icon: '📊', label: 'Reports' },
                    { to: '/profile', icon: '👤', label: 'Profile' },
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

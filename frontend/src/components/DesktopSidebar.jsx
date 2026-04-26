import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function DesktopSidebar() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    const baseTabs = [
        { to: '/dashboard', icon: '🏠', label: 'Dashboard' },
        { to: '/sales', icon: '💰', label: 'Sales' },
        { to: '/expenses', icon: '💸', label: 'Expenses' },
        { to: '/inventory', icon: '📦', label: 'Inventory' },
        { to: '/reports', icon: '📊', label: 'Reports' },
    ]

    if (user?.role === 'solo_entrepreneur') {
        baseTabs.push({ to: '/insights', icon: '🤖', label: 'AI Insights' })
    }

    if (user?.role === 'admin') {
        baseTabs.push(
            { to: '/admin', icon: '⚙️', label: 'Admin Panel' },
            { to: '/admin/users', icon: '👥', label: 'Manage Users' },
        )
    }

    baseTabs.push({ to: '/profile', icon: '👤', label: 'Profile' })

    const handleLogout = () => {
        logout()
        navigate('/login')
    }

    return (
        <aside className="hidden md:flex flex-col w-64 bg-white border-r border-gray-100
                       fixed top-0 left-0 h-screen z-40 shadow-sm">
            {/* Logo */}
            <div className="px-6 py-5 border-b border-gray-100">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600
                          rounded-xl flex items-center justify-center text-white font-black text-lg shadow-md">
                        P
                    </div>
                    <div>
                        <h1 className="text-base font-black text-gray-900 tracking-tight">PocketProfit</h1>
                        <p className="text-[10px] text-gray-400 font-medium">Business Analytics</p>
                    </div>
                </div>
            </div>

            {/* User info */}
            <div className="px-5 py-4 border-b border-gray-50">
                <p className="text-sm font-bold text-gray-800 truncate">{user?.name}</p>
                <p className="text-[10px] text-gray-400 truncate">{user?.email}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 bg-green-50 text-green-700
                         text-[10px] font-bold rounded-full capitalize">
                    {user?.role?.replace('_', ' ')}
                </span>
            </div>

            {/* Navigation */}
            <nav className="flex-1 py-3 px-3 overflow-y-auto">
                <div className="space-y-1">
                    {baseTabs.map(tab => (
                        <NavLink
                            key={tab.to}
                            to={tab.to}
                            end={tab.to === '/admin'}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                 transition-all duration-200
                 ${isActive
                                    ? 'bg-green-50 text-green-700 font-bold shadow-sm'
                                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                                }`
                            }
                        >
                            <span className="text-lg w-6 text-center">{tab.icon}</span>
                            <span>{tab.label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>

            {/* Logout */}
            <div className="px-3 py-4 border-t border-gray-100">
                <button onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                           text-red-500 hover:bg-red-50 transition-all">
                    <span className="text-lg w-6 text-center">🚪</span>
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    )
}

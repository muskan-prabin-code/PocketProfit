import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function BottomNav() {
  const { user } = useAuth()
  const location = useLocation()

  // Base tabs — available to all roles
  const baseTabs = [
    { to: '/dashboard', icon: '🏠', label: 'Home' },
    { to: '/sales', icon: '💰', label: 'Sales' },
    { to: '/expenses', icon: '💸', label: 'Expenses' },
    { to: '/inventory', icon: '📦', label: 'Stock' },
  ]

  // Extra tab based on role
  const extraTab = user?.role === 'solo_entrepreneur'
    ? { to: '/insights', icon: '🤖', label: 'AI' }
    : { to: '/reports', icon: '📊', label: 'Reports' }

  const tabs = [...baseTabs, extraTab]

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100
                    flex items-center justify-around safe-bottom z-50
                    max-w-md mx-auto shadow-lg md:hidden">
      {tabs.map(tab => {
        const isActive = location.pathname === tab.to
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={`flex flex-col items-center justify-center py-2 px-3 flex-1
                        transition-all duration-200 min-h-[56px]
                        ${isActive ? 'text-green-600' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <span className={`text-xl transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}>
              {tab.icon}
            </span>
            <span className={`text-[10px] font-semibold mt-0.5 ${isActive ? 'text-green-600' : 'text-gray-400'}`}>
              {tab.label}
            </span>
            {isActive && (
              <span className="absolute bottom-0 w-8 h-0.5 bg-green-600 rounded-full" />
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}
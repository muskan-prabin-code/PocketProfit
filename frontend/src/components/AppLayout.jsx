import BottomNav from './BottomNav'
import DesktopSidebar from './DesktopSidebar'

export default function AppLayout({ children, title, action }) {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop sidebar — hidden on mobile */}
      <DesktopSidebar />

      {/* Main content area — shifts right on desktop */}
      <div className="md:ml-64">
        {/* Top header */}
        {title && (
          <header className="sticky top-0 z-30 bg-white border-b border-gray-100 px-4 py-3
                             flex items-center justify-between shadow-sm md:px-8">
            <h1 className="text-lg font-bold text-gray-900">{title}</h1>
            {action && <div>{action}</div>}
          </header>
        )}

        {/* Page content — padded for bottom nav on mobile, normal on desktop */}
        <main className="pb-24 px-4 pt-4 md:pb-8 md:px-8 md:pt-6 max-w-5xl">
          {children}
        </main>

        {/* Bottom nav — mobile only */}
        <BottomNav />
      </div>
    </div>
  )
}
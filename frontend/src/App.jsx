import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './context/AuthContext'
import api from './services/api'

import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import OnboardingPage from './pages/OnboardingPage'
import AdminPage from './pages/AdminPage'
import ComplaintButton from './components/ComplaintButton'

// ── Solo Entrepreneur pages ───────────────────────────────────────────────
import DashboardPage from './pages/DashboardPage'
import SoloSalesPage from './pages/SoloSalesPage'
import SoloExpensesPage from './pages/SoloExpensesPage'
import SoloInventoryPage from './pages/SoloInventoryPage'
import SoloReportsPage from './pages/SoloReportsPage'
import SoloInsightsPage from './pages/SoloInsightsPage'
import SoloProfilePage from './pages/SoloProfilePage'

// ── Street Vendor pages ───────────────────────────────────────────────────
import VendorDashboardPage from './pages/VendorDashboardPage'
import VendorSalesPage from './pages/VendorSalesPage'
import VendorExpensesPage from './pages/VendorExpensesPage'
import VendorInventoryPage from './pages/VendorInventoryPage'
import VendorReportsPage from './pages/VendorReportsPage'
import VendorInsightsPage from './pages/VendorInsightsPage'
import VendorProfilePage from './pages/VendorProfilePage'

// ─────────────────────────────────────────────────────────────────────────
// Route Guards
// ─────────────────────────────────────────────────────────────────────────

function PrivateRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading)
    return (
      <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{ textAlign:'center' }}>
          <div
            style={{
              width:44,
              height:44,
              border:'4px solid #CCFBF1',
              borderTop:'4px solid #0D9488',
              borderRadius:'50%',
              animation:'spin .8s linear infinite',
              margin:'0 auto 12px'
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
          <p style={{ color:'#0F766E', fontSize:14, fontWeight:600, fontFamily:'DM Sans, sans-serif' }}>
            Loading PocketProfit…
          </p>
        </div>
      </div>
    )

  return user ? children : <Navigate to="/login" replace />
}

function AdminRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />

  return children
}

/**
 * RoleRoute
 * street_vendor → vendorPage
 * solo_entrepreneur → entrepreneurPage
 */

function RoleRoute({ vendorPage, entrepreneurPage }) {
  const { user } = useAuth()
  return user?.role === 'street_vendor' ? vendorPage : entrepreneurPage
}

// ─────────────────────────────────────────────────────────────────────────
// App Routes
// ─────────────────────────────────────────────────────────────────────────

function AppRoutes() {
  const { user } = useAuth()

  useEffect(() => {
    if (user) api.post('/api/track', { feature: 'app_open' }).catch(() => {})
  }, [user])

  return (
    <>
      <Routes>

        {/* Public */}

        <Route
          path="/login"
          element={!user ? <LoginPage /> : <Navigate to="/dashboard" replace />}
        />

        <Route
          path="/register"
          element={!user ? <RegisterPage /> : <Navigate to="/dashboard" replace />}
        />

        <Route
          path="/forgot-password"
          element={!user ? <ForgotPasswordPage /> : <Navigate to="/dashboard" replace />}
        />

        <Route path="/onboarding" element={<OnboardingPage />} />

        {/* Dashboard */}

        <Route path="/dashboard" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorDashboardPage />}
              entrepreneurPage={<DashboardPage />}
            />
          </PrivateRoute>
        }/>

        {/* Sales */}

        <Route path="/sales" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorSalesPage />}
              entrepreneurPage={<SoloSalesPage />}
            />
          </PrivateRoute>
        }/>

        {/* Expenses */}

        <Route path="/expenses" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorExpensesPage />}
              entrepreneurPage={<SoloExpensesPage />}
            />
          </PrivateRoute>
        }/>

        {/* Inventory */}

        <Route path="/inventory" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorInventoryPage />}
              entrepreneurPage={<SoloInventoryPage />}
            />
          </PrivateRoute>
        }/>

        {/* Reports */}

        <Route path="/reports" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorReportsPage />}
              entrepreneurPage={<SoloReportsPage />}
            />
          </PrivateRoute>
        }/>

        {/* Insights */}

        <Route path="/insights" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorInsightsPage />}
              entrepreneurPage={<SoloInsightsPage />}
            />
          </PrivateRoute>
        }/>

        {/* Profile */}

        <Route path="/profile" element={
          <PrivateRoute>
            <RoleRoute
              vendorPage={<VendorProfilePage />}
              entrepreneurPage={<SoloProfilePage />}
            />
          </PrivateRoute>
        }/>

        {/* Admin */}

        <Route path="/admin" element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }/>

        {/* Fallback */}

        <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />

      </Routes>

      {user && user.role !== 'admin' && <ComplaintButton />}
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Root
// ─────────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster
          position="top-center"
          toastOptions={{
            duration:3000,
            style:{ borderRadius:'12px', fontWeight:600, fontSize:'13px' }
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  )
}
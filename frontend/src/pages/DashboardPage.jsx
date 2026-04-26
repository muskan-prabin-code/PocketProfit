import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import EntrepreneurDashboardPage from './EntrepreneurDashboardPage'
import VendorDashboardPage from './VendorDashboardPage'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate  = useNavigate()

  useEffect(() => {
    if (user?.role === 'admin') {
      navigate('/admin', { replace: true })
    }
  }, [user, navigate])

  if (user?.role === 'admin')             return null
  if (user?.role === 'solo_entrepreneur') return <EntrepreneurDashboardPage />
  return <VendorDashboardPage />
}
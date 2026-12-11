import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import LoadingState from './LoadingState'

export default function ProtectedRoute() {
  const { token, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingState label="Restoring your session..." />
  if (!token) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { VehicleProvider } from './context/VehicleContext'
import { TripProvider } from './context/TripContext'
import { LoadingScreen } from './components/ui/LoadingSpinner'

// Auth Pages (Lazy-loaded)
const LoginPage = lazy(() => import('./pages/LoginPage'))
const SignupPage = lazy(() => import('./pages/SignupPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))

// Protected Pages (Lazy-loaded)
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const VehiclesPage = lazy(() => import('./pages/VehiclesPage'))
const AddVehiclePage = lazy(() => import('./pages/AddVehiclePage'))
const VehicleDetailPage = lazy(() => import('./pages/VehicleDetailPage'))
const OdometerPage = lazy(() => import('./pages/OdometerPage'))
const ServicePage = lazy(() => import('./pages/ServicePage'))
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'))
const RemindersPage = lazy(() => import('./pages/RemindersPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const TripsPage = lazy(() => import('./pages/TripsPage'))
const AIAssistantPage = lazy(() => import('./pages/AIAssistantPage'))

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <VehicleProvider>
      <TripProvider>
        {children}
      </TripProvider>
    </VehicleProvider>
  )
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
            {/* Public Authentication Routes */}
            <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
            <Route path="/signup" element={<PublicRoute><SignupPage /></PublicRoute>} />
            <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Protected Application Routes */}
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/vehicles" element={<ProtectedRoute><VehiclesPage /></ProtectedRoute>} />
            <Route path="/vehicles/new" element={<ProtectedRoute><AddVehiclePage /></ProtectedRoute>} />
            <Route path="/vehicles/:id" element={<ProtectedRoute><VehicleDetailPage /></ProtectedRoute>} />
            <Route path="/odometer" element={<ProtectedRoute><OdometerPage /></ProtectedRoute>} />
            <Route path="/service" element={<ProtectedRoute><ServicePage /></ProtectedRoute>} />
            <Route path="/expenses" element={<ProtectedRoute><ExpensesPage /></ProtectedRoute>} />
            <Route path="/reminders" element={<ProtectedRoute><RemindersPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/trips" element={<ProtectedRoute><TripsPage /></ProtectedRoute>} />
            <Route path="/assistant" element={<ProtectedRoute><AIAssistantPage /></ProtectedRoute>} />

            {/* Fallback routes */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}



import { Routes, Route, Navigate } from 'react-router-dom'

import PublicLayout from '../layouts/PublicLayout'
import Home from '../pages/Home'
import Dashboard from '../pages/Dashboard'
import TeacherDashboard from '../pages/TeacherDashboard'
import Login from '../features/auth/Login'
import Register from '../features/auth/Register'

function AppRoutes() {
  return (
    <Routes>
      {/* Public Pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Student Dashboard - Demo Access */}
      <Route
        path="/dashboard"
        element={<Dashboard />}
      />

      {/* Teacher Dashboard - Demo Access */}
      <Route
        path="/teacher/dashboard"
        element={<TeacherDashboard />}
      />

      {/* Backward Compatibility */}
      <Route
        path="/teacher-dashboard"
        element={<Navigate to="/teacher/dashboard" replace />}
      />

      {/* Default Route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes

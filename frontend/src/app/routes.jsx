import { Routes, Route } from 'react-router-dom'

import PublicLayout from '../layouts/PublicLayout'
import Home from '../pages/Home'
import Dashboard from '../pages/Dashboard'
import Login from '../features/auth/Login'
import Register from '../features/auth/Register'

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route path="/dashboard" element={<Dashboard />} />

      <Route path="*" element={<Home />} />
    </Routes>
  )
}

export default AppRoutes
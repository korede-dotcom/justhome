import React, { useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import ShopCollectionsPage from './pages/ShopCollectionsPage'

// Shop-only application for buy.justhomeinterior.com
const ShopApp: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()

  // Redirect to /shop if on root path
  useEffect(() => {
    if (location.pathname === '/') {
      navigate('/shop', { replace: true })
    }
  }, [location.pathname, navigate])

  return (
    <div className="min-h-screen bg-gray-50">
      <Routes>
        {/* Default route shows shop directly */}
        <Route path="/" element={<ShopCollectionsPage />} />

        {/* Shop route */}
        <Route path="/shop" element={<ShopCollectionsPage />} />

        {/* Catch all other routes and redirect to shop */}
        <Route path="*" element={<Navigate to="/shop" replace />} />
      </Routes>

      {/* Toast notifications */}
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          duration: 4000,
        }}
      />
    </div>
  )
}

export default ShopApp

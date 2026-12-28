import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { buildUrl } from './api/client'
import { ToastHost } from './components/ToastHost'
import { AdminLayout } from './layouts/AdminLayout'
import { AdvertisementsPage } from './pages/AdvertisementsPage'
import { HomeMainBannerEditorPage } from './pages/ads/HomeMainBannerEditorPage'
import { AppsPage } from './pages/AppsPage'
import { AppAnalyticsPage } from './pages/AppAnalytics'
import { DashboardPage } from './pages/DashboardPage'
import { DeliveryPartnersPage } from './pages/DeliveryPartnersPage'
import { OrdersPage } from './pages/OrdersPage'
import { AdditionalChargesPage } from './pages/AdditionalChargesPage'
import { PlatformControlPage } from './pages/PlatformControlPage'
import { ProductsPage } from './pages/ProductsPage'
import { ReviewsPage } from './pages/ReviewsPage'
import { SecurityOpsPage } from './pages/SecurityOpsPage'
import { ServicesPage } from './pages/ServicesPage'
import { ServiceStudioPage } from './pages/ServiceStudioPage'
import { TechniciansPage } from './pages/TechniciansPage'
import { RequestsPage } from './pages/RequestsPage'
import { BookingsPage } from './pages/BookingsPage'
import { BroadcastsPage } from './pages/BroadcastsPage'
import { AdminSession } from './AdminSession'
import { DiscoveryStudio } from './components/discovery/DiscoveryStudio'
import { AdminsPage } from './pages/AdminsPage'
import './styles/admin.css'
import './styles/access.css'
import './styles/records.css'
import './styles/appAnalytics.css'

export default function App() {
  if (import.meta.env.PROD && !sessionStorage.getItem('fixoni-access')) {
    return <main style={{maxWidth: 400, margin: '15vh auto', padding: 24}}>
      <h1>Fixoni Admin</h1>
      <form onSubmit={async event => {
        event.preventDefault()
        const input = event.currentTarget.elements.namedItem('access') as HTMLInputElement
        const key = input.value.trim()
        try {
          const response = await fetch(buildUrl('health'), { headers: { 'x-api-key': key } })
          if (!response.ok || (await response.json()).success !== true) throw new Error()
          sessionStorage.setItem('fixoni-access', key)
          window.location.reload()
        } catch {
          input.setCustomValidity('Check your API key and server availability.')
          input.reportValidity()
        }
      }}>
        <label>API key <input name="access" type="password" required autoComplete="off"
          onInput={e => e.currentTarget.setCustomValidity('')} /></label>
        <button type="submit">Continue to sign in</button>
      </form>
    </main>
  }
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <ToastHost />
      <AdminSession>
        <Routes>
          <Route path="advertisements/home-main-banner" element={<HomeMainBannerEditorPage />} />
          <Route path="advertisements/discovery" element={<DiscoveryStudio />} />
          <Route path="services/:serviceId/studio" element={<ServiceStudioPage />} />
          <Route element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="analytics" element={<AppAnalyticsPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="advertisements" element={<AdvertisementsPage />} />
            <Route path="broadcasts" element={<BroadcastsPage />} />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="additional-charges" element={<AdditionalChargesPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="platform" element={<PlatformControlPage />} />
            <Route path="security" element={<SecurityOpsPage />} />
            <Route path="technicians" element={<TechniciansPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="delivery-partners" element={<DeliveryPartnersPage />} />
            <Route path="admins" element={<AdminsPage />} />
            <Route path="apps" element={<AppsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AdminSession>
    </BrowserRouter>
  )
}


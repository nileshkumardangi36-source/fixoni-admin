import { BrandMark } from '../AdminSession'
import { useAdmin } from '../adminContext'
import { useAppConnections } from '../appConnections'
import { Users, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ChartColumn,
  PanelsTopLeft,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Wrench,
  Truck,
  Smartphone,
  MessageSquareQuote,
  Megaphone,
  Plus,
  Layers,
  Ticket,
  FolderTree,
  Tags,
  SlidersHorizontal,
  Shield,
  Receipt,
  Inbox,
  CalendarDays,
  BellRing,
  History,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'

export const CREATE_AD_EVENT = 'admin:create-ad'
export const CREATE_COUPON_EVENT = 'admin:create-coupon'
export const VIEW_COUPONS_EVENT = 'admin:view-coupons'
export const VIEW_CATEGORIES_EVENT = 'admin:view-categories'
export const VIEW_BRANDS_EVENT = 'admin:view-brands'
export const VIEW_SERVICE_CATEGORIES_EVENT = 'admin:view-service-categories'
export const CREATE_BROADCAST_EVENT = 'admin:create-broadcast'
export const VIEW_BROADCAST_HISTORY_EVENT = 'admin:view-broadcast-history'

export function requestCreateAd() {
  window.dispatchEvent(new CustomEvent(CREATE_AD_EVENT))
}

export function requestCreateCoupon() {
  window.dispatchEvent(new CustomEvent(CREATE_COUPON_EVENT))
}

export function requestViewCoupons() {
  window.dispatchEvent(new CustomEvent(VIEW_COUPONS_EVENT))
}

export function requestViewCategories() {
  window.dispatchEvent(new CustomEvent(VIEW_CATEGORIES_EVENT))
}

export function requestViewBrands() {
  window.dispatchEvent(new CustomEvent(VIEW_BRANDS_EVENT))
}

export function requestViewServiceCategories() {
  window.dispatchEvent(new CustomEvent(VIEW_SERVICE_CATEGORIES_EVENT))
}

export function requestCreateBroadcast() {
  window.dispatchEvent(new CustomEvent(CREATE_BROADCAST_EVENT))
}

export function requestViewBroadcastHistory() {
  window.dispatchEvent(new CustomEvent(VIEW_BROADCAST_HISTORY_EVENT))
}

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/analytics', label: 'Analytics', icon: ChartColumn },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/advertisements', label: 'Advertisement', icon: Megaphone },
  { to: '/advertisements/discovery', label: 'Content studios', icon: PanelsTopLeft },
  { to: '/broadcasts', label: 'Broadcast', icon: BellRing },
  { to: '/reviews', label: 'Customer reviews', icon: MessageSquareQuote },
  { to: '/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/additional-charges', label: 'Additional charges', icon: Receipt },
  { to: '/services', label: 'Services', icon: Layers },
  { to: '/platform', label: 'Platform Control', icon: SlidersHorizontal },
  { to: '/security', label: 'Security & Analytics', icon: Shield },
  { to: '/technicians', label: 'Service Partners', icon: Wrench },
  { to: '/requests', label: 'Requests', icon: Inbox },
  { to: '/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/delivery-partners', label: 'Delivery Partners', icon: Truck },
  { to: '/admins', label: 'Admins', icon: Users },
  { to: '/apps', label: 'Connected Apps', icon: Smartphone },
]

const titles: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Operations Dashboard',
    subtitle: 'Control Ecommerce, Service Partner, and Delivery partner apps from one place.',
  },
  '/products': {
    title: 'Products',
    subtitle: 'Manage catalog shown in Ecommerce-android.',
  },
  '/advertisements': {
    title: 'Advertisement',
    subtitle: 'Create, customize, and publish banners for the customer app.',
  },
  '/broadcasts': {
    title: 'Broadcast',
    subtitle: 'Manage push notifications for the Customer and Technician apps.',
  },
  '/reviews': {
    title: 'Customer reviews',
    subtitle: 'Approve reviews and control auto-approve + rating bar visibility.',
  },
  '/orders': {
    title: 'Orders',
    subtitle: 'View order details, payments and delivery progress.',
  },
  '/additional-charges': {
    title: 'Additional charges',
    subtitle: 'Create extra product and service fees that appear in cart totals and booking notes.',
  },
  '/services': {
    title: 'Services',
    subtitle: 'Manage service catalog for Service Partner applications.',
  },
  '/platform': {
    title: 'Platform Control',
    subtitle: 'Tune dispatch, tiers, fulfillment, gamification, and reliability without code changes.',
  },
  '/analytics': { title: 'App analytics', subtitle: 'Audience, activity and payments across Fixoni.' },
  '/security': {
    title: 'Security & Analytics',
    subtitle: 'Ops analytics, admin audit trail, and abuse signal review.',
  },
  '/technicians': {
    title: 'Service Partners',
    subtitle: 'Manage partners using the Service Partner app.',
  },
  '/requests': {
    title: 'Requests',
    subtitle: 'Review location change and account deletion requests.',
  },
  '/bookings': {
    title: 'Bookings',
    subtitle: 'Search and inspect live customer service bookings, payment, and fulfillment.',
  },
  '/delivery-partners': {
    title: 'Delivery Partners',
    subtitle: 'Manage riders using Delivery-partner-android.',
  },
  '/admins': { title: 'Admins', subtitle: 'Manage sign-in, section access and permissions.' },
  '/apps': {
    title: 'Connected Apps',
    subtitle: 'An app is connected when at least one signed-in device has a live connection to this server.',
  },
}

const SIDEBAR_STORAGE_KEY = 'prakash-admin:sidebar-collapsed'

export function AdminLayout() {
  const { pathname } = useLocation()
  const { account, can, logout } = useAdmin()
  const connections = useAppConnections()
  const count = connections ? Object.values(connections).filter(Boolean).length : 0
  const summary = connections === undefined ? 'Checking connections…' : !connections ? 'Status unavailable'
    : count === 0 ? 'Apps disconnected' : count + ' of 3 apps connected'
  const online = connections && [
    connections.customer && 'Shop', connections.technician && 'Service', connections.delivery_partner && 'Delivery',
  ].filter(Boolean).join(' · ')
  const description = connections ? online || 'No active sessions' : connections === null ? 'Cannot verify live sessions' : 'Live app sessions'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const meta = titles[pathname] ?? titles['/']
  const onAdsPage = pathname === '/advertisements'
  const onProductsPage = pathname === '/products' || pathname.startsWith('/products/')
  const onServicesPage = pathname === '/services' || pathname.startsWith('/services/')
  const onBroadcastsPage = pathname === '/broadcasts'

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed))
    } catch {
      // The sidebar remains usable when browser storage is unavailable.
    }
  }, [sidebarCollapsed])

  useEffect(() => {
    document.querySelector('.nav a.active')?.scrollIntoView({ block: 'nearest' })
    setMobileSidebarOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined

    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileSidebarOpen(false)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileSidebarOpen])

  return (
    <div
      className={`admin-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}${
        mobileSidebarOpen ? ' sidebar-mobile-open' : ''
      }`}
    >
      <button
        className="sidebar-backdrop"
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => setMobileSidebarOpen(false)}
      />

      <aside className="sidebar" id="admin-sidebar" aria-label="Admin navigation">
        <div className="sidebar-header">
          <div className="brand">
            <BrandMark/>
            <span className="sidebar-brand-copy">
              <strong>Prakash Admin</strong>
              <span>{account.main ? 'Main admin' : 'Admin'}</span>
            </span>
          </div>

          <button
            className="sidebar-icon-button sidebar-collapse-trigger"
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-controls="admin-sidebar"
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>

          <button
            className="sidebar-icon-button sidebar-mobile-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-navigation-scroll">
          <span className="sidebar-section-label">Navigation</span>
          <nav className="nav">
            {navItems.filter(({ to }) => can(to === '/advertisements/discovery' ? 'advertisements.edit' : to.slice(1) || 'dashboard')).map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                aria-label={sidebarCollapsed ? label : undefined}
                title={sidebarCollapsed ? label : undefined}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="sidebar-nav-label">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer" title={summary + ' · ' + description} role="status">
          <span className="sidebar-status-dot" data-state={!connections ? 'unknown' : count === 0 ? 'offline' : count < 3 ? 'partial' : 'online'} aria-hidden="true" />
          <span className="sidebar-footer-copy">
            <strong>{summary}</strong>
            <span>{description}</span>
          </span>
        </div>
        <button className="sidebar-signout" type="button" onClick={logout} title={'Sign out · ' + account.email} aria-label="Sign out">
          <LogOut size={17}/><span className="sidebar-nav-label">Sign out</span>
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-heading">
            <button
              className="topbar-menu-button"
              type="button"
              aria-label="Open navigation"
              aria-controls="admin-sidebar"
              aria-expanded={mobileSidebarOpen}
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <h1>{meta.title}</h1>
              <p>{meta.subtitle}</p>
            </div>
          </div>
          {onBroadcastsPage ? (
            <div className="topbar-actions">
              {can('broadcasts.history') && <button className="btn btn-ghost" type="button" onClick={requestViewBroadcastHistory}>
                <History size={16} /> View History
              </button>}
              {can('broadcasts.edit') && <button className="btn btn-primary" type="button" onClick={requestCreateBroadcast}>
                <Plus size={16} /> Create Broadcast
              </button>}
            </div>
          ) : onAdsPage ? (
            can('advertisements.edit') && <button className="btn btn-primary" type="button" onClick={requestCreateAd}>
              <Plus size={16} /> Create Ads
            </button>
          ) : onProductsPage ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {can('products.categories') && <button
                className="icon-btn topbar-action-icon"
                type="button"
                onClick={requestViewCategories}
                title="View categories"
                aria-label="View categories"
              >
                <FolderTree size={18} />
              </button>}
              {can('products.brands') && <button
                className="icon-btn topbar-action-icon"
                type="button"
                onClick={requestViewBrands}
                title="View brands"
                aria-label="View brands"
              >
                <Tags size={18} />
              </button>}
              {can('products.coupons') && <button className="btn btn-ghost" type="button" onClick={requestViewCoupons}>
                <Ticket size={16} /> View Coupons
              </button>}
              {can('products.coupons') && <button className="btn btn-primary" type="button" onClick={requestCreateCoupon}>
                <Plus size={16} /> Create Coupon
              </button>}
            </div>
          ) : onServicesPage ? (
            can('services.categories') && <button
              className="icon-btn topbar-action-icon"
              type="button"
              onClick={requestViewServiceCategories}
              title="View service categories"
              aria-label="View service categories"
            >
              <FolderTree size={18} />
            </button>
          ) : null}
        </header>
        <main className="content">
          <Outlet context={connections} />
        </main>
      </div>
    </div>
  )
}

import { useOutletContext } from 'react-router-dom'
import type { Connections } from '../appConnections'

export function AppsPage() {
  const connections = useOutletContext<Connections>()
  const apps = [
    {
      connected: connections?.customer,
      name: 'Ecommerce-android',
      stack: 'Flutter',
      role: 'Customer shopping app — products, cart, orders, repairing requests.',
      controls: ['Products', 'Orders', 'Categories', 'Promos'],
    },
    {
      connected: connections?.technician,
      name: 'Service Partner app',
      stack: 'Flutter',
      role: 'Service partners accept and complete service jobs across the platform.',
      controls: ['Service Partners', 'Service jobs', 'Assignments'],
    },
    {
      connected: connections?.delivery_partner,
      name: 'Delivery-partner-android',
      stack: 'Flutter',
      role: 'Riders pick up and deliver customer orders.',
      controls: ['Riders', 'Deliveries', 'Order status'],
    },
  ]

  return (
    <div className="apps-grid">
      {apps.map((app) => (
        <article key={app.name} className="app-card">
          <div className="app-meta">
            <span className="badge brand">{app.stack}</span>
            <span className={'badge ' + (!connections ? 'brand' : app.connected ? 'success' : 'danger')}>
              {connections === undefined ? 'Checking…' : !connections ? 'Unavailable' : app.connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <h3>{app.name}</h3>
          <p>{app.role}</p>
          <div className="app-meta">
            {app.controls.map((item) => (
              <span key={item} className="badge accent">
                {item}
              </span>
            ))}
          </div>
        </article>
      ))}
    </div>
  )
}

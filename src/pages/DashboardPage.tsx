import { useAdmin } from '../adminContext'
import { Link } from 'react-router-dom'
import {
  dashboardStats,
  orders,
  repairJobs,
} from '../data/mockData'

function money(value: number) {
  return `₹${value.toLocaleString('en-IN')}`
}

export function DashboardPage() {
  const { can } = useAdmin()
  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <span>Revenue today</span>
          <strong>{money(dashboardStats.revenueToday)}</strong>
        </div>
        <div className="stat-card">
          <span>Orders today</span>
          <strong>{dashboardStats.ordersToday}</strong>
        </div>
        <div className="stat-card">
          <span>Open repair jobs</span>
          <strong>{dashboardStats.openRepairJobs}</strong>
        </div>
        <div className="stat-card">
          <span>Active service partners</span>
          <strong>{dashboardStats.activeTechnicians}</strong>
        </div>
        <div className="stat-card">
          <span>Active riders</span>
          <strong>{dashboardStats.activeRiders}</strong>
        </div>
        <div className="stat-card">
          <span>Low stock items</span>
          <strong>{dashboardStats.lowStockProducts}</strong>
        </div>
      </div>

      <div className="panel-grid">
        <section className="panel">
          <div className="panel-header">
            <h2>Latest orders</h2>
            <Link className="btn btn-ghost" hidden={!can('orders')} to="/orders">
              View all
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 4).map((order) => (
                  <tr key={order.id}>
                    <td>{order.id}</td>
                    <td>{order.customer}</td>
                    <td>{money(order.total)}</td>
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Repair jobs</h2>
            <Link className="btn btn-ghost" hidden={!can('technicians')} to="/technicians">
              Manage
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Service Partner</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {repairJobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <div>{job.title}</div>
                      <small style={{ color: 'var(--muted)' }}>{job.customer}</small>
                    </td>
                    <td>{job.technician ?? 'Unassigned'}</td>
                    <td>
                      <StatusBadge status={job.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: 'warning',
    confirmed: 'brand',
    out_for_delivery: 'accent',
    delivered: 'success',
    cancelled: 'danger',
    assigned: 'brand',
    in_progress: 'accent',
    completed: 'success',
  }
  return <span className={`badge ${map[status] ?? 'brand'}`}>{status.replaceAll('_', ' ')}</span>
}

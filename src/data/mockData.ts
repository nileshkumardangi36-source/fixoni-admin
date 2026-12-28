import type {
  MockDeliveryPartner,
  MockProduct,
  Order,
  RepairJob,
  Technician,
} from '../types'

export const products: MockProduct[] = [
  { id: 'P-101', name: 'Samsung Split AC 1.5 Ton', category: 'Appliances', price: 34999, stock: 18, status: 'active' },
  { id: 'P-102', name: 'LG Front Load Washer', category: 'Appliances', price: 28999, stock: 9, status: 'active' },
  { id: 'P-103', name: 'Philips Mixer Grinder', category: 'Kitchen', price: 3499, stock: 42, status: 'active' },
  { id: 'P-104', name: 'Boat Airdopes 141', category: 'Electronics', price: 1299, stock: 0, status: 'draft' },
  { id: 'P-105', name: 'Prestige Induction Cooktop', category: 'Kitchen', price: 2499, stock: 27, status: 'active' },
]

export const orders: Order[] = [
  { id: 'ORD-8821', customer: 'Suresh Mehta', total: 2499, status: 'out_for_delivery', items: 3, createdAt: '2026-07-31', deliveryPartner: 'Vikram Rider' },
  { id: 'ORD-8825', customer: 'Kavita Singh', total: 1299, status: 'confirmed', items: 1, createdAt: '2026-07-31', deliveryPartner: 'Vikram Rider' },
  { id: 'ORD-8830', customer: 'Mohit Jain', total: 899, status: 'pending', items: 2, createdAt: '2026-07-31' },
  { id: 'ORD-8810', customer: 'Anjali Rao', total: 599, status: 'delivered', items: 1, createdAt: '2026-07-30', deliveryPartner: 'Aman Delivery' },
  { id: 'ORD-8801', customer: 'Ritesh Shah', total: 34999, status: 'cancelled', items: 1, createdAt: '2026-07-29' },
]

export const technicians: Technician[] = [
  { id: 'TECH-01', name: 'Ravi', phone: '+91 90000 11111', specialty: 'AC & Fridge', status: 'busy', jobsToday: 3, rating: 4.8 },
  { id: 'TECH-02', name: 'Sanjay', phone: '+91 90000 33333', specialty: 'Washing Machine', status: 'active', jobsToday: 1, rating: 4.6 },
  { id: 'TECH-03', name: 'Imran', phone: '+91 90000 44444', specialty: 'Microwave & Kitchen', status: 'inactive', jobsToday: 0, rating: 4.4 },
]

export const deliveryPartners: MockDeliveryPartner[] = [
  { id: 'DLV-01', name: 'Vikram Rider', phone: '+91 90000 22222', vehicle: 'Bike · MP09 AB 1234', status: 'busy', deliveriesToday: 4, rating: 4.9 },
  { id: 'DLV-02', name: 'Aman Delivery', phone: '+91 90000 55555', vehicle: 'Bike · MP09 CD 5678', status: 'active', deliveriesToday: 2, rating: 4.7 },
  { id: 'DLV-03', name: 'Deepak Express', phone: '+91 90000 66666', vehicle: 'Scooter · MP09 EF 9012', status: 'inactive', deliveriesToday: 0, rating: 4.5 },
]

export const repairJobs: RepairJob[] = [
  { id: 'JOB-1001', title: 'AC Repair & Gas Refill', customer: 'Rahul Sharma', technician: 'Ravi', status: 'pending', amount: 899 },
  { id: 'JOB-1002', title: 'Washing Machine Service', customer: 'Priya Verma', technician: 'Sanjay', status: 'assigned', amount: 499 },
  { id: 'JOB-1003', title: 'Refrigerator Diagnosis', customer: 'Amit Patel', technician: 'Ravi', status: 'in_progress', amount: 699 },
  { id: 'JOB-1004', title: 'Microwave Installation', customer: 'Neha Gupta', status: 'completed', amount: 299 },
]

export const dashboardStats = {
  revenueToday: 48696,
  ordersToday: 12,
  activeTechnicians: 2,
  activeRiders: 2,
  openRepairJobs: 3,
  lowStockProducts: 1,
}

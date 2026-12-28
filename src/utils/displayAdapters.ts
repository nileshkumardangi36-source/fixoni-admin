// ─── Unit converters ───────────────────────────────────────────────
export function msToMinutes(ms: number): number {
  return Math.round(ms / 60000)
}
export function minutesToMs(min: number): number {
  return min * 60000
}
export function decimalToPercent(d: number): number {
  return Math.round(d * 100)
}
export function percentToDecimal(p: number): number {
  return p / 100
}

// ─── Weight factor labels & descriptions ───────────────────────────
export const WEIGHT_LABELS: Record<string, { label: string; description: string }> = {
  distance: {
    label: 'Distance',
    description: 'Preference given to providers closer to the customer location',
  },
  expertise: {
    label: 'Expertise',
    description: 'Importance of skill match for the requested service',
  },
  availability: {
    label: 'Availability',
    description: 'Priority given to providers who are currently free',
  },
  reliability: {
    label: 'Reliability',
    description: 'Weight of operational reliability history',
  },
  ratingConfidence: {
    label: 'Rating confidence',
    description: 'Importance of having a reliable rating history (more reviews = higher confidence)',
  },
  workload: {
    label: 'Current workload',
    description: 'How much to penalise providers with existing active assignments',
  },
  responseBehaviour: {
    label: 'Response behaviour',
    description: 'Historical signal of how quickly the provider responds to offers',
  },
}

// ─── Reliability weight labels ─────────────────────────────────────
export const RELIABILITY_LABELS: Record<string, { label: string; description: string }> = {
  completionRate: {
    label: 'Completion rate',
    description: 'Proportion of accepted jobs that are successfully completed',
  },
  cancellationRate: {
    label: 'Cancellation behaviour',
    description: 'Impact of provider-initiated cancellations on reliability score',
  },
  responseBehaviour: {
    label: 'Response behaviour',
    description: 'Timeliness in responding to dispatch offers',
  },
  punctuality: {
    label: 'Punctuality',
    description: 'Adherence to scheduled arrival/completion times',
  },
  operationalConsistency: {
    label: 'Operational consistency',
    description: 'Day-to-day consistency in service quality and operations',
  },
}

// ─── Tier expansion modes ──────────────────────────────────────────
export const TIER_MODE_OPTIONS = [
  { value: 'nearest', label: 'Nearest', description: 'Search closest providers by location' },
  { value: 'district', label: 'District', description: 'Expand to full district/city area' },
  { value: 'radius', label: 'Custom radius', description: 'Search within a specific kilometer radius' },
]

// ─── Fulfillment types ─────────────────────────────────────────────
export const FULFILLMENT_LABELS: Record<string, { label: string; description: string }> = {
  HOME_VISIT: {
    label: 'Home Visit',
    description: 'Provider visits customer location to complete the service on-site',
  },
  CUSTOMER_TO_WORKSHOP: {
    label: 'Repair Pickup & Return',
    description: 'Pickup from customer → workshop repair → return delivery lifecycle',
  },
  WORKSHOP_TO_CUSTOMER: {
    label: 'Workshop + Delivery',
    description: 'Work is processed at workshop and delivered to customer',
  },
}

// ─── Fulfillment flags ─────────────────────────────────────────────
export const FLAG_LABELS: Record<string, { label: string; description: string }> = {
  requiresDelivery: {
    label: 'Delivery',
    description: 'Service requires delivery of item to customer',
  },
  requiresCustomerPickup: {
    label: 'Customer Pickup',
    description: 'Item needs to be picked up from the customer',
  },
  requiresReturnDelivery: {
    label: 'Return Delivery',
    description: 'Repaired/processed item is delivered back to customer',
  },
  requiresInspection: {
    label: 'Inspection',
    description: 'Inspection step required before starting work',
  },
  requiresApproval: {
    label: 'Approval',
    description: 'Customer approval needed before proceeding with work',
  },
}

// ─── Dispatch event labels ─────────────────────────────────────────
export const DISPATCH_EVENT_LABELS: Record<string, string> = {
  OFFER_CREATED: 'Offer sent to provider',
  TIER_OPENED: 'Search tier expanded',
  SESSION_STARTED: 'Dispatch session started',
  OFFER_EXPIRED: 'Provider offer expired',
  OFFER_ACCEPTED: 'Offer accepted by provider',
  ASSIGN_COMPENSATED: 'Compensated assignment',
  NO_PROVIDERS_FOUND: 'No providers found',
}

// ─── Lifecycle event labels ────────────────────────────────────────
export const LIFECYCLE_EVENT_LABELS: Record<string, string> = {
  CREATE: 'Booking created',
  START_TIER_1: 'Tier 1 search started',
  ASSIGN_PROVIDER: 'Provider assigned',
  FULFILLMENT_COMPLETED: 'Fulfillment completed',
  RESET_CUSTOMER_SEARCH: 'Customer search reset',
  EXPIRE: 'Booking expired',
  RESUME_TIER_2: 'Tier 2 search resumed',
  PROVIDER_CANCEL: 'Provider cancelled',
  MARK_NO_PROVIDER: 'Marked no provider available',
  REDISPATCH: 'Re-dispatched',
}

// ─── Booking status labels ─────────────────────────────────────────
export const BOOKING_STATUS_LABELS: Record<string, string> = {
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
  IN_PROGRESS: 'In Progress',
  PENDING: 'Pending',
  CANCELLED: 'Cancelled',
}

// ─── Outbox status labels ──────────────────────────────────────────
export const OUTBOX_STATUS_LABELS: Record<string, string> = {
  done: 'Delivered',
  pending: 'Pending',
  processing: 'Processing',
  failed: 'Failed',
}

// ─── Abuse signal types ────────────────────────────────────────────
export const ABUSE_TYPE_LABELS: Record<string, string> = {
  AUTH_BURST: 'Too many authentication attempts',
  RATE_LIMIT: 'Rate limit exceeded',
  SUSPICIOUS_LOCATION: 'Suspicious location access',
  MULTIPLE_DEVICES: 'Multiple device login',
}

// ─── Audit action labels ───────────────────────────────────────────
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  ABUSE_SIGNAL_REVIEW: 'Abuse signal reviewed',
  SERVICE_UPDATE: 'Service updated',
  SERVICE_CREATE: 'Service created',
  TECHNICIAN_APPROVE: 'Technician approved',
  TECHNICIAN_REJECT: 'Technician rejected',
  TECHNICIAN_DELETE: 'Technician account deleted',
  TECHNICIAN_DELETION_REQUEST_DISMISS: 'Deletion request dismissed',
  DELIVERY_PARTNER_APPROVE: 'Delivery partner approved',
  PLATFORM_UPDATE: 'Platform settings updated',
}

// ─── Gamification event labels ─────────────────────────────────────
export const XP_EVENT_LABELS: Record<string, string> = {
  SERVICE_VERIFIED_COMPLETED: 'Service completed & verified',
  RATING_SUBMITTED: 'Customer rating submitted',
  STREAK_BONUS: 'Streak bonus awarded',
  REFERRAL_COMPLETED: 'Referral completed',
}

// Helper to get a label with fallback
export function getLabel(map: Record<string, string>, key: string): string {
  return map[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

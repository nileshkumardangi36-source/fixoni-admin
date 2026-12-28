export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'

export type PartnerStatus = 'active' | 'inactive' | 'busy'

export interface NamedRef {
  id: string
  name: string
  slug: string
  image: string
}

export interface ColorVariant {
  name: string
  hex?: string
  price?: number | null
  images: string[]
}

export interface Category {
  id: string
  name: string
  slug: string
  image: string
  displayOrder?: number
}

export interface ServiceCategory {
  id: string
  name: string
  slug: string
  image: string
  color: string
  displayOrder?: number
}

export interface Brand {
  id: string
  name: string
  slug: string
  image: string
  displayOrder?: number
}

export interface ProductCoupon {
  id?: string
  code: string
  title?: string
  description?: string
  discountType: 'percent' | 'flat'
  discountValue: number
  visibility: 'hidden' | 'unhidden'
  minOrderAmount?: number
  maxDiscount?: number | null
  isActive?: boolean
}

export interface AdditionalCharge {
  id: string
  scope: 'product' | 'service'
  name: string
  amount: number
  minCartValue: number | null
  maxCartValue: number | null
  isActive: boolean
  categoryIds: string[]
  appliesToAllCategories: boolean
  shareWithProvider: boolean
  categoryNames: string[]
  createdAt?: string
  updatedAt?: string
}

export type AdditionalChargeInput = {
  scope: 'product' | 'service'
  name: string
  amount: number
  minCartValue?: number | null
  maxCartValue?: number | null
  isActive?: boolean
  categoryIds?: string[]
  appliesToAllCategories?: boolean
  shareWithProvider?: boolean
}

export interface Product {
  id: string
  name: string
  slug: string
  description: string
  price: number
  mrp?: number | null
  stock: number
  status: 'active' | 'draft'
  images: string[]
  tags: string[]
  colors: ColorVariant[]
  coupons: ProductCoupon[]
  category: NamedRef | null
  brand: NamedRef | null
  categoryName?: string
  brandName?: string
  createdAt?: string
  updatedAt?: string
}

export type ProductInput = {
  name: string
  description?: string
  price: number
  mrp?: number | null
  stock?: number
  status?: 'active' | 'draft'
  images: string[]
  category: string | null
  brand?: string | null
  tags?: string[]
  colors?: ColorVariant[]
  coupons?: ProductCoupon[]
}

/** Legacy mock shape used by dashboard mock tables */
export interface MockProduct {
  id: string
  name: string
  category: string
  price: number
  stock: number
  status: 'active' | 'draft'
}

export interface Order {
  id: string
  customer: string
  total: number
  status: OrderStatus
  items: number
  createdAt: string
  deliveryPartner?: string
}

export interface Technician {
  id: string
  name: string
  phone: string
  specialty: string
  status: PartnerStatus
  jobsToday: number
  rating: number
}

/** Legacy mock shape used by dashboard demos */
export interface MockDeliveryPartner {
  id: string
  name: string
  phone: string
  vehicle: string
  status: PartnerStatus
  deliveriesToday: number
  rating: number
}

export interface RepairJob {
  id: string
  title: string
  customer: string
  technician?: string
  status: 'pending' | 'assigned' | 'in_progress' | 'completed'
  amount: number
}

export interface ServiceSubItem {
  id?: string
  name: string
}

export type DispatchTierConfig = {
  key: string
  maxProviders: number
  windowMs: number
  expansion?: {
    mode?: string
    radiusKm?: number
  }
}

export type DispatchConfig = {
  tiers: DispatchTierConfig[]
  scoringWeights?: Record<string, number>
  maxSearchMs?: number
  reDispatchCooldownMinutes?: number
}

export type FulfillmentFlags = Record<string, boolean | string | number>

export interface ServiceDetailsField {
  id: string
  fieldType: 'text' | 'image' | 'video' | 'colour' | 'textarea'
  label: string
  placeholder?: string
  description?: string
  required?: boolean
}

export interface TechnicianService {
  id: string
  name: string
  description: string
  iconUrl: string
  bannerUrl: string
  gridImageUrl?: string
  detailImageUrl: string
  videoUrl: string
  price: number
  discountPrice: number | null
  displayOrder: number
  subServices: ServiceSubItem[]
  category?: ServiceCategory | null
  categoryName?: string
  /** provided = no delivery; not_provided = partner may use delivery */
  homeServiceType: 'provided' | 'not_provided'
  /** 1 = home visit, 2 = workshop+delivery, 3 = repair loop */
  serviceType?: 1 | 2 | 3
  fulfillmentType?: string
  fulfillmentFlags?: FulfillmentFlags
  serviceDetailsSchema?: ServiceDetailsField[]
  dispatchConfig?: DispatchConfig
  defaultServiceRadiusKm?: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export type TechnicianServiceInput = {
  name: string
  description?: string
  iconUrl?: string
  bannerUrl?: string
  gridImageUrl?: string
  detailImageUrl?: string
  videoUrl?: string
  price?: number
  discountPrice?: number | null
  displayOrder?: number
  subServices?: Array<{ name: string }>
  categoryId?: string | null
  homeServiceType?: 'provided' | 'not_provided'
  serviceType?: 1 | 2 | 3
  fulfillmentType?: string
  fulfillmentFlags?: FulfillmentFlags
  serviceDetailsSchema?: ServiceDetailsField[]
  dispatchConfig?: DispatchConfig
  defaultServiceRadiusKm?: number
  isActive?: boolean
}

export type ServiceBookingMode = 'DIRECT' | 'OFFERINGS'
export type ServiceFulfillmentTemplate =
  | 'HOME_VISIT'
  | 'REMOTE_DIGITAL'
  | 'PICKUP_WORKSHOP_RETURN'
  | 'WORKSHOP_TO_CUSTOMER'
  | 'CUSTOM'

export type ServiceBlueprintBasics = {
  name: string
  shortName: string
  categoryId: string | null
  subcategory: string
  internalCode: string
  slug: string
  iconUrl: string
  bannerUrl: string
  detailImageUrl: string
  shortDescription: string
  descriptionHtml: string
  bookingMode: ServiceBookingMode
  fulfillmentTemplate: ServiceFulfillmentTemplate
  visibility: {
    publishedToCustomerApp: boolean
    customerCategoryId: string | null
    customerSubcategory: string
    showInSearch: boolean
    showInAllServices: boolean
    featured: boolean
  }
}

export type StudioSelectionRule = {
  mode: 'SINGLE' | 'MULTIPLE'
  minSelections: number
  maxSelections: number | null
}

export type TimelineSlide = {
  type: 'image' | 'video'
  url: string
  posterUrl?: string
  x?: number
  y?: number
  zoom?: number
  durationSeconds?: number
}

export type ServiceOption = {
  gallery?: TimelineSlide[]
  maxQuantity?: number
  badgeColor?: string
  imageAspectRatio?: '1:1' | '4:3'
  detailedDescription?: string
  contentBlocks?: ServiceContentBlock[]
  id: string
  title: string
  shortDescription: string
  internalKey: string
  thumbnailUrl: string
  badge: string
  contentStyle: 'TEXT' | 'IMAGE' | 'IMAGE_TEXT'
  priceEffect: { type: 'INCLUDED' | 'ADD' | 'SET'; amountMinor: number; regularAmountMinor?: number | null }
}

export type ServiceOptionGroup = {
  id: string
  title: string
  shortDescription: string
  internalKey: string
  selection: {
    type: 'SINGLE' | 'MULTIPLE'
    required: boolean
    minSelections: number
    maxSelections: number | null
  }
  displayStyle: 'HORIZONTAL' | 'GRID' | 'LIST'
  visibility: {
    mode: 'ALWAYS' | 'CONDITIONAL'
    match: 'ALL' | 'ANY'
    conditions: Array<{ id: string; groupId: string; operator: 'EQUALS'; optionId: string }>
  }
  options: ServiceOption[]
}

export type ServiceSubService = {
  id: string
  title: string
  shortDescription: string
  internalKey: string
  media: { layout: 'NONE' | 'SQUARE' | 'BANNER_4_3'; url: string }
  pricing: {
    mode: 'NONE' | 'FIXED' | 'STARTING_FROM' | 'OPTION_BASED' | 'INSPECTION'
    amountMinor: number
    regularAmountMinor?: number | null
  }
  selection: { allowDeselect: boolean }
  optionGroups: ServiceOptionGroup[]
  details: {
    title: string
    shortDescription: string
    heroMediaUrl: string
    gallery?: TimelineSlide[]
    showViewDetails: boolean
    contentBlocks: ServiceContentBlock[]
  }
}

export type ServiceContentMediaItem = {
  id: string
  mediaType: 'IMAGE' | 'VIDEO'
  url: string
  playbackUrl?: string
  publicId?: string
  resourceType?: 'image' | 'video'
  format?: string
  width?: number | null
  height?: number | null
  duration?: number | null
  bytes?: number | null
  posterUrl: string
  alt: string
  eyebrow: string
  title: string
  description: string
}

export type ServiceContentBlock = {
  id: string
  schemaVersion: number
  type: 'CORE_SERVICE_DETAILS' | 'OFFERINGS' | 'RICH_TEXT' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'BULLET_LIST' | 'CHECKLIST' | 'HIGHLIGHT' | 'HORIZONTAL_SLIDER' | 'MIXED_SLIDER' | 'VERTICAL_STICKY_STACK' | 'DIVIDER'
  required?: boolean
  locked?: boolean
  html?: string
  title?: string
  body?: string
  level?: 'SECTION_HEADING' | 'SUBHEADING' | 'BODY'
  url?: string
  playbackUrl?: string
  publicId?: string
  resourceType?: 'image' | 'video'
  format?: string
  width?: number | null
  height?: number | null
  duration?: number | null
  bytes?: number | null
  posterUrl?: string
  aspectRatio?: '4:3' | '16:9' | 'ADAPTIVE'
  alt?: string
  caption?: string
  muted?: boolean
  autoplay?: boolean
  items?: Array<{ id: string; text: string }> | ServiceContentMediaItem[]
  eyebrow?: string
  description?: string
  mediaUrl?: string
  mediaAlt?: string
  settings?: { autoplay: boolean; allowSwipe: boolean; loop: boolean; indicators: boolean; intervalMs: number }
  cards?: ServiceContentMediaItem[]
  stickyOffset?: 'BELOW_APP_BAR'
  spacing?: 'COMPACT' | 'STANDARD' | 'SPACIOUS'
  presentation?: { showCategoryMedia: boolean; showCategoryDescription: boolean; showSubServiceDescription: boolean; showViewDetails: boolean }
}

export type ServiceCustomerPageSection = {
  schemaVersion: number
  blocks: ServiceContentBlock[]
  mainServiceDetails: { enabled: boolean; blocks: ServiceContentBlock[] }
  offeringsFooter: { blocks: ServiceContentBlock[] }
}

export type ServiceOfferingCategory = {
  id: string
  title: string
  shortDescription: string
  internalKey: string
  media: { kind: 'NONE' | 'IMAGE' | 'VIDEO'; url: string; aspectRatio: '4:3' }
  display: { showHeading: boolean; showDescription: boolean }
  subServices: ServiceSubService[]
}

export type ServiceOfferingsSection = {
  schemaVersion: number
  selection: StudioSelectionRule
  categories: ServiceOfferingCategory[]
}

export type ServicePricingSection = {
  schemaVersion: number
  direct: { mode: 'FIXED' | 'STARTING_FROM' | 'INSPECTION'; amountMinor: number; regularAmountMinor?: number | null }
}

export type ServiceBookingInputType = 'SHORT_TEXT' | 'LONG_TEXT' | 'NUMBER' | 'YES_NO' | 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'DROPDOWN' | 'QUANTITY' | 'IMAGE_UPLOAD' | 'VIDEO_UPLOAD' | 'DATE' | 'TIME' | 'DATETIME' | 'COLOR' | 'URL' | 'SECTION' | 'INFO'

export type ServiceBookingInputOption = {
  id: string
  title: string
  shortDescription: string
  imageUrl: string
  badge: string
  contentStyle: 'TEXT' | 'IMAGE' | 'IMAGE_TEXT'
  colorHex: string
  priceEffect: { type: 'NONE' | 'ADD'; amountMinor: number; regularAmountMinor?: number | null }
}

export type ServiceBookingInputField = {
  id: string
  type: ServiceBookingInputType
  label: string
  internalKey: string
  helperText: string
  placeholder: string
  required: boolean
  customerEditable: boolean
  validationMessage: string
  validation: {
    minLength: number
    maxLength: number
    lines: number
    minimum: number | null
    maximum: number | null
    step: number
    unitLabel: string
    minSelections: number
    maxSelections: number
    mediaMin: number
    mediaMax: number
    maxFileSizeMb: number
    allowedMimeTypes: string[]
    minDateRule: 'NONE' | 'TODAY' | 'FUTURE' | 'OFFSET'
    minDateOffsetDays: number
    maxDateOffsetDays: number | null
    timeStart: string
    timeEnd: string
  }
  options: ServiceBookingInputOption[]
  colorMode: 'PRESET' | 'CUSTOM'
  scope: {
    type: 'SERVICE' | 'CATEGORY' | 'SUB_SERVICES' | 'OPTIONS'
    categoryIds: string[]
    subServiceIds: string[]
    optionIds: string[]
  }
  visibility: {
    mode: 'ALWAYS' | 'CONDITIONAL'
    match: 'ALL' | 'ANY'
    conditions: Array<{ id: string; fieldId: string; operator: 'EQUALS' | 'NOT_EQUALS' | 'CONTAINS' | 'SELECTED' | 'GREATER_THAN' | 'LESS_THAN' | 'ANSWERED'; value: unknown }>
  }
  priceEffect: { type: 'NONE' | 'ADD' | 'PER_UNIT'; amountMinor: number; regularAmountMinor?: number | null }
  yesPriceEffect: { type: 'NONE' | 'ADD'; amountMinor: number; regularAmountMinor?: number | null }
  noPriceEffect: { type: 'NONE' | 'ADD'; amountMinor: number; regularAmountMinor?: number | null }
}

export type ServiceBookingInputsSection = {
  schemaVersion: number
  fields: ServiceBookingInputField[]
}

export type ServiceProviderCoverageSection = {
  schemaVersion: number
  configured: boolean
  mainCapability: { id: string; label: string; providerSelectable: boolean }
  coverageMode: 'LOCATION_BASED' | 'LOCATION_FREE'
  subServiceRequirements: Array<{
    subServiceId: string
    mode: 'INHERIT' | 'CAPABILITY'
    capabilityId: string
    capabilityLabel: string
  }>
}

export type ServiceWorkflowNode = {
  id: string
  stableKey: string
  title: string
  type: 'SYSTEM' | 'PROVIDER_ACTION' | 'CUSTOMER_ACTION' | 'WAITING' | 'VERIFICATION' | 'COMPLETION'
  actor: 'SYSTEM' | 'PROVIDER' | 'CUSTOMER'
  domainStatus: string
  nextNodeId?: string
  verificationType?: '' | 'ARRIVAL' | 'COMPLETION' | 'GENERIC'
}

export type ServiceWorkflowCondition = {
  type: 'PAYMENT_READY' | 'SCHEDULE_WINDOW' | 'ASSIGNED_PROVIDER' | 'VERIFICATION_STATUS'
  value?: unknown
  offsetMinutes?: number
  locked?: boolean
}

export type ServiceWorkflowAction = {
  id: string
  stableKey: string
  runtimeKey?: string
  label: string
  actor: 'SYSTEM' | 'PROVIDER' | 'CUSTOMER'
  kind: 'PRIMARY' | 'UTILITY'
  iconKey: 'journey' | 'arrival' | 'check' | 'start' | 'complete' | 'phone' | 'location' | 'review'
  sourceNodeId: string
  targetNodeId: string
  domainEvent: string
  conditions: ServiceWorkflowCondition[]
  verificationType?: '' | 'ARRIVAL' | 'COMPLETION' | 'GENERIC'
  question?: string
  positiveLabel?: string
  negativeLabel?: string
}

export type ServiceWorkflowSection = {
  schemaVersion: number
  configured: boolean
  runtimeMode: 'LEGACY' | 'STUDIO_V1'
  templateKey: string
  name: string
  definitionVersion: number
  initialNodeId: string
  initialRuntimeNodeId: string
  nodes: ServiceWorkflowNode[]
  actions: ServiceWorkflowAction[]
}

export type ServiceTrackingStop = {
  nodeId: string
  visible: boolean
  heading: string
  description: string
  showTimestamp: boolean
}

export type ServiceTrackingSection = {
  schemaVersion: number
  configured: boolean
  audiences: {
    customer: ServiceTrackingStop[]
    provider: ServiceTrackingStop[]
    admin: ServiceTrackingStop[]
  }
}

export type ServiceJobBriefSectionType = 'JOB_SUMMARY' | 'SELECTED_SERVICES' | 'SELECTED_OPTIONS' | 'CUSTOMER_REQUIREMENTS' | 'CUSTOMER_NOTE' | 'CUSTOMER_MEDIA' | 'APPOINTMENT' | 'LOCATION' | 'CUSTOMER_CONTACT' | 'PRICING_SUMMARY' | 'WORKFLOW_STATUS' | 'HEADING_DESCRIPTION' | 'CHECKLIST' | 'IMPORTANT_NOTE' | 'INSTRUCTION_LIST' | 'ATTENTION_CARD'

export type ServiceJobBriefBlock = {
  id: string
  type: ServiceJobBriefSectionType
  title: string
  description: string
  visible: boolean
  required: boolean
  condition: 'ALWAYS' | 'HAS_SERVICES' | 'HAS_OPTIONS' | 'HAS_ANSWERS' | 'HAS_MEDIA' | 'IS_SCHEDULED' | 'LOCATION_BASED' | 'LOCATION_FREE' | 'HAS_NOTE'
  fieldIds: string[]
  items: string[]
  tone: 'INFO' | 'WARNING' | 'CRITICAL'
}

export type ServiceJobBriefSection = {
  schemaVersion: number
  configured: boolean
  sections: ServiceJobBriefBlock[]
}

export type ServiceNotificationDefinition = {
  id: string
  eventKey: string
  audience: 'CUSTOMER' | 'PROVIDER' | 'ADMIN'
  enabled: boolean
  push: boolean
  inApp: boolean
  title: string
  body: string
  imageUrl: string
  tapDestination: 'BOOKING_TRACKING' | 'VERIFICATION_SHEET' | 'PROVIDER_LIVE_PROGRESS' | 'JOB_BRIEF' | 'NONE'
  required: boolean
}

export type ServiceNotificationsSection = {
  schemaVersion: number
  configured: boolean
  definitions: ServiceNotificationDefinition[]
}

export type ServiceStudioSections = {
  basics: ServiceBlueprintBasics
  offerings: ServiceOfferingsSection
  pricing: ServicePricingSection
  customerPage: ServiceCustomerPageSection
  bookingInputs: ServiceBookingInputsSection
  providerCoverage: ServiceProviderCoverageSection
  workflow: ServiceWorkflowSection
  tracking: ServiceTrackingSection
  jobBrief: ServiceJobBriefSection
  notifications: ServiceNotificationsSection
}

export type ServiceStudioValidationIssue = {
  severity: 'error' | 'warning' | 'recommendation'
  code: string
  section: keyof ServiceStudioSections
  title: string
  message: string
  entityId?: string
  field?: string
  suggestedDestination: keyof ServiceStudioSections
  alternateDestination?: keyof ServiceStudioSections
}

export type ServiceReleaseReadiness = {
  ready: boolean
  valid: boolean
  revision: number
  generatedAt: string
  counts: { errors: number; warnings: number; recommendations: number }
  errors: string[]
  warnings: ServiceStudioValidationIssue[]
  issues: ServiceStudioValidationIssue[]
  sectionSummary: Array<{ key: keyof ServiceStudioSections; label: string; status: 'ready' | 'error' | 'warning' | 'recommendation'; issueCount: number }>
}

export type ServiceStudioVersion = {
  id: string
  versionNumber: number
  schemaVersion: number
  publishedAt: string
  publishedBy: string
  sourceRevision: number | null
  releaseNote: string
  isLive: boolean
  changeSummary: { firstRelease?: boolean; summary?: string; sectionChanges?: string[]; groups?: Array<{ label: string; added: number; removed: number; changed: number }> }
  definition?: ServiceStudioSections
}

export type ServiceStudioEvaluation = {
  normalizedSelections: { selectedSubServiceIds: string[]; selectedOptionIds: string[] }
  visibleGroupIds: string[]
  lineItems: Array<{
    kind: 'DIRECT_SERVICE' | 'SUB_SERVICE' | 'OPTION' | 'BOOKING_INPUT'
    id: string
    label: string
    amountMinor: number
    regularAmountMinor?: number | null
    effect: 'BASE' | 'INCLUDED' | 'ADD' | 'SET'
    priceMode?: string
    groupId?: string
  }>
  configuredTotalMinor: number
  configuredRegularTotalMinor?: number | null
  normalizedAnswers?: Array<{ fieldId: string; value: unknown }>
  visibleFieldIds?: string[]
  fieldErrors?: ServiceStudioValidationIssue[]
  formValid?: boolean
  validationErrors: ServiceStudioValidationIssue[]
}

export type ServiceBlueprint = {
  id: string
  serviceId: string
  schemaVersion: number
  status: 'DRAFT'
  versionNumber: number
  revision: number
  hasUnpublishedChanges: boolean
  basePublishedVersionId: string | null
  publishedVersionNumber: number | null
  sections: ServiceStudioSections
  createdAt?: string
  updatedAt?: string
}

export type ServiceStudioLibraryItem = {
  serviceId: string
  blueprintId: string
  draftVersionNumber: number
  publishedVersionNumber: number | null
  hasUnpublishedChanges: boolean
  customerExperienceRuntime?: 'LEGACY' | 'STUDIO_V1'
  activeVersionId?: string | null
  latestPublishedVersionId?: string | null
  draftName: string
  bookingMode: ServiceBookingMode
  categoryCount: number
  subServiceCount: number
  updatedAt?: string
}

export type PlatformGamificationConfig = {
  xpRules: Array<{
    code: string
    baseXp: number
    when?: { event?: string }
    ratingBonus?: Record<string, number>
  }>
  levelThresholds: number[]
  streakRules: {
    timezone?: string
    eligibleEvent?: string
    graceDays?: number
    milestones?: number[]
    milestoneXp?: Record<string, number>
  }
  antiAbuse: {
    maxXpPerBooking?: number
    blockSelfRating?: boolean
    minAccountAgeHoursForXp?: number
  }
}

export type PlatformReliabilityConfig = {
  weights: Record<string, number>
  prior: { score: number; strength: number }
}

export type PlatformSettings = {
  providerDispatch: DispatchConfig
  deliveryDispatch: DispatchConfig
  reliability: PlatformReliabilityConfig
  fees?: {
    technicianPlatformFeePercent: number
  }
  gamification: PlatformGamificationConfig
  catalogs?: {
    fulfillmentTypes?: string[]
    fulfillmentFlagDefaults?: Record<string, FulfillmentFlags>
    notes?: Record<string, string>
  }
  updatedAt?: string | null
}

export type TechnicianStatus = 'pending' | 'approved' | 'rejected'
export type TechnicianSource = 'app' | 'admin'

export type TechnicianEducationLevel = 'graduation' | 'inter' | 'matric' | 'other'

export interface PartnerCapabilityGroup {
  serviceId: string
  name: string
  coverageMode: string | null
  capabilities: Array<{ capabilityId: string; label: string; kind: string; status: TechnicianStatus; legacy: boolean }>
}

export interface TechnicianPartner {
  id: string
  technicianId: string
  profileImageUrl: string
  name: string
  phone: string
  email: string
  emailVerified: boolean
  age: number
  addressLine1: string
  addressLine2?: string
  state: string
  district: string
  city: string
  pincode: string
  landmark?: string
  geo: { lat: number; lng: number } | null
  educationLevel: TechnicianEducationLevel
  otherQualification?: string
  /** Populated service category objects and/or bare ids */
  serviceCategories?: Array<ServiceCategory | string>
  /** Populated service objects and/or bare ids (derived from categories) */
  services: Array<TechnicianService | string>
  capabilities?: Array<{
    capabilityId: string
    label: string
    serviceId: string
    categoryId: string
    status: 'pending' | 'approved' | 'rejected'
    requestedAt?: string | null
    reviewedAt?: string | null
  }>
  capabilityRevision?: number
  capabilityGroups?: PartnerCapabilityGroup[]
  serviceRadiusKm?: number | null
  isOnline?: boolean
  acceptanceWindowStart?: string
  acceptanceWindowEnd?: string
  status: TechnicianStatus
  source: TechnicianSource
  isBlocked?: boolean
  blockMessage?: string
  deletionRequest?: {
    status: 'none' | 'pending'
    reason?: string
    requestedAt?: string | null
  }
  aadharFrontUrl?: string
  aadharBackUrl?: string
  panUrl?: string
  accountNumber?: string
  ifsc?: string
  upiId?: string
  adminMessage?: string
  createdAt?: string
  updatedAt?: string
}

export type TechnicianPartnerInput = {
  technicianId: string
  password: string
  profileImageUrl: string
  name: string
  phone: string
  email: string
  age: number
  addressLine1: string
  addressLine2?: string
  state: string
  district: string
  city: string
  pincode: string
  landmark?: string
  geo: { lat: number; lng: number } | null
  aadharFrontUrl: string
  aadharBackUrl: string
  panUrl: string
  educationLevel: TechnicianEducationLevel
  otherQualification?: string
  serviceCategoryIds: string[]
  serviceIds?: string[]
  acceptanceWindowStart: string
  acceptanceWindowEnd: string
  accountNumber: string
  ifsc: string
  upiId: string
  /** Admin create default is pending — pass approved only when intentionally activating. */
  status?: TechnicianStatus
  adminMessage?: string
}

export type DeliveryVehicleType = 'bike' | 'scooter' | 'bicycle' | 'car' | 'van' | 'other'

export interface DeliveryPartner {
  id: string
  deliveryPartnerId: string
  profileImageUrl: string
  name: string
  phone: string
  email: string
  emailVerified: boolean
  age: number
  addressLine1: string
  addressLine2?: string
  state: string
  district: string
  city: string
  pincode: string
  landmark?: string
  geo: { lat: number; lng: number } | null
  educationLevel: TechnicianEducationLevel
  otherQualification?: string
  vehicleType: DeliveryVehicleType | string
  vehicleNumber: string
  status: TechnicianStatus
  source: TechnicianSource
  isBlocked?: boolean
  blockMessage?: string
  aadharFrontUrl?: string
  aadharBackUrl?: string
  panUrl?: string
  drivingLicenseUrl?: string
  accountNumber?: string
  ifsc?: string
  upiId?: string
  adminMessage?: string
  createdAt?: string
  updatedAt?: string
}

export type DeliveryPartnerInput = {
  deliveryPartnerId: string
  password: string
  profileImageUrl: string
  name: string
  phone: string
  email: string
  age: number
  addressLine1: string
  addressLine2?: string
  state: string
  district: string
  city: string
  pincode: string
  landmark?: string
  geo: { lat: number; lng: number } | null
  aadharFrontUrl: string
  aadharBackUrl: string
  panUrl: string
  educationLevel: TechnicianEducationLevel
  otherQualification?: string
  vehicleType: DeliveryVehicleType
  vehicleNumber: string
  drivingLicenseUrl: string
  accountNumber: string
  ifsc: string
  upiId: string
  status?: TechnicianStatus
  adminMessage?: string
}

export interface TourSetting {
  _id: string;
  agencyName: string;
  phone: string;
  email: string;
  address: string;
  state: string;
  gstin: string;
  sacCode: string;
  defaultGstPercent: number;
  defaultMarkupPercent: number;
  defaultInclusions: string[];
  defaultExclusions: string[];
  defaultTerms: string;
  defaultCancellationPolicy: string;
  whatsappAutoReplyEnabled: boolean;
  whatsappAutoReplyText: string;
}

export interface TourDestination {
  _id: string;
  name: string;
  state: string;
  country: string;
  bestSeason?: string;
  highlights?: string;
  isActive: boolean;
}

export interface TourVendor {
  _id: string;
  code: string;
  name: string;
  category: 'hotel' | 'transport' | 'guide' | 'dmc' | 'activity_operator' | 'other';
  contactPerson?: string;
  phone?: string;
  email?: string;
  city?: string;
  gstNumber?: string;
  bankDetails?: string;
  notes?: string;
  isActive: boolean;
}

export interface TourVendorAssignment {
  voucherId: string;
  voucherNumber: string;
  serviceType: TourVoucher['serviceType'];
  serviceTitle: string;
  vendorId: string | null;
  vendorName: string;
  vendorCategory: string;
  vendorStatus: TourVoucher['vendorStatus'];
  bookingId: string;
  bookingNumber: string;
  bookingTitle: string;
  bookingStatus: TourBooking['status'];
  clientName: string;
  clientPhone: string;
  location: string;
  pickupPoint: string;
  hotelName: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  startDate: string;
  endDate: string;
  agreedVendorCost: number;
}

export interface TourVendorScheduleEntry {
  vendor: TourVendor;
  isMultiInventory?: boolean;
  isFreeInRange: boolean;
  overlappingCount: number;
  overlappingAssignments: TourVendorAssignment[];
  nextFreeDate: string;
  upcomingAssignments: TourVendorAssignment[];
  allAssignmentsCount: number;
}

export interface TourDriverVehicleScheduleEntry {
  key: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  serviceType: TourVoucher['serviceType'];
  vendorName: string;
  isFreeInRange: boolean;
  overlappingCount: number;
  overlappingAssignments: TourVendorAssignment[];
  nextFreeDate: string;
  upcomingAssignments: TourVendorAssignment[];
}

export interface TourVendorScheduleResponse {
  rangeStart: string;
  rangeEnd: string;
  summary: {
    totalVendors: number;
    freeCount: number;
    bookedCount: number;
    activeAssignmentsCount: number;
    totalDriversTracked?: number;
    driversBusyCount?: number;
  };
  vendors: TourVendorScheduleEntry[];
  driverVehicles?: TourDriverVehicleScheduleEntry[];
}

export interface TourHotelRate {
  _id: string;
  roomCategory: string;
  mealPlan: 'EP' | 'CP' | 'MAP' | 'AP';
  seasonName: string;
  validFrom: string;
  validTo: string;
  baseRatePerNight: number;
  extraBedRate: number;
  childRate: number;
}

export interface TourHotel {
  _id: string;
  destinationId: TourDestination | string;
  vendorId?: TourVendor | string | null;
  name: string;
  starRating: number;
  address?: string;
  phone?: string;
  email?: string;
  seasonRates: TourHotelRate[];
  isActive: boolean;
}

export interface TourVehicle {
  _id: string;
  name: string;
  vehicleType: 'sedan' | 'suv' | 'tempo_traveller' | 'bus' | 'volvo' | 'other';
  capacity: number;
  vendorId?: TourVendor | string | null;
  rateType: 'per_day' | 'per_km' | 'fixed_route';
  baseRate: number;
  driverAllowancePerDay: number;
  notes?: string;
  isActive: boolean;
}

export interface TourActivity {
  _id: string;
  destinationId: TourDestination | string;
  vendorId?: TourVendor | string | null;
  title: string;
  category: 'sightseeing' | 'adventure' | 'transfer' | 'ticket' | 'guide' | 'other';
  pricingBasis: 'per_person' | 'per_group';
  costPrice: number;
  durationHours: number;
  description?: string;
  isActive: boolean;
}

export interface TourCustomer {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  state?: string;
  address?: string;
  gstin?: string;
}

export type TourLeadStage =
  | 'new'
  | 'contacted'
  | 'requirement_collected'
  | 'itinerary_sent'
  | 'negotiation'
  | 'booked'
  | 'lost';

export interface TourItineraryItem {
  _id?: string;
  sortOrder?: number;
  itemType: 'hotel' | 'vehicle' | 'activity' | 'meal' | 'other';
  masterRefId?: string | null;
  vendorId?: string | null;
  title: string;
  description?: string;
  roomCategory?: string;
  mealPlan?: string;
  pricingBasis: 'per_person' | 'per_group';
  quantity: number;
  unitCost: number;
  totalInternalCost?: number;
  notes?: string;
}

export interface TourItineraryDay {
  _id?: string;
  dayNumber: number;
  title: string;
  destinationId?: string | TourDestination | null;
  summary?: string;
  mealsIncluded?: string;
  items: TourItineraryItem[];
}

export interface TourItineraryVersion {
  _id: string;
  itineraryId: string;
  versionNumber: number;
  shareToken: string;
  status: 'draft' | 'sent' | 'viewed' | 'accepted' | 'rejected';
  validTill?: string | null;
  travelStartDate?: string | null;
  pricingMode: 'per_person' | 'per_group';
  paxAdults: number;
  paxChildren: number;
  days: TourItineraryDay[];
  hotelCost: number;
  transportCost: number;
  activityCost: number;
  miscCost: number;
  totalInternalCost: number;
  markupType: 'percent' | 'flat';
  markupValue: number;
  markupAmount: number;
  discountAmount: number;
  taxableAmount: number;
  gstPercent: number;
  gstAmount: number;
  sellingPriceTotal: number;
  sellingPricePerPerson: number;
  inclusions: string[];
  exclusions: string[];
  terms: string;
  cancellationPolicy: string;
  paymentSchedule: Array<{
    _id?: string;
    label: string;
    percentage: number;
    amount: number;
    dueDescription: string;
  }>;
  sentAt?: string | null;
  viewedAt?: string | null;
  respondedAt?: string | null;
  customerComment?: string;
  createdAt: string;
}

export interface TourItinerary {
  _id: string;
  code: string;
  isTemplate: boolean;
  title: string;
  destinationIds: Array<TourDestination | string>;
  nights: number;
  daysCount: number;
  packageCategory: string;
  startingPricePerPerson: number;
  highlights?: string;
  leadId?: TourLead | string | null;
  activeVersionId?: TourItineraryVersion | null;
  createdAt: string;
}

export interface TourLead {
  _id: string;
  leadCode: string;
  customerId: TourCustomer | string;
  name: string;
  phone: string;
  email?: string;
  source: 'whatsapp' | 'website' | 'call' | 'walkin' | 'referral' | 'ads';
  stage: TourLeadStage;
  selectedPackageId?: TourItinerary | string | null;
  packageLabel?: string;
  destinationInterest?: string;
  nights: number;
  days: number;
  travelStartDate?: string | null;
  paxAdults: number;
  paxChildren: number;
  budget: number;
  rawInquiryText?: string;
  assignedTo?: { _id: string; name: string; employeeCode: string } | null;
  nextFollowUpAt?: string | null;
  followUpNote?: string;
  lostReason?: string;
  notes?: Array<{ _id: string; text: string; addedBy?: { name: string }; addedAt: string }>;
  activities?: Array<{ _id: string; type: string; summary: string; createdAt: string }>;
  latestItinerary?: TourItinerary | null;
  createdAt: string;
}

export interface TourConversation {
  _id: string;
  leadId: TourLead;
  waPhone: string;
  assignedAgentId?: { _id: string; name: string; employeeCode: string } | null;
  status: 'open' | 'closed';
  windowExpiresAt?: string | null;
  windowOpen: boolean;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadCount: number;
}

export interface TourMessage {
  _id: string;
  conversationId: string;
  direction: 'inbound' | 'outbound';
  messageType: 'text' | 'image' | 'document' | 'template' | 'system';
  body: string;
  templateName?: string;
  mediaUrl?: string;
  status: string;
  sentBy?: { name: string; employeeCode: string } | null;
  createdAt: string;
}

export interface TourBooking {
  _id: string;
  bookingNumber: string;
  customerId: TourCustomer;
  title: string;
  destinationSummary?: string;
  travelStartDate: string;
  travelEndDate: string;
  paxAdults: number;
  paxChildren: number;
  status: 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  taxableAmount: number;
  gstPercent: number;
  gstAmount: number;
  grandTotal: number;
  estimatedInternalCost: number;
  receivedAmount?: number;
  balanceDue?: number;
  vendorCostCommitted?: number;
  assignedAgentId?: { _id: string; name: string; employeeCode: string } | null;
  opsOwnerId?: { _id: string; name: string; employeeCode: string } | null;
  passengers: Array<{ _id: string; name: string; age?: number; phone?: string; idType?: string; idNumber?: string }>;
  documents: Array<{ _id: string; title: string; category: string; url: string; uploadedAt: string }>;
  createdAt: string;
}

export interface TourVoucher {
  _id: string;
  voucherNumber: string;
  bookingId: string;
  vendorId?: TourVendor | null;
  serviceType: 'hotel' | 'cab' | 'guide' | 'activity' | 'other';
  serviceTitle: string;
  serviceDateFrom?: string;
  serviceDateTo?: string;
  hotelName?: string;
  roomCategory?: string;
  mealPlan?: string;
  roomsCount?: number;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  pickupPoint?: string;
  vendorStatus: 'requested' | 'confirmed' | 'reconfirmed' | 'cancelled';
  confirmationRef?: string;
  agreedVendorCost: number;
  specialInstructions?: string;
}

export interface TourInvoice {
  _id: string;
  invoiceNumber: string;
  bookingId: TourBooking | string;
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  sacCode: string;
  taxableAmount: number;
  gstPercent: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  status: 'issued' | 'partially_paid' | 'paid' | 'cancelled';
  issuedAt: string;
}

export interface TourPayment {
  _id: string;
  receiptNumber: string;
  bookingId: TourBooking | string;
  customerId: TourCustomer | string;
  direction: 'received' | 'refund';
  milestoneLabel?: string;
  amount: number;
  method: string;
  referenceNumber?: string;
  paidAt: string;
  notes?: string;
}

export interface TourVendorPayable {
  _id: string;
  bookingId: TourBooking | string;
  vendorId: TourVendor;
  description: string;
  agreedAmount: number;
  paidAmount: number;
  dueDate?: string;
  status: 'pending' | 'partial' | 'paid' | 'cancelled';
}

export interface TourFeedback {
  _id: string;
  bookingId: TourBooking;
  customerId: TourCustomer;
  token: string;
  rating?: number | null;
  hotelRating?: number | null;
  transportRating?: number | null;
  comments?: string;
  submittedAt?: string | null;
  outreachCount: number;
  lastOutreachNote?: string;
}

export interface TourReportSummary {
  pipelineCounts: Record<string, number>;
  totalLeads: number;
  followUpsDue: number;
  totalBookings: number;
  upcomingDepartures: TourBooking[];
  financials: {
    totalSales: number;
    totalCollected: number;
    totalReceivables: number;
    totalVendorCost: number;
    totalVendorPaid: number;
    totalPayablesDue: number;
    estimatedNetProfit: number;
  };
  bookingProfitList: Array<{
    _id: string;
    bookingNumber: string;
    title: string;
    customerName: string;
    grandTotal: number;
    received: number;
    customerDue: number;
    vendorCost: number;
    vendorPaid: number;
    profit: number;
  }>;
  agentWiseSales: Array<{ agentName: string; bookingsCount: number; salesTotal: number; profitTotal: number }>;
  destinationWiseSales: Array<{ destination: string; bookingsCount: number; salesTotal: number }>;
}

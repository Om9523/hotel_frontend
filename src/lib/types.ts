export type UserRole =
  | 'super_admin'
  | 'manager'
  | 'reception'
  | 'housekeeping'
  | 'kitchen'
  | 'sales_agent'
  | 'operations'
  | 'accounts';

export type RoomStatus =
  | 'available'
  | 'occupied'
  | 'cleaning'
  | 'ready'
  | 'out_of_order';

export type PhotoType =
  | 'washroom'
  | 'bed'
  | 'top_to_bottom'
  | 'dustbin'
  | 'curtain';

export interface Shift {
  _id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  graceMinutes: number;
  isActive: boolean;
}

export interface User {
  id?: string;
  _id?: string;
  employeeCode: string;
  name: string;
  email?: string;
  mobile: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface Employee {
  _id: string;
  userId: string | User;
  employeeCode: string;
  name: string;
  mobile: string;
  department: 'manager' | 'reception' | 'housekeeping' | 'kitchen';
  shiftId: Shift;
  dailyRate: number;
  leaveBalance: number;
  isActive: boolean;
  preferredLanguage?: 'en' | 'hi';
  joinedAt?: string;
}

export interface StayAdditionalCharge {
  _id: string;
  description: string;
  amount: number;
  addedAt: string;
  addedBy?: { _id: string; name: string; employeeCode: string } | string | null;
}

export interface StayBillingSummary {
  roomCharges: number;
  discountAmount: number;
  netRoomCharges: number;
  additionalChargesTotal: number;
  totalCharges: number;
  directPaidAmount: number;
  allocatedBookingAdvance: number;
  paidAmount: number;
  balanceDue: number;
  overpaidAmount: number;
  isBookingLinked: boolean;
  bookingId?: string | null;
  bookingNumber?: string | null;
  bookingTotalCharges?: number | null;
  bookingPaidAmount?: number | null;
  bookingBalanceDue?: number | null;
}

export interface Stay {
  _id: string;
  roomId: string | Room;
  bookingId?: string | { _id: string; bookingNumber: string; status: string } | null;
  guestName: string;
  guestPhone?: string;
  guestAddress?: string;
  idType?: 'aadhar' | 'pan' | 'passport' | 'driving_license' | 'voter_id' | 'other' | '';
  idNumber?: string;
  idDocumentUrl?: string;
  roomRate?: number;
  discountAmount?: number;
  amountToPay?: number;
  guestCount: number;
  guests?: Array<{ _id: string; guestId?: string; name: string; phone?: string; address?: string; idType?: string; idNumber?: string; idDocumentUrl?: string }>;
  checkInAt: string;
  expectedCheckOutAt: string;
  actualCheckOutAt?: string;
  checkOutType?: 'manual' | 'auto' | null;
  status: 'active' | 'checked_out';
  additionalCharges?: StayAdditionalCharge[];
  payments?: Payment[];
  billing?: StayBillingSummary | null;
}

export interface TaskPhoto {
  _id: string;
  taskId: string;
  roomId: string;
  photoType: PhotoType;
  submissionCycle: number;
  url: string;
  publicId: string;
  bytes: number;
  capturedAt: string;
  uploadedBy?: { name: string; employeeCode: string };
}

export interface HousekeepingTask {
  _id: string;
  roomId: Room;
  status: 'pending' | 'in_progress' | 'submitted' | 'approved' | 'rejected';
  submissionCycle: number;
  rejectionReason?: string;
  assignedTo?: { _id: string; name: string; employeeCode: string } | null;
  acceptedBy?: { _id: string; name: string; employeeCode: string } | null;
  reviewedBy?: { _id: string; name: string; employeeCode: string } | null;
  startedAt?: string;
  submittedAt?: string;
  reviewedAt?: string;
  photos: TaskPhoto[];
  allHistoryPhotos?: TaskPhoto[];
  uploadedCount: number;
  requiredCount: number;
}

export interface Room {
  _id: string;
  roomNumber: string;
  floor: number;
  type: 'Standard' | 'Deluxe' | 'Executive' | 'Suite';
  ratePerNight: number;
  status: RoomStatus;
  currentStayId?: Stay | null;
  currentTaskId?: HousekeepingTask | null;
  notes?: string;
}

export interface AttendanceRecord {
  _id: string;
  employeeId: Employee;
  date: string;
  punchInAt?: string | null;
  punchOutAt?: string | null;
  punchInPhotoUrl?: string;
  punchOutPhotoUrl?: string;
  punchInLocation?: { lat?: number | null; lng?: number | null; label?: string };
  punchOutLocation?: { lat?: number | null; lng?: number | null; label?: string };
  status: 'on_time' | 'late' | 'absent' | 'on_leave';
  lateMinutes: number;
  workingMinutes: number;
  overtimeMinutes: number;
  isPaidLeave?: boolean;
  isManualCorrection?: boolean;
  correctionReason?: string;
  correctedBy?: { name: string; employeeCode: string } | null;
  shiftId?: Shift;
}

export interface LeaveRequest {
  _id: string;
  employeeId: Employee;
  fromDate: string;
  toDate: string;
  daysCount: number;
  type: 'paid' | 'casual' | 'sick' | 'unpaid';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewComment?: string;
  reviewedBy?: { name: string; employeeCode: string } | null;
  createdAt: string;
}

export interface SalaryRecord {
  _id: string;
  employeeId: Employee;
  month: string;
  dailyRate: number;
  presentDays: number;
  onTimeDays: number;
  lateDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  overtimeHours: number;
  basePay: number;
  overtimePay: number;
  lateDeduction: number;
  unpaidLeaveDeduction: number;
  bonusAmount?: number;
  otherDeduction?: number;
  adjustmentNote?: string;
  isManuallyEdited?: boolean;
  editedBy?: { name: string; employeeCode: string } | null;
  netSalary: number;
  status: 'draft' | 'finalized';
  finalizedAt?: string;
  finalizedBy?: { name: string; employeeCode: string } | null;
}

export interface HotelSettings {
  hotelName: string;
  defaultCheckOutTime: string;
  lateGraceMinutes: number;
  lateFreeCount: number;
  lateDeductionAmount: number;
  overtimeRatePerHour: number;
  standardShiftHours: number;
}

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  _id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  createdAt: string;
}

export type VendorType = 'travel_agency' | 'ota' | 'corporate' | 'event' | 'other';

export interface Vendor {
  _id: string;
  name: string;
  code: string;
  type: VendorType;
  contactPerson?: string;
  phone?: string;
  email?: string;
  gstNumber?: string;
  address?: string;
  commissionPercent?: number;
  notes?: string;
  isActive: boolean;
  bookingCount?: number;
  cancelledCount?: number;
  totalRooms?: number;
  totalGuests?: number;
  totalRevenue?: number;
  commissionEarned?: number;
  createdBy?: { name: string; employeeCode: string };
  createdAt?: string;
}

export type BookingStatus = 'tentative' | 'confirmed' | 'checked_in' | 'cancelled' | 'no_show';
export type BookingRoomStatus = 'pending' | 'allocated' | 'checked_in' | 'cancelled';

export interface BookingRoom {
  _id: string;
  roomId?: string | Room | null;
  roomType: Room['type'];
  guestName?: string;
  guestPhone?: string;
  guestAddress?: string;
  idType?: 'aadhar' | 'pan' | 'passport' | 'driving_license' | 'voter_id' | 'other' | '';
  idNumber?: string;
  idDocumentUrl?: string;
  roomRate?: number;
  discountAmount?: number;
  amountToPay?: number;
  guestCount: number;
  guests?: Array<{ _id: string; name: string; phone?: string; address?: string; idType?: string; idNumber?: string; idDocumentUrl?: string }>;
  ratePerNight: number;
  status: BookingRoomStatus;
  stayId?: string | Stay | null;
}

export interface Booking {
  _id: string;
  bookingNumber: string;
  source: 'direct' | 'vendor';
  vendorId?: string | Vendor | null;
  vendorReference?: string;
  guestName: string;
  guestPhone?: string;
  guestAddress?: string;
  idType?: 'aadhar' | 'pan' | 'passport' | 'driving_license' | 'voter_id' | 'other' | '';
  idNumber?: string;
  idDocumentUrl?: string;
  roomRate?: number;
  discountAmount?: number;
  amountToPay?: number;
  guestCount: number;
  checkInAt: string;
  checkOutAt: string;
  status: BookingStatus;
  advanceAmount: number;
  paymentStatus: 'not_paid' | 'partial' | 'paid';
  notes?: string;
  rooms: BookingRoom[];
  createdBy?: { name: string; employeeCode: string };
  createdAt?: string;
}

export type PaymentType = 'advance' | 'room_charge' | 'additional_charge' | 'final_settlement' | 'refund' | 'other';
export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online' | 'other';

export interface Payment {
  _id: string;
  receiptNumber: string;
  bookingId?: string | Booking | null;
  stayId?: string | Stay | null;
  vendorId?: string | Vendor | null;
  payerName: string;
  payerPhone?: string;
  type: PaymentType;
  direction: 'received' | 'refund';
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  paidAt: string;
  notes?: string;
  receivedBy?: { name: string; employeeCode: string };
}

export interface AccountingSummary {
  received: number;
  refunds: number;
  net: number;
}

export interface Expense {
  _id: string;
  expenseNumber: string;
  category: 'utilities' | 'food_supplies' | 'housekeeping' | 'maintenance' | 'salary' | 'marketing' | 'vendor_commission' | 'water_bottle' | 'transport' | 'other';
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  expenseDate: string;
  vendorName?: string;
  isRecurring?: boolean;
  notes?: string;
  recordedBy?: { name: string; employeeCode: string };
}

export interface ProfitReport {
  period: 'today' | 'month' | 'six_months' | 'year';
  from: string;
  to: string;
  received: number;
  refunds: number;
  netCollection: number;
  expenses: number;
  profit: number;
}

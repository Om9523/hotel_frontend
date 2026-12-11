export type UserRole =
  | 'super_admin'
  | 'manager'
  | 'reception'
  | 'housekeeping'
  | 'kitchen';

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
  department: 'reception' | 'housekeeping' | 'kitchen';
  shiftId: Shift;
  dailyRate: number;
  leaveBalance: number;
  isActive: boolean;
  preferredLanguage?: 'en' | 'hi';
  joinedAt?: string;
}

export interface Stay {
  _id: string;
  roomId: string | Room;
  guestName: string;
  guestPhone?: string;
  guestCount: number;
  checkInAt: string;
  expectedCheckOutAt: string;
  actualCheckOutAt?: string;
  checkOutType?: 'manual' | 'auto' | null;
  status: 'active' | 'checked_out';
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

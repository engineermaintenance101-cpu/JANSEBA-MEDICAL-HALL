export type UserRole = 'admin' | 'staff';

export type NavSection =
  | 'dashboard'
  | 'patient-register'
  | 'patient-list'
  | 'patient-history'
  | 'daily-visits'
  | 'new-consultation'
  | 'prescriptions'
  | 'appointments'
  | 'inventory'
  | 'sales'
  | 'suppliers'
  | 'purchases'
  | 'accounts'
  | 'reports'
  | 'backup'
  | 'settings'
  | 'users';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  qualification: string;
  regNo: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface ChamberSettings {
  id: string;
  nameBn: string;
  nameEn: string;
  address: string;
  mobile: string;
  altContact: string;
  openingHours: string;
  logoDataUrl: string;
  providerName: string;
  qualification: string;
  regNo: string;
  sessionTimeoutMinutes: number;
  lastBackupAt: string | null;
  updatedAt: string;
}

export interface Patient {
  id: string;
  patientCode: string;
  fullName: string;
  age: number;
  dateOfBirth: string;
  gender: 'পুরুষ' | 'মহিলা' | 'অন্যান্য';
  mobile: string;
  altMobile: string;
  address: string;
  bloodGroup: string;
  emergencyContact: string;
  hasAllergies?: boolean;
  knownAllergies: string;
  previousConditions: string;
  notes: string;
  registeredAt: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  visitCount?: number;
  lastVisitDate?: string | null;
}

export interface Consultation {
  id: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  consultationDate: string;
  ageAtConsultation: number;
  chiefComplaints: string;
  symptoms: string;
  symptomDuration: string;
  temperature: string;
  bloodPressure: string;
  pulseRate: string;
  oxygenSaturation: string;
  weight: string;
  clinicalObservations: string;
  clinicalObservationImages?: string[];
  diagnosis: string;
  treatmentPlan: string;
  prescribedMedicinesText: string;
  testRecommendations: string;
  testReportImages?: string[];
  handwrittenPrescriptionImages?: string[];
  followUpDate: string;
  consultationFee: number;
  notes: string;
  clinicianName: string;
  clinicianId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionMedicine {
  name: string;
  strength: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Prescription {
  id: string;
  prescriptionNo: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  consultationId: string;
  date: string;
  diagnosis: string;
  medicines: PrescriptionMedicine[];
  testRecommendations: string;
  testReportImages?: string[];
  followUpDate: string;
  notes: string;
  status: 'draft' | 'finalized';
  prescriberName: string;
  prescriberQualification: string;
  prescriberRegNo: string;
  createdAt: string;
  updatedAt: string;
  finalizedAt?: string | null;
}

export type AppointmentStatus = 'Scheduled' | 'Completed' | 'Cancelled' | 'No Show';

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  mobile: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  followUpDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Medicine {
  id: string;
  medicineCode: string;
  brandName: string;
  genericName: string;
  manufacturer: string;
  category: string;
  strength: string;
  dosageForm: string;
  purchasePrice: number;
  sellingPrice: number;
  currentStock: number;
  minStockLevel: number;
  supplierName: string;
  supplierContact: string;
  recalled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MedicineBatch {
  id: string;
  medicineId: string;
  brandName: string;
  genericName: string;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
  expiryDate: string;
  supplierId: string;
  supplierName: string;
  recalled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  invoiceNo: string;
  medicineId: string;
  batchId: string;
  batchNumber: string;
  brandName: string;
  genericName: string;
  strength: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  expiryDate: string;
  createdAt: string;
}

export interface Sale {
  id: string;
  invoiceNo: string;
  patientId: string;
  patientName: string;
  mobile: string;
  date: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'নগদ (Cash)' | 'বিকাশ (bKash)' | 'নগদ অ্যাপ (Nagad)' | 'কার্ড (Card)' | 'ব্যাংক' | 'বাকি (Due)';
  paidAmount: number;
  dueAmount: number;
  soldBy: string;
  soldByName: string;
  notes: string;
  createdAt: string;
  items?: SaleItem[];
}

export interface Supplier {
  id: string;
  name: string;
  companyName: string;
  mobile: string;
  address: string;
  email: string;
  totalPurchaseAmount: number;
  outstandingPayments: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseItemInput {
  medicineId: string;
  brandName: string;
  genericName: string;
  batchNumber: string;
  quantity: number;
  unitCost: number;
  sellingPrice: number;
  expiryDate: string;
  lineTotal: number;
}

export interface Purchase {
  id: string;
  purchaseNo: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: PurchaseItemInput[];
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'medicine_purchase'
  | 'rent'
  | 'electricity'
  | 'salary'
  | 'maintenance'
  | 'other';

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  paymentMethod: string;
  referenceId: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  date: string;
  type: 'income' | 'expense';
  category: 'consultation_fee' | 'medicine_sale' | 'other_income' | 'supplier_payment';
  referenceId: string;
  referenceLabel: string;
  amount: number;
  paymentMethod: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
}

export interface DashboardSummary {
  totalPatients: number;
  todayPatients: number;
  newPatientsThisMonth: number;
  totalConsultations: number;
  todayConsultationFees: number;
  todayPharmacySales: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  monthlyNetProfit: number;
  lowStockCount: number;
  expiring30Count: number;
  expiring60Count: number;
  expiring90Count: number;
  expiredCount: number;
  todayAppointments: Appointment[];
  lowStockMedicines: Medicine[];
  expiringBatches: Array<MedicineBatch & { daysLeft: number }>;
  monthlyChart: Array<{
    month: string;
    income: number;
    expenses: number;
    visits: number;
    consultationIncome: number;
    salesIncome: number;
  }>;
  recentPatients: Patient[];
}

export interface AutoBackupMeta {
  id: string;
  createdAt: string;
  reason: 'app_update' | 'auto_save' | 'daily_auto' | 'manual';
  appVersion: string;
  recordSummary: {
    patients: number;
    consultations: number;
    prescriptions: number;
    sales: number;
    medicines: number;
  };
}

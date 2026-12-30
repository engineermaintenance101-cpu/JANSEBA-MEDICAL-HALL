import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'janseba_db.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const SESSION_COOKIE_NAME = 'janseba_sid';

type UserRole = 'admin' | 'staff';

interface DbUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  qualification: string;
  regNo: string;
  active: boolean;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

interface ChamberSettings {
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

interface PatientDoc {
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
}

interface ConsultationDoc {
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

interface PrescriptionMedicine {
  name: string;
  strength: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
}

interface PrescriptionDoc {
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

interface AppointmentDoc {
  id: string;
  patientId: string;
  patientName: string;
  mobile: string;
  date: string;
  time: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | 'No Show';
  followUpDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

interface MedicineDoc {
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

interface MedicineBatchDoc {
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

interface SaleDoc {
  id: string;
  invoiceNo: string;
  patientId: string;
  patientName: string;
  mobile: string;
  date: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: string;
  paidAmount: number;
  dueAmount: number;
  soldBy: string;
  soldByName: string;
  notes: string;
  createdAt: string;
}

interface SaleItemDoc {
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

interface SupplierDoc {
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

interface PurchaseItemDoc {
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

interface PurchaseDoc {
  id: string;
  purchaseNo: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: PurchaseItemDoc[];
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

interface ExpenseDoc {
  id: string;
  date: string;
  category: 'medicine_purchase' | 'rent' | 'electricity' | 'salary' | 'maintenance' | 'other';
  title: string;
  amount: number;
  paymentMethod: string;
  referenceId: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

interface PaymentDoc {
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

interface AuditLogDoc {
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

interface DatabaseSchema {
  version: number;
  patients: PatientDoc[];
  consultations: ConsultationDoc[];
  prescriptions: PrescriptionDoc[];
  appointments: AppointmentDoc[];
  medicines: MedicineDoc[];
  medicine_batches: MedicineBatchDoc[];
  sales: SaleDoc[];
  sale_items: SaleItemDoc[];
  suppliers: SupplierDoc[];
  purchases: PurchaseDoc[];
  expenses: ExpenseDoc[];
  payments: PaymentDoc[];
  users: DbUser[];
  chamber_settings: ChamberSettings;
  audit_logs: AuditLogDoc[];
}

function createInitialDb(): DatabaseSchema {
  const now = new Date().toISOString();
  return {
    version: 1,
    patients: [],
    consultations: [],
    prescriptions: [],
    appointments: [],
    medicines: [],
    medicine_batches: [],
    sales: [],
    sale_items: [],
    suppliers: [],
    purchases: [],
    expenses: [],
    payments: [],
    users: [],
    chamber_settings: {
      id: 'default',
      nameBn: 'জনসেবা মেডিকেল হল',
      nameEn: 'Jonoseba Medical Hall',
      address: '',
      mobile: '',
      altContact: '',
      openingHours: 'সকাল ৯:০০ – রাত ১০:০০',
      logoDataUrl: '',
      providerName: '',
      qualification: 'Diploma in Medical Faculty',
      regNo: '',
      sessionTimeoutMinutes: 0,
      lastBackupAt: null,
      updatedAt: now,
    },
    audit_logs: [],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
  const base = createInitialDb();
  return {
    version: parsed.version || 1,
    patients: Array.isArray(parsed.patients) ? parsed.patients : [],
    consultations: Array.isArray(parsed.consultations) ? parsed.consultations : [],
    prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
    appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
    medicines: Array.isArray(parsed.medicines) ? parsed.medicines : [],
    medicine_batches: Array.isArray(parsed.medicine_batches) ? parsed.medicine_batches : [],
    sales: Array.isArray(parsed.sales) ? parsed.sales : [],
    sale_items: Array.isArray(parsed.sale_items) ? parsed.sale_items : [],
    suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
    purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    users: Array.isArray(parsed.users) ? parsed.users : [],
    chamber_settings: {
      ...base.chamber_settings,
      ...(parsed.chamber_settings || {}),
      nameEn:
        !parsed.chamber_settings?.nameEn ||
        parsed.chamber_settings.nameEn === 'Janseba Medical Hall'
          ? 'Jonoseba Medical Hall'
          : parsed.chamber_settings.nameEn,
    },
    audit_logs: Array.isArray(parsed.audit_logs) ? parsed.audit_logs : [],
  };
}

let db: DatabaseSchema = loadDb();
let writeChain: Promise<void> = Promise.resolve();

function persistDb(): Promise<void> {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(async () => {
    ensureDataDir();
    const tmpFile = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fs.promises.writeFile(tmpFile, snapshot, 'utf8');
    await fs.promises.rename(tmpFile, DB_FILE);
  });
  return writeChain;
}

// Mutex helper for atomic operations across async awaits
let opQueue: Promise<unknown> = Promise.resolve();
function runTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  const next = opQueue.then(() => fn());
  opQueue = next.catch(() => undefined);
  return next;
}

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function sanitizeUser(user: DbUser) {
  const { passwordHash: _h, passwordSalt: _s, ...safe } = user;
  return safe;
}

function cleanStr(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanNum(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function newId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

function isValidBDMobile(mobile: string): boolean {
  const cleaned = mobile.replace(/[\s\-+]/g, '');
  return /^(8801[3-9]\d{8}|01[3-9]\d{8})$/.test(cleaned);
}

function todayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysUntilDate(dateStr: string): number {
  if (!dateStr) return 9999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function generatePatientCode(): string {
  const year = new Date().getFullYear();
  const prefix = `JMH-${year}-`;
  let maxSeq = 0;
  for (const p of db.patients) {
    if (p.patientCode.startsWith(prefix)) {
      const seq = Number(p.patientCode.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function generatePrescriptionNo(): string {
  const ymd = todayDateStr().replace(/-/g, '');
  const prefix = `RX-${ymd}-`;
  let maxSeq = 0;
  for (const p of db.prescriptions) {
    if (p.prescriptionNo.startsWith(prefix)) {
      const seq = Number(p.prescriptionNo.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function generateInvoiceNo(): string {
  const ymd = todayDateStr().replace(/-/g, '');
  const prefix = `INV-${ymd}-`;
  let maxSeq = 0;
  for (const s of db.sales) {
    if (s.invoiceNo.startsWith(prefix)) {
      const seq = Number(s.invoiceNo.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function generatePurchaseNo(): string {
  const ymd = todayDateStr().replace(/-/g, '');
  const prefix = `PUR-${ymd}-`;
  let maxSeq = 0;
  for (const p of db.purchases) {
    if (p.purchaseNo.startsWith(prefix)) {
      const seq = Number(p.purchaseNo.slice(prefix.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function generateMedicineCode(): string {
  let maxSeq = 0;
  for (const m of db.medicines) {
    const match = m.medicineCode.match(/^MED-(\d+)$/);
    if (match) {
      const seq = Number(match[1]);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  return `MED-${String(maxSeq + 1).padStart(4, '0')}`;
}

function addAuditLog(
  user: DbUser,
  action: string,
  entity: string,
  entityId: string,
  summary: string
): void {
  db.audit_logs.unshift({
    id: newId('log'),
    timestamp: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    action,
    entity,
    entityId,
    summary: summary.slice(0, 400),
  });
  if (db.audit_logs.length > 2000) {
    db.audit_logs.length = 2000;
  }
}

function recalcMedicineStock(medicineId: string): void {
  const med = db.medicines.find((m) => m.id === medicineId);
  if (!med) return;
  const totalQty = db.medicine_batches
    .filter((b) => b.medicineId === medicineId && !b.recalled)
    .reduce((sum, b) => sum + Math.max(0, b.quantity), 0);
  med.currentStock = totalQty;
  med.updatedAt = new Date().toISOString();
}

// Persistent server-side session store (never stored in client localStorage)
interface ActiveSession {
  token: string;
  userId: string;
  lastActiveAt: number;
  createdAt: number;
}
const sessions = new Map<string, ActiveSession>();

function loadPersistedSessions(): void {
  ensureDataDir();
  if (!fs.existsSync(SESSIONS_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
    if (Array.isArray(raw)) {
      for (const s of raw) {
        if (s && typeof s.token === 'string' && typeof s.userId === 'string') {
          sessions.set(s.token, {
            token: s.token,
            userId: s.userId,
            lastActiveAt: Number(s.lastActiveAt) || Date.now(),
            createdAt: Number(s.createdAt) || Date.now(),
          });
        }
      }
    }
  } catch {
    // Ignore corrupt sessions file
  }
}

let lastSessionPersistAt = 0;
function persistSessions(force = false): void {
  const now = Date.now();
  if (!force && now - lastSessionPersistAt < 60_000) return;
  lastSessionPersistAt = now;
  try {
    ensureDataDir();
    const tmp = `${SESSIONS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Array.from(sessions.values())), 'utf8');
    fs.renameSync(tmp, SESSIONS_FILE);
  } catch {
    // Non-fatal
  }
}

loadPersistedSessions();

function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function getServerTimeoutMs(): number {
  const mins = Number(db.chamber_settings.sessionTimeoutMinutes);
  if (!Number.isFinite(mins) || mins <= 0) return 0;
  return Math.max(5, mins) * 60 * 1000;
}

function setSessionCookie(res: Response, token: string): void {
  const timeoutMs = getServerTimeoutMs();
  const maxAgeSec = timeoutMs > 0 ? Math.floor(timeoutMs / 1000) : 365 * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isSameOriginMutationAllowed(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = new Set([
    'https://localhost',
    'capacitor://localhost',
    'http://localhost',
    ...(process.env.APP_URL ? [process.env.APP_URL.replace(/\/+$/, '')] : []),
  ]);
  if (allowed.has(origin)) return true;
  try {
    const originHost = new URL(origin).host;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

interface AuthedRequest extends Request {
  user?: DbUser;
  sessionToken?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  let token = '';
  let fromCookie = false;
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookieTok = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    if (cookieTok) {
      token = cookieTok;
      fromCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'অনুগ্রহ করে প্রথমে লগইন করুন।' });
    return;
  }
  if (fromCookie && !isSameOriginMutationAllowed(req)) {
    res.status(403).json({ error: 'অননুমোদিত অনুরোধ প্রত্যাখ্যান করা হয়েছে।' });
    return;
  }

  const session = sessions.get(token);
  if (!session) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'সেশনের মেয়াদ শেষ হয়েছে। পুনরায় লগইন করুন।' });
    return;
  }
  const timeoutMs = getServerTimeoutMs();
  if (timeoutMs > 0 && Date.now() - session.lastActiveAt > timeoutMs) {
    sessions.delete(token);
    persistSessions(true);
    clearSessionCookie(res);
    res.status(401).json({ error: 'নিষ্ক্রিয়তার কারণে স্বয়ংক্রিয়ভাবে লগআউট হয়েছে।' });
    return;
  }
  const user = db.users.find((u) => u.id === session.userId && u.active);
  if (!user) {
    sessions.delete(token);
    persistSessions(true);
    clearSessionCookie(res);
    res.status(401).json({ error: 'ব্যবহারকারীর অ্যাকাউন্ট নিষ্ক্রিয় বা পাওয়া যায়নি।' });
    return;
  }
  session.lastActiveAt = Date.now();
  persistSessions(false);
  req.user = user;
  req.sessionToken = token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'এই কাজটি শুধুমাত্র অ্যাডমিনিস্ট্রেটর করতে পারবেন।' });
    return;
  }
  next();
}

function getPatientVisitStats(patientId: string): { visitCount: number; lastVisitDate: string | null } {
  const visits = db.consultations.filter((c) => c.patientId === patientId);
  if (!visits.length) return { visitCount: 0, lastVisitDate: null };
  visits.sort((a, b) => new Date(b.consultationDate).getTime() - new Date(a.consultationDate).getTime());
  return { visitCount: visits.length, lastVisitDate: visits[0].consultationDate };
}

function getMonthlyTotals(yearMonth: string) {
  const consultationIncome = db.consultations
    .filter((c) => c.consultationDate.startsWith(yearMonth))
    .reduce((sum, c) => sum + cleanNum(c.consultationFee), 0);

  const salesIncome = db.sales
    .filter((s) => s.date.startsWith(yearMonth))
    .reduce((sum, s) => sum + cleanNum(s.total), 0);

  const otherIncome = db.payments
    .filter((p) => p.type === 'income' && p.category === 'other_income' && p.date.startsWith(yearMonth))
    .reduce((sum, p) => sum + cleanNum(p.amount), 0);

  const expensesTotal = db.expenses
    .filter((e) => e.date.startsWith(yearMonth))
    .reduce((sum, e) => sum + cleanNum(e.amount), 0);

  const visits = db.consultations.filter((c) => c.consultationDate.startsWith(yearMonth)).length;

  return {
    consultationIncome,
    salesIncome,
    otherIncome,
    income: consultationIncome + salesIncome + otherIncome,
    expenses: expensesTotal,
    visits,
  };
}

function safeLogoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 350_000) {
    throw new Error('লোগোর ফাইল সাইজ খুব বড়। অনুগ্রহ করে ৩০০ কেবি এর নিচে আপলোড করুন।');
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  throw new Error('শুধুমাত্র PNG, JPG, বা WEBP ইমেজ আপলোড করা যাবে।');
}

function safeScanImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid: string[] = [];
  for (const item of raw.slice(0, 8)) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 2_000_000) continue;
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
      valid.push(trimmed);
    }
  }
  return valid;
}

const app = express();
app.use(express.json({ limit: '25mb' }));

// Security headers suitable for iframe embedding
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const origin = req.headers.origin;
  const allowedOrigins = new Set([
    'https://localhost',
    'capacitor://localhost',
    'http://localhost',
    ...(process.env.APP_URL ? [process.env.APP_URL.replace(/\/+$/, '')] : []),
  ]);
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// ======================== AUTH ROUTES ========================

app.get('/api/auth/status', (_req, res) => {
  res.json({
    needsSetup: db.users.length === 0,
    chamberNameBn: db.chamber_settings.nameBn,
    chamberNameEn: db.chamber_settings.nameEn,
    storageMode: 'local-server-db',
  });
});

app.post('/api/auth/setup', async (req, res) => {
  try {
    await runTransaction(async () => {
      if (db.users.length > 0) {
        res.status(409).json({ error: 'প্রাথমিক অ্যাডমিন অ্যাকাউন্ট ইতিমধ্যে তৈরি করা হয়েছে।' });
        return;
      }
      const name = cleanStr(req.body?.name, 120);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = String(req.body?.password || '');
      const qualification = cleanStr(req.body?.qualification, 160) || 'Diploma in Medical Faculty';
      const regNo = cleanStr(req.body?.regNo, 80);

      if (!name || !email || !email.includes('@')) {
        res.status(400).json({ error: 'সঠিক নাম এবং ইমেইল ঠিকানা প্রদান করুন।' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
        return;
      }

      const now = new Date().toISOString();
      const { hash, salt } = hashPassword(password);
      const adminUser: DbUser = {
        id: newId('usr'),
        name,
        email,
        role: 'admin',
        qualification,
        regNo,
        active: true,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };
      db.users.push(adminUser);
      if (!db.chamber_settings.providerName) {
        db.chamber_settings.providerName = name;
        db.chamber_settings.qualification = qualification;
        db.chamber_settings.regNo = regNo;
        db.chamber_settings.updatedAt = now;
      }
      addAuditLog(adminUser, 'CREATE', 'users', adminUser.id, `প্রাথমিক অ্যাডমিন অ্যাকাউন্ট তৈরি: ${adminUser.email}`);
      await persistDb();

      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { token, userId: adminUser.id, lastActiveAt: Date.now(), createdAt: Date.now() });
      persistSessions(true);
      setSessionCookie(res, token);
      res.status(201).json({
        token,
        user: sanitizeUser(adminUser),
        settings: db.chamber_settings,
      });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'অ্যাডমিন অ্যাকাউন্ট তৈরিতে সমস্যা হয়েছে।' });
  }
});

const signupAttempts = new Map<string, { count: number; resetAt: number }>();

function checkSignupRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 10;
  const entry = signupAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    signupAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

app.post('/api/auth/signup', async (req, res) => {
  try {
    const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
      .split(',')[0]
      .trim();
    if (!checkSignupRateLimit(clientIp)) {
      res.status(429).json({ error: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
      return;
    }

    await runTransaction(async () => {
      const name = cleanStr(req.body?.name, 120);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = String(req.body?.password || '');
      const qualification = cleanStr(req.body?.qualification, 160) || 'Diploma in Medical Faculty';
      const regNo = cleanStr(req.body?.regNo, 80);

      if (!name) {
        res.status(400).json({ error: 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।' });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'পাসওয়ার্ড ৬ থেকে ১২৮ অক্ষরের মধ্যে হতে হবে।' });
        return;
      }
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        res.status(409).json({ error: 'এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন।' });
        return;
      }

      const now = new Date().toISOString();
      const { hash, salt } = hashPassword(password);
      // Security: Never accept role from client input; only the very first account is admin.
      const assignedRole: UserRole = db.users.length === 0 ? 'admin' : 'staff';
      const newUser: DbUser = {
        id: newId('usr'),
        name,
        email,
        role: assignedRole,
        qualification,
        regNo,
        active: true,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };
      db.users.push(newUser);
      if (assignedRole === 'admin' && !db.chamber_settings.providerName) {
        db.chamber_settings.providerName = name;
        db.chamber_settings.qualification = qualification;
        db.chamber_settings.regNo = regNo;
        db.chamber_settings.updatedAt = now;
      }
      addAuditLog(
        newUser,
        'CREATE',
        'users',
        newUser.id,
        `নতুন অ্যাকাউন্ট সাইন আপ (${assignedRole}): ${newUser.email}`
      );
      await persistDb();

      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { token, userId: newUser.id, lastActiveAt: Date.now(), createdAt: Date.now() });
      persistSessions(true);
      setSessionCookie(res, token);
      res.status(201).json({
        token,
        user: sanitizeUser(newUser),
        settings: db.chamber_settings,
      });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'সাইন আপ সম্পন্ন করা যায়নি।' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = cleanStr(req.body?.email, 160).toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'ইমেইল এবং পাসওয়ার্ড দিন।' });
      return;
    }
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.active || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'ভুল ইমেইল অথবা পাসওয়ার্ড।' });
      return;
    }
    await runTransaction(async () => {
      user.lastLoginAt = new Date().toISOString();
      addAuditLog(user, 'LOGIN', 'auth', user.id, `ব্যবহারকারী লগইন করেছেন: ${user.email}`);
      await persistDb();
    });
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { token, userId: user.id, lastActiveAt: Date.now(), createdAt: Date.now() });
    persistSessions(true);
    setSessionCookie(res, token);
    res.json({
      token,
      user: sanitizeUser(user),
      settings: db.chamber_settings,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'লগইন সম্পন্ন করা যায়নি।' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
  if (req.sessionToken) {
    sessions.delete(req.sessionToken);
    persistSessions(true);
  }
  clearSessionCookie(res);
  if (req.user) {
    await runTransaction(async () => {
      addAuditLog(req.user!, 'LOGOUT', 'auth', req.user!.id, `ব্যবহারকারী লগআউট করেছেন: ${req.user!.email}`);
      await persistDb();
    });
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({
    user: sanitizeUser(req.user!),
    settings: db.chamber_settings,
  });
});

// ======================== DASHBOARD & GLOBAL SEARCH ========================

app.get('/api/dashboard', requireAuth, (_req, res) => {
  const today = todayDateStr();
  const thisMonth = today.slice(0, 7);

  const todayPatientIds = new Set<string>();
  for (const p of db.patients) {
    if (p.registeredAt.startsWith(today)) todayPatientIds.add(p.id);
  }
  for (const c of db.consultations) {
    if (c.consultationDate.startsWith(today)) todayPatientIds.add(c.patientId);
  }

  const todayConsultationFees = db.consultations
    .filter((c) => c.consultationDate.startsWith(today))
    .reduce((sum, c) => sum + cleanNum(c.consultationFee), 0);

  const todayPharmacySales = db.sales
    .filter((s) => s.date.startsWith(today))
    .reduce((sum, s) => sum + cleanNum(s.total), 0);

  const monthlyStats = getMonthlyTotals(thisMonth);

  const lowStockMedicines = db.medicines.filter((m) => m.currentStock <= m.minStockLevel);

  const expiringBatches = db.medicine_batches
    .filter((b) => b.quantity > 0)
    .map((b) => ({ ...b, daysLeft: daysUntilDate(b.expiryDate) }))
    .filter((b) => b.daysLeft <= 90)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const expiredCount = expiringBatches.filter((b) => b.daysLeft < 0).length;
  const expiring30Count = expiringBatches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 30).length;
  const expiring60Count = expiringBatches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 60).length;
  const expiring90Count = expiringBatches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 90).length;

  const bnMonthsShort = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
  const monthlyChart = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const totals = getMonthlyTotals(ym);
    monthlyChart.push({
      month: `${bnMonthsShort[d.getMonth()]} ${d.getFullYear()}`,
      income: totals.income,
      expenses: totals.expenses,
      visits: totals.visits,
      consultationIncome: totals.consultationIncome,
      salesIncome: totals.salesIncome,
    });
  }

  const todayAppointments = db.appointments
    .filter((a) => a.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));

  const recentPatients = [...db.patients]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)
    .map((p) => ({ ...p, ...getPatientVisitStats(p.id) }));

  res.json({
    totalPatients: db.patients.length,
    todayPatients: todayPatientIds.size,
    newPatientsThisMonth: db.patients.filter((p) => p.registeredAt.startsWith(thisMonth)).length,
    totalConsultations: db.consultations.length,
    todayConsultationFees,
    todayPharmacySales,
    monthlyRevenue: monthlyStats.income,
    monthlyExpenses: monthlyStats.expenses,
    monthlyNetProfit: monthlyStats.income - monthlyStats.expenses,
    lowStockCount: lowStockMedicines.length,
    expiring30Count,
    expiring60Count,
    expiring90Count,
    expiredCount,
    todayAppointments,
    lowStockMedicines: lowStockMedicines.slice(0, 8),
    expiringBatches: expiringBatches.slice(0, 10),
    monthlyChart,
    recentPatients,
  });
});

app.get('/api/search', requireAuth, (req, res) => {
  const q = cleanStr(req.query.q, 120).toLowerCase();
  if (!q) {
    res.json({ patients: [] });
    return;
  }
  const matches = db.patients
    .filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q) ||
        p.altMobile.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q)
    )
    .slice(0, 20)
    .map((p) => ({ ...p, ...getPatientVisitStats(p.id) }));
  res.json({ patients: matches });
});

// ======================== PATIENTS ========================

app.get('/api/patients', requireAuth, (req, res) => {
  const q = cleanStr(req.query.q, 120).toLowerCase();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 20));

  let filtered = db.patients;
  if (q) {
    filtered = filtered.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q) ||
        p.altMobile.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q)
    );
  }
  const sorted = [...filtered].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const total = sorted.length;
  const items = sorted.slice((page - 1) * limit, page * limit).map((p) => ({
    ...p,
    ...getPatientVisitStats(p.id),
  }));
  res.json({ items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

app.post('/api/patients', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const fullName = cleanStr(req.body?.fullName, 160);
      const mobile = cleanStr(req.body?.mobile, 24);
      const altMobile = cleanStr(req.body?.altMobile, 24);
      const age = cleanNum(req.body?.age, -1);
      const gender = req.body?.gender;
      const allowDuplicate = Boolean(req.body?.allowDuplicate);

      if (!fullName) {
        res.status(400).json({ error: 'রোগীর পূর্ণ নাম আবশ্যক।' });
        return;
      }
      if (mobile && !isValidBDMobile(mobile)) {
        res.status(400).json({ error: 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX) অথবা ফাঁকা রাখুন।' });
        return;
      }
      if (altMobile && !isValidBDMobile(altMobile)) {
        res.status(400).json({ error: 'বিকল্প মোবাইল নম্বরটি সঠিক নয়।' });
        return;
      }
      if (age < 0 || age > 150) {
        res.status(400).json({ error: 'রোগীর সঠিক বয়স লিখুন।' });
        return;
      }
      if (!['পুরুষ', 'মহিলা', 'অন্যান্য'].includes(gender)) {
        res.status(400).json({ error: 'লিঙ্গ নির্বাচন করুন।' });
        return;
      }

      if (mobile) {
        const normalizedMobile = mobile.replace(/[\s\-+]/g, '');
        const duplicate = db.patients.find(
          (p) => p.mobile && p.mobile.replace(/[\s\-+]/g, '') === normalizedMobile
        );
        if (duplicate && duplicate.fullName.toLowerCase() === fullName.toLowerCase()) {
          res.status(409).json({
            error: `এই নাম ও মোবাইল নম্বরে রোগী ইতিমধ্যে নিবন্ধিত আছেন (ID: ${duplicate.patientCode})।`,
            duplicatePatient: duplicate,
          });
          return;
        }
        if (duplicate && !allowDuplicate) {
          res.status(409).json({
            error: `এই মোবাইল নম্বরে ইতিমধ্যে একজন রোগী নিবন্ধিত আছেন (${duplicate.fullName}, ID: ${duplicate.patientCode})। একই পরিবারের সদস্য হলে নিশ্চিত করে পুনরায় সংরক্ষণ করুন।`,
            duplicateWarning: true,
            duplicatePatient: duplicate,
          });
          return;
        }
      }

      const now = new Date().toISOString();
      const patient: PatientDoc = {
        id: newId('pat'),
        patientCode: generatePatientCode(),
        fullName,
        age,
        dateOfBirth: cleanStr(req.body?.dateOfBirth, 20),
        gender,
        mobile,
        altMobile,
        address: cleanStr(req.body?.address, 400),
        bloodGroup: cleanStr(req.body?.bloodGroup, 10),
        emergencyContact: cleanStr(req.body?.emergencyContact, 120),
        hasAllergies: Boolean(req.body?.hasAllergies),
        knownAllergies: req.body?.hasAllergies === false ? '' : cleanStr(req.body?.knownAllergies, 400),
        previousConditions: cleanStr(req.body?.previousConditions, 600),
        notes: cleanStr(req.body?.notes, 800),
        registeredAt: now,
        createdAt: now,
        updatedAt: now,
        createdBy: req.user!.id,
      };
      db.patients.push(patient);
      addAuditLog(req.user!, 'CREATE', 'patients', patient.id, `নতুন রোগী নিবন্ধন: ${patient.fullName} (${patient.patientCode})`);
      await persistDb();
      res.status(201).json({ ...patient, visitCount: 0, lastVisitDate: null });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/patients/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const patient = db.patients.find((p) => p.id === req.params.id);
      if (!patient) {
        res.status(404).json({ error: 'রোগীর তথ্য পাওয়া যায়নি।' });
        return;
      }
      const fullName = cleanStr(req.body?.fullName, 160);
      const mobile = cleanStr(req.body?.mobile, 24);
      const altMobile = cleanStr(req.body?.altMobile, 24);
      if (!fullName) {
        res.status(400).json({ error: 'রোগীর পূর্ণ নাম আবশ্যক।' });
        return;
      }
      if (mobile && !isValidBDMobile(mobile)) {
        res.status(400).json({ error: 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন অথবা ফাঁকা রাখুন।' });
        return;
      }
      if (altMobile && !isValidBDMobile(altMobile)) {
        res.status(400).json({ error: 'বিকল্প মোবাইল নম্বরটি সঠিক নয়।' });
        return;
      }
      patient.fullName = fullName;
      patient.age = cleanNum(req.body?.age, patient.age);
      patient.dateOfBirth = cleanStr(req.body?.dateOfBirth, 20);
      if (['পুরুষ', 'মহিলা', 'অন্যান্য'].includes(req.body?.gender)) {
        patient.gender = req.body.gender;
      }
      patient.mobile = mobile;
      patient.altMobile = altMobile;
      patient.address = cleanStr(req.body?.address, 400);
      patient.bloodGroup = cleanStr(req.body?.bloodGroup, 10);
      patient.emergencyContact = cleanStr(req.body?.emergencyContact, 120);
      if (typeof req.body?.hasAllergies === 'boolean') {
        patient.hasAllergies = req.body.hasAllergies;
      }
      patient.knownAllergies = req.body?.hasAllergies === false ? '' : cleanStr(req.body?.knownAllergies, 400);
      patient.previousConditions = cleanStr(req.body?.previousConditions, 600);
      patient.notes = cleanStr(req.body?.notes, 800);
      patient.updatedAt = new Date().toISOString();

      addAuditLog(req.user!, 'UPDATE', 'patients', patient.id, `রোগীর তথ্য হালনাগাদ: ${patient.fullName} (${patient.patientCode})`);
      await persistDb();
      res.json({ ...patient, ...getPatientVisitStats(patient.id) });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/patients/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const idx = db.patients.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'রোগীর তথ্য পাওয়া যায়নি।' });
        return;
      }
      const hasHistory =
        db.consultations.some((c) => c.patientId === req.params.id) ||
        db.prescriptions.some((p) => p.patientId === req.params.id);
      if (hasHistory) {
        res.status(400).json({ error: 'চিকিৎসা ইতিহাস বা প্রেসক্রিপশন থাকা রোগী মুছে ফেলা যাবে না।' });
        return;
      }
      const [removed] = db.patients.splice(idx, 1);
      addAuditLog(req.user!, 'DELETE', 'patients', removed.id, `রোগীর রেকর্ড মুছে ফেলা হয়েছে: ${removed.fullName} (${removed.patientCode})`);
      await persistDb();
      res.json({ ok: true });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/patients/:id/history', requireAuth, (req, res) => {
  const patient = db.patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'রোগীর তথ্য পাওয়া যায়নি।' });
    return;
  }
  const fromDate = cleanStr(req.query.fromDate, 20);
  const toDate = cleanStr(req.query.toDate, 20);

  let consultations = db.consultations.filter((c) => c.patientId === patient.id);
  let prescriptions = db.prescriptions.filter((p) => p.patientId === patient.id);

  if (fromDate) {
    consultations = consultations.filter((c) => c.consultationDate.slice(0, 10) >= fromDate);
    prescriptions = prescriptions.filter((p) => p.date.slice(0, 10) >= fromDate);
  }
  if (toDate) {
    consultations = consultations.filter((c) => c.consultationDate.slice(0, 10) <= toDate);
    prescriptions = prescriptions.filter((p) => p.date.slice(0, 10) <= toDate);
  }

  consultations.sort((a, b) => new Date(b.consultationDate).getTime() - new Date(a.consultationDate).getTime());
  prescriptions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const appointments = db.appointments
    .filter((a) => a.patientId === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const sales = db.sales
    .filter((s) => s.patientId === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((s) => ({
      ...s,
      items: db.sale_items.filter((i) => i.saleId === s.id),
    }));

  res.json({
    patient: { ...patient, ...getPatientVisitStats(patient.id) },
    consultations,
    prescriptions,
    appointments,
    sales,
  });
});

// ======================== CONSULTATIONS (Append-Only History) ========================

app.get('/api/consultations', requireAuth, (req, res) => {
  const patientId = cleanStr(req.query.patientId, 100);
  const date = cleanStr(req.query.date, 20);
  const month = cleanStr(req.query.month, 10);
  let list = db.consultations;
  if (patientId) list = list.filter((c) => c.patientId === patientId);

  const dailyCounts: Record<string, number> = {};
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    for (const c of list) {
      const day = (c.consultationDate || '').slice(0, 10);
      if (day.startsWith(month)) {
        dailyCounts[day] = (dailyCounts[day] || 0) + 1;
      }
    }
    list = list.filter((c) => (c.consultationDate || '').slice(0, 7) === month);
  }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    list = list.filter((c) => (c.consultationDate || '').slice(0, 10) === date);
  }

  const sorted = [...list]
    .sort((a, b) => new Date(b.consultationDate).getTime() - new Date(a.consultationDate).getTime())
    .map((c) => {
      const pat = db.patients.find((p) => p.id === c.patientId);
      return {
        ...c,
        patientMobile: pat?.mobile || '',
        patientGender: pat?.gender || '',
      };
    });
  res.json({ items: sorted, dailyCounts });
});

app.post('/api/consultations', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const patient = db.patients.find((p) => p.id === req.body?.patientId);
      if (!patient) {
        res.status(400).json({ error: 'অনুগ্রহ করে নিবন্ধিত রোগী নির্বাচন করুন।' });
        return;
      }
      const consultationDate = cleanStr(req.body?.consultationDate, 40) || new Date().toISOString();
      const fee = Math.max(0, cleanNum(req.body?.consultationFee, 0));
      const now = new Date().toISOString();

      const consultation: ConsultationDoc = {
        id: newId('con'),
        patientId: patient.id,
        patientCode: patient.patientCode,
        patientName: patient.fullName,
        consultationDate,
        ageAtConsultation: cleanNum(req.body?.ageAtConsultation, patient.age),
        chiefComplaints: cleanStr(req.body?.chiefComplaints, 1000),
        symptoms: cleanStr(req.body?.symptoms, 1000),
        symptomDuration: cleanStr(req.body?.symptomDuration, 120),
        temperature: cleanStr(req.body?.temperature, 40),
        bloodPressure: cleanStr(req.body?.bloodPressure, 40),
        pulseRate: cleanStr(req.body?.pulseRate, 40),
        oxygenSaturation: cleanStr(req.body?.oxygenSaturation, 40),
        weight: cleanStr(req.body?.weight, 40),
        clinicalObservations: cleanStr(req.body?.clinicalObservations, 1200),
        clinicalObservationImages: safeScanImages(req.body?.clinicalObservationImages),
        diagnosis: cleanStr(req.body?.diagnosis, 800),
        treatmentPlan: cleanStr(req.body?.treatmentPlan, 1500),
        prescribedMedicinesText: cleanStr(req.body?.prescribedMedicinesText, 1500),
        testRecommendations: cleanStr(req.body?.testRecommendations, 800),
        testReportImages: safeScanImages(req.body?.testReportImages),
        handwrittenPrescriptionImages: safeScanImages(req.body?.handwrittenPrescriptionImages),
        followUpDate: cleanStr(req.body?.followUpDate, 20),
        consultationFee: fee,
        notes: cleanStr(req.body?.notes, 1000),
        clinicianName: req.user!.name,
        clinicianId: req.user!.id,
        createdAt: now,
        updatedAt: now,
      };
      db.consultations.push(consultation);

      if (fee > 0) {
        db.payments.push({
          id: newId('pay'),
          date: consultationDate.slice(0, 10),
          type: 'income',
          category: 'consultation_fee',
          referenceId: consultation.id,
          referenceLabel: `${patient.fullName} (${patient.patientCode})`,
          amount: fee,
          paymentMethod: cleanStr(req.body?.paymentMethod, 40) || 'নগদ (Cash)',
          notes: 'পরামর্শ ফি',
          createdBy: req.user!.id,
          createdAt: now,
        });
      }

      if (consultation.followUpDate) {
        db.appointments.push({
          id: newId('apt'),
          patientId: patient.id,
          patientName: patient.fullName,
          mobile: patient.mobile,
          date: consultation.followUpDate,
          time: '10:00',
          status: 'Scheduled',
          followUpDate: consultation.followUpDate,
          notes: 'ফলো-আপ ভিজিট',
          createdAt: now,
          updatedAt: now,
        });
      }

      addAuditLog(
        req.user!,
        'CREATE',
        'consultations',
        consultation.id,
        `নতুন পরামর্শ সংরক্ষণ: ${patient.fullName} (${patient.patientCode}), ফি: ৳${fee}`
      );
      await persistDb();
      res.status(201).json(consultation);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== PRESCRIPTIONS ========================

app.get('/api/prescriptions', requireAuth, (req, res) => {
  const patientId = cleanStr(req.query.patientId, 100);
  let list = db.prescriptions;
  if (patientId) list = list.filter((p) => p.patientId === patientId);
  const sorted = [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json({ items: sorted });
});

app.post('/api/prescriptions', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const patient = db.patients.find((p) => p.id === req.body?.patientId);
      if (!patient) {
        res.status(400).json({ error: 'অনুগ্রহ করে নিবন্ধিত রোগী নির্বাচন করুন।' });
        return;
      }
      const rawMeds = Array.isArray(req.body?.medicines) ? req.body.medicines : [];
      const medicines: PrescriptionMedicine[] = rawMeds
        .filter((m: PrescriptionMedicine) => cleanStr(m?.name, 160))
        .slice(0, 40)
        .map((m: PrescriptionMedicine) => ({
          name: cleanStr(m.name, 160),
          strength: cleanStr(m.strength, 60),
          dosage: cleanStr(m.dosage, 100),
          route: cleanStr(m.route, 60),
          frequency: cleanStr(m.frequency, 100),
          duration: cleanStr(m.duration, 100),
          instructions: cleanStr(m.instructions, 200),
        }));

      const status: 'draft' | 'finalized' = req.body?.status === 'finalized' ? 'finalized' : 'draft';
      const now = new Date().toISOString();
      const prescription: PrescriptionDoc = {
        id: newId('rx'),
        prescriptionNo: generatePrescriptionNo(),
        patientId: patient.id,
        patientCode: patient.patientCode,
        patientName: patient.fullName,
        patientAge: cleanNum(req.body?.patientAge, patient.age),
        patientGender: cleanStr(req.body?.patientGender, 20) || patient.gender,
        consultationId: cleanStr(req.body?.consultationId, 100),
        date: cleanStr(req.body?.date, 20) || todayDateStr(),
        diagnosis: cleanStr(req.body?.diagnosis, 800),
        medicines,
        testRecommendations: cleanStr(req.body?.testRecommendations, 800),
        testReportImages: safeScanImages(req.body?.testReportImages),
        followUpDate: cleanStr(req.body?.followUpDate, 20),
        notes: cleanStr(req.body?.notes, 800),
        status,
        prescriberName: cleanStr(req.body?.prescriberName, 140) || db.chamber_settings.providerName || req.user!.name,
        prescriberQualification:
          cleanStr(req.body?.prescriberQualification, 180) || db.chamber_settings.qualification || req.user!.qualification,
        prescriberRegNo: cleanStr(req.body?.prescriberRegNo, 80) || db.chamber_settings.regNo || req.user!.regNo,
        createdAt: now,
        updatedAt: now,
        finalizedAt: status === 'finalized' ? now : null,
      };
      db.prescriptions.push(prescription);
      addAuditLog(
        req.user!,
        'CREATE',
        'prescriptions',
        prescription.id,
        `প্রেসক্রিপশন ${status === 'finalized' ? 'চূড়ান্ত' : 'খসড়া'}: ${prescription.prescriptionNo} (${patient.fullName})`
      );
      await persistDb();
      res.status(201).json(prescription);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/prescriptions/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const rx = db.prescriptions.find((p) => p.id === req.params.id);
      if (!rx) {
        res.status(404).json({ error: 'প্রেসক্রিপশন পাওয়া যায়নি।' });
        return;
      }
      if (rx.status === 'finalized') {
        res.status(400).json({ error: 'চূড়ান্তকৃত প্রেসক্রিপশন পরিবর্তন করা যাবে না। নতুন প্রেসক্রিপশন তৈরি করুন।' });
        return;
      }
      const rawMeds = Array.isArray(req.body?.medicines) ? req.body.medicines : rx.medicines;
      rx.medicines = rawMeds
        .filter((m: PrescriptionMedicine) => cleanStr(m?.name, 160))
        .slice(0, 40)
        .map((m: PrescriptionMedicine) => ({
          name: cleanStr(m.name, 160),
          strength: cleanStr(m.strength, 60),
          dosage: cleanStr(m.dosage, 100),
          route: cleanStr(m.route, 60),
          frequency: cleanStr(m.frequency, 100),
          duration: cleanStr(m.duration, 100),
          instructions: cleanStr(m.instructions, 200),
        }));
      rx.diagnosis = cleanStr(req.body?.diagnosis, 800);
      rx.testRecommendations = cleanStr(req.body?.testRecommendations, 800);
      if (req.body?.testReportImages !== undefined) {
        rx.testReportImages = safeScanImages(req.body.testReportImages);
      }
      rx.followUpDate = cleanStr(req.body?.followUpDate, 20);
      rx.notes = cleanStr(req.body?.notes, 800);
      rx.updatedAt = new Date().toISOString();
      if (req.body?.status === 'finalized') {
        rx.status = 'finalized';
        rx.finalizedAt = new Date().toISOString();
      }
      addAuditLog(req.user!, 'UPDATE', 'prescriptions', rx.id, `প্রেসক্রিপশন হালনাগাদ (${rx.status}): ${rx.prescriptionNo}`);
      await persistDb();
      res.json(rx);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== APPOINTMENTS ========================

app.get('/api/appointments', requireAuth, (req, res) => {
  const date = cleanStr(req.query.date, 20);
  let list = db.appointments;
  if (date) list = list.filter((a) => a.date === date);
  const sorted = [...list].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  res.json({ items: sorted });
});

app.post('/api/appointments', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const patientName = cleanStr(req.body?.patientName, 160);
      const mobile = cleanStr(req.body?.mobile, 24);
      const date = cleanStr(req.body?.date, 20);
      if (!patientName || !date) {
        res.status(400).json({ error: 'রোগীর নাম এবং অ্যাপয়েন্টমেন্টের তারিখ দিন।' });
        return;
      }
      const now = new Date().toISOString();
      const apt: AppointmentDoc = {
        id: newId('apt'),
        patientId: cleanStr(req.body?.patientId, 100),
        patientName,
        mobile,
        date,
        time: cleanStr(req.body?.time, 20) || '10:00',
        status: ['Scheduled', 'Completed', 'Cancelled', 'No Show'].includes(req.body?.status)
          ? req.body.status
          : 'Scheduled',
        followUpDate: cleanStr(req.body?.followUpDate, 20),
        notes: cleanStr(req.body?.notes, 500),
        createdAt: now,
        updatedAt: now,
      };
      db.appointments.push(apt);
      addAuditLog(req.user!, 'CREATE', 'appointments', apt.id, `নতুন অ্যাপয়েন্টমেন্ট: ${apt.patientName} (${apt.date})`);
      await persistDb();
      res.status(201).json(apt);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/appointments/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const apt = db.appointments.find((a) => a.id === req.params.id);
      if (!apt) {
        res.status(404).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।' });
        return;
      }
      if (['Scheduled', 'Completed', 'Cancelled', 'No Show'].includes(req.body?.status)) {
        apt.status = req.body.status;
      }
      if (req.body?.date) apt.date = cleanStr(req.body.date, 20);
      if (req.body?.time) apt.time = cleanStr(req.body.time, 20);
      if (req.body?.notes !== undefined) apt.notes = cleanStr(req.body.notes, 500);
      apt.updatedAt = new Date().toISOString();
      addAuditLog(req.user!, 'UPDATE', 'appointments', apt.id, `অ্যাপয়েন্টমেন্ট স্ট্যাটাস: ${apt.patientName} → ${apt.status}`);
      await persistDb();
      res.json(apt);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/appointments/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const idx = db.appointments.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।' });
        return;
      }
      const [removed] = db.appointments.splice(idx, 1);
      addAuditLog(req.user!, 'DELETE', 'appointments', removed.id, `অ্যাপয়েন্টমেন্ট মুছে ফেলা: ${removed.patientName}`);
      await persistDb();
      res.json({ ok: true });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== MEDICINES & BATCHES ========================

app.get('/api/medicines', requireAuth, (req, res) => {
  const q = cleanStr(req.query.q, 120).toLowerCase();
  let list = db.medicines;
  if (q) {
    list = list.filter(
      (m) =>
        m.brandName.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.medicineCode.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q)
    );
  }
  const sorted = [...list].sort((a, b) => a.brandName.localeCompare(b.brandName));
  res.json({ items: sorted, batches: db.medicine_batches });
});

app.post('/api/medicines', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const brandName = cleanStr(req.body?.brandName, 160);
      const genericName = cleanStr(req.body?.genericName, 160);
      if (!brandName) {
        res.status(400).json({ error: 'ওষুধের ব্র্যান্ড নাম আবশ্যক।' });
        return;
      }
      const purchasePrice = Math.max(0, cleanNum(req.body?.purchasePrice, 0));
      const sellingPrice = Math.max(0, cleanNum(req.body?.sellingPrice, 0));
      const initialStock = Math.max(0, Math.floor(cleanNum(req.body?.currentStock, 0)));
      const minStockLevel = Math.max(0, Math.floor(cleanNum(req.body?.minStockLevel, 10)));
      const batchNumber = cleanStr(req.body?.batchNumber, 80);
      const expiryDate = cleanStr(req.body?.expiryDate, 20);

      if (initialStock > 0 && (!batchNumber || !expiryDate)) {
        res.status(400).json({ error: 'প্রাথমিক স্টক থাকলে ব্যাচ নম্বর এবং মেয়াদোত্তীর্ণের তারিখ দিতে হবে।' });
        return;
      }

      const now = new Date().toISOString();
      const med: MedicineDoc = {
        id: newId('med'),
        medicineCode: generateMedicineCode(),
        brandName,
        genericName,
        manufacturer: cleanStr(req.body?.manufacturer, 160),
        category: cleanStr(req.body?.category, 80) || 'সাধারণ',
        strength: cleanStr(req.body?.strength, 60),
        dosageForm: cleanStr(req.body?.dosageForm, 60) || 'Tablet',
        purchasePrice,
        sellingPrice,
        currentStock: initialStock,
        minStockLevel,
        supplierName: cleanStr(req.body?.supplierName, 160),
        supplierContact: cleanStr(req.body?.supplierContact, 60),
        recalled: Boolean(req.body?.recalled),
        createdAt: now,
        updatedAt: now,
      };
      db.medicines.push(med);

      if (initialStock > 0) {
        db.medicine_batches.push({
          id: newId('bat'),
          medicineId: med.id,
          brandName: med.brandName,
          genericName: med.genericName,
          batchNumber,
          quantity: initialStock,
          purchasePrice,
          sellingPrice,
          expiryDate,
          supplierId: '',
          supplierName: med.supplierName,
          recalled: med.recalled,
          createdAt: now,
          updatedAt: now,
        });
      }

      addAuditLog(req.user!, 'CREATE', 'medicines', med.id, `নতুন ওষুধ সংযোজন: ${med.brandName} (${med.medicineCode})`);
      await persistDb();
      res.status(201).json(med);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/medicines/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const med = db.medicines.find((m) => m.id === req.params.id);
      if (!med) {
        res.status(404).json({ error: 'ওষুধ পাওয়া যায়নি।' });
        return;
      }
      med.brandName = cleanStr(req.body?.brandName, 160) || med.brandName;
      med.genericName = cleanStr(req.body?.genericName, 160);
      med.manufacturer = cleanStr(req.body?.manufacturer, 160);
      med.category = cleanStr(req.body?.category, 80);
      med.strength = cleanStr(req.body?.strength, 60);
      med.dosageForm = cleanStr(req.body?.dosageForm, 60);
      med.purchasePrice = Math.max(0, cleanNum(req.body?.purchasePrice, med.purchasePrice));
      med.sellingPrice = Math.max(0, cleanNum(req.body?.sellingPrice, med.sellingPrice));
      med.minStockLevel = Math.max(0, Math.floor(cleanNum(req.body?.minStockLevel, med.minStockLevel)));
      med.supplierName = cleanStr(req.body?.supplierName, 160);
      med.supplierContact = cleanStr(req.body?.supplierContact, 60);
      if (typeof req.body?.recalled === 'boolean') {
        med.recalled = req.body.recalled;
        for (const b of db.medicine_batches.filter((x) => x.medicineId === med.id)) {
          b.recalled = med.recalled;
        }
      }
      recalcMedicineStock(med.id);
      addAuditLog(req.user!, 'UPDATE', 'medicines', med.id, `ওষুধের তথ্য হালনাগাদ: ${med.brandName}`);
      await persistDb();
      res.json(med);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/medicine-batches', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const med = db.medicines.find((m) => m.id === req.body?.medicineId);
      if (!med) {
        res.status(404).json({ error: 'ওষুধ পাওয়া যায়নি।' });
        return;
      }
      const batchNumber = cleanStr(req.body?.batchNumber, 80);
      const expiryDate = cleanStr(req.body?.expiryDate, 20);
      const quantity = Math.floor(cleanNum(req.body?.quantity, 0));
      if (!batchNumber || !expiryDate || quantity <= 0) {
        res.status(400).json({ error: 'সঠিক ব্যাচ নম্বর, মেয়াদোত্তীর্ণের তারিখ এবং পরিমাণ দিন।' });
        return;
      }
      const now = new Date().toISOString();
      const batch: MedicineBatchDoc = {
        id: newId('bat'),
        medicineId: med.id,
        brandName: med.brandName,
        genericName: med.genericName,
        batchNumber,
        quantity,
        purchasePrice: Math.max(0, cleanNum(req.body?.purchasePrice, med.purchasePrice)),
        sellingPrice: Math.max(0, cleanNum(req.body?.sellingPrice, med.sellingPrice)),
        expiryDate,
        supplierId: cleanStr(req.body?.supplierId, 100),
        supplierName: cleanStr(req.body?.supplierName, 160) || med.supplierName,
        recalled: false,
        createdAt: now,
        updatedAt: now,
      };
      db.medicine_batches.push(batch);
      recalcMedicineStock(med.id);
      addAuditLog(req.user!, 'CREATE', 'medicine_batches', batch.id, `নতুন ব্যাচ: ${med.brandName} [${batch.batchNumber}] (+${quantity})`);
      await persistDb();
      res.status(201).json(batch);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/medicines/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const idx = db.medicines.findIndex((m) => m.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'ওষুধ পাওয়া যায়নি।' });
        return;
      }
      const med = db.medicines[idx];
      if (med.currentStock > 0 || db.sale_items.some((s) => s.medicineId === med.id)) {
        res.status(400).json({ error: 'স্টক থাকা বা বিক্রয়ের রেকর্ডযুক্ত ওষুধ মুছে ফেলা যাবে না।' });
        return;
      }
      db.medicines.splice(idx, 1);
      db.medicine_batches = db.medicine_batches.filter((b) => b.medicineId !== med.id);
      addAuditLog(req.user!, 'DELETE', 'medicines', med.id, `ওষুধ মুছে ফেলা: ${med.brandName}`);
      await persistDb();
      res.json({ ok: true });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== PHARMACY SALES (Atomic Batch Deduction) ========================

app.get('/api/sales', requireAuth, (_req, res) => {
  const sorted = [...db.sales]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((s) => ({
      ...s,
      items: db.sale_items.filter((i) => i.saleId === s.id),
    }));
  res.json({ items: sorted });
});

app.post('/api/sales', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!rawItems.length) {
        res.status(400).json({ error: 'কমপক্ষে একটি ওষুধ বিলে যোগ করুন।' });
        return;
      }

      const validatedLines: Array<{
        med: MedicineDoc;
        batch: MedicineBatchDoc;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
      }> = [];

      const aggregatedByBatch = new Map<string, number>();

      for (const line of rawItems) {
        const batchId = cleanStr(line?.batchId, 100);
        const qty = Math.floor(cleanNum(line?.quantity, 0));
        if (!batchId || qty <= 0) {
          res.status(400).json({ error: 'ব্যাচ ও সঠিক পরিমাণ নির্বাচন করুন।' });
          return;
        }
        const batch = db.medicine_batches.find((b) => b.id === batchId);
        if (!batch) {
          res.status(404).json({ error: 'নির্বাচিত ওষুধের ব্যাচ পাওয়া যায়নি।' });
          return;
        }
        const med = db.medicines.find((m) => m.id === batch.medicineId);
        if (!med) {
          res.status(404).json({ error: 'ওষুধের তথ্য পাওয়া যায়নি।' });
          return;
        }
        if (med.recalled || batch.recalled) {
          res.status(400).json({ error: `${med.brandName} (ব্যাচ: ${batch.batchNumber}) রিকল করা হয়েছে — বিক্রয় নিষিদ্ধ।` });
          return;
        }
        if (daysUntilDate(batch.expiryDate) < 0) {
          res.status(400).json({ error: `${med.brandName} (ব্যাচ: ${batch.batchNumber}) মেয়াদোত্তীর্ণ — বিক্রয় নিষিদ্ধ।` });
          return;
        }
        const requestedTotal = (aggregatedByBatch.get(batch.id) || 0) + qty;
        if (requestedTotal > batch.quantity) {
          res.status(400).json({
            error: `${med.brandName} (ব্যাচ: ${batch.batchNumber})-এর পর্যাপ্ত স্টক নেই। মজুত আছে: ${batch.quantity}।`,
          });
          return;
        }
        aggregatedByBatch.set(batch.id, requestedTotal);
        const unitPrice = Math.max(0, cleanNum(batch.sellingPrice, med.sellingPrice));
        validatedLines.push({
          med,
          batch,
          quantity: qty,
          unitPrice,
          totalPrice: Number((unitPrice * qty).toFixed(2)),
        });
      }

      const subtotal = Number(validatedLines.reduce((sum, l) => sum + l.totalPrice, 0).toFixed(2));
      const discount = Math.min(subtotal, Math.max(0, cleanNum(req.body?.discount, 0)));
      const total = Number(Math.max(0, subtotal - discount).toFixed(2));
      const paymentMethod = cleanStr(req.body?.paymentMethod, 60) || 'নগদ (Cash)';
      const paidAmount =
        paymentMethod === 'বাকি (Due)'
          ? Math.min(total, Math.max(0, cleanNum(req.body?.paidAmount, 0)))
          : total;
      const dueAmount = Number(Math.max(0, total - paidAmount).toFixed(2));

      const now = new Date().toISOString();
      const date = cleanStr(req.body?.date, 20) || todayDateStr();
      const saleId = newId('sale');
      const invoiceNo = generateInvoiceNo();

      const sale: SaleDoc = {
        id: saleId,
        invoiceNo,
        patientId: cleanStr(req.body?.patientId, 100),
        patientName: cleanStr(req.body?.patientName, 160) || 'সাধারণ ক্রেতা',
        mobile: cleanStr(req.body?.mobile, 24),
        date,
        subtotal,
        discount,
        total,
        paymentMethod,
        paidAmount,
        dueAmount,
        soldBy: req.user!.id,
        soldByName: req.user!.name,
        notes: cleanStr(req.body?.notes, 400),
        createdAt: now,
      };
      db.sales.push(sale);

      const createdItems: SaleItemDoc[] = [];
      for (const l of validatedLines) {
        l.batch.quantity -= l.quantity;
        l.batch.updatedAt = now;
        recalcMedicineStock(l.med.id);
        const item: SaleItemDoc = {
          id: newId('sitm'),
          saleId,
          invoiceNo,
          medicineId: l.med.id,
          batchId: l.batch.id,
          batchNumber: l.batch.batchNumber,
          brandName: l.med.brandName,
          genericName: l.med.genericName,
          strength: l.med.strength,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          totalPrice: l.totalPrice,
          expiryDate: l.batch.expiryDate,
          createdAt: now,
        };
        db.sale_items.push(item);
        createdItems.push(item);
      }

      if (paidAmount > 0) {
        db.payments.push({
          id: newId('pay'),
          date,
          type: 'income',
          category: 'medicine_sale',
          referenceId: saleId,
          referenceLabel: `ইনভয়েস ${invoiceNo} (${sale.patientName})`,
          amount: paidAmount,
          paymentMethod,
          notes: 'ওষুধ বিক্রয়',
          createdBy: req.user!.id,
          createdAt: now,
        });
      }

      addAuditLog(req.user!, 'CREATE', 'sales', saleId, `ওষুধ বিক্রয়: ${invoiceNo}, মোট: ৳${total}, ক্রেতা: ${sale.patientName}`);
      await persistDb();
      res.status(201).json({ ...sale, items: createdItems });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== SUPPLIERS & PURCHASES ========================

app.get('/api/suppliers', requireAuth, (_req, res) => {
  const list = [...db.suppliers].sort((a, b) => a.name.localeCompare(b.name));
  res.json({ items: list });
});

app.post('/api/suppliers', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const name = cleanStr(req.body?.name, 160);
      if (!name) {
        res.status(400).json({ error: 'সরবরাহকারীর নাম আবশ্যক।' });
        return;
      }
      const now = new Date().toISOString();
      const sup: SupplierDoc = {
        id: newId('sup'),
        name,
        companyName: cleanStr(req.body?.companyName, 160),
        mobile: cleanStr(req.body?.mobile, 24),
        address: cleanStr(req.body?.address, 400),
        email: cleanStr(req.body?.email, 160),
        totalPurchaseAmount: 0,
        outstandingPayments: Math.max(0, cleanNum(req.body?.outstandingPayments, 0)),
        notes: cleanStr(req.body?.notes, 500),
        createdAt: now,
        updatedAt: now,
      };
      db.suppliers.push(sup);
      addAuditLog(req.user!, 'CREATE', 'suppliers', sup.id, `নতুন সরবরাহকারী: ${sup.name}`);
      await persistDb();
      res.status(201).json(sup);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/suppliers/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const sup = db.suppliers.find((s) => s.id === req.params.id);
      if (!sup) {
        res.status(404).json({ error: 'সরবরাহকারী পাওয়া যায়নি।' });
        return;
      }
      sup.name = cleanStr(req.body?.name, 160) || sup.name;
      sup.companyName = cleanStr(req.body?.companyName, 160);
      sup.mobile = cleanStr(req.body?.mobile, 24);
      sup.address = cleanStr(req.body?.address, 400);
      sup.email = cleanStr(req.body?.email, 160);
      sup.notes = cleanStr(req.body?.notes, 500);
      sup.updatedAt = new Date().toISOString();
      addAuditLog(req.user!, 'UPDATE', 'suppliers', sup.id, `সরবরাহকারী হালনাগাদ: ${sup.name}`);
      await persistDb();
      res.json(sup);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/suppliers/:id/pay', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const sup = db.suppliers.find((s) => s.id === req.params.id);
      if (!sup) {
        res.status(404).json({ error: 'সরবরাহকারী পাওয়া যায়নি।' });
        return;
      }
      const amount = Math.min(sup.outstandingPayments, Math.max(0, cleanNum(req.body?.amount, 0)));
      if (amount <= 0) {
        res.status(400).json({ error: 'সঠিক পরিশোধের পরিমাণ দিন।' });
        return;
      }
      const date = cleanStr(req.body?.date, 20) || todayDateStr();
      const now = new Date().toISOString();
      sup.outstandingPayments = Number(Math.max(0, sup.outstandingPayments - amount).toFixed(2));
      sup.updatedAt = now;

      db.expenses.push({
        id: newId('exp'),
        date,
        category: 'medicine_purchase',
        title: `সরবরাহকারী বকেয়া পরিশোধ: ${sup.name}`,
        amount,
        paymentMethod: cleanStr(req.body?.paymentMethod, 60) || 'নগদ (Cash)',
        referenceId: sup.id,
        notes: cleanStr(req.body?.notes, 400),
        createdBy: req.user!.id,
        createdAt: now,
      });

      addAuditLog(req.user!, 'PAYMENT', 'suppliers', sup.id, `বকেয়া পরিশোধ: ${sup.name}, ৳${amount}`);
      await persistDb();
      res.json(sup);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/purchases', requireAuth, (_req, res) => {
  const list = [...db.purchases].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ items: list });
});

app.post('/api/purchases', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const sup = db.suppliers.find((s) => s.id === req.body?.supplierId);
      if (!sup) {
        res.status(400).json({ error: 'সরবরাহকারী নির্বাচন করুন।' });
        return;
      }
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!rawItems.length) {
        res.status(400).json({ error: 'কমপক্ষে একটি ওষুধ ক্রয়ের তালিকায় যোগ করুন।' });
        return;
      }
      const now = new Date().toISOString();
      const date = cleanStr(req.body?.date, 20) || todayDateStr();
      const items: PurchaseItemDoc[] = [];

      for (const r of rawItems) {
        const med = db.medicines.find((m) => m.id === r.medicineId);
        if (!med) {
          res.status(400).json({ error: 'সঠিক ওষুধ নির্বাচন করুন।' });
          return;
        }
        const qty = Math.floor(cleanNum(r.quantity, 0));
        const unitCost = Math.max(0, cleanNum(r.unitCost, med.purchasePrice));
        const sellingPrice = Math.max(0, cleanNum(r.sellingPrice, med.sellingPrice));
        const batchNumber = cleanStr(r.batchNumber, 80);
        const expiryDate = cleanStr(r.expiryDate, 20);
        if (qty <= 0 || !batchNumber || !expiryDate) {
          res.status(400).json({ error: 'প্রতিটি ওষুধের ব্যাচ নম্বর, মেয়াদোত্তীর্ণের তারিখ ও পরিমাণ দিন।' });
          return;
        }
        items.push({
          medicineId: med.id,
          brandName: med.brandName,
          genericName: med.genericName,
          batchNumber,
          quantity: qty,
          unitCost,
          sellingPrice,
          expiryDate,
          lineTotal: Number((qty * unitCost).toFixed(2)),
        });
      }

      const totalAmount = Number(items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2));
      const paidAmount = Math.min(totalAmount, Math.max(0, cleanNum(req.body?.paidAmount, totalAmount)));
      const dueAmount = Number(Math.max(0, totalAmount - paidAmount).toFixed(2));
      const purchaseNo = generatePurchaseNo();
      const purchaseId = newId('pur');

      const purchase: PurchaseDoc = {
        id: purchaseId,
        purchaseNo,
        supplierId: sup.id,
        supplierName: sup.name,
        date,
        items,
        totalAmount,
        paidAmount,
        dueAmount,
        paymentMethod: cleanStr(req.body?.paymentMethod, 60) || 'নগদ (Cash)',
        notes: cleanStr(req.body?.notes, 500),
        createdBy: req.user!.id,
        createdAt: now,
      };
      db.purchases.push(purchase);

      for (const item of items) {
        const med = db.medicines.find((m) => m.id === item.medicineId)!;
        med.purchasePrice = item.unitCost;
        med.sellingPrice = item.sellingPrice;
        med.supplierName = sup.name;
        med.supplierContact = sup.mobile;

        const existingBatch = db.medicine_batches.find(
          (b) => b.medicineId === med.id && b.batchNumber === item.batchNumber
        );
        if (existingBatch) {
          existingBatch.quantity += item.quantity;
          existingBatch.purchasePrice = item.unitCost;
          existingBatch.sellingPrice = item.sellingPrice;
          existingBatch.expiryDate = item.expiryDate;
          existingBatch.updatedAt = now;
        } else {
          db.medicine_batches.push({
            id: newId('bat'),
            medicineId: med.id,
            brandName: med.brandName,
            genericName: med.genericName,
            batchNumber: item.batchNumber,
            quantity: item.quantity,
            purchasePrice: item.unitCost,
            sellingPrice: item.sellingPrice,
            expiryDate: item.expiryDate,
            supplierId: sup.id,
            supplierName: sup.name,
            recalled: false,
            createdAt: now,
            updatedAt: now,
          });
        }
        recalcMedicineStock(med.id);
      }

      sup.totalPurchaseAmount = Number((sup.totalPurchaseAmount + totalAmount).toFixed(2));
      sup.outstandingPayments = Number((sup.outstandingPayments + dueAmount).toFixed(2));
      sup.updatedAt = now;

      if (paidAmount > 0) {
        db.expenses.push({
          id: newId('exp'),
          date,
          category: 'medicine_purchase',
          title: `ওষুধ ক্রয় (${purchaseNo}) — ${sup.name}`,
          amount: paidAmount,
          paymentMethod: purchase.paymentMethod,
          referenceId: purchaseId,
          notes: purchase.notes,
          createdBy: req.user!.id,
          createdAt: now,
        });
      }

      addAuditLog(req.user!, 'CREATE', 'purchases', purchaseId, `ওষুধ ক্রয়: ${purchaseNo}, মোট: ৳${totalAmount}, পরিশোধ: ৳${paidAmount}`);
      await persistDb();
      res.status(201).json(purchase);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== ACCOUNTS & EXPENSES ========================

app.get('/api/accounts', requireAuth, (req, res) => {
  const fromDate = cleanStr(req.query.fromDate, 20);
  const toDate = cleanStr(req.query.toDate, 20);

  const inRange = (d: string) => {
    const day = d.slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  };

  const consultationIncome = db.consultations
    .filter((c) => inRange(c.consultationDate))
    .reduce((sum, c) => sum + cleanNum(c.consultationFee), 0);

  const salesIncome = db.sales
    .filter((s) => inRange(s.date))
    .reduce((sum, s) => sum + cleanNum(s.total), 0);

  const otherIncomeItems = db.payments.filter(
    (p) => p.type === 'income' && p.category === 'other_income' && inRange(p.date)
  );
  const otherIncome = otherIncomeItems.reduce((sum, p) => sum + cleanNum(p.amount), 0);

  const expenses = db.expenses
    .filter((e) => inRange(e.date))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalExpenses = expenses.reduce((sum, e) => sum + cleanNum(e.amount), 0);
  const totalRevenue = consultationIncome + salesIncome + otherIncome;

  const supplierDueTotal = db.suppliers.reduce((sum, s) => sum + cleanNum(s.outstandingPayments), 0);
  const customerDueTotal = db.sales.reduce((sum, s) => sum + cleanNum(s.dueAmount), 0);

  res.json({
    consultationIncome,
    salesIncome,
    otherIncome,
    totalRevenue,
    totalExpenses,
    netProfit: totalRevenue - totalExpenses,
    supplierDueTotal,
    customerDueTotal,
    expenses,
    otherIncomeItems,
  });
});

app.post('/api/expenses', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const title = cleanStr(req.body?.title, 180);
      const amount = Math.max(0, cleanNum(req.body?.amount, 0));
      const allowedCategories = ['medicine_purchase', 'rent', 'electricity', 'salary', 'maintenance', 'other'];
      const category = allowedCategories.includes(req.body?.category) ? req.body.category : 'other';
      if (!title || amount <= 0) {
        res.status(400).json({ error: 'খরচের বিবরণ এবং সঠিক টাকার পরিমাণ দিন।' });
        return;
      }
      const now = new Date().toISOString();
      const exp: ExpenseDoc = {
        id: newId('exp'),
        date: cleanStr(req.body?.date, 20) || todayDateStr(),
        category,
        title,
        amount,
        paymentMethod: cleanStr(req.body?.paymentMethod, 60) || 'নগদ (Cash)',
        referenceId: '',
        notes: cleanStr(req.body?.notes, 500),
        createdBy: req.user!.id,
        createdAt: now,
      };
      db.expenses.push(exp);
      addAuditLog(req.user!, 'CREATE', 'expenses', exp.id, `নতুন খরচ: ${exp.title} (৳${amount})`);
      await persistDb();
      res.status(201).json(exp);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/payments/other-income', requireAuth, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const label = cleanStr(req.body?.referenceLabel, 180);
      const amount = Math.max(0, cleanNum(req.body?.amount, 0));
      if (!label || amount <= 0) {
        res.status(400).json({ error: 'আয়ের বিবরণ এবং সঠিক টাকার পরিমাণ দিন।' });
        return;
      }
      const now = new Date().toISOString();
      const payment: PaymentDoc = {
        id: newId('pay'),
        date: cleanStr(req.body?.date, 20) || todayDateStr(),
        type: 'income',
        category: 'other_income',
        referenceId: '',
        referenceLabel: label,
        amount,
        paymentMethod: cleanStr(req.body?.paymentMethod, 60) || 'নগদ (Cash)',
        notes: cleanStr(req.body?.notes, 400),
        createdBy: req.user!.id,
        createdAt: now,
      };
      db.payments.push(payment);
      addAuditLog(req.user!, 'CREATE', 'payments', payment.id, `অন্যান্য আয়: ${label} (৳${amount})`);
      await persistDb();
      res.status(201).json(payment);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/expenses/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const idx = db.expenses.findIndex((e) => e.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'খরচের রেকর্ড পাওয়া যায়নি।' });
        return;
      }
      const [removed] = db.expenses.splice(idx, 1);
      addAuditLog(req.user!, 'DELETE', 'expenses', removed.id, `খরচ মুছে ফেলা: ${removed.title}`);
      await persistDb();
      res.json({ ok: true });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== REPORTS ========================

app.get('/api/reports', requireAuth, (req, res) => {
  const fromDate = cleanStr(req.query.fromDate, 20);
  const toDate = cleanStr(req.query.toDate, 20);
  const type = cleanStr(req.query.type, 40);

  const inRange = (d: string) => {
    const day = (d || '').slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  };

  if (type === 'patients') {
    const items = db.patients
      .filter((p) => inRange(p.registeredAt))
      .map((p) => ({ ...p, ...getPatientVisitStats(p.id) }));
    res.json({ items });
    return;
  }
  if (type === 'visits') {
    res.json({ items: db.consultations.filter((c) => inRange(c.consultationDate)) });
    return;
  }
  if (type === 'sales') {
    const items = db.sales
      .filter((s) => inRange(s.date))
      .map((s) => ({ ...s, items: db.sale_items.filter((i) => i.saleId === s.id) }));
    res.json({ items });
    return;
  }
  if (type === 'stock') {
    res.json({ items: db.medicines });
    return;
  }
  if (type === 'expired') {
    const items = db.medicine_batches
      .map((b) => ({ ...b, daysLeft: daysUntilDate(b.expiryDate) }))
      .filter((b) => b.daysLeft <= 90)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    res.json({ items });
    return;
  }
  if (type === 'purchases') {
    res.json({ items: db.purchases.filter((p) => inRange(p.date)) });
    return;
  }
  if (type === 'finance') {
    const consultationIncome = db.consultations
      .filter((c) => inRange(c.consultationDate))
      .reduce((s, c) => s + cleanNum(c.consultationFee), 0);
    const salesIncome = db.sales
      .filter((x) => inRange(x.date))
      .reduce((s, x) => s + cleanNum(x.total), 0);
    const otherIncome = db.payments
      .filter((p) => p.type === 'income' && p.category === 'other_income' && inRange(p.date))
      .reduce((s, p) => s + cleanNum(p.amount), 0);
    const expenses = db.expenses.filter((e) => inRange(e.date));
    const totalExpenses = expenses.reduce((s, e) => s + cleanNum(e.amount), 0);
    res.json({
      summary: {
        consultationIncome,
        salesIncome,
        otherIncome,
        totalRevenue: consultationIncome + salesIncome + otherIncome,
        totalExpenses,
        netProfit: consultationIncome + salesIncome + otherIncome - totalExpenses,
      },
      expenses,
    });
    return;
  }

  res.status(400).json({ error: 'সঠিক রিপোর্ট ধরন নির্বাচন করুন।' });
});

// ======================== SETTINGS, USERS, BACKUP & AUDIT LOGS ========================

app.get('/api/settings', requireAuth, (_req, res) => {
  res.json(db.chamber_settings);
});

app.put('/api/settings', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const logoDataUrl =
        req.body?.logoDataUrl !== undefined ? safeLogoUrl(req.body.logoDataUrl) : db.chamber_settings.logoDataUrl;
      db.chamber_settings = {
        ...db.chamber_settings,
        nameBn: cleanStr(req.body?.nameBn, 160) || 'জনসেবা মেডিকেল হল',
        nameEn: cleanStr(req.body?.nameEn, 160) || 'Jonoseba Medical Hall',
        address: cleanStr(req.body?.address, 400),
        mobile: cleanStr(req.body?.mobile, 40),
        altContact: cleanStr(req.body?.altContact, 40),
        openingHours: cleanStr(req.body?.openingHours, 160),
        logoDataUrl,
        providerName: cleanStr(req.body?.providerName, 160),
        qualification: cleanStr(req.body?.qualification, 200) || 'Diploma in Medical Faculty',
        regNo: cleanStr(req.body?.regNo, 80),
        sessionTimeoutMinutes: (() => {
          const val = Math.floor(cleanNum(req.body?.sessionTimeoutMinutes, 0));
          if (val <= 0) return 0;
          return Math.min(43200, Math.max(5, val));
        })(),
        updatedAt: new Date().toISOString(),
      };
      addAuditLog(req.user!, 'UPDATE', 'chamber_settings', 'default', 'চেম্বারের তথ্য ও সেটিংস হালনাগাদ');
      await persistDb();
      res.json(db.chamber_settings);
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/users', requireAuth, requireAdmin, (_req, res) => {
  res.json({ items: db.users.map(sanitizeUser) });
});

app.post('/api/users', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const name = cleanStr(req.body?.name, 140);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = String(req.body?.password || '');
      const role: UserRole = req.body?.role === 'admin' ? 'admin' : 'staff';
      if (!name || !email || !email.includes('@') || password.length < 6) {
        res.status(400).json({ error: 'সঠিক নাম, ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।' });
        return;
      }
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        res.status(409).json({ error: 'এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা আছে।' });
        return;
      }
      const { hash, salt } = hashPassword(password);
      const now = new Date().toISOString();
      const newUser: DbUser = {
        id: newId('usr'),
        name,
        email,
        role,
        qualification: cleanStr(req.body?.qualification, 160),
        regNo: cleanStr(req.body?.regNo, 80),
        active: true,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);
      addAuditLog(req.user!, 'CREATE', 'users', newUser.id, `নতুন ব্যবহারকারী তৈরি: ${newUser.email} (${newUser.role})`);
      await persistDb();
      res.status(201).json(sanitizeUser(newUser));
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/users/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const target = db.users.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
        return;
      }
      if (req.body?.name) target.name = cleanStr(req.body.name, 140);
      if (req.body?.role === 'admin' || req.body?.role === 'staff') {
        if (target.id === req.user!.id && req.body.role !== 'admin') {
          res.status(400).json({ error: 'নিজের অ্যাডমিন অধিকার বাতিল করা যাবে না।' });
          return;
        }
        target.role = req.body.role;
      }
      if (typeof req.body?.active === 'boolean') {
        if (target.id === req.user!.id && !req.body.active) {
          res.status(400).json({ error: 'নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।' });
          return;
        }
        target.active = req.body.active;
      }
      if (req.body?.newPassword) {
        const pw = String(req.body.newPassword);
        if (pw.length < 6) {
          res.status(400).json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
          return;
        }
        const { hash, salt } = hashPassword(pw);
        target.passwordHash = hash;
        target.passwordSalt = salt;
      }
      target.updatedAt = new Date().toISOString();
      addAuditLog(req.user!, 'UPDATE', 'users', target.id, `ব্যবহারকারী হালনাগাদ: ${target.email}`);
      await persistDb();
      res.json(sanitizeUser(target));
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/audit-logs', requireAuth, requireAdmin, (_req, res) => {
  res.json({ items: db.audit_logs.slice(0, 200) });
});

app.get('/api/backup', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const now = new Date().toISOString();
      db.chamber_settings.lastBackupAt = now;
      addAuditLog(req.user!, 'BACKUP', 'database', 'full', 'সম্পূর্ণ ডাটাবেস ব্যাকআপ ডাউনলোড করা হয়েছে');
      await persistDb();
      res.json({
        exportedAt: now,
        app: 'Jonoseba Medical Hall',
        version: db.version,
        collections: {
          patients: db.patients,
          consultations: db.consultations,
          prescriptions: db.prescriptions,
          appointments: db.appointments,
          medicines: db.medicines,
          medicine_batches: db.medicine_batches,
          sales: db.sales,
          sale_items: db.sale_items,
          suppliers: db.suppliers,
          purchases: db.purchases,
          expenses: db.expenses,
          payments: db.payments,
          chamber_settings: db.chamber_settings,
          audit_logs: db.audit_logs,
        },
      });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/restore', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const payload = req.body?.collections;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'সঠিক ব্যাকআপ JSON ফাইল নির্বাচন করুন।' });
        return;
      }
      const arrayKeys: Array<keyof Omit<DatabaseSchema, 'version' | 'users' | 'chamber_settings'>> = [
        'patients',
        'consultations',
        'prescriptions',
        'appointments',
        'medicines',
        'medicine_batches',
        'sales',
        'sale_items',
        'suppliers',
        'purchases',
        'expenses',
        'payments',
        'audit_logs',
      ];
      for (const k of arrayKeys) {
        if (payload[k] !== undefined && !Array.isArray(payload[k])) {
          res.status(400).json({ error: `ব্যাকআপ ফাইলের '${k}' তথ্য সঠিক ফরম্যাটে নেই।` });
          return;
        }
      }
      for (const k of arrayKeys) {
        if (Array.isArray(payload[k])) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (db as any)[k] = payload[k];
        }
      }
      if (payload.chamber_settings && typeof payload.chamber_settings === 'object') {
        db.chamber_settings = {
          ...db.chamber_settings,
          ...payload.chamber_settings,
          updatedAt: new Date().toISOString(),
        };
      }
      addAuditLog(req.user!, 'RESTORE', 'database', 'full', 'ব্যাকআপ ফাইল থেকে ডাটাবেস পুনরুদ্ধার করা হয়েছে');
      await persistDb();
      res.json({ ok: true, restoredAt: new Date().toISOString() });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

const AUTO_BACKUP_DIR = path.resolve(DATA_DIR, 'auto_backups');
const MAX_SERVER_AUTO_BACKUPS = 10;

function ensureAutoBackupDir(): void {
  if (!fs.existsSync(AUTO_BACKUP_DIR)) {
    fs.mkdirSync(AUTO_BACKUP_DIR, { recursive: true });
  }
}

function saveServerAutoSnapshot(reason: 'app_update' | 'auto_save' | 'daily_auto' | 'manual') {
  ensureAutoBackupDir();
  const id = `abk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const snapshot = {
    id,
    createdAt: now,
    reason,
    appVersion: '1.0.1',
    recordSummary: {
      patients: db.patients.length,
      consultations: db.consultations.length,
      prescriptions: db.prescriptions.length,
      sales: db.sales.length,
      medicines: db.medicines.length,
    },
    collections: {
      patients: db.patients,
      consultations: db.consultations,
      prescriptions: db.prescriptions,
      appointments: db.appointments,
      medicines: db.medicines,
      medicine_batches: db.medicine_batches,
      sales: db.sales,
      sale_items: db.sale_items,
      suppliers: db.suppliers,
      purchases: db.purchases,
      expenses: db.expenses,
      payments: db.payments,
      chamber_settings: db.chamber_settings,
      audit_logs: db.audit_logs,
    },
  };
  const targetPath = path.resolve(AUTO_BACKUP_DIR, `${id}.json`);
  if (!targetPath.startsWith(AUTO_BACKUP_DIR + path.sep)) {
    throw new Error('অবৈধ ব্যাকআপ পাথ।');
  }
  fs.writeFileSync(targetPath, JSON.stringify(snapshot), 'utf8');
  const files = fs
    .readdirSync(AUTO_BACKUP_DIR)
    .filter((f) => /^abk_[a-zA-Z0-9_-]+\.json$/.test(f))
    .sort()
    .reverse();
  for (const oldFile of files.slice(MAX_SERVER_AUTO_BACKUPS)) {
    const oldPath = path.resolve(AUTO_BACKUP_DIR, oldFile);
    if (oldPath.startsWith(AUTO_BACKUP_DIR + path.sep)) {
      fs.unlinkSync(oldPath);
    }
  }
  db.chamber_settings.lastBackupAt = now;
  const { collections: _c, ...meta } = snapshot;
  return meta;
}

app.get('/api/auto-backups', requireAuth, requireAdmin, (_req, res) => {
  try {
    ensureAutoBackupDir();
    const files = fs
      .readdirSync(AUTO_BACKUP_DIR)
      .filter((f) => /^abk_[a-zA-Z0-9_-]+\.json$/.test(f))
      .sort()
      .reverse();
    const items = [];
    for (const file of files) {
      const filePath = path.resolve(AUTO_BACKUP_DIR, file);
      if (!filePath.startsWith(AUTO_BACKUP_DIR + path.sep)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const { collections: _c, ...meta } = parsed;
        items.push(meta);
      } catch {
        // Skip unreadable file
      }
    }
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/auto-backups', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const meta = saveServerAutoSnapshot('manual');
      addAuditLog(req.user!, 'BACKUP', 'auto_backups', meta.id, 'তাৎক্ষণিক অটো ব্যাকআপ স্ন্যাপশট সংরক্ষণ');
      await persistDb();
      res.status(201).json(meta);
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/auto-backups/:id/restore', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
  try {
    await runTransaction(async () => {
      const snapId = cleanStr(req.params.id, 100);
      if (!/^abk_[a-zA-Z0-9_-]+$/.test(snapId)) {
        res.status(400).json({ error: 'অবৈধ ব্যাকআপ আইডি।' });
        return;
      }
      const targetPath = path.resolve(AUTO_BACKUP_DIR, `${snapId}.json`);
      if (!targetPath.startsWith(AUTO_BACKUP_DIR + path.sep) || !fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'নির্বাচিত ব্যাকআপটি পাওয়া যায়নি।' });
        return;
      }
      const snap = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      const payload = snap?.collections;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'ব্যাকআপ ফাইলটি সঠিক ফরম্যাটে নেই।' });
        return;
      }
      saveServerAutoSnapshot('auto_save');
      const arrayKeys: Array<keyof Omit<DatabaseSchema, 'version' | 'users' | 'chamber_settings'>> = [
        'patients',
        'consultations',
        'prescriptions',
        'appointments',
        'medicines',
        'medicine_batches',
        'sales',
        'sale_items',
        'suppliers',
        'purchases',
        'expenses',
        'payments',
        'audit_logs',
      ];
      for (const k of arrayKeys) {
        if (Array.isArray(payload[k])) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (db as any)[k] = payload[k];
        }
      }
      if (payload.chamber_settings && typeof payload.chamber_settings === 'object') {
        db.chamber_settings = {
          ...db.chamber_settings,
          ...payload.chamber_settings,
          updatedAt: new Date().toISOString(),
        };
      }
      addAuditLog(req.user!, 'RESTORE', 'auto_backups', snapId, 'স্বয়ংক্রিয় ব্যাকআপ থেকে ডাটাবেস পুনরুদ্ধার করা হয়েছে');
      await persistDb();
      res.json({ ok: true, restoredAt: new Date().toISOString() });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ======================== VITE / STATIC HOSTING ========================

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jonoseba Medical Hall server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import {
  Appointment,
  AuditLog,
  AuthUser,
  ChamberSettings,
  Consultation,
  Expense,
  Medicine,
  MedicineBatch,
  Patient,
  PaymentRecord,
  Prescription,
  Purchase,
  Sale,
  SaleItem,
  Supplier,
  UserRole,
} from '../types';

export interface OfflineDbUser extends AuthUser {
  passwordHash: string;
  passwordSalt: string;
}

export interface OfflineDatabaseSchema {
  version: number;
  patients: Patient[];
  consultations: Consultation[];
  prescriptions: Prescription[];
  appointments: Appointment[];
  medicines: Medicine[];
  medicine_batches: MedicineBatch[];
  sales: Sale[];
  sale_items: SaleItem[];
  suppliers: Supplier[];
  purchases: Purchase[];
  expenses: Expense[];
  payments: PaymentRecord[];
  users: OfflineDbUser[];
  chamber_settings: ChamberSettings;
  audit_logs: AuditLog[];
}

const IDB_NAME = 'janseba_medical_offline_db';
const IDB_VERSION = 2;
const IDB_STORE = 'state';
const IDB_KEY = 'database';
const IDB_VERSION_KEY = 'app_version';
const IDB_SESSION_KEY = 'active_session';
const IDB_AUTO_BACKUP_STORE = 'auto_backups';
const MAX_AUTO_BACKUPS = 10;

export const APP_VERSION = '1.0.2';

export interface StoredOfflineSession {
  token: string;
  userId: string;
  lastActiveAt: number;
  createdAt: number;
}

export interface AutoBackupSnapshot {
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
  collections: {
    patients: Patient[];
    consultations: Consultation[];
    prescriptions: Prescription[];
    appointments: Appointment[];
    medicines: Medicine[];
    medicine_batches: MedicineBatch[];
    sales: Sale[];
    sale_items: SaleItem[];
    suppliers: Supplier[];
    purchases: Purchase[];
    expenses: Expense[];
    payments: PaymentRecord[];
    chamber_settings: ChamberSettings;
    audit_logs: AuditLog[];
  };
}

let cachedDb: OfflineDatabaseSchema | null = null;
let idbPromise: Promise<IDBDatabase> | null = null;
let opQueue: Promise<unknown> = Promise.resolve();
let lastDailyBackupDay = '';

function hasAnyUserRecords(db: OfflineDatabaseSchema): boolean {
  return (
    db.patients.length > 0 ||
    db.consultations.length > 0 ||
    db.prescriptions.length > 0 ||
    db.sales.length > 0 ||
    db.medicines.length > 0 ||
    db.expenses.length > 0 ||
    db.suppliers.length > 0
  );
}

function buildSnapshotObject(
  db: OfflineDatabaseSchema,
  reason: AutoBackupSnapshot['reason']
): AutoBackupSnapshot {
  return {
    id: `abk_${Date.now()}_${randomHex(4)}`,
    createdAt: new Date().toISOString(),
    reason,
    appVersion: APP_VERSION,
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
}

export function createInitialOfflineDb(): OfflineDatabaseSchema {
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

function normalizeDb(parsed: Partial<OfflineDatabaseSchema> | null | undefined): OfflineDatabaseSchema {
  const base = createInitialOfflineDb();
  if (!parsed || typeof parsed !== 'object') return base;
  return {
    version: typeof parsed.version === 'number' ? parsed.version : 1,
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

function openIdb(): Promise<IDBDatabase> {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_AUTO_BACKUP_STORE)) {
        db.createObjectStore(IDB_AUTO_BACKUP_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      idbPromise = null;
      reject(req.error || new Error('লোকাল ডাটাবেস খোলা যায়নি।'));
    };
  });
  return idbPromise;
}

async function saveAutoBackupSnapshot(
  db: OfflineDatabaseSchema,
  reason: AutoBackupSnapshot['reason']
): Promise<AutoBackupSnapshot> {
  const idb = await openIdb();
  const snapshot = buildSnapshotObject(db, reason);
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(IDB_AUTO_BACKUP_STORE, 'readwrite');
    const store = tx.objectStore(IDB_AUTO_BACKUP_STORE);
    store.put(snapshot);
    const getAllReq = store.getAll();
    getAllReq.onsuccess = () => {
      const all = (getAllReq.result as AutoBackupSnapshot[]) || [];
      if (all.length > MAX_AUTO_BACKUPS) {
        all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        for (const old of all.slice(MAX_AUTO_BACKUPS)) {
          store.delete(old.id);
        }
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('স্বয়ংক্রিয় ব্যাকআপ সংরক্ষণ করা যায়নি।'));
  });
  return snapshot;
}

export async function createManualOrAutoSnapshot(
  db: OfflineDatabaseSchema,
  reason: AutoBackupSnapshot['reason']
): Promise<AutoBackupSnapshot> {
  const snap = await saveAutoBackupSnapshot(db, reason);
  db.chamber_settings.lastBackupAt = snap.createdAt;
  return snap;
}

export async function listAutoBackupSnapshots(): Promise<
  Array<Omit<AutoBackupSnapshot, 'collections'>>
> {
  const idb = await openIdb();
  const all = await new Promise<AutoBackupSnapshot[]>((resolve, reject) => {
    const tx = idb.transaction(IDB_AUTO_BACKUP_STORE, 'readonly');
    const store = tx.objectStore(IDB_AUTO_BACKUP_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as AutoBackupSnapshot[]) || []);
    req.onerror = () => reject(req.error || new Error('স্বয়ংক্রিয় ব্যাকআপ তালিকা পড়া যায়নি।'));
  });
  return all
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ collections: _c, ...meta }) => meta);
}

export async function getAutoBackupSnapshotById(
  id: string
): Promise<AutoBackupSnapshot | null> {
  const idb = await openIdb();
  return new Promise<AutoBackupSnapshot | null>((resolve, reject) => {
    const tx = idb.transaction(IDB_AUTO_BACKUP_STORE, 'readonly');
    const store = tx.objectStore(IDB_AUTO_BACKUP_STORE);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as AutoBackupSnapshot) || null);
    req.onerror = () => reject(req.error || new Error('ব্যাকআপ তথ্য পড়া যায়নি।'));
  });
}

export async function getOfflineDb(): Promise<OfflineDatabaseSchema> {
  if (cachedDb) return cachedDb;
  const idb = await openIdb();
  const { raw, prevVersion } = await new Promise<{
    raw: Partial<OfflineDatabaseSchema> | undefined;
    prevVersion: string | undefined;
  }>((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const dbReq = store.get(IDB_KEY);
    const verReq = store.get(IDB_VERSION_KEY);
    let rawRes: Partial<OfflineDatabaseSchema> | undefined;
    let verRes: string | undefined;
    dbReq.onsuccess = () => {
      rawRes = dbReq.result as Partial<OfflineDatabaseSchema> | undefined;
    };
    verReq.onsuccess = () => {
      verRes = typeof verReq.result === 'string' ? verReq.result : undefined;
    };
    tx.oncomplete = () => resolve({ raw: rawRes, prevVersion: verRes });
    tx.onerror = () => reject(tx.error || new Error('লোকাল ডাটাবেস পড়া যায়নি।'));
  });

  // Automatically create a safety snapshot before migrating when the app updates
  if (raw && prevVersion !== APP_VERSION) {
    const preUpdateDb = normalizeDb(raw);
    if (hasAnyUserRecords(preUpdateDb)) {
      try {
        await saveAutoBackupSnapshot(preUpdateDb, 'app_update');
        preUpdateDb.chamber_settings.lastBackupAt = new Date().toISOString();
      } catch {
        // Never block app startup if snapshot write fails
      }
    }
    // Upgrade old 30-minute auto-logout default to "never auto-logout" (0)
    if (
      !prevVersion ||
      (prevVersion < '1.0.2' && preUpdateDb.chamber_settings.sessionTimeoutMinutes === 30)
    ) {
      preUpdateDb.chamber_settings.sessionTimeoutMinutes = 0;
    }
    cachedDb = preUpdateDb;
    await persistOfflineDb(cachedDb, true);
    return cachedDb;
  }

  cachedDb = normalizeDb(raw);
  if (!raw || prevVersion !== APP_VERSION) {
    await persistOfflineDb(cachedDb, true);
  }
  return cachedDb;
}

export async function saveActiveOfflineSession(session: StoredOfflineSession): Promise<void> {
  const idb = await openIdb();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(session, IDB_SESSION_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('সেশন সংরক্ষণ করা যায়নি।'));
  });
}

export async function loadActiveOfflineSession(): Promise<StoredOfflineSession | null> {
  try {
    const idb = await openIdb();
    const res = await new Promise<unknown>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_SESSION_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (
      res &&
      typeof res === 'object' &&
      typeof (res as StoredOfflineSession).token === 'string' &&
      typeof (res as StoredOfflineSession).userId === 'string'
    ) {
      return res as StoredOfflineSession;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearActiveOfflineSession(): Promise<void> {
  try {
    const idb = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_SESSION_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal
  }
}

export async function persistOfflineDb(
  db: OfflineDatabaseSchema,
  skipAutoDaily = false
): Promise<void> {
  const idb = await openIdb();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put(db, IDB_KEY);
    store.put(APP_VERSION, IDB_VERSION_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('ফোনের মেমোরিতে তথ্য সংরক্ষণ করা যায়নি।'));
  });

  // Save one rolling automatic daily backup whenever data is changed
  const today = todayDateStr();
  if (!skipAutoDaily && lastDailyBackupDay !== today && hasAnyUserRecords(db)) {
    lastDailyBackupDay = today;
    try {
      const snap = await saveAutoBackupSnapshot(db, 'daily_auto');
      db.chamber_settings.lastBackupAt = snap.createdAt;
      const tx2 = idb.transaction(IDB_STORE, 'readwrite');
      tx2.objectStore(IDB_STORE).put(db, IDB_KEY);
    } catch {
      // Non-fatal
    }
  }
}

export function runOfflineTx<T>(fn: (db: OfflineDatabaseSchema) => Promise<T> | T): Promise<T> {
  const next = opQueue.then(async () => {
    const db = await getOfflineDb();
    return fn(db);
  });
  opQueue = next.catch(() => undefined);
  return next;
}

// ==================== CRYPTO HELPERS (PBKDF2-SHA256) ====================

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function randomHex(byteLength = 16): string {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export async function hashPasswordOffline(
  password: string,
  saltHex?: string
): Promise<{ hash: string; salt: string }> {
  const salt = saltHex || randomHex(16);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(salt);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer.slice(saltBytes.byteOffset, saltBytes.byteOffset + saltBytes.byteLength) as ArrayBuffer,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return { hash: bytesToHex(new Uint8Array(derivedBits)), salt };
}

export async function verifyPasswordOffline(
  password: string,
  expectedHash: string,
  salt: string
): Promise<boolean> {
  try {
    const { hash } = await hashPasswordOffline(password, salt);
    return constantTimeEqual(hash, expectedHash);
  } catch {
    return false;
  }
}

// ==================== SHARED DOMAIN HELPERS ====================

export function sanitizeUser(user: OfflineDbUser): AuthUser {
  const { passwordHash: _h, passwordSalt: _s, ...safe } = user;
  return safe;
}

export function cleanStr(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function cleanNum(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function newId(prefix = 'id'): string {
  const uid =
    typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : randomHex(16);
  return `${prefix}_${uid}`;
}

export function isValidBDMobile(mobile: string): boolean {
  const cleaned = mobile.replace(/[\s\-+]/g, '');
  return /^(8801[3-9]\d{8}|01[3-9]\d{8})$/.test(cleaned);
}

export function todayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntilDate(dateStr: string): number {
  if (!dateStr) return 9999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function generatePatientCode(db: OfflineDatabaseSchema): string {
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

export function generatePrescriptionNo(db: OfflineDatabaseSchema): string {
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

export function generateInvoiceNo(db: OfflineDatabaseSchema): string {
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

export function generatePurchaseNo(db: OfflineDatabaseSchema): string {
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

export function generateMedicineCode(db: OfflineDatabaseSchema): string {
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

export function addAuditLog(
  db: OfflineDatabaseSchema,
  user: OfflineDbUser,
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
    userRole: user.role as UserRole,
    action,
    entity,
    entityId,
    summary: summary.slice(0, 400),
  });
  if (db.audit_logs.length > 2000) {
    db.audit_logs.length = 2000;
  }
}

export function recalcMedicineStock(db: OfflineDatabaseSchema, medicineId: string): void {
  const med = db.medicines.find((m) => m.id === medicineId);
  if (!med) return;
  const totalQty = db.medicine_batches
    .filter((b) => b.medicineId === medicineId && !b.recalled)
    .reduce((sum, b) => sum + Math.max(0, b.quantity), 0);
  med.currentStock = totalQty;
  med.updatedAt = new Date().toISOString();
}

export function getPatientVisitStats(
  db: OfflineDatabaseSchema,
  patientId: string
): { visitCount: number; lastVisitDate: string | null } {
  const visits = db.consultations.filter((c) => c.patientId === patientId);
  if (!visits.length) return { visitCount: 0, lastVisitDate: null };
  visits.sort((a, b) => new Date(b.consultationDate).getTime() - new Date(a.consultationDate).getTime());
  return { visitCount: visits.length, lastVisitDate: visits[0].consultationDate };
}

export function getMonthlyTotals(db: OfflineDatabaseSchema, yearMonth: string) {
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

export function safeLogoUrl(raw: unknown): string {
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

export function safeScanImages(raw: unknown): string[] {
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

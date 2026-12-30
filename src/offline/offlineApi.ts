import {
  Appointment,
  Expense,
  ExpenseCategory,
  Medicine,
  MedicineBatch,
  Patient,
  PaymentRecord,
  Prescription,
  PrescriptionMedicine,
  Purchase,
  PurchaseItemInput,
  Sale,
  SaleItem,
  Supplier,
  UserRole,
} from '../types';
import {
  addAuditLog,
  cleanNum,
  cleanStr,
  clearActiveOfflineSession,
  createManualOrAutoSnapshot,
  daysUntilDate,
  generateInvoiceNo,
  generateMedicineCode,
  generatePatientCode,
  generatePrescriptionNo,
  generatePurchaseNo,
  getAutoBackupSnapshotById,
  getMonthlyTotals,
  getPatientVisitStats,
  hashPasswordOffline,
  isValidBDMobile,
  listAutoBackupSnapshots,
  loadActiveOfflineSession,
  newId,
  OfflineDatabaseSchema,
  OfflineDbUser,
  persistOfflineDb,
  randomHex,
  recalcMedicineStock,
  runOfflineTx,
  safeLogoUrl,
  safeScanImages,
  sanitizeUser,
  saveActiveOfflineSession,
  todayDateStr,
  verifyPasswordOffline,
} from './offlineDb';

// Session cache backed by IndexedDB (never localStorage or sessionStorage)
interface OfflineSession {
  token: string;
  userId: string;
  lastActiveAt: number;
  createdAt: number;
}

const offlineSessions = new Map<string, OfflineSession>();
let sessionLoadedFromIdb = false;

async function ensureOfflineSessionLoaded(): Promise<void> {
  if (sessionLoadedFromIdb) return;
  sessionLoadedFromIdb = true;
  const saved = await loadActiveOfflineSession();
  if (saved && saved.token && saved.userId) {
    offlineSessions.set(saved.token, saved);
  }
}

export async function getSavedOfflineSessionToken(): Promise<string | null> {
  await ensureOfflineSessionLoaded();
  const saved = await loadActiveOfflineSession();
  if (!saved) return null;
  offlineSessions.set(saved.token, saved);
  return saved.token;
}

function getOfflineTimeoutMs(db: OfflineDatabaseSchema): number {
  const mins = Number(db.chamber_settings.sessionTimeoutMinutes);
  if (!Number.isFinite(mins) || mins <= 0) return 0;
  return Math.max(5, mins) * 60 * 1000;
}

export class OfflineHttpError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

function requireOfflineAuth(
  db: OfflineDatabaseSchema,
  authToken: string | null
): { user: OfflineDbUser; session: OfflineSession } {
  if (!authToken) {
    throw new OfflineHttpError('অনুগ্রহ করে প্রথমে লগইন করুন।', 401);
  }
  const session = offlineSessions.get(authToken);
  if (!session) {
    throw new OfflineHttpError('সেশনের মেয়াদ শেষ হয়েছে। পুনরায় লগইন করুন।', 401);
  }
  const timeoutMs = getOfflineTimeoutMs(db);
  if (timeoutMs > 0 && Date.now() - session.lastActiveAt > timeoutMs) {
    offlineSessions.delete(authToken);
    void clearActiveOfflineSession();
    throw new OfflineHttpError('নিষ্ক্রিয়তার কারণে সেশনের মেয়াদ শেষ হয়েছে। পুনরায় লগইন করুন।', 401);
  }
  const user = db.users.find((u) => u.id === session.userId && u.active);
  if (!user) {
    offlineSessions.delete(authToken);
    void clearActiveOfflineSession();
    throw new OfflineHttpError('ব্যবহারকারী অ্যাকাউন্টটি নিষ্ক্রিয় অথবা পাওয়া যায়নি।', 401);
  }
  const nowMs = Date.now();
  if (nowMs - session.lastActiveAt > 5 * 60 * 1000) {
    session.lastActiveAt = nowMs;
    void saveActiveOfflineSession(session);
  } else {
    session.lastActiveAt = nowMs;
  }
  return { user, session };
}

function requireOfflineAdmin(user: OfflineDbUser): void {
  if (user.role !== 'admin') {
    throw new OfflineHttpError('এই কাজটির জন্য শুধুমাত্র অ্যাডমিনিস্ট্রেটরের অনুমতি রয়েছে।', 403);
  }
}

function parseBody(body: BodyInit | null | undefined): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

function parsePath(rawUrl: string): { path: string; query: URLSearchParams } {
  const [pathPart, queryPart = ''] = rawUrl.split('?');
  return { path: pathPart.replace(/\/+$/, '') || '/', query: new URLSearchParams(queryPart) };
}

const ALLOWED_PAYMENT_METHODS: Sale['paymentMethod'][] = [
  'নগদ (Cash)',
  'বিকাশ (bKash)',
  'নগদ অ্যাপ (Nagad)',
  'কার্ড (Card)',
  'ব্যাংক',
  'বাকি (Due)',
];

const ALLOWED_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'medicine_purchase',
  'rent',
  'electricity',
  'salary',
  'maintenance',
  'other',
];

export async function handleOfflineApiRequest<T>(
  rawUrl: string,
  options: RequestInit = {},
  authToken: string | null = null
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const { path, query } = parsePath(rawUrl);
  const body = parseBody(options.body);

  return runOfflineTx<T>(async (db) => {
    await ensureOfflineSessionLoaded();
    // ======================== AUTH ========================

    if (method === 'GET' && path === '/api/auth/status') {
      return {
        needsSetup: db.users.length === 0,
        chamberNameBn: db.chamber_settings.nameBn,
        chamberNameEn: db.chamber_settings.nameEn,
        storageMode: 'offline-device-db',
      } as T;
    }

    if (method === 'POST' && path === '/api/auth/setup') {
      if (db.users.length > 0) {
        throw new OfflineHttpError('প্রাথমিক অ্যাডমিন অ্যাকাউন্ট ইতিমধ্যে তৈরি করা হয়েছে।', 409);
      }
      const name = cleanStr(body.name, 120);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = String(body.password || '');
      const qualification = cleanStr(body.qualification, 160) || 'Diploma in Medical Faculty';
      const regNo = cleanStr(body.regNo, 80);

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new OfflineHttpError('সঠিক নাম এবং ইমেইল ঠিকানা প্রদান করুন।', 400);
      }
      if (password.length < 6 || password.length > 128) {
        throw new OfflineHttpError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 400);
      }

      const now = new Date().toISOString();
      const { hash, salt } = await hashPasswordOffline(password);
      const adminUser: OfflineDbUser = {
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
      addAuditLog(db, adminUser, 'CREATE', 'users', adminUser.id, `প্রাথমিক অ্যাডমিন অ্যাকাউন্ট তৈরি: ${adminUser.email}`);
      await persistOfflineDb(db);

      const token = randomHex(32);
      const newSession: OfflineSession = { token, userId: adminUser.id, lastActiveAt: Date.now(), createdAt: Date.now() };
      offlineSessions.set(token, newSession);
      await saveActiveOfflineSession(newSession);
      return { token, user: sanitizeUser(adminUser), settings: db.chamber_settings } as T;
    }

    if (method === 'POST' && path === '/api/auth/signup') {
      const name = cleanStr(body.name, 120);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = String(body.password || '');
      const qualification = cleanStr(body.qualification, 160) || 'Diploma in Medical Faculty';
      const regNo = cleanStr(body.regNo, 80);

      if (!name) {
        throw new OfflineHttpError('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।', 400);
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new OfflineHttpError('সঠিক ইমেইল ঠিকানা প্রদান করুন।', 400);
      }
      if (password.length < 6 || password.length > 128) {
        throw new OfflineHttpError('পাসওয়ার্ড ৬ থেকে ১২৮ অক্ষরের মধ্যে হতে হবে।', 400);
      }
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new OfflineHttpError('এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন।', 409);
      }

      const now = new Date().toISOString();
      const { hash, salt } = await hashPasswordOffline(password);
      // Security: Never trust role from client input; only the very first account is admin.
      const assignedRole: UserRole = db.users.length === 0 ? 'admin' : 'staff';
      const newUser: OfflineDbUser = {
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
      addAuditLog(db, newUser, 'CREATE', 'users', newUser.id, `নতুন অ্যাকাউন্ট সাইন আপ (${assignedRole}): ${newUser.email}`);
      await persistOfflineDb(db);

      const token = randomHex(32);
      const newSession: OfflineSession = { token, userId: newUser.id, lastActiveAt: Date.now(), createdAt: Date.now() };
      offlineSessions.set(token, newSession);
      await saveActiveOfflineSession(newSession);
      return { token, user: sanitizeUser(newUser), settings: db.chamber_settings } as T;
    }

    if (method === 'POST' && path === '/api/auth/login') {
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = String(body.password || '');
      if (!email || !password) {
        throw new OfflineHttpError('ইমেইল এবং পাসওয়ার্ড দিন।', 400);
      }
      const user = db.users.find((u) => u.email.toLowerCase() === email);
      if (!user || !user.active || !(await verifyPasswordOffline(password, user.passwordHash, user.passwordSalt))) {
        throw new OfflineHttpError('ভুল ইমেইল অথবা পাসওয়ার্ড।', 401);
      }
      user.lastLoginAt = new Date().toISOString();
      addAuditLog(db, user, 'LOGIN', 'auth', user.id, `ব্যবহারকারী লগইন করেছেন: ${user.email}`);
      await persistOfflineDb(db);

      const token = randomHex(32);
      const newSession: OfflineSession = { token, userId: user.id, lastActiveAt: Date.now(), createdAt: Date.now() };
      offlineSessions.set(token, newSession);
      await saveActiveOfflineSession(newSession);
      return { token, user: sanitizeUser(user), settings: db.chamber_settings } as T;
    }

    if (method === 'POST' && path === '/api/auth/logout') {
      const { user, session } = requireOfflineAuth(db, authToken);
      offlineSessions.delete(session.token);
      await clearActiveOfflineSession();
      addAuditLog(db, user, 'LOGOUT', 'auth', user.id, `ব্যবহারকারী লগআউট করেছেন: ${user.email}`);
      await persistOfflineDb(db);
      return { ok: true } as T;
    }

    if (method === 'GET' && path === '/api/auth/me') {
      const { user } = requireOfflineAuth(db, authToken);
      return { user: sanitizeUser(user), settings: db.chamber_settings } as T;
    }

    // All routes below require authentication
    const { user } = requireOfflineAuth(db, authToken);

    // ======================== DASHBOARD & SEARCH ========================

    if (method === 'GET' && path === '/api/dashboard') {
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

      const monthlyStats = getMonthlyTotals(db, thisMonth);
      const lowStockMedicines = db.medicines.filter((m) => m.currentStock <= m.minStockLevel);
      const expiringBatches = db.medicine_batches
        .filter((b) => b.quantity > 0)
        .map((b) => ({ ...b, daysLeft: daysUntilDate(b.expiryDate) }))
        .filter((b) => b.daysLeft <= 90)
        .sort((a, b) => a.daysLeft - b.daysLeft);

      const bnMonthsShort = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
      const monthlyChart = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const totals = getMonthlyTotals(db, ym);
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
        .map((p) => ({ ...p, ...getPatientVisitStats(db, p.id) }));

      return {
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
        expiring30Count: expiringBatches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 30).length,
        expiring60Count: expiringBatches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 60).length,
        expiring90Count: expiringBatches.filter((b) => b.daysLeft >= 0 && b.daysLeft <= 90).length,
        expiredCount: expiringBatches.filter((b) => b.daysLeft < 0).length,
        todayAppointments,
        lowStockMedicines: lowStockMedicines.slice(0, 8),
        expiringBatches: expiringBatches.slice(0, 10),
        monthlyChart,
        recentPatients,
      } as T;
    }

    if (method === 'GET' && path === '/api/search') {
      const q = cleanStr(query.get('q'), 120).toLowerCase();
      if (!q) return { patients: [] } as T;
      const patients = db.patients
        .filter(
          (p) =>
            p.fullName.toLowerCase().includes(q) ||
            p.mobile.toLowerCase().includes(q) ||
            p.altMobile.toLowerCase().includes(q) ||
            p.patientCode.toLowerCase().includes(q)
        )
        .slice(0, 20)
        .map((p) => ({ ...p, ...getPatientVisitStats(db, p.id) }));
      return { patients } as T;
    }

    // ======================== PATIENTS ========================

    if (method === 'GET' && path === '/api/patients') {
      const q = cleanStr(query.get('q'), 120).toLowerCase();
      const page = Math.max(1, Number(query.get('page')) || 1);
      const limit = Math.min(100, Math.max(5, Number(query.get('limit')) || 20));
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
        ...getPatientVisitStats(db, p.id),
      }));
      return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } as T;
    }

    if (method === 'POST' && path === '/api/patients') {
      const fullName = cleanStr(body.fullName, 160);
      const mobile = cleanStr(body.mobile, 24);
      const altMobile = cleanStr(body.altMobile, 24);
      const age = cleanNum(body.age, -1);
      const gender = body.gender as Patient['gender'];
      const allowDuplicate = Boolean(body.allowDuplicate);

      if (!fullName) throw new OfflineHttpError('রোগীর পূর্ণ নাম আবশ্যক।', 400);
      if (mobile && !isValidBDMobile(mobile)) {
        throw new OfflineHttpError('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX) অথবা ফাঁকা রাখুন।', 400);
      }
      if (altMobile && !isValidBDMobile(altMobile)) {
        throw new OfflineHttpError('বিকল্প মোবাইল নম্বরটি সঠিক নয়।', 400);
      }
      if (age < 0 || age > 150) throw new OfflineHttpError('রোগীর সঠিক বয়স লিখুন।', 400);
      if (!['পুরুষ', 'মহিলা', 'অন্যান্য'].includes(gender)) {
        throw new OfflineHttpError('লিঙ্গ নির্বাচন করুন।', 400);
      }

      if (mobile) {
        const normalizedMobile = mobile.replace(/[\s\-+]/g, '');
        const duplicate = db.patients.find(
          (p) => p.mobile && p.mobile.replace(/[\s\-+]/g, '') === normalizedMobile
        );
        if (duplicate && duplicate.fullName.toLowerCase() === fullName.toLowerCase()) {
          throw new OfflineHttpError(
            `এই নাম ও মোবাইল নম্বরে রোগী ইতিমধ্যে নিবন্ধিত আছেন (ID: ${duplicate.patientCode})।`,
            409,
            { duplicatePatient: duplicate }
          );
        }
        if (duplicate && !allowDuplicate) {
          throw new OfflineHttpError(
            `এই মোবাইল নম্বরে ইতিমধ্যে একজন রোগী নিবন্ধিত আছেন (${duplicate.fullName}, ID: ${duplicate.patientCode})। একই পরিবারের সদস্য হলে নিশ্চিত করে পুনরায় সংরক্ষণ করুন।`,
            409,
            { duplicateWarning: true, duplicatePatient: duplicate }
          );
        }
      }

      const now = new Date().toISOString();
      const patient: Patient = {
        id: newId('pat'),
        patientCode: generatePatientCode(db),
        fullName,
        age,
        dateOfBirth: cleanStr(body.dateOfBirth, 20),
        gender,
        mobile,
        altMobile,
        address: cleanStr(body.address, 400),
        bloodGroup: cleanStr(body.bloodGroup, 10),
        emergencyContact: cleanStr(body.emergencyContact, 120),
        hasAllergies: Boolean(body.hasAllergies),
        knownAllergies: body.hasAllergies === false ? '' : cleanStr(body.knownAllergies, 400),
        previousConditions: cleanStr(body.previousConditions, 600),
        notes: cleanStr(body.notes, 800),
        registeredAt: now,
        createdAt: now,
        updatedAt: now,
        createdBy: user.id,
      };
      db.patients.push(patient);
      addAuditLog(db, user, 'CREATE', 'patients', patient.id, `নতুন রোগী নিবন্ধন: ${patient.fullName} (${patient.patientCode})`);
      await persistOfflineDb(db);
      return { ...patient, visitCount: 0, lastVisitDate: null } as T;
    }

    const patientHistoryMatch = path.match(/^\/api\/patients\/([^/]+)\/history$/);
    if (method === 'GET' && patientHistoryMatch) {
      const patientId = decodeURIComponent(patientHistoryMatch[1]);
      const patient = db.patients.find((p) => p.id === patientId);
      if (!patient) throw new OfflineHttpError('রোগীর তথ্য পাওয়া যায়নি।', 404);
      const fromDate = cleanStr(query.get('fromDate'), 20);
      const toDate = cleanStr(query.get('toDate'), 20);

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
        .map((s) => ({ ...s, items: db.sale_items.filter((i) => i.saleId === s.id) }));

      return {
        patient: { ...patient, ...getPatientVisitStats(db, patient.id) },
        consultations,
        prescriptions,
        appointments,
        sales,
      } as T;
    }

    const patientIdMatch = path.match(/^\/api\/patients\/([^/]+)$/);
    if (patientIdMatch) {
      const patientId = decodeURIComponent(patientIdMatch[1]);
      if (method === 'PUT') {
        const patient = db.patients.find((p) => p.id === patientId);
        if (!patient) throw new OfflineHttpError('রোগীর তথ্য পাওয়া যায়নি।', 404);
        const fullName = cleanStr(body.fullName, 160);
        const mobile = cleanStr(body.mobile, 24);
        const altMobile = cleanStr(body.altMobile, 24);
        if (!fullName) {
          throw new OfflineHttpError('রোগীর পূর্ণ নাম আবশ্যক।', 400);
        }
        if (mobile && !isValidBDMobile(mobile)) {
          throw new OfflineHttpError('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন অথবা ফাঁকা রাখুন।', 400);
        }
        if (altMobile && !isValidBDMobile(altMobile)) {
          throw new OfflineHttpError('বিকল্প মোবাইল নম্বরটি সঠিক নয়।', 400);
        }
        patient.fullName = fullName;
        patient.age = cleanNum(body.age, patient.age);
        patient.dateOfBirth = cleanStr(body.dateOfBirth, 20);
        if (['পুরুষ', 'মহিলা', 'অন্যান্য'].includes(String(body.gender))) {
          patient.gender = body.gender as Patient['gender'];
        }
        patient.mobile = mobile;
        patient.altMobile = altMobile;
        patient.address = cleanStr(body.address, 400);
        patient.bloodGroup = cleanStr(body.bloodGroup, 10);
        patient.emergencyContact = cleanStr(body.emergencyContact, 120);
        if (typeof body.hasAllergies === 'boolean') patient.hasAllergies = body.hasAllergies;
        patient.knownAllergies = body.hasAllergies === false ? '' : cleanStr(body.knownAllergies, 400);
        patient.previousConditions = cleanStr(body.previousConditions, 600);
        patient.notes = cleanStr(body.notes, 800);
        patient.updatedAt = new Date().toISOString();

        addAuditLog(db, user, 'UPDATE', 'patients', patient.id, `রোগীর তথ্য হালনাগাদ: ${patient.fullName} (${patient.patientCode})`);
        await persistOfflineDb(db);
        return { ...patient, ...getPatientVisitStats(db, patient.id) } as T;
      }

      if (method === 'DELETE') {
        requireOfflineAdmin(user);
        const idx = db.patients.findIndex((p) => p.id === patientId);
        if (idx === -1) throw new OfflineHttpError('রোগীর তথ্য পাওয়া যায়নি।', 404);
        const hasHistory =
          db.consultations.some((c) => c.patientId === patientId) ||
          db.prescriptions.some((p) => p.patientId === patientId);
        if (hasHistory) {
          throw new OfflineHttpError('চিকিৎসা ইতিহাস বা প্রেসক্রিপশন থাকা রোগী মুছে ফেলা যাবে না।', 400);
        }
        const [removed] = db.patients.splice(idx, 1);
        addAuditLog(db, user, 'DELETE', 'patients', removed.id, `রোগীর রেকর্ড মুছে ফেলা হয়েছে: ${removed.fullName} (${removed.patientCode})`);
        await persistOfflineDb(db);
        return { ok: true } as T;
      }
    }

    // ======================== CONSULTATIONS ========================

    if (method === 'GET' && path === '/api/consultations') {
      const patientId = cleanStr(query.get('patientId'), 100);
      const date = cleanStr(query.get('date'), 20);
      const month = cleanStr(query.get('month'), 10);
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
      return { items: sorted, dailyCounts } as T;
    }

    if (method === 'POST' && path === '/api/consultations') {
      const patient = db.patients.find((p) => p.id === body.patientId);
      if (!patient) throw new OfflineHttpError('অনুগ্রহ করে নিবন্ধিত রোগী নির্বাচন করুন।', 400);
      const consultationDate = cleanStr(body.consultationDate, 40) || new Date().toISOString();
      const fee = Math.max(0, cleanNum(body.consultationFee, 0));
      const now = new Date().toISOString();

      const consultation = {
        id: newId('con'),
        patientId: patient.id,
        patientCode: patient.patientCode,
        patientName: patient.fullName,
        consultationDate,
        ageAtConsultation: cleanNum(body.ageAtConsultation, patient.age),
        chiefComplaints: cleanStr(body.chiefComplaints, 1000),
        symptoms: cleanStr(body.symptoms, 1000),
        symptomDuration: cleanStr(body.symptomDuration, 120),
        temperature: cleanStr(body.temperature, 40),
        bloodPressure: cleanStr(body.bloodPressure, 40),
        pulseRate: cleanStr(body.pulseRate, 40),
        oxygenSaturation: cleanStr(body.oxygenSaturation, 40),
        weight: cleanStr(body.weight, 40),
        clinicalObservations: cleanStr(body.clinicalObservations, 1200),
        clinicalObservationImages: safeScanImages(body.clinicalObservationImages),
        diagnosis: cleanStr(body.diagnosis, 800),
        treatmentPlan: cleanStr(body.treatmentPlan, 1500),
        prescribedMedicinesText: cleanStr(body.prescribedMedicinesText, 1500),
        testRecommendations: cleanStr(body.testRecommendations, 800),
        testReportImages: safeScanImages(body.testReportImages),
        handwrittenPrescriptionImages: safeScanImages(body.handwrittenPrescriptionImages),
        followUpDate: cleanStr(body.followUpDate, 20),
        consultationFee: fee,
        notes: cleanStr(body.notes, 1000),
        clinicianName: user.name,
        clinicianId: user.id,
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
          paymentMethod: cleanStr(body.paymentMethod, 40) || 'নগদ (Cash)',
          notes: 'পরামর্শ ফি',
          createdBy: user.id,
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

      addAuditLog(db, user, 'CREATE', 'consultations', consultation.id, `নতুন পরামর্শ সংরক্ষণ: ${patient.fullName} (${patient.patientCode}), ফি: ৳${fee}`);
      await persistOfflineDb(db);
      return consultation as T;
    }

    // ======================== PRESCRIPTIONS ========================

    if (method === 'GET' && path === '/api/prescriptions') {
      const patientId = cleanStr(query.get('patientId'), 100);
      let list = db.prescriptions;
      if (patientId) list = list.filter((p) => p.patientId === patientId);
      const sorted = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      return { items: sorted } as T;
    }

    if (method === 'POST' && path === '/api/prescriptions') {
      const patient = db.patients.find((p) => p.id === body.patientId);
      if (!patient) throw new OfflineHttpError('অনুগ্রহ করে নিবন্ধিত রোগী নির্বাচন করুন।', 400);
      const rawMeds = Array.isArray(body.medicines) ? body.medicines : [];
      const medicines: PrescriptionMedicine[] = rawMeds
        .filter((m) => cleanStr((m as PrescriptionMedicine)?.name, 160))
        .slice(0, 40)
        .map((m) => {
          const item = m as PrescriptionMedicine;
          return {
            name: cleanStr(item.name, 160),
            strength: cleanStr(item.strength, 60),
            dosage: cleanStr(item.dosage, 100),
            route: cleanStr(item.route, 60),
            frequency: cleanStr(item.frequency, 100),
            duration: cleanStr(item.duration, 100),
            instructions: cleanStr(item.instructions, 200),
          };
        });

      const status: 'draft' | 'finalized' = body.status === 'finalized' ? 'finalized' : 'draft';
      const now = new Date().toISOString();
      const prescription: Prescription = {
        id: newId('rx'),
        prescriptionNo: generatePrescriptionNo(db),
        patientId: patient.id,
        patientCode: patient.patientCode,
        patientName: patient.fullName,
        patientAge: cleanNum(body.patientAge, patient.age),
        patientGender: cleanStr(body.patientGender, 20) || patient.gender,
        consultationId: cleanStr(body.consultationId, 100),
        date: cleanStr(body.date, 20) || todayDateStr(),
        diagnosis: cleanStr(body.diagnosis, 800),
        medicines,
        testRecommendations: cleanStr(body.testRecommendations, 800),
        testReportImages: safeScanImages(body.testReportImages),
        followUpDate: cleanStr(body.followUpDate, 20),
        notes: cleanStr(body.notes, 800),
        status,
        prescriberName: cleanStr(body.prescriberName, 140) || db.chamber_settings.providerName || user.name,
        prescriberQualification:
          cleanStr(body.prescriberQualification, 180) || db.chamber_settings.qualification || user.qualification,
        prescriberRegNo: cleanStr(body.prescriberRegNo, 80) || db.chamber_settings.regNo || user.regNo,
        createdAt: now,
        updatedAt: now,
        finalizedAt: status === 'finalized' ? now : null,
      };
      db.prescriptions.push(prescription);
      addAuditLog(db, user, 'CREATE', 'prescriptions', prescription.id, `প্রেসক্রিপশন ${status === 'finalized' ? 'চূড়ান্ত' : 'খসড়া'}: ${prescription.prescriptionNo} (${patient.fullName})`);
      await persistOfflineDb(db);
      return prescription as T;
    }

    const rxIdMatch = path.match(/^\/api\/prescriptions\/([^/]+)$/);
    if (method === 'PUT' && rxIdMatch) {
      const rxId = decodeURIComponent(rxIdMatch[1]);
      const rx = db.prescriptions.find((p) => p.id === rxId);
      if (!rx) throw new OfflineHttpError('প্রেসক্রিপশন পাওয়া যায়নি।', 404);
      if (rx.status === 'finalized') {
        throw new OfflineHttpError('চূড়ান্তকৃত প্রেসক্রিপশন পরিবর্তন করা যাবে না। নতুন প্রেসক্রিপশন তৈরি করুন।', 400);
      }
      const rawMeds = Array.isArray(body.medicines) ? body.medicines : rx.medicines;
      rx.medicines = rawMeds
        .filter((m) => cleanStr((m as PrescriptionMedicine)?.name, 160))
        .slice(0, 40)
        .map((m) => {
          const item = m as PrescriptionMedicine;
          return {
            name: cleanStr(item.name, 160),
            strength: cleanStr(item.strength, 60),
            dosage: cleanStr(item.dosage, 100),
            route: cleanStr(item.route, 60),
            frequency: cleanStr(item.frequency, 100),
            duration: cleanStr(item.duration, 100),
            instructions: cleanStr(item.instructions, 200),
          };
        });
      rx.diagnosis = cleanStr(body.diagnosis, 800);
      rx.testRecommendations = cleanStr(body.testRecommendations, 800);
      if (body.testReportImages !== undefined) {
        rx.testReportImages = safeScanImages(body.testReportImages);
      }
      rx.followUpDate = cleanStr(body.followUpDate, 20);
      rx.notes = cleanStr(body.notes, 800);
      rx.updatedAt = new Date().toISOString();
      if (body.status === 'finalized') {
        rx.status = 'finalized';
        rx.finalizedAt = new Date().toISOString();
      }
      addAuditLog(db, user, 'UPDATE', 'prescriptions', rx.id, `প্রেসক্রিপশন হালনাগাদ (${rx.status}): ${rx.prescriptionNo}`);
      await persistOfflineDb(db);
      return rx as T;
    }

    // ======================== APPOINTMENTS ========================

    if (method === 'GET' && path === '/api/appointments') {
      const date = cleanStr(query.get('date'), 20);
      let list = db.appointments;
      if (date) list = list.filter((a) => a.date === date);
      const sorted = [...list].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      return { items: sorted } as T;
    }

    if (method === 'POST' && path === '/api/appointments') {
      const patientName = cleanStr(body.patientName, 160);
      const mobile = cleanStr(body.mobile, 24);
      const date = cleanStr(body.date, 20);
      if (!patientName || !date) {
        throw new OfflineHttpError('রোগীর নাম এবং অ্যাপয়েন্টমেন্টের তারিখ দিন।', 400);
      }
      const now = new Date().toISOString();
      const apt: Appointment = {
        id: newId('apt'),
        patientId: cleanStr(body.patientId, 100),
        patientName,
        mobile,
        date,
        time: cleanStr(body.time, 20) || '10:00',
        status: ['Scheduled', 'Completed', 'Cancelled', 'No Show'].includes(String(body.status))
          ? (body.status as Appointment['status'])
          : 'Scheduled',
        followUpDate: cleanStr(body.followUpDate, 20),
        notes: cleanStr(body.notes, 500),
        createdAt: now,
        updatedAt: now,
      };
      db.appointments.push(apt);
      addAuditLog(db, user, 'CREATE', 'appointments', apt.id, `নতুন অ্যাপয়েন্টমেন্ট: ${apt.patientName} (${apt.date})`);
      await persistOfflineDb(db);
      return apt as T;
    }

    const aptIdMatch = path.match(/^\/api\/appointments\/([^/]+)$/);
    if (aptIdMatch) {
      const aptId = decodeURIComponent(aptIdMatch[1]);
      if (method === 'PUT') {
        const apt = db.appointments.find((a) => a.id === aptId);
        if (!apt) throw new OfflineHttpError('অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।', 404);
        if (['Scheduled', 'Completed', 'Cancelled', 'No Show'].includes(String(body.status))) {
          apt.status = body.status as Appointment['status'];
        }
        if (body.date) apt.date = cleanStr(body.date, 20);
        if (body.time) apt.time = cleanStr(body.time, 20);
        if (body.notes !== undefined) apt.notes = cleanStr(body.notes, 500);
        apt.updatedAt = new Date().toISOString();
        addAuditLog(db, user, 'UPDATE', 'appointments', apt.id, `অ্যাপয়েন্টমেন্ট স্ট্যাটাস: ${apt.patientName} → ${apt.status}`);
        await persistOfflineDb(db);
        return apt as T;
      }
      if (method === 'DELETE') {
        requireOfflineAdmin(user);
        const idx = db.appointments.findIndex((a) => a.id === aptId);
        if (idx === -1) throw new OfflineHttpError('অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।', 404);
        const [removed] = db.appointments.splice(idx, 1);
        addAuditLog(db, user, 'DELETE', 'appointments', removed.id, `অ্যাপয়েন্টমেন্ট মুছে ফেলা: ${removed.patientName}`);
        await persistOfflineDb(db);
        return { ok: true } as T;
      }
    }

    // ======================== MEDICINES & BATCHES ========================

    if (method === 'GET' && path === '/api/medicines') {
      const q = cleanStr(query.get('q'), 120).toLowerCase();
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
      return { items: sorted, batches: db.medicine_batches } as T;
    }

    if (method === 'POST' && path === '/api/medicines') {
      const brandName = cleanStr(body.brandName, 160);
      const genericName = cleanStr(body.genericName, 160);
      if (!brandName) throw new OfflineHttpError('ওষুধের ব্র্যান্ড নাম আবশ্যক।', 400);
      const purchasePrice = Math.max(0, cleanNum(body.purchasePrice, 0));
      const sellingPrice = Math.max(0, cleanNum(body.sellingPrice, 0));
      const initialStock = Math.max(0, Math.floor(cleanNum(body.currentStock, 0)));
      const minStockLevel = Math.max(0, Math.floor(cleanNum(body.minStockLevel, 10)));
      const batchNumber = cleanStr(body.batchNumber, 80);
      const expiryDate = cleanStr(body.expiryDate, 20);
      if (initialStock > 0 && (!batchNumber || !expiryDate)) {
        throw new OfflineHttpError('প্রাথমিক স্টক থাকলে ব্যাচ নম্বর এবং মেয়াদোত্তীর্ণের তারিখ দিতে হবে।', 400);
      }
      const now = new Date().toISOString();
      const med: Medicine = {
        id: newId('med'),
        medicineCode: generateMedicineCode(db),
        brandName,
        genericName,
        manufacturer: cleanStr(body.manufacturer, 160),
        category: cleanStr(body.category, 80) || 'সাধারণ',
        strength: cleanStr(body.strength, 60),
        dosageForm: cleanStr(body.dosageForm, 60) || 'Tablet',
        purchasePrice,
        sellingPrice,
        currentStock: initialStock,
        minStockLevel,
        supplierName: cleanStr(body.supplierName, 160),
        supplierContact: cleanStr(body.supplierContact, 60),
        recalled: Boolean(body.recalled),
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
      addAuditLog(db, user, 'CREATE', 'medicines', med.id, `নতুন ওষুধ সংযোজন: ${med.brandName} (${med.medicineCode})`);
      await persistOfflineDb(db);
      return med as T;
    }

    const medIdMatch = path.match(/^\/api\/medicines\/([^/]+)$/);
    if (medIdMatch) {
      const medId = decodeURIComponent(medIdMatch[1]);
      if (method === 'PUT') {
        const med = db.medicines.find((m) => m.id === medId);
        if (!med) throw new OfflineHttpError('ওষুধ পাওয়া যায়নি।', 404);
        med.brandName = cleanStr(body.brandName, 160) || med.brandName;
        med.genericName = cleanStr(body.genericName, 160);
        med.manufacturer = cleanStr(body.manufacturer, 160);
        med.category = cleanStr(body.category, 80);
        med.strength = cleanStr(body.strength, 60);
        med.dosageForm = cleanStr(body.dosageForm, 60);
        med.purchasePrice = Math.max(0, cleanNum(body.purchasePrice, med.purchasePrice));
        med.sellingPrice = Math.max(0, cleanNum(body.sellingPrice, med.sellingPrice));
        med.minStockLevel = Math.max(0, Math.floor(cleanNum(body.minStockLevel, med.minStockLevel)));
        med.supplierName = cleanStr(body.supplierName, 160);
        med.supplierContact = cleanStr(body.supplierContact, 60);
        if (typeof body.recalled === 'boolean') {
          med.recalled = body.recalled;
          for (const b of db.medicine_batches.filter((x) => x.medicineId === med.id)) {
            b.recalled = med.recalled;
          }
        }
        recalcMedicineStock(db, med.id);
        addAuditLog(db, user, 'UPDATE', 'medicines', med.id, `ওষুধের তথ্য হালনাগাদ: ${med.brandName}`);
        await persistOfflineDb(db);
        return med as T;
      }
      if (method === 'DELETE') {
        requireOfflineAdmin(user);
        const idx = db.medicines.findIndex((m) => m.id === medId);
        if (idx === -1) throw new OfflineHttpError('ওষুধ পাওয়া যায়নি।', 404);
        const med = db.medicines[idx];
        if (med.currentStock > 0 || db.sale_items.some((s) => s.medicineId === med.id)) {
          throw new OfflineHttpError('স্টক থাকা বা বিক্রয়ের রেকর্ডযুক্ত ওষুধ মুছে ফেলা যাবে না।', 400);
        }
        db.medicines.splice(idx, 1);
        db.medicine_batches = db.medicine_batches.filter((b) => b.medicineId !== med.id);
        addAuditLog(db, user, 'DELETE', 'medicines', med.id, `ওষুধ মুছে ফেলা: ${med.brandName}`);
        await persistOfflineDb(db);
        return { ok: true } as T;
      }
    }

    if (method === 'POST' && path === '/api/medicine-batches') {
      const med = db.medicines.find((m) => m.id === body.medicineId);
      if (!med) throw new OfflineHttpError('ওষুধ পাওয়া যায়নি।', 404);
      const batchNumber = cleanStr(body.batchNumber, 80);
      const expiryDate = cleanStr(body.expiryDate, 20);
      const quantity = Math.floor(cleanNum(body.quantity, 0));
      if (!batchNumber || !expiryDate || quantity <= 0) {
        throw new OfflineHttpError('সঠিক ব্যাচ নম্বর, মেয়াদোত্তীর্ণের তারিখ এবং পরিমাণ দিন।', 400);
      }
      const now = new Date().toISOString();
      const batch: MedicineBatch = {
        id: newId('bat'),
        medicineId: med.id,
        brandName: med.brandName,
        genericName: med.genericName,
        batchNumber,
        quantity,
        purchasePrice: Math.max(0, cleanNum(body.purchasePrice, med.purchasePrice)),
        sellingPrice: Math.max(0, cleanNum(body.sellingPrice, med.sellingPrice)),
        expiryDate,
        supplierId: cleanStr(body.supplierId, 100),
        supplierName: cleanStr(body.supplierName, 160) || med.supplierName,
        recalled: false,
        createdAt: now,
        updatedAt: now,
      };
      db.medicine_batches.push(batch);
      recalcMedicineStock(db, med.id);
      addAuditLog(db, user, 'CREATE', 'medicine_batches', batch.id, `নতুন ব্যাচ: ${med.brandName} [${batch.batchNumber}] (+${quantity})`);
      await persistOfflineDb(db);
      return batch as T;
    }

    // ======================== SALES ========================

    if (method === 'GET' && path === '/api/sales') {
      const sorted = [...db.sales]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((s) => ({ ...s, items: db.sale_items.filter((i) => i.saleId === s.id) }));
      return { items: sorted } as T;
    }

    if (method === 'POST' && path === '/api/sales') {
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) throw new OfflineHttpError('কমপক্ষে একটি ওষুধ বিলে যোগ করুন।', 400);

      const validatedLines: Array<{
        med: Medicine;
        batch: MedicineBatch;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
      }> = [];
      const aggregatedByBatch = new Map<string, number>();

      for (const rawLine of rawItems) {
        const line = rawLine as { batchId?: unknown; quantity?: unknown };
        const batchId = cleanStr(line?.batchId, 100);
        const qty = Math.floor(cleanNum(line?.quantity, 0));
        if (!batchId || qty <= 0) throw new OfflineHttpError('ব্যাচ ও সঠিক পরিমাণ নির্বাচন করুন।', 400);
        const batch = db.medicine_batches.find((b) => b.id === batchId);
        if (!batch) throw new OfflineHttpError('নির্বাচিত ওষুধের ব্যাচ পাওয়া যায়নি।', 404);
        const med = db.medicines.find((m) => m.id === batch.medicineId);
        if (!med) throw new OfflineHttpError('ওষুধের তথ্য পাওয়া যায়নি।', 404);
        if (med.recalled || batch.recalled) {
          throw new OfflineHttpError(`${med.brandName} (ব্যাচ: ${batch.batchNumber}) রিকল করা হয়েছে — বিক্রয় নিষিদ্ধ।`, 400);
        }
        if (daysUntilDate(batch.expiryDate) < 0) {
          throw new OfflineHttpError(`${med.brandName} (ব্যাচ: ${batch.batchNumber}) মেয়াদোত্তীর্ণ — বিক্রয় নিষিদ্ধ।`, 400);
        }
        const requestedTotal = (aggregatedByBatch.get(batch.id) || 0) + qty;
        if (requestedTotal > batch.quantity) {
          throw new OfflineHttpError(
            `${med.brandName} (ব্যাচ: ${batch.batchNumber})-এর পর্যাপ্ত স্টক নেই। মজুত আছে: ${batch.quantity}।`,
            400
          );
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
      const discount = Math.min(subtotal, Math.max(0, cleanNum(body.discount, 0)));
      const total = Number(Math.max(0, subtotal - discount).toFixed(2));
      const rawMethod = cleanStr(body.paymentMethod, 60) as Sale['paymentMethod'];
      const paymentMethod: Sale['paymentMethod'] = ALLOWED_PAYMENT_METHODS.includes(rawMethod)
        ? rawMethod
        : 'নগদ (Cash)';
      const paidAmount =
        paymentMethod === 'বাকি (Due)'
          ? Math.min(total, Math.max(0, cleanNum(body.paidAmount, 0)))
          : total;
      const dueAmount = Number(Math.max(0, total - paidAmount).toFixed(2));

      const now = new Date().toISOString();
      const date = cleanStr(body.date, 20) || todayDateStr();
      const saleId = newId('sale');
      const invoiceNo = generateInvoiceNo(db);

      const sale: Sale = {
        id: saleId,
        invoiceNo,
        patientId: cleanStr(body.patientId, 100),
        patientName: cleanStr(body.patientName, 160) || 'সাধারণ ক্রেতা',
        mobile: cleanStr(body.mobile, 24),
        date,
        subtotal,
        discount,
        total,
        paymentMethod,
        paidAmount,
        dueAmount,
        soldBy: user.id,
        soldByName: user.name,
        notes: cleanStr(body.notes, 400),
        createdAt: now,
      };
      db.sales.push(sale);

      const createdItems: SaleItem[] = [];
      for (const l of validatedLines) {
        l.batch.quantity -= l.quantity;
        l.batch.updatedAt = now;
        recalcMedicineStock(db, l.med.id);
        const item: SaleItem = {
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
          createdBy: user.id,
          createdAt: now,
        });
      }

      addAuditLog(db, user, 'CREATE', 'sales', saleId, `ওষুধ বিক্রয়: ${invoiceNo}, মোট: ৳${total}, ক্রেতা: ${sale.patientName}`);
      await persistOfflineDb(db);
      return { ...sale, items: createdItems } as T;
    }

    // ======================== SUPPLIERS & PURCHASES ========================

    if (method === 'GET' && path === '/api/suppliers') {
      const list = [...db.suppliers].sort((a, b) => a.name.localeCompare(b.name));
      return { items: list } as T;
    }

    if (method === 'POST' && path === '/api/suppliers') {
      const name = cleanStr(body.name, 160);
      if (!name) throw new OfflineHttpError('সরবরাহকারীর নাম আবশ্যক।', 400);
      const now = new Date().toISOString();
      const sup: Supplier = {
        id: newId('sup'),
        name,
        companyName: cleanStr(body.companyName, 160),
        mobile: cleanStr(body.mobile, 24),
        address: cleanStr(body.address, 400),
        email: cleanStr(body.email, 160),
        totalPurchaseAmount: 0,
        outstandingPayments: Math.max(0, cleanNum(body.outstandingPayments, 0)),
        notes: cleanStr(body.notes, 500),
        createdAt: now,
        updatedAt: now,
      };
      db.suppliers.push(sup);
      addAuditLog(db, user, 'CREATE', 'suppliers', sup.id, `নতুন সরবরাহকারী: ${sup.name}`);
      await persistOfflineDb(db);
      return sup as T;
    }

    const supPayMatch = path.match(/^\/api\/suppliers\/([^/]+)\/pay$/);
    if (method === 'POST' && supPayMatch) {
      const supId = decodeURIComponent(supPayMatch[1]);
      const sup = db.suppliers.find((s) => s.id === supId);
      if (!sup) throw new OfflineHttpError('সরবরাহকারী পাওয়া যায়নি।', 404);
      const amount = Math.min(sup.outstandingPayments, Math.max(0, cleanNum(body.amount, 0)));
      if (amount <= 0) throw new OfflineHttpError('সঠিক পরিশোধের পরিমাণ দিন।', 400);
      const date = cleanStr(body.date, 20) || todayDateStr();
      const now = new Date().toISOString();
      sup.outstandingPayments = Number(Math.max(0, sup.outstandingPayments - amount).toFixed(2));
      sup.updatedAt = now;
      db.expenses.push({
        id: newId('exp'),
        date,
        category: 'medicine_purchase',
        title: `সরবরাহকারী বকেয়া পরিশোধ: ${sup.name}`,
        amount,
        paymentMethod: cleanStr(body.paymentMethod, 60) || 'নগদ (Cash)',
        referenceId: sup.id,
        notes: cleanStr(body.notes, 400),
        createdBy: user.id,
        createdAt: now,
      });
      addAuditLog(db, user, 'PAYMENT', 'suppliers', sup.id, `বকেয়া পরিশোধ: ${sup.name}, ৳${amount}`);
      await persistOfflineDb(db);
      return sup as T;
    }

    const supIdMatch = path.match(/^\/api\/suppliers\/([^/]+)$/);
    if (method === 'PUT' && supIdMatch) {
      const supId = decodeURIComponent(supIdMatch[1]);
      const sup = db.suppliers.find((s) => s.id === supId);
      if (!sup) throw new OfflineHttpError('সরবরাহকারী পাওয়া যায়নি।', 404);
      sup.name = cleanStr(body.name, 160) || sup.name;
      sup.companyName = cleanStr(body.companyName, 160);
      sup.mobile = cleanStr(body.mobile, 24);
      sup.address = cleanStr(body.address, 400);
      sup.email = cleanStr(body.email, 160);
      sup.notes = cleanStr(body.notes, 500);
      sup.updatedAt = new Date().toISOString();
      addAuditLog(db, user, 'UPDATE', 'suppliers', sup.id, `সরবরাহকারী হালনাগাদ: ${sup.name}`);
      await persistOfflineDb(db);
      return sup as T;
    }

    if (method === 'GET' && path === '/api/purchases') {
      const list = [...db.purchases].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return { items: list } as T;
    }

    if (method === 'POST' && path === '/api/purchases') {
      const sup = db.suppliers.find((s) => s.id === body.supplierId);
      if (!sup) throw new OfflineHttpError('সরবরাহকারী নির্বাচন করুন।', 400);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) throw new OfflineHttpError('কমপক্ষে একটি ওষুধ ক্রয়ের তালিকায় যোগ করুন।', 400);
      const now = new Date().toISOString();
      const date = cleanStr(body.date, 20) || todayDateStr();
      const items: PurchaseItemInput[] = [];

      for (const rawItem of rawItems) {
        const r = rawItem as Record<string, unknown>;
        const med = db.medicines.find((m) => m.id === r.medicineId);
        if (!med) throw new OfflineHttpError('সঠিক ওষুধ নির্বাচন করুন।', 400);
        const qty = Math.floor(cleanNum(r.quantity, 0));
        const unitCost = Math.max(0, cleanNum(r.unitCost, med.purchasePrice));
        const sellingPrice = Math.max(0, cleanNum(r.sellingPrice, med.sellingPrice));
        const batchNumber = cleanStr(r.batchNumber, 80);
        const expiryDate = cleanStr(r.expiryDate, 20);
        if (qty <= 0 || !batchNumber || !expiryDate) {
          throw new OfflineHttpError('প্রতিটি ওষুধের ব্যাচ নম্বর, মেয়াদোত্তীর্ণের তারিখ ও পরিমাণ দিন।', 400);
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
      const paidAmount = Math.min(totalAmount, Math.max(0, cleanNum(body.paidAmount, totalAmount)));
      const dueAmount = Number(Math.max(0, totalAmount - paidAmount).toFixed(2));
      const purchaseNo = generatePurchaseNo(db);
      const purchaseId = newId('pur');

      const purchase: Purchase = {
        id: purchaseId,
        purchaseNo,
        supplierId: sup.id,
        supplierName: sup.name,
        date,
        items,
        totalAmount,
        paidAmount,
        dueAmount,
        paymentMethod: cleanStr(body.paymentMethod, 60) || 'নগদ (Cash)',
        notes: cleanStr(body.notes, 500),
        createdBy: user.id,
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
        recalcMedicineStock(db, med.id);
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
          createdBy: user.id,
          createdAt: now,
        });
      }

      addAuditLog(db, user, 'CREATE', 'purchases', purchaseId, `ওষুধ ক্রয়: ${purchaseNo}, মোট: ৳${totalAmount}, পরিশোধ: ৳${paidAmount}`);
      await persistOfflineDb(db);
      return purchase as T;
    }

    // ======================== ACCOUNTS & EXPENSES ========================

    if (method === 'GET' && path === '/api/accounts') {
      const fromDate = cleanStr(query.get('fromDate'), 20);
      const toDate = cleanStr(query.get('toDate'), 20);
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
      return {
        consultationIncome,
        salesIncome,
        otherIncome,
        totalRevenue,
        totalExpenses,
        netProfit: totalRevenue - totalExpenses,
        supplierDueTotal: db.suppliers.reduce((sum, s) => sum + cleanNum(s.outstandingPayments), 0),
        customerDueTotal: db.sales.reduce((sum, s) => sum + cleanNum(s.dueAmount), 0),
        expenses,
        otherIncomeItems,
      } as T;
    }

    if (method === 'POST' && path === '/api/expenses') {
      const title = cleanStr(body.title, 180);
      const amount = Math.max(0, cleanNum(body.amount, 0));
      const rawCat = String(body.category || '') as ExpenseCategory;
      const category: ExpenseCategory = ALLOWED_EXPENSE_CATEGORIES.includes(rawCat) ? rawCat : 'other';
      if (!title || amount <= 0) throw new OfflineHttpError('খরচের বিবরণ এবং সঠিক টাকার পরিমাণ দিন।', 400);
      const now = new Date().toISOString();
      const exp: Expense = {
        id: newId('exp'),
        date: cleanStr(body.date, 20) || todayDateStr(),
        category,
        title,
        amount,
        paymentMethod: cleanStr(body.paymentMethod, 60) || 'নগদ (Cash)',
        referenceId: '',
        notes: cleanStr(body.notes, 500),
        createdBy: user.id,
        createdAt: now,
      };
      db.expenses.push(exp);
      addAuditLog(db, user, 'CREATE', 'expenses', exp.id, `নতুন খরচ: ${exp.title} (৳${amount})`);
      await persistOfflineDb(db);
      return exp as T;
    }

    if (method === 'POST' && path === '/api/payments/other-income') {
      const label = cleanStr(body.referenceLabel, 180);
      const amount = Math.max(0, cleanNum(body.amount, 0));
      if (!label || amount <= 0) throw new OfflineHttpError('আয়ের বিবরণ এবং সঠিক টাকার পরিমাণ দিন।', 400);
      const now = new Date().toISOString();
      const payment: PaymentRecord = {
        id: newId('pay'),
        date: cleanStr(body.date, 20) || todayDateStr(),
        type: 'income',
        category: 'other_income',
        referenceId: '',
        referenceLabel: label,
        amount,
        paymentMethod: cleanStr(body.paymentMethod, 60) || 'নগদ (Cash)',
        notes: cleanStr(body.notes, 400),
        createdBy: user.id,
        createdAt: now,
      };
      db.payments.push(payment);
      addAuditLog(db, user, 'CREATE', 'payments', payment.id, `অন্যান্য আয়: ${label} (৳${amount})`);
      await persistOfflineDb(db);
      return payment as T;
    }

    const expIdMatch = path.match(/^\/api\/expenses\/([^/]+)$/);
    if (method === 'DELETE' && expIdMatch) {
      requireOfflineAdmin(user);
      const expId = decodeURIComponent(expIdMatch[1]);
      const idx = db.expenses.findIndex((e) => e.id === expId);
      if (idx === -1) throw new OfflineHttpError('খরচের রেকর্ড পাওয়া যায়নি।', 404);
      const [removed] = db.expenses.splice(idx, 1);
      addAuditLog(db, user, 'DELETE', 'expenses', removed.id, `খরচ মুছে ফেলা: ${removed.title}`);
      await persistOfflineDb(db);
      return { ok: true } as T;
    }

    // ======================== REPORTS ========================

    if (method === 'GET' && path === '/api/reports') {
      const fromDate = cleanStr(query.get('fromDate'), 20);
      const toDate = cleanStr(query.get('toDate'), 20);
      const type = cleanStr(query.get('type'), 40);
      const inRange = (d: string) => {
        const day = (d || '').slice(0, 10);
        if (fromDate && day < fromDate) return false;
        if (toDate && day > toDate) return false;
        return true;
      };
      if (type === 'patients') {
        return {
          items: db.patients
            .filter((p) => inRange(p.registeredAt))
            .map((p) => ({ ...p, ...getPatientVisitStats(db, p.id) })),
        } as T;
      }
      if (type === 'visits') {
        return { items: db.consultations.filter((c) => inRange(c.consultationDate)) } as T;
      }
      if (type === 'sales') {
        return {
          items: db.sales
            .filter((s) => inRange(s.date))
            .map((s) => ({ ...s, items: db.sale_items.filter((i) => i.saleId === s.id) })),
        } as T;
      }
      if (type === 'stock') return { items: db.medicines } as T;
      if (type === 'expired') {
        return {
          items: db.medicine_batches
            .map((b) => ({ ...b, daysLeft: daysUntilDate(b.expiryDate) }))
            .filter((b) => b.daysLeft <= 90)
            .sort((a, b) => a.daysLeft - b.daysLeft),
        } as T;
      }
      if (type === 'purchases') return { items: db.purchases.filter((p) => inRange(p.date)) } as T;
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
        return {
          summary: {
            consultationIncome,
            salesIncome,
            otherIncome,
            totalRevenue: consultationIncome + salesIncome + otherIncome,
            totalExpenses,
            netProfit: consultationIncome + salesIncome + otherIncome - totalExpenses,
          },
          expenses,
        } as T;
      }
      throw new OfflineHttpError('সঠিক রিপোর্ট ধরন নির্বাচন করুন।', 400);
    }

    // ======================== SETTINGS, USERS, BACKUP & LOGS ========================

    if (method === 'GET' && path === '/api/settings') {
      return db.chamber_settings as T;
    }

    if (method === 'PUT' && path === '/api/settings') {
      requireOfflineAdmin(user);
      const logoDataUrl =
        body.logoDataUrl !== undefined ? safeLogoUrl(body.logoDataUrl) : db.chamber_settings.logoDataUrl;
      db.chamber_settings = {
        ...db.chamber_settings,
        nameBn: cleanStr(body.nameBn, 160) || 'জনসেবা মেডিকেল হল',
        nameEn: cleanStr(body.nameEn, 160) || 'Jonoseba Medical Hall',
        address: cleanStr(body.address, 400),
        mobile: cleanStr(body.mobile, 40),
        altContact: cleanStr(body.altContact, 40),
        openingHours: cleanStr(body.openingHours, 160),
        logoDataUrl,
        providerName: cleanStr(body.providerName, 160),
        qualification: cleanStr(body.qualification, 200) || 'Diploma in Medical Faculty',
        regNo: cleanStr(body.regNo, 80),
        sessionTimeoutMinutes: (() => {
          const val = Math.floor(cleanNum(body.sessionTimeoutMinutes, 0));
          if (val <= 0) return 0;
          return Math.min(43200, Math.max(5, val));
        })(),
        updatedAt: new Date().toISOString(),
      };
      addAuditLog(db, user, 'UPDATE', 'chamber_settings', 'default', 'চেম্বারের তথ্য ও সেটিংস হালনাগাদ');
      await persistOfflineDb(db);
      return db.chamber_settings as T;
    }

    if (method === 'GET' && path === '/api/users') {
      requireOfflineAdmin(user);
      return { items: db.users.map(sanitizeUser) } as T;
    }

    if (method === 'POST' && path === '/api/users') {
      requireOfflineAdmin(user);
      const name = cleanStr(body.name, 140);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = String(body.password || '');
      const role: UserRole = body.role === 'admin' ? 'admin' : 'staff';
      if (!name || !email || !email.includes('@') || password.length < 6) {
        throw new OfflineHttpError('সঠিক নাম, ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।', 400);
      }
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new OfflineHttpError('এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা আছে।', 409);
      }
      const { hash, salt } = await hashPasswordOffline(password);
      const now = new Date().toISOString();
      const newUser: OfflineDbUser = {
        id: newId('usr'),
        name,
        email,
        role,
        qualification: cleanStr(body.qualification, 160),
        regNo: cleanStr(body.regNo, 80),
        active: true,
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(newUser);
      addAuditLog(db, user, 'CREATE', 'users', newUser.id, `নতুন ব্যবহারকারী তৈরি: ${newUser.email} (${newUser.role})`);
      await persistOfflineDb(db);
      return sanitizeUser(newUser) as T;
    }

    const userIdMatch = path.match(/^\/api\/users\/([^/]+)$/);
    if (method === 'PUT' && userIdMatch) {
      requireOfflineAdmin(user);
      const targetId = decodeURIComponent(userIdMatch[1]);
      const target = db.users.find((u) => u.id === targetId);
      if (!target) throw new OfflineHttpError('ব্যবহারকারী পাওয়া যায়নি।', 404);
      if (body.name) target.name = cleanStr(body.name, 140);
      if (body.role === 'admin' || body.role === 'staff') {
        if (target.id === user.id && body.role !== 'admin') {
          throw new OfflineHttpError('নিজের অ্যাডমিন অধিকার বাতিল করা যাবে না।', 400);
        }
        target.role = body.role;
      }
      if (typeof body.active === 'boolean') {
        if (target.id === user.id && !body.active) {
          throw new OfflineHttpError('নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।', 400);
        }
        target.active = body.active;
      }
      if (body.newPassword) {
        const pw = String(body.newPassword);
        if (pw.length < 6) throw new OfflineHttpError('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 400);
        const { hash, salt } = await hashPasswordOffline(pw);
        target.passwordHash = hash;
        target.passwordSalt = salt;
      }
      target.updatedAt = new Date().toISOString();
      addAuditLog(db, user, 'UPDATE', 'users', target.id, `ব্যবহারকারী হালনাগাদ: ${target.email}`);
      await persistOfflineDb(db);
      return sanitizeUser(target) as T;
    }

    if (method === 'GET' && path === '/api/audit-logs') {
      requireOfflineAdmin(user);
      return { items: db.audit_logs.slice(0, 200) } as T;
    }

    if (method === 'GET' && path === '/api/backup') {
      requireOfflineAdmin(user);
      const now = new Date().toISOString();
      db.chamber_settings.lastBackupAt = now;
      addAuditLog(db, user, 'BACKUP', 'database', 'full', 'সম্পূর্ণ ডাটাবেস ব্যাকআপ ডাউনলোড করা হয়েছে');
      await persistOfflineDb(db);
      return {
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
      } as T;
    }

    if (method === 'POST' && path === '/api/restore') {
      requireOfflineAdmin(user);
      const payload = body.collections as Record<string, unknown> | undefined;
      if (!payload || typeof payload !== 'object') {
        throw new OfflineHttpError('সঠিক ব্যাকআপ JSON ফাইল নির্বাচন করুন।', 400);
      }
      const arrayKeys: Array<keyof Omit<OfflineDatabaseSchema, 'version' | 'users' | 'chamber_settings'>> = [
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
          throw new OfflineHttpError(`ব্যাকআপ ফাইলের '${k}' তথ্য সঠিক ফরম্যাটে নেই।`, 400);
        }
      }
      for (const k of arrayKeys) {
        if (Array.isArray(payload[k])) {
          (db as unknown as Record<string, unknown>)[k] = payload[k];
        }
      }
      if (payload.chamber_settings && typeof payload.chamber_settings === 'object') {
        db.chamber_settings = {
          ...db.chamber_settings,
          ...(payload.chamber_settings as Record<string, unknown>),
          updatedAt: new Date().toISOString(),
        };
      }
      addAuditLog(db, user, 'RESTORE', 'database', 'full', 'ব্যাকআপ ফাইল থেকে ডাটাবেস পুনরুদ্ধার করা হয়েছে');
      await persistOfflineDb(db);
      return { ok: true, restoredAt: new Date().toISOString() } as T;
    }

    if (method === 'GET' && path === '/api/auto-backups') {
      requireOfflineAdmin(user);
      const items = await listAutoBackupSnapshots();
      return { items } as T;
    }

    if (method === 'POST' && path === '/api/auto-backups') {
      requireOfflineAdmin(user);
      const snap = await createManualOrAutoSnapshot(db, 'manual');
      addAuditLog(db, user, 'BACKUP', 'auto_backups', snap.id, 'তাৎক্ষণিক অটো ব্যাকআপ স্ন্যাপশট সংরক্ষণ');
      await persistOfflineDb(db, true);
      const { collections: _c, ...meta } = snap;
      return meta as T;
    }

    const autoBackupRestoreMatch = path.match(/^\/api\/auto-backups\/([^/]+)\/restore$/);
    if (method === 'POST' && autoBackupRestoreMatch) {
      requireOfflineAdmin(user);
      const snapId = decodeURIComponent(autoBackupRestoreMatch[1]);
      if (!/^abk_[a-zA-Z0-9_-]+$/.test(snapId)) {
        throw new OfflineHttpError('অবৈধ ব্যাকআপ আইডি।', 400);
      }
      const snap = await getAutoBackupSnapshotById(snapId);
      if (!snap) throw new OfflineHttpError('নির্বাচিত ব্যাকআপটি পাওয়া যায়নি।', 404);
      // Save a pre-restore safety snapshot before overwriting
      await createManualOrAutoSnapshot(db, 'auto_save');
      const payload = snap.collections;
      db.patients = Array.isArray(payload.patients) ? payload.patients : [];
      db.consultations = Array.isArray(payload.consultations) ? payload.consultations : [];
      db.prescriptions = Array.isArray(payload.prescriptions) ? payload.prescriptions : [];
      db.appointments = Array.isArray(payload.appointments) ? payload.appointments : [];
      db.medicines = Array.isArray(payload.medicines) ? payload.medicines : [];
      db.medicine_batches = Array.isArray(payload.medicine_batches) ? payload.medicine_batches : [];
      db.sales = Array.isArray(payload.sales) ? payload.sales : [];
      db.sale_items = Array.isArray(payload.sale_items) ? payload.sale_items : [];
      db.suppliers = Array.isArray(payload.suppliers) ? payload.suppliers : [];
      db.purchases = Array.isArray(payload.purchases) ? payload.purchases : [];
      db.expenses = Array.isArray(payload.expenses) ? payload.expenses : [];
      db.payments = Array.isArray(payload.payments) ? payload.payments : [];
      db.audit_logs = Array.isArray(payload.audit_logs) ? payload.audit_logs : [];
      if (payload.chamber_settings && typeof payload.chamber_settings === 'object') {
        db.chamber_settings = {
          ...db.chamber_settings,
          ...payload.chamber_settings,
          updatedAt: new Date().toISOString(),
        };
      }
      addAuditLog(db, user, 'RESTORE', 'auto_backups', snap.id, 'স্বয়ংক্রিয় ব্যাকআপ থেকে ডাটাবেস পুনরুদ্ধার করা হয়েছে');
      await persistOfflineDb(db, true);
      return { ok: true, restoredAt: new Date().toISOString() } as T;
    }

    throw new OfflineHttpError(`অফলাইন এন্ডপয়েন্ট পাওয়া যায়নি: ${method} ${path}`, 404);
  });
}

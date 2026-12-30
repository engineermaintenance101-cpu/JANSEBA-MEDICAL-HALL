/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  History,
  Stethoscope,
  FileText,
  CalendarClock,
  CalendarDays,
  Pill,
  ShoppingCart,
  Truck,
  ShoppingBag,
  Wallet,
  BarChart3,
  DatabaseBackup,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Search,
  WifiOff,
} from 'lucide-react';
import { apiRequest, isOfflineMode, setAuthToken, setOnUnauthorized } from './api';
import { getSavedOfflineSessionToken } from './offline/offlineApi';
import {
  initNativeAndroidUI,
  subscribeAndroidBackButton,
  subscribeNetworkStatus,
} from './utils/androidBridge';
import {
  AuthUser,
  ChamberSettings,
  NavSection,
  Patient,
  Prescription,
} from './types';
import { formatDateBn, formatNumberBn } from './utils/format';
import { ToastContainer, ToastItem } from './components/UI';
import AuthScreen from './components/AuthScreen';
import DashboardView from './components/DashboardView';
import {
  PatientHistoryView,
  PatientListView,
  PatientRegistrationView,
} from './components/PatientsView';
import {
  AppointmentsView,
  NewConsultationView,
  PrescriptionsView,
} from './components/ConsultationsAndRxView';
import { InventoryView, SalesView } from './components/PharmacyView';
import {
  AccountsView,
  PurchasesView,
  SuppliersView,
} from './components/SupplyAndAccountsView';
import DailyVisitsView from './components/DailyVisitsView';
import {
  BackupView,
  ChamberSettingsView,
  ReportsView,
  UsersAndAuditView,
} from './components/AdminAndReportsView';

const DEFAULT_LOGO = '/src/assets/images/janseba_medical_logo_1798462142387.jpg';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'main' | 'pharmacy' | 'admin';
  adminOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard, group: 'main' },
  { id: 'patient-register', label: 'রোগী নিবন্ধন', icon: UserPlus, group: 'main' },
  { id: 'patient-list', label: 'রোগীর তালিকা', icon: Users, group: 'main' },
  { id: 'patient-history', label: 'চিকিৎসা ইতিহাস', icon: History, group: 'main' },
  { id: 'daily-visits', label: 'তারিখ অনুযায়ী রোগী', icon: CalendarDays, group: 'main' },
  { id: 'new-consultation', label: 'নতুন পরামর্শ', icon: Stethoscope, group: 'main' },
  { id: 'prescriptions', label: 'প্রেসক্রিপশন', icon: FileText, group: 'main' },
  { id: 'appointments', label: 'অ্যাপয়েন্টমেন্ট', icon: CalendarClock, group: 'main' },
  { id: 'inventory', label: 'ওষুধ ইনভেন্টরি', icon: Pill, group: 'pharmacy' },
  { id: 'sales', label: 'ওষুধ বিক্রয়', icon: ShoppingCart, group: 'pharmacy' },
  { id: 'suppliers', label: 'সরবরাহকারী', icon: Truck, group: 'pharmacy' },
  { id: 'purchases', label: 'ক্রয় ব্যবস্থাপনা', icon: ShoppingBag, group: 'pharmacy' },
  { id: 'accounts', label: 'আয় ও ব্যয়', icon: Wallet, group: 'pharmacy' },
  { id: 'reports', label: 'রিপোর্ট', icon: BarChart3, group: 'admin' },
  { id: 'backup', label: 'ব্যাকআপ ও রিস্টোর', icon: DatabaseBackup, group: 'admin', adminOnly: true },
  { id: 'settings', label: 'চেম্বার সেটিংস', icon: Settings, group: 'admin' },
  { id: 'users', label: 'ব্যবহারকারী', icon: ShieldCheck, group: 'admin', adminOnly: true },
];

export default function App() {
  const [booting, setBooting] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [chamberMeta, setChamberMeta] = useState({
    nameBn: 'জনসেবা মেডিকেল হল',
    nameEn: 'Jonoseba Medical Hall',
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<ChamberSettings | null>(null);
  const [sessionMessage, setSessionMessage] = useState('');

  const [section, setSection] = useState<NavSection>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [consultPatient, setConsultPatient] = useState<Patient | null>(null);
  const [rxPatient, setRxPatient] = useState<Patient | null>(null);
  const [printRx, setPrintRx] = useState<Prescription | null>(null);

  const [globalQuery, setGlobalQuery] = useState('');
  const [globalResults, setGlobalResults] = useState<Patient[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    initNativeAndroidUI();
    return subscribeNetworkStatus((connected) => {
      setIsOnline(connected);
    });
  }, []);

  useEffect(() => {
    return subscribeAndroidBackButton(() => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (searchFocused) {
        setSearchFocused(false);
        return true;
      }
      if (printRx) {
        setPrintRx(null);
        return true;
      }
      if (user && section !== 'dashboard') {
        setSection('dashboard');
        return true;
      }
      return false;
    });
  }, [drawerOpen, searchFocused, printRx, user, section]);

  useEffect(() => {
    setOnUnauthorized((msg) => {
      setUser(null);
      setSessionMessage(msg);
      setDrawerOpen(false);
    });
    (async () => {
      try {
        const status = await apiRequest<{
          needsSetup: boolean;
          chamberNameBn: string;
          chamberNameEn: string;
        }>('/api/auth/status');
        setNeedsSetup(Boolean(status.needsSetup));
        setChamberMeta((prev) => ({
          nameBn:
            typeof status.chamberNameBn === 'string' && status.chamberNameBn
              ? status.chamberNameBn
              : prev.nameBn,
          nameEn:
            typeof status.chamberNameEn === 'string' && status.chamberNameEn
              ? status.chamberNameEn
              : prev.nameEn,
        }));

        // Automatically restore active session so users don't have to log in repeatedly
        let shouldCheckMe = !isOfflineMode();
        if (isOfflineMode()) {
          const savedToken = await getSavedOfflineSessionToken();
          if (savedToken) {
            setAuthToken(savedToken);
            shouldCheckMe = true;
          }
        }
        if (shouldCheckMe) {
          try {
            const me = await apiRequest<{ user: AuthUser; settings: ChamberSettings }>(
              '/api/auth/me',
              { silentUnauthorized: true }
            );
            if (me && me.user && me.settings) {
              setUser(me.user);
              setSettings(me.settings);
            }
          } catch {
            // No active session yet; show login screen quietly
            setAuthToken(null);
          }
        }
      } catch (err) {
        notify('error', (err as Error).message || 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
      } finally {
        setBooting(false);
      }
    })();
  }, [notify]);

  // Client-side idle session timeout (disabled when sessionTimeoutMinutes <= 0)
  useEffect(() => {
    if (!user || !settings) return;
    const mins = Number(settings.sessionTimeoutMinutes);
    if (!Number.isFinite(mins) || mins <= 0) return;
    const timeoutMs = Math.max(5, mins) * 60 * 1000;
    let timer = setTimeout(async () => {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      } catch {
        // ignore
      }
      setAuthToken(null);
      setUser(null);
      setSessionMessage('নিষ্ক্রিয়তার কারণে নিরাপত্তার স্বার্থে স্বয়ংক্রিয়ভাবে লগআউট হয়েছে।');
    }, timeoutMs);

    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          await apiRequest('/api/auth/logout', { method: 'POST' });
        } catch {
          // ignore
        }
        setAuthToken(null);
        setUser(null);
        setSessionMessage('নিষ্ক্রিয়তার কারণে নিরাপত্তার স্বার্থে স্বয়ংক্রিয়ভাবে লগআউট হয়েছে।');
      }, timeoutMs);
    };

    const events = ['mousedown', 'keydown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [user, settings]);

  // Global patient search
  useEffect(() => {
    if (!user) return;
    const q = globalQuery.trim();
    if (!q) {
      setGlobalResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ patients: Patient[] }>(
          `/api/search?q=${encodeURIComponent(q)}`
        );
        setGlobalResults(res.patients);
      } catch {
        setGlobalResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [globalQuery, user]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setDrawerOpen(false);
    setSessionMessage('');
    setSection('dashboard');
  };

  const openPatientHistory = (patientId: string) => {
    setSelectedPatientId(patientId);
    setSection('patient-history');
    setSearchFocused(false);
    setGlobalQuery('');
    setGlobalResults([]);
    setDrawerOpen(false);
  };

  const navigate = (next: NavSection) => {
    if (next === 'prescriptions') {
      setPrintRx(null);
      setRxPatient(null);
    }
    setSection(next);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        জনসেবা মেডিকেল হল লোড হচ্ছে...
      </div>
    );
  }

  if (!user || !settings) {
    return (
      <>
        {!isOnline && !isOfflineMode() && (
          <div className="bg-amber-600 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2 no-print">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন। সংযোগ ফিরে এলে পুনরায় চেষ্টা করুন।</span>
          </div>
        )}
        <AuthScreen
          needsSetup={needsSetup}
          chamberNameBn={chamberMeta.nameBn}
          chamberNameEn={chamberMeta.nameEn}
          sessionMessage={sessionMessage}
          onAuthenticated={(authedUser, chamberSettings) => {
            setUser(authedUser);
            setSettings(chamberSettings);
            setNeedsSetup(false);
            setSessionMessage('');
            notify('success', `স্বাগতম, ${authedUser.name}`);
          }}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const visibleNav = NAV_ITEMS.filter((n) => !n.adminOnly || user.role === 'admin');

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={settings.logoDataUrl || DEFAULT_LOGO}
            alt={settings.nameBn}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-slate-200 p-0.5 shrink-0 bg-white"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-emerald-900 truncate leading-tight">
              {settings.nameBn}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{settings.nameEn}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
          aria-label="মেনু বন্ধ করুন"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400">চেম্বার ও রোগী সেবা</p>
          <div className="space-y-0.5">
            {visibleNav
              .filter((n) => n.group === 'main')
              .map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-50 text-emerald-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400">ফার্মেসি ও হিসাব</p>
          <div className="space-y-0.5">
            {visibleNav
              .filter((n) => n.group === 'pharmacy')
              .map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-50 text-emerald-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400">রিপোর্ট ও প্রশাসন</p>
          <div className="space-y-0.5">
            {visibleNav
              .filter((n) => n.group === 'admin')
              .map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-50 text-emerald-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-2">
        <div className="px-3 py-1.5">
          <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
          <p className="text-[11px] text-slate-500">
            {user.role === 'admin' ? 'অ্যাডমিনিস্ট্রেটর' : 'অনুমোদিত স্টাফ'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>লগআউট</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30 no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {!isOnline && !isOfflineMode() && (
          <div className="bg-amber-600 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2 no-print">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>ইন্টারনেট সংযোগ বিচ্ছিন্ন। নতুন তথ্য সংরক্ষণ করতে ইন্টারনেট চালু করুন।</span>
          </div>
        )}
        {/* Compact Sticky Top Bar with Global Patient Search */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-3 sm:px-6 flex items-center gap-3 no-print">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="মেনু খুলুন"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div ref={searchBoxRef} className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="রোগীর নাম, মোবাইল বা Patient ID দিয়ে খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
            {searchFocused && globalQuery.trim() && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg max-h-80 overflow-y-auto z-40">
                {globalResults.length === 0 ? (
                  <p className="p-4 text-sm text-slate-500 text-center">
                    কোনো রোগী পাওয়া যায়নি।
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {globalResults.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => openPatientHistory(p.id)}
                          className="w-full text-left px-4 py-3 hover:bg-emerald-50/70 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {p.fullName}
                            </p>
                            <p className="text-xs text-slate-500 font-mono truncate">
                              {p.patientCode}{p.mobile ? ` · ${p.mobile}` : ''}
                            </p>
                          </div>
                          <div className="text-right text-xs text-slate-600 shrink-0">
                            <p className="font-medium text-emerald-700">
                              ভিজিট: {formatNumberBn(p.visitCount || 0)}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {p.lastVisitDate ? formatDateBn(p.lastVisitDate) : 'নতুন রোগী'}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2 shrink-0 text-xs text-slate-600">
            <span className="font-medium text-slate-900">{user.name}</span>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1400px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              onNavigate={navigate}
              onOpenPatient={openPatientHistory}
            />
          )}
          {section === 'patient-register' && (
            <PatientRegistrationView
              notify={notify}
              onSaved={(p) => openPatientHistory(p.id)}
            />
          )}
          {section === 'patient-list' && (
            <PatientListView
              user={user}
              notify={notify}
              onOpenHistory={openPatientHistory}
              onNewPatient={() => navigate('patient-register')}
              onStartConsultation={(p) => {
                setConsultPatient(p);
                navigate('new-consultation');
              }}
            />
          )}
          {section === 'patient-history' && (
            <PatientHistoryView
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              onNewConsultation={(p) => {
                setConsultPatient(p);
                navigate('new-consultation');
              }}
              onNewPrescription={(p) => {
                setRxPatient(p);
                setPrintRx(null);
                setSection('prescriptions');
              }}
              onViewPrescription={(rx) => {
                setPrintRx(rx);
                setSection('prescriptions');
              }}
              notify={notify}
            />
          )}
          {section === 'daily-visits' && (
            <DailyVisitsView
              onOpenPatient={openPatientHistory}
              notify={notify}
            />
          )}
          {section === 'new-consultation' && (
            <NewConsultationView
              initialPatient={consultPatient}
              notify={notify}
              onSaved={(pid) => {
                setConsultPatient(null);
                openPatientHistory(pid);
              }}
            />
          )}
          {section === 'prescriptions' && (
            <PrescriptionsView
              settings={settings}
              user={user}
              initialPatient={rxPatient}
              initialPrintRx={printRx}
              onClearInitialPrint={() => {
                setPrintRx(null);
                setRxPatient(null);
              }}
              notify={notify}
            />
          )}
          {section === 'appointments' && (
            <AppointmentsView user={user} notify={notify} />
          )}
          {section === 'inventory' && (
            <InventoryView user={user} notify={notify} />
          )}
          {section === 'sales' && (
            <SalesView settings={settings} notify={notify} />
          )}
          {section === 'suppliers' && <SuppliersView notify={notify} />}
          {section === 'purchases' && <PurchasesView notify={notify} />}
          {section === 'accounts' && <AccountsView user={user} notify={notify} />}
          {section === 'reports' && (
            <ReportsView settings={settings} notify={notify} />
          )}
          {section === 'backup' && (
            <BackupView
              settings={settings}
              user={user}
              onSettingsUpdated={setSettings}
              notify={notify}
            />
          )}
          {section === 'settings' && (
            <ChamberSettingsView
              settings={settings}
              user={user}
              onSettingsUpdated={setSettings}
              notify={notify}
            />
          )}
          {section === 'users' && (
            <UsersAndAuditView currentUser={user} notify={notify} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb Navigation (compact 56px, well within 15% cap) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center no-print">
        {[
          { id: 'dashboard' as NavSection, label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
          { id: 'patient-list' as NavSection, label: 'রোগী', icon: Users },
          { id: 'new-consultation' as NavSection, label: 'পরামর্শ', icon: Stethoscope },
          { id: 'sales' as NavSection, label: 'বিক্রয়', icon: ShoppingCart },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.id)}
              className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium ${
                active ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium text-slate-500"
        >
          <Menu className="w-5 h-5" />
          <span>মেনু</span>
        </button>
      </nav>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Download,
  Upload,
  Printer,
  FileSpreadsheet,
  Save,
  UserPlus,
  Shield,
  Database,
  History,
} from 'lucide-react';
import { apiRequest } from '../api';
import {
  AuditLog,
  AuthUser,
  ChamberSettings,
  UserRole,
} from '../types';
import {
  EXPENSE_CATEGORY_LABELS,
  formatBDT,
  formatDateBn,
  formatDateTimeBn,
  formatNumberBn,
  todayInputValue,
} from '../utils/format';
import { exportJsonFile, exportToCSV, exportToExcel } from '../utils/export';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  EmptyState,
  Field,
  inputCls,
  LoadingRows,
  SectionHeader,
} from './UI';

const DEFAULT_LOGO = '/src/assets/images/janseba_medical_logo_1798462142387.jpg';

type ReportType = 'patients' | 'visits' | 'sales' | 'stock' | 'expired' | 'purchases' | 'finance';

export function ReportsView({
  settings,
  notify,
}: {
  settings: ChamberSettings;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [reportType, setReportType] = useState<ReportType>('patients');
  const [fromDate, setFromDate] = useState(todayInputValue().slice(0, 7) + '-01');
  const [toDate, setToDate] = useState(todayInputValue());
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [financeSummary, setFinanceSummary] = useState<Record<string, number> | null>(null);

  const reportOptions: Array<{ id: ReportType; label: string }> = [
    { id: 'patients', label: 'রোগী তালিকা রিপোর্ট' },
    { id: 'visits', label: 'রোগী ভিজিট ইতিহাস' },
    { id: 'sales', label: 'ওষুধ বিক্রয় রিপোর্ট' },
    { id: 'stock', label: 'ওষুধ স্টক রিপোর্ট' },
    { id: 'expired', label: 'মেয়াদোত্তীর্ণ / আসন্ন' },
    { id: 'purchases', label: 'ওষুধ ক্রয় রিপোর্ট' },
    { id: 'finance', label: 'আয়-ব্যয় ও লাভ-ক্ষতি' },
  ];

  const loadReport = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ type: reportType, fromDate, toDate });
      const res = await apiRequest<{
        items?: Array<Record<string, unknown>>;
        summary?: Record<string, number>;
        expenses?: Array<Record<string, unknown>>;
      }>(`/api/reports?${qs.toString()}`);

      if (reportType === 'finance') {
        setFinanceSummary(res.summary || null);
        setRows(
          (res.expenses || []).map((e) => ({
            তারিখ: String(e.date || ''),
            খাত: EXPENSE_CATEGORY_LABELS[String(e.category) as keyof typeof EXPENSE_CATEGORY_LABELS] || String(e.category || ''),
            বিবরণ: String(e.title || ''),
            টাকা: Number(e.amount || 0),
          }))
        );
      } else {
        setFinanceSummary(null);
        const list = res.items || [];
        if (reportType === 'patients') {
          setRows(
            list.map((p) => ({
              Patient_ID: p.patientCode,
              নাম: p.fullName,
              মোবাইল: p.mobile,
              বয়স: p.age,
              লিঙ্গ: p.gender,
              মোট_ভিজিট: p.visitCount || 0,
              নিবন্ধন: String(p.registeredAt || '').slice(0, 10),
            }))
          );
        } else if (reportType === 'visits') {
          setRows(
            list.map((c) => ({
              তারিখ: String(c.consultationDate || '').slice(0, 10),
              Patient_ID: c.patientCode,
              নাম: c.patientName,
              রোগ_নির্ণয়: c.diagnosis || '—',
              ফি: Number(c.consultationFee || 0),
            }))
          );
        } else if (reportType === 'sales') {
          setRows(
            list.map((s) => ({
              ইনভয়েস: s.invoiceNo,
              তারিখ: s.date,
              ক্রেতা: s.patientName,
              মাধ্যম: s.paymentMethod,
              মোট: Number(s.total || 0),
              বকেয়া: Number(s.dueAmount || 0),
            }))
          );
        } else if (reportType === 'stock') {
          setRows(
            list.map((m) => ({
              কোড: m.medicineCode,
              ব্র্যান্ড: m.brandName,
              জেনেরিক: m.genericName,
              স্টক: Number(m.currentStock || 0),
              ক্রয়_দর: Number(m.purchasePrice || 0),
              বিক্রয়_দর: Number(m.sellingPrice || 0),
            }))
          );
        } else if (reportType === 'expired') {
          setRows(
            list.map((b) => ({
              ওষুধ: b.brandName,
              ব্যাচ: b.batchNumber,
              মেয়াদ: b.expiryDate,
              মজুত: Number(b.quantity || 0),
              বাকি_দিন: Number(b.daysLeft || 0),
            }))
          );
        } else if (reportType === 'purchases') {
          setRows(
            list.map((p) => ({
              ভাউচার: p.purchaseNo,
              তারিখ: p.date,
              সরবরাহকারী: p.supplierName,
              মোট: Number(p.totalAmount || 0),
              পরিশোধ: Number(p.paidAmount || 0),
              বকেয়া: Number(p.dueAmount || 0),
            }))
          );
        }
      }
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType, fromDate, toDate]);

  const activeTitle = reportOptions.find((r) => r.id === reportType)?.label || 'রিপোর্ট';

  return (
    <div className="space-y-6">
      <SectionHeader
        title="রিপোর্ট ও বিশ্লেষণ"
        subtitle="তারিখ অনুযায়ী ফিল্টার করে CSV, Excel (.xlsx) ও প্রিন্ট PDF ডাউনলোড করুন"
        actions={
          <>
            <button
              type="button"
              disabled={!rows.length}
              onClick={() => exportToCSV(`janseba_${reportType}_${fromDate}`, rows)}
              className={btnSecondaryCls}
            >
              <Download className="w-4 h-4" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              disabled={!rows.length}
              onClick={() => exportToExcel(`janseba_${reportType}_${fromDate}`, reportType, rows)}
              className={btnSecondaryCls}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Excel</span>
            </button>
            <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট / PDF</span>
            </button>
          </>
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <Field label="রিপোর্টের ধরন">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className={inputCls}
          >
            {reportOptions.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="শুরু তারিখ">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={inputCls} />
        </Field>
        <Field label="শেষ তারিখ">
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={inputCls} />
        </Field>
      </div>

      <div id="print-area" className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-lg font-bold text-emerald-900">{settings.nameBn}</h3>
            <p className="text-sm font-semibold text-slate-800">{activeTitle}</p>
            <p className="text-xs text-slate-500">
              সময়কাল: {formatDateBn(fromDate)} – {formatDateBn(toDate)}
            </p>
          </div>
          <p className="text-xs text-slate-500 text-right">
            মোট রেকর্ড: {formatNumberBn(rows.length)}
          </p>
        </div>

        {financeSummary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500">পরামর্শ ফি আয়</p>
              <p className="text-lg font-bold tabular-nums">{formatBDT(financeSummary.consultationIncome)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">ওষুধ বিক্রয় আয়</p>
              <p className="text-lg font-bold tabular-nums">{formatBDT(financeSummary.salesIncome)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">মোট ব্যয়</p>
              <p className="text-lg font-bold tabular-nums">{formatBDT(financeSummary.totalExpenses)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">নিট লাভ / ক্ষতি</p>
              <p className={`text-lg font-bold tabular-nums ${financeSummary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatBDT(financeSummary.netProfit)}
              </p>
            </div>
          </div>
        )}

        {loading ? (
          <LoadingRows cols={4} rows={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="এই সময়সীমায় কোনো তথ্য নেই"
            description="অন্য তারিখ নির্বাচন করে দেখুন অথবা নতুন রেকর্ড যোগ করুন।"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  {Object.keys(rows[0]).map((col) => (
                    <th key={col} className="py-2.5 px-3 whitespace-nowrap">
                      {col.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {Object.keys(rows[0]).map((col) => (
                      <td key={col} className="py-2.5 px-3 text-xs text-slate-800 whitespace-nowrap tabular-nums">
                        {String(r[col] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function BackupView({
  settings,
  user,
  onSettingsUpdated,
  notify,
}: {
  settings: ChamberSettings;
  user: AuthUser;
  onSettingsUpdated: (s: ChamberSettings) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<Record<string, unknown> | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [autoBackups, setAutoBackups] = useState<
    Array<{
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
    }>
  >([]);
  const [loadingAuto, setLoadingAuto] = useState(false);
  const [creatingSnap, setCreatingSnap] = useState(false);
  const [pendingAutoRestore, setPendingAutoRestore] = useState<string | null>(null);

  const loadAutoBackups = async () => {
    setLoadingAuto(true);
    try {
      const res = await apiRequest<{
        items: typeof autoBackups;
      }>('/api/auto-backups');
      setAutoBackups(res.items || []);
    } catch {
      // Non-fatal
    } finally {
      setLoadingAuto(false);
    }
  };

  useEffect(() => {
    if (user.role === 'admin') {
      loadAutoBackups();
    }
  }, [user.role]);

  if (user.role !== 'admin') {
    return (
      <div className="space-y-4">
        <SectionHeader title="ব্যাকআপ ও রিস্টোর" />
        <EmptyState
          title="সীমিত প্রবেশাধিকার"
          description="ডাটাবেস ব্যাকআপ ও পুনরুদ্ধার শুধুমাত্র অ্যাডমিনিস্ট্রেটর করতে পারবেন।"
        />
      </div>
    );
  }

  const reasonLabel = (r: string) => {
    if (r === 'app_update') return 'অ্যাপ আপডেটের অটো ব্যাকআপ';
    if (r === 'daily_auto') return 'দৈনিক অটো ব্যাকআপ';
    if (r === 'auto_save') return 'রিস্টোরের আগের নিরাপত্তা কপি';
    return 'তাৎক্ষণিক সংরক্ষিত ব্যাকআপ';
  };

  const handleSaveSnapshotNow = async () => {
    setCreatingSnap(true);
    try {
      await apiRequest('/api/auto-backups', { method: 'POST' });
      notify('success', 'বর্তমান সব তথ্যের একটি নিরাপদ ব্যাকআপ স্বয়ংক্রিয়ভাবে সংরক্ষণ হয়েছে।');
      await loadAutoBackups();
      const updated = await apiRequest<ChamberSettings>('/api/settings');
      onSettingsUpdated(updated);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setCreatingSnap(false);
    }
  };

  const confirmAutoRestore = async () => {
    if (!pendingAutoRestore) return;
    setRestoring(true);
    try {
      await apiRequest(`/api/auto-backups/${encodeURIComponent(pendingAutoRestore)}/restore`, {
        method: 'POST',
      });
      notify('success', 'স্বয়ংক্রিয় ব্যাকআপ থেকে সব তথ্য সফলভাবে ফিরিয়ে আনা হয়েছে।');
      setPendingAutoRestore(null);
      await loadAutoBackups();
      const updated = await apiRequest<ChamberSettings>('/api/settings');
      onSettingsUpdated(updated);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setRestoring(false);
    }
  };

  const handleBackup = async () => {
    setDownloading(true);
    try {
      const backup = await apiRequest<{ exportedAt: string }>('/api/backup');
      exportJsonFile(`janseba_backup_${todayInputValue()}.json`, backup);
      onSettingsUpdated({ ...settings, lastBackupAt: backup.exportedAt });
      notify('success', 'সম্পূর্ণ ব্যাকআপ ফাইল সফলভাবে সেভ হয়েছে।');
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setDownloading(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (!parsed.collections || typeof parsed.collections !== 'object') {
        notify('error', 'এটি একটি সঠিক জনসেবা মেডিকেল হল ব্যাকআপ ফাইল নয়।');
        return;
      }
      setPendingRestore(parsed);
    } catch {
      notify('error', 'ব্যাকআপ ফাইলটি পড়া যায়নি। সঠিক ব্যাকআপ ফাইল নির্বাচন করুন।');
    } finally {
      e.target.value = '';
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      await apiRequest('/api/restore', {
        method: 'POST',
        body: JSON.stringify(pendingRestore),
      });
      notify('success', 'ব্যাকআপ থেকে ডাটাবেস সফলভাবে পুনরুদ্ধার হয়েছে।');
      setPendingRestore(null);
      await loadAutoBackups();
      const updated = await apiRequest<ChamberSettings>('/api/settings');
      onSettingsUpdated(updated);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        title="ব্যাকআপ ও রিস্টোর"
        subtitle="অ্যাপ আপডেট ও দৈনিক কাজকর্মের তথ্য স্বয়ংক্রিয়ভাবে নিরাপদ থাকে"
      />

      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-sm text-emerald-950 space-y-2">
        <div className="flex items-center gap-2 font-semibold">
          <Database className="w-4 h-4 text-emerald-700" />
          <span>অটোমেটিক ব্যাকআপ চালু আছে</span>
        </div>
        <p className="text-xs leading-relaxed text-emerald-900">
          আপনাকে নিজে কিছু ডাউনলোড করতে হবে না। প্রতিদিন তথ্য পরিবর্তন হলে এবং অ্যাপ আপডেট হওয়ার সময় অ্যাপ নিজে থেকেই একটি নিরাপদ ব্যাকআপ কপি (সর্বশেষ ১০টি) সংরক্ষণ করে রাখে। নিচের তালিকা থেকে যেকোনো সময় এক ক্লিকে আগের অবস্থায় ফিরে যেতে পারবেন।
        </p>
      </div>

      {/* Automatic Backups List */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">স্বয়ংক্রিয় ব্যাকআপ তালিকা</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              সর্বশেষ ব্যাকআপ:{' '}
              <strong className="text-slate-800">
                {settings.lastBackupAt ? formatDateTimeBn(settings.lastBackupAt) : 'তথ্য যোগ হলেই শুরু হবে'}
              </strong>
            </p>
          </div>
          <button
            type="button"
            disabled={creatingSnap}
            onClick={handleSaveSnapshotNow}
            className={btnPrimaryCls}
          >
            <Database className="w-4 h-4" />
            <span>{creatingSnap ? 'সংরক্ষণ হচ্ছে...' : 'এখনই ব্যাকআপ রাখুন'}</span>
          </button>
        </div>

        {loadingAuto ? (
          <LoadingRows cols={3} rows={2} />
        ) : autoBackups.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center bg-slate-50 rounded-lg border border-slate-100">
            এখনো কোনো স্বয়ংক্রিয় ব্যাকআপ তৈরি হয়নি। রোগী বা বিক্রয়ের তথ্য যোগ করলেই অ্যাপ নিজে থেকে ব্যাকআপ রাখতে শুরু করবে।
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden">
            {autoBackups.map((snap) => (
              <li
                key={snap.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {reasonLabel(snap.reason)}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatDateTimeBn(snap.createdAt)} · রোগী: {formatNumberBn(snap.recordSummary?.patients || 0)} · পরামর্শ: {formatNumberBn(snap.recordSummary?.consultations || 0)} · বিক্রয়: {formatNumberBn(snap.recordSummary?.sales || 0)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => setPendingAutoRestore(snap.id)}
                  className={btnSecondaryCls}
                >
                  ফিরিয়ে আনুন
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Optional extra external copy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">ফোনে আলাদা কপি রাখুন (ঐচ্ছিক)</h3>
          <p className="text-sm text-slate-600">
            ভবিষ্যতে নতুন ফোনে অ্যাপ নিলে বা ভুলবশত অ্যাপ Uninstall করলে কাজে লাগানোর জন্য একটি আলাদা ব্যাকআপ ফাইল সেভ করে রাখতে পারেন।
          </p>
          <button type="button" disabled={downloading} onClick={handleBackup} className={btnSecondaryCls}>
            <Download className="w-4 h-4" />
            <span>{downloading ? 'তৈরি হচ্ছে...' : 'ব্যাকআপ ফাইল ডাউনলোড করুন'}</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">ফাইল থেকে পুনরুদ্ধার (ঐচ্ছিক)</h3>
          <p className="text-sm text-slate-600">
            আগে ডাউনলোড করে রাখা ব্যাকআপ ফাইল থাকলে সেটি এখান থেকে বেছে নিয়ে সব তথ্য ফিরিয়ে আনুন।
          </p>
          <label className={`${btnSecondaryCls} cursor-pointer inline-flex`}>
            <Upload className="w-4 h-4" />
            <span>ব্যাকআপ ফাইল নির্বাচন করুন</span>
            <input type="file" accept="application/json" onChange={handleFilePick} className="hidden" />
          </label>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingAutoRestore)}
        title="স্বয়ংক্রিয় ব্যাকআপ পুনরুদ্ধার নিশ্চিত করুন"
        message="আপনি কি নির্বাচিত স্বয়ংক্রিয় ব্যাকআপের তথ্য ফিরিয়ে আনতে চান? (নিরাপত্তার জন্য বর্তমান তথ্যেরও একটি কপি আগে সংরক্ষণ করে রাখা হবে।)"
        confirmLabel={restoring ? 'ফিরিয়ে আনা হচ্ছে...' : 'হ্যাঁ, ফিরিয়ে আনুন'}
        danger
        onConfirm={confirmAutoRestore}
        onCancel={() => setPendingAutoRestore(null)}
      />

      <ConfirmModal
        open={Boolean(pendingRestore)}
        title="ডাটাবেস পুনরুদ্ধার নিশ্চিত করুন"
        message="আপনি কি নিশ্চিত যে নির্বাচিত ব্যাকআপ ফাইল থেকে ডাটাবেস পুনরুদ্ধার করতে চান? বর্তমান রেকর্ডগুলো ব্যাকআপের তথ্য দ্বারা প্রতিস্থাপিত হবে।"
        confirmLabel={restoring ? 'পুনরুদ্ধার হচ্ছে...' : 'হ্যাঁ, পুনরুদ্ধার করুন'}
        danger
        onConfirm={confirmRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </div>
  );
}

export function ChamberSettingsView({
  settings,
  user,
  onSettingsUpdated,
  notify,
}: {
  settings: ChamberSettings;
  user: AuthUser;
  onSettingsUpdated: (s: ChamberSettings) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [form, setForm] = useState<ChamberSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 250 * 1024) {
      notify('error', 'লোগোর ফাইল সাইজ ২৫০ কেবি এর মধ্যে হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<ChamberSettings>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      onSettingsUpdated(updated);
      notify('success', 'চেম্বারের তথ্য সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        title="চেম্বার প্রোফাইল ও সেটিংস"
        subtitle="এই তথ্যগুলো প্রিন্টকৃত প্রেসক্রিপশন ও বিক্রয় রসিদে প্রদর্শিত হবে"
      />

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-100">
          <img
            src={form.logoDataUrl || DEFAULT_LOGO}
            alt="চেম্বার লোগো"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-xl object-cover border border-slate-200 p-1 bg-white"
          />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">চেম্বার লোগো</p>
            <p className="text-xs text-slate-500">PNG, JPG বা WEBP (সর্বোচ্চ ২৫০ KB)</p>
            {isAdmin && (
              <div className="flex items-center gap-2">
                <label className={`${btnSecondaryCls} !py-1.5 !min-h-[36px] text-xs cursor-pointer`}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>লোগো আপলোড</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="hidden" />
                </label>
                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoDataUrl: '' })}
                    className="text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                  >
                    ডিফল্ট লোগো ব্যবহার
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="চেম্বারের নাম (বাংলা)" required>
            <input type="text" disabled={!isAdmin} value={form.nameBn} onChange={(e) => setForm({ ...form, nameBn: e.target.value })} className={inputCls} />
          </Field>
          <Field label="ইংরেজি নাম (English Name)" required>
            <input type="text" disabled={!isAdmin} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className={inputCls} />
          </Field>
          <Field label="মোবাইল নম্বর">
            <input type="tel" disabled={!isAdmin} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className={`${inputCls} font-mono`} />
          </Field>
          <Field label="বিকল্প যোগাযোগ (ঐচ্ছিক)">
            <input type="tel" disabled={!isAdmin} value={form.altContact} onChange={(e) => setForm({ ...form, altContact: e.target.value })} className={`${inputCls} font-mono`} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="চেম্বারের ঠিকানা">
              <input type="text" disabled={!isAdmin} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="সম্পূর্ণ ঠিকানা লিখুন" className={inputCls} />
            </Field>
          </div>
          <Field label="খোলার সময়সূচি (Opening Hours)">
            <input type="text" disabled={!isAdmin} value={form.openingHours} onChange={(e) => setForm({ ...form, openingHours: e.target.value })} className={inputCls} />
          </Field>
          <Field label="অটো লগআউট সময়">
            <select
              disabled={!isAdmin}
              value={String(form.sessionTimeoutMinutes ?? 0)}
              onChange={(e) => setForm({ ...form, sessionTimeoutMinutes: Number(e.target.value) })}
              className={inputCls}
            >
              <option value="0">কখনো না (সবসময় লগইন থাকুক)</option>
              <option value="60">১ ঘণ্টা নিষ্ক্রিয় থাকলে</option>
              <option value="240">৪ ঘণ্টা নিষ্ক্রিয় থাকলে</option>
              <option value="1440">১ দিন নিষ্ক্রিয় থাকলে</option>
              <option value="10080">৭ দিন নিষ্ক্রিয় থাকলে</option>
              <option value="43200">৩০ দিন নিষ্ক্রিয় থাকলে</option>
            </select>
          </Field>
        </div>

        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="চিকিৎসক / প্রদানকারীর নাম">
            <input type="text" disabled={!isAdmin} value={form.providerName} onChange={(e) => setForm({ ...form, providerName: e.target.value })} className={inputCls} />
          </Field>
          <Field label="যোগ্যতা (Qualification)">
            <input type="text" disabled={!isAdmin} value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className={inputCls} />
          </Field>
          <Field label="পেশাগত রেজিস্ট্রেশন নম্বর">
            <input type="text" disabled={!isAdmin} value={form.regNo} onChange={(e) => setForm({ ...form, regNo: e.target.value })} className={`${inputCls} font-mono`} />
          </Field>
        </div>

        {isAdmin && (
          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button type="submit" disabled={saving} className={btnPrimaryCls}>
              <Save className="w-4 h-4" />
              <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export function UsersAndAuditView({
  currentUser,
  notify,
}: {
  currentUser: AuthUser;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'staff' as UserRole,
    qualification: '',
    regNo: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        apiRequest<{ items: AuthUser[] }>('/api/users'),
        apiRequest<{ items: AuditLog[] }>('/api/audit-logs'),
      ]);
      setUsers(uRes.items);
      setLogs(lRes.items);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser.role === 'admin') {
      load();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.role]);

  if (currentUser.role !== 'admin') {
    return (
      <div className="space-y-4">
        <SectionHeader title="ব্যবহারকারী ব্যবস্থাপনা" />
        <EmptyState
          title="সীমিত প্রবেশাধিকার"
          description="ব্যবহারকারী ব্যবস্থাপনা ও অডিট লগ শুধুমাত্র অ্যাডমিনিস্ট্রেটরের জন্য সংরক্ষিত।"
        />
      </div>
    );
  }

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      notify('success', 'নতুন ব্যবহারকারী তৈরি করা হয়েছে।');
      setForm({ name: '', email: '', password: '', role: 'staff', qualification: '', regNo: '' });
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const toggleActive = async (u: AuthUser) => {
    try {
      await apiRequest(`/api/users/${u.id}`, {
        method: 'PUT',
        body: JSON.stringify({ active: !u.active }),
      });
      notify('success', 'ব্যবহারকারীর অবস্থা হালনাগাদ হয়েছে।');
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="ব্যবহারকারী ব্যবস্থাপনা ও অডিট লগ"
        subtitle="অ্যাডমিন ও স্টাফ অ্যাকাউন্ট পরিচালনা এবং গুরুত্বপূর্ণ পরিবর্তনের ইতিহাস"
      />

      <form onSubmit={handleAddUser} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Shield className="w-4 h-4 text-emerald-700" />
          <span>নতুন ব্যবহারকারী যোগ করুন</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Field label="নাম" required><input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></Field>
          <Field label="ইমেইল" required><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></Field>
          <Field label="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)" required><input type="password" minLength={6} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputCls} /></Field>
          <Field label="ভূমিকা (Role)">
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className={inputCls}>
              <option value="staff">স্টাফ (Staff)</option>
              <option value="admin">অ্যাডমিন (Admin)</option>
            </select>
          </Field>
        </div>
        <button type="submit" className={btnPrimaryCls}>
          <UserPlus className="w-4 h-4" />
          <span>ব্যবহারকারী তৈরি করুন</span>
        </button>
      </form>

      {loading ? (
        <LoadingRows cols={4} rows={3} />
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">সকল ব্যবহারকারী</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">নাম ও ইমেইল</th>
                    <th className="py-3 px-4">রোল</th>
                    <th className="py-3 px-4">অবস্থা</th>
                    <th className="py-3 px-4 text-right">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{u.name}</p>
                        <p className="text-xs text-slate-500 font-mono">{u.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {u.role === 'admin' ? 'অ্যাডমিন' : 'স্টাফ'}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span className={u.active ? 'text-emerald-700' : 'text-red-700'}>
                          {u.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {u.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => toggleActive(u)}
                            className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                          >
                            {u.active ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-600" />
              <h3 className="text-base font-bold text-slate-900">সাম্প্রতিক অডিট লগ</h3>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {logs.map((l) => (
                <div key={l.id} className="px-5 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <div>
                    <span className="font-semibold text-slate-900">{l.summary}</span>
                    <span className="text-slate-500 ml-2">
                      · {l.userName} ({l.userRole})
                    </span>
                  </div>
                  <span className="text-slate-400 whitespace-nowrap font-mono">
                    {formatDateTimeBn(l.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

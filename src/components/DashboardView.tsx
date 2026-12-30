import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  UserPlus,
  Stethoscope,
  ShoppingCart,
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  ArrowRight,
  PackageOpen,
} from 'lucide-react';
import { apiRequest } from '../api';
import { DashboardSummary, NavSection } from '../types';
import {
  APPOINTMENT_STATUS_LABELS,
  formatBDT,
  formatDateBn,
  formatNumberBn,
  toBengaliDigits,
} from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, LoadingRows, SectionHeader } from './UI';

export default function DashboardView({
  onNavigate,
  onOpenPatient,
}: {
  onNavigate: (section: NavSection) => void;
  onOpenPatient: (patientId: string) => void;
}) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DashboardSummary>('/api/dashboard');
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <SectionHeader title="ড্যাশবোর্ড" subtitle="চেম্বার ও ফার্মেসির প্রকৃত হিসাব-নিকাশ লোড হচ্ছে..." />
        <LoadingRows cols={4} rows={3} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <SectionHeader title="ড্যাশবোর্ড" />
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-900 text-sm">
          {error || 'ড্যাশবোর্ডের তথ্য লোড করা যায়নি।'}
        </div>
        <button type="button" onClick={loadDashboard} className={btnSecondaryCls}>
          পুনরায় চেষ্টা করুন
        </button>
      </div>
    );
  }

  const statItems = [
    { label: 'মোট নিবন্ধিত রোগী', value: formatNumberBn(data.totalPatients), sub: `এ মাসে নতুন: ${formatNumberBn(data.newPatientsThisMonth)}` },
    { label: 'আজকের রোগী', value: formatNumberBn(data.todayPatients), sub: `মোট পরামর্শ: ${formatNumberBn(data.totalConsultations)}` },
    { label: 'আজকের পরামর্শ ফি', value: formatBDT(data.todayConsultationFees), sub: 'চেম্বার আয় (আজ)' },
    { label: 'আজকের ওষুধ বিক্রয়', value: formatBDT(data.todayPharmacySales), sub: 'ফার্মেসি বিক্রয় (আজ)' },
    { label: 'মাসিক মোট আয়', value: formatBDT(data.monthlyRevenue), sub: 'পরামর্শ + বিক্রয় + অন্যান্য', accent: 'text-emerald-700' },
    { label: 'মাসিক মোট ব্যয়', value: formatBDT(data.monthlyExpenses), sub: `নিট লাভ: ${formatBDT(data.monthlyNetProfit)}`, accent: 'text-slate-900' },
    { label: 'কম স্টক ওষুধ', value: formatNumberBn(data.lowStockCount), sub: 'পুনরায় অর্ডার প্রয়োজন', accent: data.lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900' },
    { label: 'মেয়াদোত্তীর্ণ / আসন্ন', value: formatNumberBn(data.expiredCount + data.expiring90Count), sub: `মেয়াদোত্তীর্ণ: ${formatNumberBn(data.expiredCount)} · ৯০ দিনে: ${formatNumberBn(data.expiring90Count)}`, accent: data.expiredCount > 0 ? 'text-red-700' : 'text-slate-900' },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="ড্যাশবোর্ড"
        subtitle="জনসেবা মেডিকেল হল — আজকের কার্যক্রম, মাসিক আয়-ব্যয় ও স্টক সতর্কতা"
        actions={
          <>
            <button type="button" onClick={() => onNavigate('patient-register')} className={btnSecondaryCls}>
              <UserPlus className="w-4 h-4" />
              <span>নতুন রোগী</span>
            </button>
            <button type="button" onClick={() => onNavigate('new-consultation')} className={btnPrimaryCls}>
              <Stethoscope className="w-4 h-4" />
              <span>নতুন পরামর্শ</span>
            </button>
            <button type="button" onClick={() => onNavigate('daily-visits')} className={btnSecondaryCls}>
              <CalendarDays className="w-4 h-4" />
              <span>তারিখ অনুযায়ী রোগী</span>
            </button>
            <button type="button" onClick={() => onNavigate('sales')} className={btnSecondaryCls}>
              <ShoppingCart className="w-4 h-4" />
              <span>ওষুধ বিক্রয়</span>
            </button>
          </>
        }
      />

      {/* KPI Grid (flat single-elevation cards, tabular numerals, zero pills) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statItems.map((item) => (
          <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className={`text-2xl font-bold tabular-nums mt-1.5 ${item.accent || 'text-slate-900'}`}>
              {item.value}
            </p>
            <p className="text-xs text-slate-500 mt-1">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">মাসিক আয় বনাম ব্যয় (গত ৬ মাস)</h3>
            <p className="text-xs text-slate-500">সকল হিসাব ডাটাবেসের প্রকৃত রেকর্ড থেকে গণনাকৃত (৳)</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(value: unknown) => formatBDT(Number(value))}
                  contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 13 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" name="মোট আয়" fill="#047857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="মোট ব্যয়" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">মাসিক রোগী ভিজিট প্রবণতা</h3>
            <p className="text-xs text-slate-500">প্রতি মাসে সম্পন্ন পরামর্শের সংখ্যা</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthlyChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  formatter={(value: unknown) => `${formatNumberBn(Number(value))} জন`}
                  contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 13 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="visits"
                  name="রোগী ভিজিট"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0284c7' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Appointments */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-sky-700" />
              <h3 className="text-sm font-semibold text-slate-900">আজকের অ্যাপয়েন্টমেন্ট</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              সব দেখুন <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.todayAppointments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">আজকের জন্য কোনো অ্যাপয়েন্টমেন্ট নেই।</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.todayAppointments.map((apt) => (
                <li key={apt.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{apt.patientName}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {toBengaliDigits(apt.time)} · {apt.mobile || '—'}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-700 shrink-0">
                    {APPOINTMENT_STATUS_LABELS[apt.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Low Stock Medicines */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <PackageOpen className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-semibold text-slate-900">কম স্টক সতর্কতা</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              ইনভেন্টরি <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.lowStockMedicines.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">সব ওষুধের পর্যাপ্ত স্টক রয়েছে।</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.lowStockMedicines.map((m) => (
                <li key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {m.brandName} {m.strength}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{m.genericName}</p>
                  </div>
                  <span className="text-xs font-semibold text-amber-700 tabular-nums shrink-0">
                    মজুত: {formatNumberBn(m.currentStock)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Expiring / Expired Medicines */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700" />
              <h3 className="text-sm font-semibold text-slate-900">মেয়াদোত্তীর্ণ ও ৯০ দিনের সতর্কতা</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              বিস্তারিত <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {data.expiringBatches.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">কোনো মেয়াদোত্তীর্ণ বা আসন্ন মেয়াদোত্তীর্ণ ব্যাচ নেই।</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.expiringBatches.slice(0, 6).map((b) => (
                <li key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{b.brandName}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      ব্যাচ: {b.batchNumber} · {formatDateBn(b.expiryDate)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold tabular-nums shrink-0 ${
                      b.daysLeft < 0 ? 'text-red-700' : b.daysLeft <= 30 ? 'text-red-600' : 'text-amber-700'
                    }`}
                  >
                    {b.daysLeft < 0 ? 'মেয়াদোত্তীর্ণ' : `${formatNumberBn(b.daysLeft)} দিন বাকি`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Patients */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900">সাম্প্রতিক নিবন্ধিত রোগী</h3>
          <button
            type="button"
            onClick={() => onNavigate('patient-list')}
            className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            সকল রোগী দেখুন <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {data.recentPatients.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            এখনও কোনো রোগী নিবন্ধন করা হয়নি। উপরে &ldquo;নতুন রোগী&rdquo; বাটনে ক্লিক করে প্রথম রোগী যোগ করুন।
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">রোগীর আইডি</th>
                  <th className="py-2.5 pr-4">নাম</th>
                  <th className="py-2.5 pr-4">মোবাইল</th>
                  <th className="py-2.5 pr-4">বয়স / লিঙ্গ</th>
                  <th className="py-2.5 pr-4 text-right">মোট ভিজিট</th>
                  <th className="py-2.5 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentPatients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700">{p.patientCode}</td>
                    <td className="py-3 pr-4 font-medium text-slate-900">{p.fullName}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700">{p.mobile || '—'}</td>
                    <td className="py-3 pr-4 text-slate-600">
                      {formatNumberBn(p.age)} বছর · {p.gender}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                      {formatNumberBn(p.visitCount || 0)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenPatient(p.id)}
                        className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                      >
                        সম্পূর্ণ ইতিহাস দেখুন
                      </button>
                    </td>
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

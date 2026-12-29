import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../api';
import { Consultation } from '../types';
import {
  formatBDT,
  formatDateBn,
  formatNumberBn,
  todayInputValue,
  toBengaliDigits,
} from '../utils/format';
import { btnSecondaryCls, EmptyState, LoadingRows, SectionHeader } from './UI';

interface EnrichedConsultation extends Consultation {
  patientMobile?: string;
  patientGender?: string;
}

const BN_WEEKDAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatTimeBn(iso: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const hours = dt.getHours();
  const mins = String(dt.getMinutes()).padStart(2, '0');
  const period = hours < 12 ? 'সকাল' : hours < 16 ? 'দুপুর' : hours < 19 ? 'বিকাল' : 'রাত';
  const h12 = hours % 12 || 12;
  return `${period} ${toBengaliDigits(`${h12}:${mins}`)}`;
}

export default function DailyVisitsView({
  onOpenPatient,
  notify,
}: {
  onOpenPatient: (patientId: string) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const today = useMemo(() => todayInputValue(), []);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedMonth, setSelectedMonth] = useState<string>(today.slice(0, 7));
  const [dailyCounts, setDailyCounts] = useState<Record<string, number>>({});
  const [visits, setVisits] = useState<EnrichedConsultation[]>([]);
  const [loadingMonth, setLoadingMonth] = useState<boolean>(true);
  const [loadingDay, setLoadingDay] = useState<boolean>(true);

  const loadMonthCounts = useCallback(
    async (month: string) => {
      setLoadingMonth(true);
      try {
        const res = await apiRequest<{
          items: EnrichedConsultation[];
          dailyCounts?: Record<string, number>;
        }>(`/api/consultations?month=${encodeURIComponent(month)}`);
        if (res.dailyCounts) {
          setDailyCounts(res.dailyCounts);
        } else {
          const map: Record<string, number> = {};
          for (const item of res.items || []) {
            const day = (item.consultationDate || '').slice(0, 10);
            if (day.startsWith(month)) map[day] = (map[day] || 0) + 1;
          }
          setDailyCounts(map);
        }
      } catch (err) {
        notify('error', (err as Error).message || 'মাসের রোগী তালিকা লোড করা যায়নি।');
      } finally {
        setLoadingMonth(false);
      }
    },
    [notify]
  );

  const loadDayVisits = useCallback(
    async (date: string) => {
      setLoadingDay(true);
      try {
        const res = await apiRequest<{ items: EnrichedConsultation[] }>(
          `/api/consultations?date=${encodeURIComponent(date)}`
        );
        setVisits(res.items || []);
      } catch (err) {
        notify('error', (err as Error).message || 'তারিখ অনুযায়ী রোগীর তালিকা লোড করা যায়নি।');
        setVisits([]);
      } finally {
        setLoadingDay(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadMonthCounts(selectedMonth);
  }, [selectedMonth, loadMonthCounts]);

  useEffect(() => {
    loadDayVisits(selectedDate);
    const monthPart = selectedDate.slice(0, 7);
    if (monthPart !== selectedMonth && /^\d{4}-\d{2}$/.test(monthPart)) {
      setSelectedMonth(monthPart);
    }
  }, [selectedDate, selectedMonth, loadDayVisits]);

  const calendarCells = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const monthIndex = (Number(mStr) || 1) - 1;
    const firstDayWeekday = new Date(year, monthIndex, 1).getDay();
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();

    const cells: Array<{ day: number | null; dateStr: string; count: number }> = [];
    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ day: null, dateStr: `empty-${i}`, count: 0 });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${selectedMonth}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr, count: dailyCounts[dateStr] || 0 });
    }
    return cells;
  }, [selectedMonth, dailyCounts]);

  const summary = useMemo(() => {
    const uniquePatients = new Set(visits.map((v) => v.patientId)).size;
    const totalFees = visits.reduce((sum, v) => sum + (Number(v.consultationFee) || 0), 0);
    return { uniquePatients, totalVisits: visits.length, totalFees };
  }, [visits]);

  const totalMonthVisits = useMemo(
    () => Object.values(dailyCounts).reduce((sum, c) => sum + c, 0),
    [dailyCounts]
  );

  const handleMonthChange = (nextMonth: string) => {
    if (!/^\d{4}-\d{2}$/.test(nextMonth)) return;
    setSelectedMonth(nextMonth);
    if (!selectedDate.startsWith(nextMonth)) {
      setSelectedDate(`${nextMonth}-01`);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="তারিখ অনুযায়ী রোগী"
        subtitle="কোন তারিখে কোন কোন রোগী দেখেছেন তা ক্যালেন্ডার বা তারিখ নির্বাচন করে সহজেই দেখুন"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftDateStr(today, -1))}
              className={btnSecondaryCls}
            >
              গতকাল
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className={btnSecondaryCls}
            >
              আজ
            </button>
          </div>
        }
      />

      {/* Date Navigation & Monthly Calendar Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="আগের দিন"
              onClick={() => setSelectedDate(shiftDateStr(selectedDate, -1))}
              className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="button"
              aria-label="পরের দিন"
              onClick={() => setSelectedDate(shiftDateStr(selectedDate, 1))}
              className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">মাস পরিবর্তন:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-emerald-700" />
              <span>যেকোনো তারিখে চাপ দিয়ে সেদিনের রোগী দেখুন</span>
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {loadingMonth ? 'হিসাব হচ্ছে...' : `এ মাসে মোট ভিজিট: ${formatNumberBn(totalMonthVisits)} টি`}
            </p>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center mb-1">
            {BN_WEEKDAYS.map((dayName) => (
              <div key={dayName} className="text-[11px] font-semibold text-slate-500 py-1">
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell) => {
              if (cell.day === null) {
                return <div key={cell.dateStr} className="h-12 sm:h-14" />;
              }
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === today;
              const hasVisits = cell.count > 0;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`h-12 sm:h-14 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-700 border-emerald-700 text-white shadow-sm'
                      : hasVisits
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                      : isToday
                      ? 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-bold leading-none tabular-nums">
                    {formatNumberBn(cell.day)}
                  </span>
                  {hasVisits && (
                    <span
                      className={`text-[10px] font-medium mt-1 leading-none tabular-nums ${
                        isSelected ? 'text-emerald-100' : 'text-emerald-700'
                      }`}
                    >
                      {formatNumberBn(cell.count)} জন
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Date Summary */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Users className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="truncate">মোট রোগী</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatNumberBn(summary.uniquePatients)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Stethoscope className="w-4 h-4 text-sky-700 shrink-0" />
            <span className="truncate">মোট পরামর্শ</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatNumberBn(summary.totalVisits)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Wallet className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="truncate">মোট ফি</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums mt-1.5">
            {formatBDT(summary.totalFees)}
          </p>
        </div>
      </div>

      {/* Patients Seen on Selected Date */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">
            {formatDateBn(selectedDate)} — দেখা রোগীর তালিকা
          </h3>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            মোট: {formatNumberBn(visits.length)} জন
          </span>
        </div>

        {loadingDay ? (
          <LoadingRows cols={4} rows={3} />
        ) : visits.length === 0 ? (
          <EmptyState
            title="এই তারিখে কোনো রোগী দেখার রেকর্ড নেই"
            description={`${formatDateBn(selectedDate)} তারিখে কোনো পরামর্শ সংরক্ষিত হয়নি। উপরের ক্যালেন্ডার থেকে সবুজ রঙের তারিখ নির্বাচন করুন।`}
          />
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {visits.map((v, idx) => (
                <div key={v.id} className="py-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {formatNumberBn(idx + 1)}. {v.patientName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {v.patientCode} · {formatNumberBn(v.ageAtConsultation)} বছর
                        {v.patientMobile ? ` · ${v.patientMobile}` : ''}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-700 tabular-nums shrink-0">
                      {formatBDT(v.consultationFee)}
                    </span>
                  </div>
                  {(v.diagnosis || v.chiefComplaints) && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                      {v.diagnosis ? (
                        <>
                          <strong>রোগ নির্ণয়:</strong> {v.diagnosis}
                        </>
                      ) : (
                        <>
                          <strong>সমস্যা:</strong> {v.chiefComplaints}
                        </>
                      )}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTimeBn(v.consultationDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenPatient(v.patientId)}
                      className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>ইতিহাস দেখুন</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 pr-4">সময়</th>
                    <th className="py-2.5 pr-4">রোগীর নাম ও আইডি</th>
                    <th className="py-2.5 pr-4">মোবাইল</th>
                    <th className="py-2.5 pr-4">মূল সমস্যা / রোগ নির্ণয়</th>
                    <th className="py-2.5 pr-4 text-right">পরামর্শ ফি</th>
                    <th className="py-2.5 text-right">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visits.map((v, idx) => (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 text-slate-500 tabular-nums">
                        {formatNumberBn(idx + 1)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatTimeBn(v.consultationDate)}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{v.patientName}</p>
                        <p className="text-xs font-mono text-slate-500">
                          {v.patientCode} · {formatNumberBn(v.ageAtConsultation)} বছর
                        </p>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                        {v.patientMobile || '—'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700 max-w-xs">
                        {v.diagnosis || v.chiefComplaints || '—'}
                      </td>
                      <td className="py-3 pr-4 text-right font-semibold text-emerald-700 tabular-nums">
                        {formatBDT(v.consultationFee)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenPatient(v.patientId)}
                          className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          ইতিহাস দেখুন
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

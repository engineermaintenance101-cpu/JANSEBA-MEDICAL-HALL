import { AppointmentStatus, ExpenseCategory } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '৳ ০';
  const formatted = num.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `৳ ${toBengaliDigits(formatted)}`;
}

export function formatNumberBn(num: number | undefined | null): string {
  const n = Number(num || 0);
  if (!Number.isFinite(n)) return '০';
  return toBengaliDigits(n.toLocaleString('en-IN'));
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function formatDateBn(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const day = toBengaliDigits(date.getDate());
  const month = BN_MONTHS[date.getMonth()];
  const year = toBengaliDigits(date.getFullYear());
  return `${day} ${month}, ${year}`;
}

export function formatDateTimeBn(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'অপরাহ্ণ' : 'পূর্বাহ্ণ';
  const h12 = hours % 12 || 12;
  return `${formatDateBn(isoDate)}, ${toBengaliDigits(h12)}:${toBengaliDigits(minutes)} ${period}`;
}

export function todayInputValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function nowDateTimeInputValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function daysUntil(dateStr: string): number {
  if (!dateStr) return 9999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isValidBDMobile(mobile: string): boolean {
  const cleaned = mobile.replace(/[\s\-+]/g, '');
  return /^(8801[3-9]\d{8}|01[3-9]\d{8})$/.test(cleaned);
}

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  medicine_purchase: 'ওষুধ ক্রয়',
  rent: 'দোকান/চেম্বার ভাড়া',
  electricity: 'বিদ্যুৎ বিল',
  salary: 'কর্মচারীর বেতন',
  maintenance: 'রক্ষণাবেক্ষণ',
  other: 'অন্যান্য খরচ',
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  Scheduled: 'নির্ধারিত',
  Completed: 'সম্পন্ন',
  Cancelled: 'বাতিল',
  'No Show': 'অনুপস্থিত',
};

export function normalizeText(str: string): string {
  return (str || '').trim().toLowerCase();
}

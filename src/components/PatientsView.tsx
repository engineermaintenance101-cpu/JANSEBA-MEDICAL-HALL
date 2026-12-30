import React, { useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  Edit3,
  Trash2,
  History,
  Stethoscope,
  FileText,
  Printer,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Calendar,
} from 'lucide-react';
import { apiRequest, ApiError } from '../api';
import {
  Appointment,
  AuthUser,
  Consultation,
  Patient,
  Prescription,
  Sale,
} from '../types';
import {
  APPOINTMENT_STATUS_LABELS,
  formatBDT,
  formatDateBn,
  formatDateTimeBn,
  formatNumberBn,
  isValidBDMobile,
} from '../utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  EmptyState,
  Field,
  inputCls,
  LoadingRows,
  Modal,
  ScanGallery,
  SectionHeader,
} from './UI';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const emptyForm = {
  fullName: '',
  age: '',
  dateOfBirth: '',
  gender: 'পুরুষ' as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
  mobile: '',
  altMobile: '',
  address: '',
  bloodGroup: '',
  emergencyContact: '',
  hasAllergies: false,
  knownAllergies: '',
  previousConditions: '',
  notes: '',
};

export function PatientRegistrationView({
  notify,
  onSaved,
}: {
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
  onSaved: (patient: Patient) => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    message: string;
    patient: Patient;
  } | null>(null);

  const submitForm = async (allowDuplicate = false) => {
    if (!form.fullName.trim()) {
      notify('error', 'রোগীর পূর্ণ নাম লিখুন।');
      return;
    }
    if (form.mobile.trim() && !isValidBDMobile(form.mobile)) {
      notify('error', 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX) অথবা ফাঁকা রাখুন।');
      return;
    }
    if (form.altMobile && !isValidBDMobile(form.altMobile)) {
      notify('error', 'বিকল্প মোবাইল নম্বরটি সঠিক নয়।');
      return;
    }
    const ageNum = Number(form.age);
    if (form.age === '' || !Number.isFinite(ageNum) || ageNum < 0 || ageNum > 150) {
      notify('error', 'রোগীর সঠিক বয়স লিখুন।');
      return;
    }

    setSaving(true);
    try {
      const created = await apiRequest<Patient>('/api/patients', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          age: ageNum,
          allowDuplicate,
        }),
      });
      notify('success', `রোগী সফলভাবে নিবন্ধিত হয়েছেন (ID: ${created.patientCode})`);
      setForm(emptyForm);
      setDuplicateWarning(null);
      onSaved(created);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data.duplicateWarning) {
        setDuplicateWarning({
          message: err.message,
          patient: err.data.duplicatePatient as Patient,
        });
      } else {
        notify('error', (err as Error).message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        title="নতুন রোগী নিবন্ধন"
        subtitle="প্রতিটি রোগীর জন্য স্বয়ংক্রিয়ভাবে ইউনিক Patient ID তৈরি হবে"
      />

      {duplicateWarning && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">সম্ভাব্য ডুপ্লিকেট মোবাইল নম্বর পাওয়া গেছে</p>
              <p className="mt-0.5">{duplicateWarning.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDuplicateWarning(null)}
              className={btnSecondaryCls}
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={() => submitForm(true)}
              className={btnPrimaryCls}
            >
              নিশ্চিত করে সংরক্ষণ করুন
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitForm(false);
        }}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <Field label="রোগীর পূর্ণ নাম" required>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="যেমন: মোঃ আব্দুর রহমান"
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="বয়স (বছর)" required>
            <input
              type="number"
              min={0}
              max={150}
              required
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              placeholder="যেমন: ৩৫"
              className={`${inputCls} tabular-nums`}
            />
          </Field>

          <Field label="লিঙ্গ" required>
            <select
              value={form.gender}
              onChange={(e) =>
                setForm({ ...form, gender: e.target.value as 'পুরুষ' | 'মহিলা' | 'অন্যান্য' })
              }
              className={inputCls}
            >
              <option value="পুরুষ">পুরুষ</option>
              <option value="মহিলা">মহিলা</option>
              <option value="অন্যান্য">অন্যান্য</option>
            </select>
          </Field>
          <Field label="জন্ম তারিখ (ঐচ্ছিক)">
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="রক্তের গ্রুপ (ঐচ্ছিক)">
            <select
              value={form.bloodGroup}
              onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              className={inputCls}
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg || 'none'} value={bg}>
                  {bg || 'অজানা / নির্বাচন করুন'}
                </option>
              ))}
            </select>
          </Field>

          <Field label="মোবাইল নম্বর (ঐচ্ছিক)">
            <input
              type="tel"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              placeholder="017XXXXXXXX"
              className={`${inputCls} font-mono`}
            />
          </Field>
          <Field label="বিকল্প মোবাইল নম্বর (ঐচ্ছিক)">
            <input
              type="tel"
              value={form.altMobile}
              onChange={(e) => setForm({ ...form, altMobile: e.target.value })}
              placeholder="018XXXXXXXX"
              className={`${inputCls} font-mono`}
            />
          </Field>
          <Field label="জরুরি যোগাযোগ">
            <input
              type="text"
              value={form.emergencyContact}
              onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
              placeholder="নাম ও ফোন নম্বর"
              className={inputCls}
            />
          </Field>
        </div>

        <Field label="পূর্ণ ঠিকানা">
          <textarea
            rows={2}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা"
            className={inputCls}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <span className="block text-sm font-medium text-slate-700">
              জানা অ্যালার্জি (Known Allergies)
            </span>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setForm({ ...form, hasAllergies: false, knownAllergies: '' })}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[36px] ${
                  !form.hasAllergies
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                না (NO)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, hasAllergies: true })}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[36px] ${
                  form.hasAllergies
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                হ্যাঁ (YES)
              </button>
            </div>
            {form.hasAllergies && (
              <textarea
                rows={2}
                required
                value={form.knownAllergies}
                onChange={(e) => setForm({ ...form, knownAllergies: e.target.value })}
                placeholder="কোন ওষুধ বা খাবারে অ্যালার্জি আছে তা বিস্তারিত লিখুন"
                className={inputCls}
              />
            )}
          </div>
          <Field label="পূর্ববর্তী রোগের বিবরণ (Previous Conditions)">
            <textarea
              rows={2}
              value={form.previousConditions}
              onChange={(e) => setForm({ ...form, previousConditions: e.target.value })}
              placeholder="ডায়াবেটিস, উচ্চ রক্তচাপ, হাঁপানি ইত্যাদি"
              className={inputCls}
            />
          </Field>
        </div>

        <Field label="অতিরিক্ত নোট">
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="প্রয়োজনীয় অতিরিক্ত তথ্য"
            className={inputCls}
          />
        </Field>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setForm(emptyForm);
              setDuplicateWarning(null);
            }}
            className={btnSecondaryCls}
          >
            ফর্ম পরিষ্কার করুন
          </button>
          <button type="submit" disabled={saving} className={btnPrimaryCls}>
            <UserPlus className="w-4 h-4" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'রোগী নিবন্ধন করুন'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function PatientListView({
  user,
  notify,
  onOpenHistory,
  onNewPatient,
  onStartConsultation,
}: {
  user: AuthUser;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
  onOpenHistory: (patientId: string) => void;
  onNewPatient: () => void;
  onStartConsultation: (patient: Patient) => void;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Patient[]; total: number; totalPages: number }>({
    items: [],
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);

  const loadPatients = async (q = query, p = page) => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        items: Patient[];
        total: number;
        totalPages: number;
      }>(`/api/patients?q=${encodeURIComponent(q)}&page=${p}&limit=15`);
      setData(res);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPatients(query, page);
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, page]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiRequest(`/api/patients/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(editing),
      });
      notify('success', 'রোগীর তথ্য হালনাগাদ করা হয়েছে।');
      setEditing(null);
      loadPatients();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/patients/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', 'রোগীর রেকর্ড মুছে ফেলা হয়েছে।');
      setDeleteTarget(null);
      loadPatients();
    } catch (err) {
      notify('error', (err as Error).message);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="রোগীর তালিকা"
        subtitle={`মোট নিবন্ধিত রোগী: ${formatNumberBn(data.total)} জন`}
        actions={
          <button type="button" onClick={onNewPatient} className={btnPrimaryCls}>
            <UserPlus className="w-4 h-4" />
            <span>নতুন রোগী নিবন্ধন</span>
          </button>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="নাম, মোবাইল নম্বর বা Patient ID দিয়ে খুঁজুন..."
          className={`${inputCls} pl-10`}
        />
      </div>

      {loading ? (
        <LoadingRows cols={6} rows={5} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="কোনো রোগী পাওয়া যায়নি"
          description={
            query
              ? 'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো রোগী পাওয়া যায়নি। অন্য নাম বা মোবাইল নম্বর দিয়ে চেষ্টা করুন।'
              : 'এখনও কোনো রোগী নিবন্ধন করা হয়নি। প্রথম রোগী নিবন্ধন করতে নিচের বাটনে ক্লিক করুন।'
          }
          actionLabel={!query ? 'নতুন রোগী নিবন্ধন' : undefined}
          onAction={!query ? onNewPatient : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">রোগীর নাম</th>
                  <th className="py-3 px-4">মোবাইল</th>
                  <th className="py-3 px-4">বয়স / লিঙ্গ</th>
                  <th className="py-3 px-4">সর্বশেষ ভিজিট</th>
                  <th className="py-3 px-4 text-right">মোট ভিজিট</th>
                  <th className="py-3 px-4 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {p.patientCode}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenHistory(p.id)}
                        className="font-semibold text-emerald-800 hover:underline text-left cursor-pointer"
                      >
                        {p.fullName}
                      </button>
                      {p.bloodGroup && (
                        <span className="ml-2 text-xs text-slate-500">· {p.bloodGroup}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {p.mobile || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatNumberBn(p.age)} বছর · {p.gender}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {p.lastVisitDate ? formatDateBn(p.lastVisitDate) : 'ভিজিট হয়নি'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-800">
                      {formatNumberBn(p.visitCount || 0)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenHistory(p.id)}
                          title="সম্পূর্ণ চিকিৎসা ইতিহাস"
                          className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartConsultation(p)}
                          title="নতুন পরামর্শ"
                          className="p-2 text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                        >
                          <Stethoscope className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...p,
                              hasAllergies:
                                p.hasAllergies ?? Boolean(p.knownAllergies && p.knownAllergies.trim()),
                            })
                          }
                          title="তথ্য সম্পাদনা"
                          className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {user.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="মুছে ফেলুন"
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
              <span className="text-xs text-slate-600">
                পৃষ্ঠা {formatNumberBn(page)} / {formatNumberBn(data.totalPages)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((x) => Math.max(1, x - 1))}
                  className="p-2 rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((x) => Math.min(data.totalPages, x + 1))}
                  className="p-2 rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        title="রোগীর তথ্য সম্পাদনা"
        onClose={() => setEditing(null)}
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="পূর্ণ নাম" required>
                <input
                  type="text"
                  required
                  value={editing.fullName}
                  onChange={(e) => setEditing({ ...editing, fullName: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="মোবাইল নম্বর (ঐচ্ছিক)">
                <input
                  type="tel"
                  value={editing.mobile}
                  onChange={(e) => setEditing({ ...editing, mobile: e.target.value })}
                  placeholder="017XXXXXXXX"
                  className={`${inputCls} font-mono`}
                />
              </Field>
              <Field label="বয়স" required>
                <input
                  type="number"
                  required
                  value={editing.age}
                  onChange={(e) => setEditing({ ...editing, age: Number(e.target.value) })}
                  className={inputCls}
                />
              </Field>
              <Field label="লিঙ্গ">
                <select
                  value={editing.gender}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      gender: e.target.value as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
                    })
                  }
                  className={inputCls}
                >
                  <option value="পুরুষ">পুরুষ</option>
                  <option value="মহিলা">মহিলা</option>
                  <option value="অন্যান্য">অন্যান্য</option>
                </select>
              </Field>
              <Field label="রক্তের গ্রুপ">
                <select
                  value={editing.bloodGroup}
                  onChange={(e) => setEditing({ ...editing, bloodGroup: e.target.value })}
                  className={inputCls}
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg || 'none'} value={bg}>
                      {bg || 'অজানা'}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="বিকল্প মোবাইল">
                <input
                  type="tel"
                  value={editing.altMobile}
                  onChange={(e) => setEditing({ ...editing, altMobile: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </Field>
            </div>
            <Field label="ঠিকানা">
              <input
                type="text"
                value={editing.address}
                onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                className={inputCls}
              />
            </Field>
            <div className="space-y-2.5">
              <span className="block text-sm font-medium text-slate-700">
                জানা অ্যালার্জি (Known Allergies)
              </span>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    setEditing({ ...editing, hasAllergies: false, knownAllergies: '' })
                  }
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[36px] ${
                    !editing.hasAllergies
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  না (NO)
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...editing, hasAllergies: true })}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer min-h-[36px] ${
                    editing.hasAllergies
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  হ্যাঁ (YES)
                </button>
              </div>
              {editing.hasAllergies && (
                <textarea
                  rows={2}
                  value={editing.knownAllergies}
                  onChange={(e) => setEditing({ ...editing, knownAllergies: e.target.value })}
                  placeholder="অ্যালার্জির বিবরণ লিখুন"
                  className={inputCls}
                />
              )}
            </div>
            <Field label="পূর্ববর্তী রোগ">
              <textarea
                rows={2}
                value={editing.previousConditions}
                onChange={(e) => setEditing({ ...editing, previousConditions: e.target.value })}
                className={inputCls}
              />
            </Field>
            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>
                বাতিল
              </button>
              <button type="submit" className={btnPrimaryCls}>
                হালনাগাদ সংরক্ষণ
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="রোগীর রেকর্ড মুছে ফেলবেন?"
        message={`আপনি কি নিশ্চিত যে "${deleteTarget?.fullName}" (${deleteTarget?.patientCode}) এর তথ্য মুছে ফেলতে চান? চিকিৎসা ইতিহাস থাকা রোগী মুছে ফেলা যায় না।`}
        confirmLabel="হ্যাঁ, মুছে ফেলুন"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function PatientHistoryView({
  selectedPatientId,
  onSelectPatient,
  onNewConsultation,
  onNewPrescription,
  onViewPrescription,
  notify,
}: {
  selectedPatientId: string | null;
  onSelectPatient: (id: string) => void;
  onNewConsultation: (patient: Patient) => void;
  onNewPrescription: (patient: Patient) => void;
  onViewPrescription: (rx: Prescription) => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{
    patient: Patient;
    consultations: Consultation[];
    prescriptions: Prescription[];
    appointments: Appointment[];
    sales: Sale[];
  } | null>(null);

  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ patients: Patient[] }>(
          `/api/search?q=${encodeURIComponent(q)}`
        );
        setSearchResults(res.patients);
      } catch {
        setSearchResults([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadHistory = async (pid: string, f = fromDate, t = toDate) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (f) qs.set('fromDate', f);
      if (t) qs.set('toDate', t);
      const res = await apiRequest<{
        patient: Patient;
        consultations: Consultation[];
        prescriptions: Prescription[];
        appointments: Appointment[];
        sales: Sale[];
      }>(`/api/patients/${pid}/history?${qs.toString()}`);
      setHistory(res);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPatientId) {
      loadHistory(selectedPatientId, fromDate, toDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPatientId, fromDate, toDate]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="রোগীর চিকিৎসা ইতিহাস"
        subtitle="নাম, মোবাইল নম্বর বা Patient ID দিয়ে যেকোনো রোগীর সম্পূর্ণ পূর্ববর্তী রেকর্ড দেখুন"
      />

      {/* Quick Patient Finder */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="রোগীর নাম, মোবাইল নম্বর বা Patient ID লিখুন..."
            className={`${inputCls} pl-10`}
          />
        </div>
        {searchResults.length > 0 && (
          <div className="mt-2 divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-64 overflow-y-auto">
            {searchResults.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectPatient(p.id);
                  setSearchTerm('');
                  setSearchResults([]);
                }}
                className="w-full text-left px-4 py-3 hover:bg-emerald-50/60 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{p.fullName}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    {p.patientCode}{p.mobile ? ` · ${p.mobile}` : ''} · {formatNumberBn(p.age)} বছর
                  </p>
                </div>
                <span className="text-xs font-medium text-emerald-700 shrink-0">
                  ভিজিট: {formatNumberBn(p.visitCount || 0)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {!selectedPatientId ? (
        <EmptyState
          title="একজন রোগী নির্বাচন করুন"
          description="উপরের সার্চ বক্সে রোগীর নাম, মোবাইল নম্বর অথবা Patient ID লিখে খুঁজুন এবং ক্লিক করে সম্পূর্ণ চিকিৎসা ইতিহাস দেখুন।"
        />
      ) : loading ? (
        <LoadingRows cols={4} rows={5} />
      ) : history ? (
        <div className="space-y-6">
          {/* Section A: Personal Profile Header */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <p className="text-xs font-mono text-emerald-700 font-medium">
                  Patient ID: {history.patient.patientCode}
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">{history.patient.fullName}</h3>
                <p className="text-sm text-slate-600 mt-1">
                  {formatNumberBn(history.patient.age)} বছর · {history.patient.gender}
                  {history.patient.mobile ? (
                    <>
                      {' · মোবাইল: '}
                      <span className="font-mono">{history.patient.mobile}</span>
                    </>
                  ) : null}
                  {history.patient.bloodGroup ? ` · রক্তের গ্রুপ: ${history.patient.bloodGroup}` : ''}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  নিবন্ধন: {formatDateBn(history.patient.registeredAt)} · মোট ভিজিট:{' '}
                  {formatNumberBn(history.patient.visitCount || 0)} বার
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => onNewConsultation(history.patient)}
                  className={btnPrimaryCls}
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>নতুন পরামর্শ যোগ করুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNewPrescription(history.patient)}
                  className={btnSecondaryCls}
                >
                  <FileText className="w-4 h-4" />
                  <span>নতুন প্রেসক্রিপশন</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-5 text-sm">
              <div>
                <p className="text-xs text-slate-500">ঠিকানা</p>
                <p className="text-slate-800 mt-0.5">{history.patient.address || 'উল্লেখ নেই'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">জরুরি যোগাযোগ</p>
                <p className="text-slate-800 mt-0.5">{history.patient.emergencyContact || 'উল্লেখ নেই'}</p>
              </div>
              <div>
                <p className="text-xs text-red-700 font-medium">জানা অ্যালার্জি</p>
                <p className={`mt-0.5 ${history.patient.hasAllergies || history.patient.knownAllergies ? 'text-red-800 font-semibold' : 'text-slate-700'}`}>
                  {history.patient.hasAllergies || history.patient.knownAllergies
                    ? `হ্যাঁ (YES) — ${history.patient.knownAllergies || 'উল্লেখ আছে'}`
                    : 'না (NO)'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">পূর্ববর্তী রোগ</p>
                <p className="text-slate-800 mt-0.5">{history.patient.previousConditions || 'উল্লেখ নেই'}</p>
              </div>
            </div>
            {history.patient.notes && (
              <p className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
                <strong>অতিরিক্ত নোট:</strong> {history.patient.notes}
              </p>
            )}
          </div>

          {/* Date Filter for History */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 bg-white border border-slate-200 rounded-xl p-4 no-print">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:pb-2.5">
              <Calendar className="w-4 h-4 text-emerald-700" />
              <span>তারিখ অনুযায়ী ফিল্টার:</span>
            </div>
            <Field label="শুরু">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="শেষ">
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className={inputCls}
              />
            </Field>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className={btnSecondaryCls}
              >
                ফিল্টার মুছুন
              </button>
            )}
          </div>

          {/* Sections B–J: Chronological Visit Timeline (newest first) */}
          <div className="space-y-4">
            <h4 className="text-lg font-bold text-slate-900">
              পূর্ববর্তী ভিজিট ও পরামর্শ টাইমলাইন ({formatNumberBn(history.consultations.length)})
            </h4>

            {history.consultations.length === 0 ? (
              <EmptyState
                title="কোনো পরামর্শ রেকর্ড নেই"
                description="এই রোগীর জন্য এখনও কোনো ভিজিট বা পরামর্শ সংরক্ষণ করা হয়নি।"
                actionLabel="প্রথম পরামর্শ যোগ করুন"
                onAction={() => onNewConsultation(history.patient)}
              />
            ) : (
              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2 before:top-3 before:bottom-3 before:w-px before:bg-slate-200">
                {history.consultations.map((c, idx) => (
                  <div
                    key={c.id}
                    className="relative bg-white border border-slate-200 rounded-xl p-5"
                  >
                    <span className="absolute -left-[22px] top-6 w-3 h-3 rounded-full bg-emerald-700 border-2 border-white" />
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {idx === 0 ? 'সর্বশেষ ভিজিট · ' : ''}
                          {formatDateTimeBn(c.consultationDate)}
                        </p>
                        <p className="text-xs text-slate-500">
                          বয়স: {formatNumberBn(c.ageAtConsultation)} বছর · চিকিৎসক: {c.clinicianName}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                        ফি: {formatBDT(c.consultationFee)}
                      </span>
                    </div>

                    {/* Recorded Vitals */}
                    {(c.bloodPressure || c.temperature || c.pulseRate || c.oxygenSaturation || c.weight) && (
                      <div className="flex flex-wrap gap-x-6 gap-y-2 py-3 border-b border-slate-100 text-xs text-slate-700 tabular-nums">
                        {c.temperature && <span><strong>Temp:</strong> {c.temperature}</span>}
                        {c.bloodPressure && <span><strong>BP:</strong> {c.bloodPressure}</span>}
                        {c.pulseRate && <span><strong>Pulse:</strong> {c.pulseRate}</span>}
                        {c.oxygenSaturation && <span><strong>SpO2:</strong> {c.oxygenSaturation}</span>}
                        {c.weight && <span><strong>Weight:</strong> {c.weight}</span>}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 text-sm">
                      <div>
                        <p className="text-xs font-medium text-slate-500">মূল অভিযোগ ও উপসর্গ</p>
                        <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">
                          {c.chiefComplaints || '—'}
                          {c.symptoms ? `\n${c.symptoms}` : ''}
                          {c.symptomDuration ? ` (সময়কাল: ${c.symptomDuration})` : ''}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">নথিভুক্ত রোগ নির্ণয় (Diagnosis)</p>
                        <p className="text-slate-900 font-medium mt-0.5 whitespace-pre-wrap">
                          {c.diagnosis || 'উল্লেখ নেই'}
                        </p>
                      </div>
                      {(c.clinicalObservations || (c.clinicalObservationImages && c.clinicalObservationImages.length > 0)) && (
                        <div>
                          <p className="text-xs font-medium text-slate-500">ক্লিনিক্যাল পর্যবেক্ষণ</p>
                          {c.clinicalObservations && (
                            <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">{c.clinicalObservations}</p>
                          )}
                          <ScanGallery
                            title="ক্লিনিক্যাল পর্যবেক্ষণ স্ক্যান পেপার"
                            images={c.clinicalObservationImages}
                          />
                        </div>
                      )}
                      {c.treatmentPlan && (
                        <div>
                          <p className="text-xs font-medium text-slate-500">চিকিৎসা পরিকল্পনা</p>
                          <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">{c.treatmentPlan}</p>
                        </div>
                      )}
                      {c.prescribedMedicinesText && (
                        <div>
                          <p className="text-xs font-medium text-slate-500">উল্লিখিত ওষুধসমূহ</p>
                          <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">{c.prescribedMedicinesText}</p>
                        </div>
                      )}
                      {(c.testRecommendations || (c.testReportImages && c.testReportImages.length > 0)) && (
                        <div>
                          <p className="text-xs font-medium text-slate-500">প্রস্তাবিত পরীক্ষা-নিরীক্ষা</p>
                          {c.testRecommendations && (
                            <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">{c.testRecommendations}</p>
                          )}
                          <ScanGallery
                            title="পরীক্ষা-নিরীক্ষা স্ক্যান পেপার"
                            images={c.testReportImages}
                          />
                        </div>
                      )}
                    </div>

                    {c.handwrittenPrescriptionImages && c.handwrittenPrescriptionImages.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <ScanGallery
                          title="হাতে লেখা প্রেসক্রিপশনের ছবি"
                          images={c.handwrittenPrescriptionImages}
                        />
                      </div>
                    )}

                    {(c.followUpDate || c.notes) && (
                      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
                        {c.followUpDate && (
                          <span className="text-sky-800 font-medium">
                            ফলো-আপ তারিখ: {formatDateBn(c.followUpDate)}
                          </span>
                        )}
                        {c.notes && <span>নোট: {c.notes}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Prescriptions */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h4 className="text-base font-bold text-slate-900 mb-4">
              সংরক্ষিত প্রেসক্রিপশন ({formatNumberBn(history.prescriptions.length)})
            </h4>
            {history.prescriptions.length === 0 ? (
              <p className="text-sm text-slate-500">এখনও কোনো প্রেসক্রিপশন তৈরি করা হয়নি।</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {history.prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        <span className="font-mono text-xs text-emerald-700 mr-2">
                          {rx.prescriptionNo}
                        </span>
                        {formatDateBn(rx.date)} · {rx.diagnosis || 'ডায়াগনোসিস উল্লেখ নেই'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatNumberBn(rx.medicines.length)} টি ওষুধ ·{' '}
                        {rx.status === 'finalized' ? 'চূড়ান্ত' : 'খসড়া'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewPrescription(rx)}
                      className={`${btnSecondaryCls} !py-1.5 !min-h-[36px] text-xs`}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>দেখুন / প্রিন্ট PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Appointments & Pharmacy Purchases */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h4 className="text-sm font-bold text-slate-900 mb-3">
                অ্যাপয়েন্টমেন্ট ও ফলো-আপ ({formatNumberBn(history.appointments.length)})
              </h4>
              {history.appointments.length === 0 ? (
                <p className="text-sm text-slate-500">কোনো অ্যাপয়েন্টমেন্ট নেই।</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {history.appointments.map((a) => (
                    <li key={a.id} className="py-2.5 flex justify-between">
                      <span>{formatDateBn(a.date)} · {a.time}</span>
                      <span className="text-xs text-slate-600">{APPOINTMENT_STATUS_LABELS[a.status]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h4 className="text-sm font-bold text-slate-900 mb-3">
                ফার্মেসি ক্রয় ইতিহাস ({formatNumberBn(history.sales.length)})
              </h4>
              {history.sales.length === 0 ? (
                <p className="text-sm text-slate-500">এই রোগীর নামে কোনো বিক্রয় রেকর্ড নেই।</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {history.sales.map((s) => (
                    <li key={s.id} className="py-2.5 flex justify-between">
                      <span className="font-mono text-xs">{s.invoiceNo} · {formatDateBn(s.date)}</span>
                      <span className="font-semibold tabular-nums">{formatBDT(s.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

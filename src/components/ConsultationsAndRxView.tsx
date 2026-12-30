import React, { useEffect, useState } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Printer,
  Edit3,
  CheckCircle2,
  Stethoscope,
  CalendarClock,
  FileText,
  ArrowLeft,
} from 'lucide-react';
import { apiRequest } from '../api';
import {
  Appointment,
  AppointmentStatus,
  AuthUser,
  ChamberSettings,
  Patient,
  Prescription,
  PrescriptionMedicine,
} from '../types';
import {
  APPOINTMENT_STATUS_LABELS,
  formatBDT,
  formatDateBn,
  formatNumberBn,
  nowDateTimeInputValue,
  todayInputValue,
  toBengaliDigits,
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
  PaperScanUploader,
  ScanGallery,
  SectionHeader,
} from './UI';

const DEFAULT_LOGO = '/src/assets/images/janseba_medical_logo_1798462142387.jpg';

function PatientPicker({
  selected,
  onSelect,
}: {
  selected: Patient | null;
  onSelect: (p: Patient | null) => void;
}) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Patient[]>([]);

  useEffect(() => {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ patients: Patient[] }>(
          `/api/search?q=${encodeURIComponent(trimmed)}`
        );
        setResults(res.patients);
      } catch {
        setResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [q]);

  if (selected) {
    return (
      <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-emerald-950">
            {selected.fullName}{' '}
            <span className="font-mono text-xs font-normal text-emerald-800 ml-1">
              ({selected.patientCode})
            </span>
          </p>
          <p className="text-xs text-emerald-800">
            বয়স: {formatNumberBn(selected.age)} বছর · {selected.gender}
            {selected.mobile ? (
              <>
                {' · মোবাইল: '}
                <span className="font-mono">{selected.mobile}</span>
              </>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer shrink-0"
        >
          পরিবর্তন করুন
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="রোগীর নাম, মোবাইল নম্বর বা Patient ID দিয়ে খুঁজুন..."
        className={`${inputCls} pl-10`}
      />
      {results.length > 0 && (
        <div className="mt-1.5 border border-slate-200 rounded-lg bg-white divide-y divide-slate-100 max-h-56 overflow-y-auto shadow-sm">
          {results.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onSelect(p);
                setQ('');
                setResults([]);
              }}
              className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 flex items-center justify-between cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{p.fullName}</p>
                <p className="text-xs text-slate-500 font-mono">
                  {p.patientCode}{p.mobile ? ` · ${p.mobile}` : ''}
                </p>
              </div>
              <span className="text-xs text-emerald-700 font-medium">নির্বাচন</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function NewConsultationView({
  initialPatient,
  notify,
  onSaved,
}: {
  initialPatient: Patient | null;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
  onSaved: (patientId: string) => void;
}) {
  const [patient, setPatient] = useState<Patient | null>(initialPatient);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    consultationDate: nowDateTimeInputValue(),
    ageAtConsultation: initialPatient ? String(initialPatient.age) : '',
    chiefComplaints: '',
    symptoms: '',
    symptomDuration: '',
    temperature: '',
    bloodPressure: '',
    pulseRate: '',
    oxygenSaturation: '',
    weight: '',
    clinicalObservations: '',
    clinicalObservationImages: [] as string[],
    diagnosis: '',
    treatmentPlan: '',
    prescribedMedicinesText: '',
    testRecommendations: '',
    testReportImages: [] as string[],
    handwrittenPrescriptionImages: [] as string[],
    followUpDate: '',
    consultationFee: '',
    paymentMethod: 'নগদ (Cash)',
    notes: '',
  });

  useEffect(() => {
    if (initialPatient) {
      setPatient(initialPatient);
      setForm((prev) => ({ ...prev, ageAtConsultation: String(initialPatient.age) }));
    }
  }, [initialPatient]);

  const handleSelectPatient = (p: Patient | null) => {
    setPatient(p);
    if (p) setForm((prev) => ({ ...prev, ageAtConsultation: String(p.age) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient) {
      notify('error', 'অনুগ্রহ করে প্রথমে একজন নিবন্ধিত রোগী নির্বাচন করুন।');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/consultations', {
        method: 'POST',
        body: JSON.stringify({
          patientId: patient.id,
          ...form,
          ageAtConsultation: Number(form.ageAtConsultation || patient.age),
          consultationFee: Number(form.consultationFee || 0),
        }),
      });
      notify('success', `${patient.fullName}-এর নতুন পরামর্শ রেকর্ড সংরক্ষিত হয়েছে।`);
      onSaved(patient.id);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        title="নতুন পরামর্শ এন্ট্রি"
        subtitle="প্রতিটি ভিজিট আলাদা রেকর্ড হিসেবে সংরক্ষিত থাকে — পূর্ববর্তী কোনো ইতিহাস কখনো মুছে ফেলা বা প্রতিস্থাপন হয় না"
      />

      <div className="bg-sky-50 border border-sky-200 rounded-lg px-4 py-3 text-xs text-sky-900">
        <strong>গুরুত্বপূর্ণ নির্দেশনা:</strong> সকল ক্লিনিক্যাল সিদ্ধান্ত, রোগ নির্ণয় এবং ওষুধের নির্দেশনা অবশ্যই অনুমোদিত ও যোগ্যতাসম্পন্ন স্বাস্থ্যকর্মী কর্তৃক লিখতে হবে।
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6">
        <Field label="নিবন্ধিত রোগী নির্বাচন করুন" required>
          <PatientPicker selected={patient} onSelect={handleSelectPatient} />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="পরামর্শের তারিখ ও সময়" required>
            <input
              type="datetime-local"
              required
              value={form.consultationDate}
              onChange={(e) => setForm({ ...form, consultationDate: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="পরামর্শকালীন বয়স">
            <input
              type="number"
              min={0}
              max={150}
              value={form.ageAtConsultation}
              onChange={(e) => setForm({ ...form, ageAtConsultation: e.target.value })}
              className={`${inputCls} tabular-nums`}
            />
          </Field>
          <Field label="উপসর্গের সময়কাল">
            <input
              type="text"
              value={form.symptomDuration}
              onChange={(e) => setForm({ ...form, symptomDuration: e.target.value })}
              placeholder="যেমন: ৩ দিন / ২ সপ্তাহ"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="মূল অভিযোগ (Chief Complaints)">
            <textarea
              rows={2}
              value={form.chiefComplaints}
              onChange={(e) => setForm({ ...form, chiefComplaints: e.target.value })}
              placeholder="রোগীর প্রধান সমস্যা লিখুন"
              className={inputCls}
            />
          </Field>
          <Field label="উপসর্গসমূহ (Symptoms)">
            <textarea
              rows={2}
              value={form.symptoms}
              onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
              placeholder="জ্বর, কাশি, মাথাব্যথা ইত্যাদি"
              className={inputCls}
            />
          </Field>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-800 mb-3">ক্লিনিক্যাল ভাইটালস (Vital Signs)</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Field label="তাপমাত্রা (Temp)">
              <input
                type="text"
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                placeholder="98.6 °F"
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="রক্তচাপ (BP)">
              <input
                type="text"
                value={form.bloodPressure}
                onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })}
                placeholder="120/80"
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="পালস রেট (Pulse)">
              <input
                type="text"
                value={form.pulseRate}
                onChange={(e) => setForm({ ...form, pulseRate: e.target.value })}
                placeholder="72 bpm"
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="SpO2">
              <input
                type="text"
                value={form.oxygenSaturation}
                onChange={(e) => setForm({ ...form, oxygenSaturation: e.target.value })}
                placeholder="98%"
                className={`${inputCls} font-mono`}
              />
            </Field>
            <Field label="ওজন (Weight)">
              <input
                type="text"
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: e.target.value })}
                placeholder="65 kg"
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <Field label="অন্যান্য ক্লিনিক্যাল পর্যবেক্ষণ">
              <textarea
                rows={2}
                value={form.clinicalObservations}
                onChange={(e) => setForm({ ...form, clinicalObservations: e.target.value })}
                className={inputCls}
              />
            </Field>
            <PaperScanUploader
              label="পর্যবেক্ষণ পেপার স্ক্যান / ছবি সংরক্ষণ"
              hint="মোবাইল ক্যামেরা দিয়ে স্ক্যান বা গ্যালারি থেকে ছবি আপলোড করুন (সর্বোচ্চ ৬টি)"
              images={form.clinicalObservationImages}
              onChange={(imgs) => setForm({ ...form, clinicalObservationImages: imgs })}
              onError={(msg) => notify('error', msg)}
            />
          </div>
          <Field label="চিকিৎসকের রোগ নির্ণয় (Diagnosis)">
            <textarea
              rows={2}
              value={form.diagnosis}
              onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
              placeholder="অনুমোদিত স্বাস্থ্যকর্মী কর্তৃক নির্ণীত রোগ"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="চিকিৎসা পরিকল্পনা (Treatment Plan)">
            <textarea
              rows={3}
              value={form.treatmentPlan}
              onChange={(e) => setForm({ ...form, treatmentPlan: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="ওষুধের বিবরণ (প্রয়োজনে)">
            <textarea
              rows={3}
              value={form.prescribedMedicinesText}
              onChange={(e) => setForm({ ...form, prescribedMedicinesText: e.target.value })}
              placeholder="চিকিৎসকের নির্দেশিত ওষুধের তালিকা"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="space-y-3">
          <Field label="প্রস্তাবিত পরীক্ষা-নিরীক্ষা (Medical Tests)">
            <textarea
              rows={2}
              value={form.testRecommendations}
              onChange={(e) => setForm({ ...form, testRecommendations: e.target.value })}
              placeholder="যেমন: CBC, RBS, Chest X-Ray"
              className={inputCls}
            />
          </Field>
          <PaperScanUploader
            label="পরীক্ষা-নিরীক্ষা পেপার স্ক্যান / ছবি সংরক্ষণ"
            hint="টেস্টের স্লিপ বা রিপোর্টের ছবি স্ক্যান/আপলোড করুন (সর্বোচ্চ ৬টি)"
            images={form.testReportImages}
            onChange={(imgs) => setForm({ ...form, testReportImages: imgs })}
            onError={(msg) => notify('error', msg)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="ফলো-আপ তারিখ">
            <input
              type="date"
              value={form.followUpDate}
              onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="পরামর্শ ফি (৳)">
            <input
              type="number"
              min={0}
              value={form.consultationFee}
              onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
              placeholder="0"
              className={`${inputCls} tabular-nums`}
            />
          </Field>
          <Field label="পেমেন্ট মাধ্যম">
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              className={inputCls}
            >
              <option value="নগদ (Cash)">নগদ (Cash)</option>
              <option value="বিকাশ (bKash)">বিকাশ (bKash)</option>
              <option value="নগদ অ্যাপ (Nagad)">নগদ অ্যাপ (Nagad)</option>
              <option value="কার্ড (Card)">কার্ড (Card)</option>
            </select>
          </Field>
        </div>

        <Field label="অতিরিক্ত নোট">
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className={inputCls}
          />
        </Field>

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
          <PaperScanUploader
            label="হাতে লেখা প্রেসক্রিপশনের ছবি আপলোড / স্ক্যান করুন"
            hint="কাগজে হাতে লেখা প্রেসক্রিপশনের পরিষ্কার ছবি ক্যামেরায় তুলে বা আপলোড করে এই পরামর্শের সাথে সংরক্ষণ করুন"
            images={form.handwrittenPrescriptionImages}
            onChange={(imgs) => setForm({ ...form, handwrittenPrescriptionImages: imgs })}
            onError={(msg) => notify('error', msg)}
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <button type="submit" disabled={saving || !patient} className={btnPrimaryCls}>
            <Stethoscope className="w-4 h-4" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'পরামর্শ রেকর্ড সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

const emptyMedRow = (): PrescriptionMedicine => ({
  name: '',
  strength: '',
  dosage: '',
  route: 'মুখে (Oral)',
  frequency: '',
  duration: '',
  instructions: '',
});

export function PrescriptionPrintDocument({
  rx,
  settings,
  onClose,
}: {
  rx: Prescription;
  settings: ChamberSettings;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <button type="button" onClick={onClose} className={btnSecondaryCls}>
          <ArrowLeft className="w-4 h-4" />
          <span>তালিকায় ফিরে যান</span>
        </button>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট / A4 PDF ডাউনলোড</span>
          </button>
        </div>
      </div>

      <div
        id="print-area"
        className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 max-w-[210mm] mx-auto shadow-sm text-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-6 pb-5 border-b-2 border-emerald-800">
          <div className="flex items-start gap-4">
            <img
              src={settings.logoDataUrl || DEFAULT_LOGO}
              alt={settings.nameBn}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-lg object-cover border border-slate-200 p-0.5 shrink-0"
            />
            <div>
              <h1 className="text-2xl font-bold text-emerald-900 leading-tight">
                {settings.nameBn}
              </h1>
              <p className="text-xs font-medium text-slate-600">{settings.nameEn}</p>
              {settings.address && <p className="text-xs text-slate-700 mt-1">{settings.address}</p>}
              <p className="text-xs text-slate-700">
                {settings.mobile && `মোবাইল: ${settings.mobile}`}
                {settings.altContact && ` · ${settings.altContact}`}
              </p>
              {settings.openingHours && (
                <p className="text-xs text-slate-500">সময়সূচি: {settings.openingHours}</p>
              )}
            </div>
          </div>

          <div className="text-right text-xs shrink-0">
            <p className="text-base font-bold text-slate-900">{rx.prescriberName}</p>
            <p className="text-slate-700">{rx.prescriberQualification}</p>
            {rx.prescriberRegNo && <p className="text-slate-600 font-mono">Reg: {rx.prescriberRegNo}</p>}
            <p className="mt-2 font-mono text-emerald-800 font-semibold">{rx.prescriptionNo}</p>
          </div>
        </div>

        {/* Patient Info Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-b border-slate-300 text-xs">
          <div>
            <span className="text-slate-500">রোগীর নাম: </span>
            <strong className="text-slate-900">{rx.patientName}</strong>
          </div>
          <div>
            <span className="text-slate-500">ID: </span>
            <strong className="font-mono">{rx.patientCode}</strong>
          </div>
          <div>
            <span className="text-slate-500">বয়স / লিঙ্গ: </span>
            <strong>{formatNumberBn(rx.patientAge)} বছর · {rx.patientGender}</strong>
          </div>
          <div className="sm:text-right">
            <span className="text-slate-500">তারিখ: </span>
            <strong>{formatDateBn(rx.date)}</strong>
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-6 min-h-[140mm]">
          <div className="md:col-span-4 md:border-r md:border-slate-200 md:pr-5 space-y-5 text-sm">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-1">রোগ নির্ণয় (Diagnosis)</p>
              <p className="text-slate-900 whitespace-pre-wrap">{rx.diagnosis || '—'}</p>
            </div>
            {(rx.testRecommendations || (rx.testReportImages && rx.testReportImages.length > 0)) && (
              <div>
                <p className="text-xs font-bold text-slate-700 mb-1">প্রস্তাবিত পরীক্ষা-নিরীক্ষা</p>
                {rx.testRecommendations && (
                  <p className="text-slate-800 whitespace-pre-wrap">{rx.testRecommendations}</p>
                )}
                <ScanGallery
                  title="পরীক্ষা-নিরীক্ষা স্ক্যান পেপার"
                  images={rx.testReportImages}
                />
              </div>
            )}
            {rx.notes && (
              <div>
                <p className="text-xs font-bold text-slate-700 mb-1">পরামর্শ ও নির্দেশনা</p>
                <p className="text-slate-800 whitespace-pre-wrap">{rx.notes}</p>
              </div>
            )}
          </div>

          <div className="md:col-span-8">
            <p className="text-2xl font-serif font-bold text-emerald-900 mb-4">Rx</p>
            <ol className="space-y-4">
              {rx.medicines.map((m, idx) => (
                <li key={idx} className="pb-3 border-b border-dashed border-slate-200 last:border-0">
                  <p className="text-sm font-bold text-slate-900">
                    {formatNumberBn(idx + 1)}. {m.name}{' '}
                    {m.strength && <span className="font-normal text-slate-700">{m.strength}</span>}
                  </p>
                  <p className="text-xs text-slate-700 mt-1">
                    {[
                      m.dosage && `মাত্রা: ${m.dosage}`,
                      m.frequency && `সময়: ${m.frequency}`,
                      m.duration && `মেয়াদ: ${m.duration}`,
                      m.route && `(${m.route})`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {m.instructions && (
                    <p className="text-xs text-slate-600 mt-0.5 italic">{m.instructions}</p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-xs">
          <div>
            {rx.followUpDate && (
              <p className="font-semibold text-emerald-900">
                পরবর্তী সাক্ষাতের তারিখ (Follow-up): {formatDateBn(rx.followUpDate)}
              </p>
            )}
            <p className="text-slate-500 mt-1">
              অবস্থা: {rx.status === 'finalized' ? 'চূড়ান্তকৃত প্রেসক্রিপশন' : 'খসড়া'}
            </p>
          </div>
          <div className="text-center pt-6 border-t border-slate-400 min-w-[180px]">
            <p className="font-bold text-slate-900">{rx.prescriberName}</p>
            <p className="text-slate-600">{rx.prescriberQualification}</p>
            <p className="text-slate-500">অনুমোদিত স্বাক্ষর</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrescriptionsView({
  settings,
  user,
  initialPatient,
  initialPrintRx,
  onClearInitialPrint,
  notify,
}: {
  settings: ChamberSettings;
  user: AuthUser;
  initialPatient: Patient | null;
  initialPrintRx: Prescription | null;
  onClearInitialPrint: () => void;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [list, setList] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'list' | 'form' | 'print'>(
    initialPrintRx ? 'print' : initialPatient ? 'form' : 'list'
  );
  const [activePrint, setActivePrint] = useState<Prescription | null>(initialPrintRx);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [patient, setPatient] = useState<Patient | null>(initialPatient);
  const [date, setDate] = useState(todayInputValue());
  const [diagnosis, setDiagnosis] = useState('');
  const [testRecommendations, setTestRecommendations] = useState('');
  const [testReportImages, setTestReportImages] = useState<string[]>([]);
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([emptyMedRow()]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialPrintRx) {
      setActivePrint(initialPrintRx);
      setMode('print');
    }
  }, [initialPrintRx]);

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: Prescription[] }>('/api/prescriptions');
      setList(res.items);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = (p: Patient | null = null) => {
    setEditingId(null);
    setPatient(p);
    setDate(todayInputValue());
    setDiagnosis('');
    setTestRecommendations('');
    setTestReportImages([]);
    setFollowUpDate('');
    setNotes('');
    setMedicines([emptyMedRow()]);
  };

  const openEditDraft = (rx: Prescription) => {
    setEditingId(rx.id);
    setPatient({
      id: rx.patientId,
      patientCode: rx.patientCode,
      fullName: rx.patientName,
      age: rx.patientAge,
      gender: rx.patientGender as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
      mobile: '',
      altMobile: '',
      dateOfBirth: '',
      address: '',
      bloodGroup: '',
      emergencyContact: '',
      knownAllergies: '',
      previousConditions: '',
      notes: '',
      registeredAt: '',
      createdAt: '',
      updatedAt: '',
      createdBy: '',
    });
    setDate(rx.date);
    setDiagnosis(rx.diagnosis);
    setTestRecommendations(rx.testRecommendations);
    setTestReportImages(rx.testReportImages || []);
    setFollowUpDate(rx.followUpDate);
    setNotes(rx.notes);
    setMedicines(rx.medicines.length ? rx.medicines : [emptyMedRow()]);
    setMode('form');
  };

  const handleSave = async (status: 'draft' | 'finalized') => {
    if (!patient) {
      notify('error', 'অনুগ্রহ করে একজন রোগী নির্বাচন করুন।');
      return;
    }
    const filledMeds = medicines.filter((m) => m.name.trim());
    if (!filledMeds.length) {
      notify('error', 'কমপক্ষে একটি ওষুধের নাম লিখুন।');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        patientId: patient.id,
        patientAge: patient.age,
        patientGender: patient.gender,
        date,
        diagnosis,
        medicines: filledMeds,
        testRecommendations,
        testReportImages,
        followUpDate,
        notes,
        status,
        prescriberName: settings.providerName || user.name,
        prescriberQualification: settings.qualification || user.qualification,
        prescriberRegNo: settings.regNo || user.regNo,
      };
      const saved = editingId
        ? await apiRequest<Prescription>(`/api/prescriptions/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest<Prescription>('/api/prescriptions', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      notify(
        'success',
        status === 'finalized'
          ? 'প্রেসক্রিপশন চূড়ান্তভাবে সংরক্ষিত হয়েছে।'
          : 'প্রেসক্রিপশন খসড়া হিসেবে সংরক্ষিত হয়েছে।'
      );
      await loadList();
      setActivePrint(saved);
      setMode('print');
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'print' && activePrint) {
    return (
      <PrescriptionPrintDocument
        rx={activePrint}
        settings={settings}
        onClose={() => {
          onClearInitialPrint();
          setMode('list');
        }}
      />
    );
  }

  if (mode === 'form') {
    return (
      <div className="space-y-6 max-w-5xl">
        <SectionHeader
          title={editingId ? 'খসড়া প্রেসক্রিপশন সম্পাদনা' : 'নতুন প্রেসক্রিপশন তৈরি'}
          subtitle="চূড়ান্তকৃত প্রেসক্রিপশন স্থায়ী ইতিহাস হিসেবে সংরক্ষিত থাকে এবং পরিবর্তন করা যায় না"
          actions={
            <button type="button" onClick={() => setMode('list')} className={btnSecondaryCls}>
              <ArrowLeft className="w-4 h-4" />
              <span>তালিকায় ফিরুন</span>
            </button>
          }
        />

        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <Field label="রোগী নির্বাচন" required>
                <PatientPicker selected={patient} onSelect={setPatient} />
              </Field>
            </div>
            <Field label="তারিখ" required>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </Field>
          </div>

          <Field label="নথিভুক্ত রোগ নির্ণয় (Diagnosis)">
            <input
              type="text"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="অনুমোদিত স্বাস্থ্যকর্মী কর্তৃক নির্ণীত রোগ"
              className={inputCls}
            />
          </Field>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ওষুধের তালিকা (Rx)</h3>
              <button
                type="button"
                onClick={() => setMedicines([...medicines, emptyMedRow()])}
                className={`${btnSecondaryCls} !py-1.5 !min-h-[36px] text-xs`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>আরও ওষুধ যোগ করুন</span>
              </button>
            </div>

            {medicines.map((med, i) => (
              <div
                key={i}
                className="p-4 bg-slate-50/70 border border-slate-200 rounded-lg space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    ওষুধ #{formatNumberBn(i + 1)}
                  </span>
                  {medicines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMedicines(medicines.filter((_, idx) => idx !== i))}
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> বাদ দিন
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    placeholder="ওষুধের নাম (যেমন: Tab. Napa)"
                    value={med.name}
                    onChange={(e) => {
                      const next = [...medicines];
                      next[i] = { ...med, name: e.target.value };
                      setMedicines(next);
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="শক্তি (যেমন: 500mg)"
                    value={med.strength}
                    onChange={(e) => {
                      const next = [...medicines];
                      next[i] = { ...med, strength: e.target.value };
                      setMedicines(next);
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="মাত্রা (যেমন: ১টি)"
                    value={med.dosage}
                    onChange={(e) => {
                      const next = [...medicines];
                      next[i] = { ...med, dosage: e.target.value };
                      setMedicines(next);
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="সময় (যেমন: ১+০+১)"
                    value={med.frequency}
                    onChange={(e) => {
                      const next = [...medicines];
                      next[i] = { ...med, frequency: e.target.value };
                      setMedicines(next);
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="মেয়াদ (যেমন: ৫ দিন)"
                    value={med.duration}
                    onChange={(e) => {
                      const next = [...medicines];
                      next[i] = { ...med, duration: e.target.value };
                      setMedicines(next);
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="গ্রহণের পথ (Oral/Topical)"
                    value={med.route}
                    onChange={(e) => {
                      const next = [...medicines];
                      next[i] = { ...med, route: e.target.value };
                      setMedicines(next);
                    }}
                    className={inputCls}
                  />
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="বিশেষ নির্দেশনা (যেমন: খাওয়ার পর)"
                      value={med.instructions}
                      onChange={(e) => {
                        const next = [...medicines];
                        next[i] = { ...med, instructions: e.target.value };
                        setMedicines(next);
                      }}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="প্রস্তাবিত পরীক্ষা-নিরীক্ষা">
                <textarea
                  rows={2}
                  value={testRecommendations}
                  onChange={(e) => setTestRecommendations(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <PaperScanUploader
                label="পরীক্ষা-নিরীক্ষা পেপার স্ক্যান / ছবি সংরক্ষণ"
                hint="টেস্টের স্লিপ বা রিপোর্টের ছবি ক্যামেরা দিয়ে স্ক্যান বা আপলোড করুন"
                images={testReportImages}
                onChange={setTestReportImages}
                onError={(msg) => notify('error', msg)}
              />
            </div>
            <Field label="পরবর্তী সাক্ষাতের তারিখ (Follow-up)">
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="অতিরিক্ত নির্দেশনা / নোট">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputCls}
            />
          </Field>

          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className={btnSecondaryCls}
            >
              খসড়া সংরক্ষণ
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('finalized')}
              className={btnPrimaryCls}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>চূড়ান্ত সংরক্ষণ ও প্রিন্ট</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="প্রেসক্রিপশন ব্যবস্থাপনা"
        subtitle="প্রেসক্রিপশন সংরক্ষণ, খসড়া সম্পাদনা এবং প্রিন্ট-বান্ধব A4 PDF তৈরি"
        actions={
          <button
            type="button"
            onClick={() => {
              resetForm(null);
              setMode('form');
            }}
            className={btnPrimaryCls}
          >
            <FileText className="w-4 h-4" />
            <span>নতুন প্রেসক্রিপশন</span>
          </button>
        }
      />

      {loading ? (
        <LoadingRows cols={5} rows={4} />
      ) : list.length === 0 ? (
        <EmptyState
          title="কোনো প্রেসক্রিপশন নেই"
          description="রোগীর জন্য প্রথম প্রেসক্রিপশন তৈরি করতে উপরের বাটনে ক্লিক করুন।"
          actionLabel="নতুন প্রেসক্রিপশন তৈরি করুন"
          onAction={() => {
            resetForm(null);
            setMode('form');
          }}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">নম্বর</th>
                  <th className="py-3 px-4">রোগী</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">রোগ নির্ণয়</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((rx) => (
                  <tr key={rx.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {rx.prescriptionNo}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{rx.patientName}</p>
                      <p className="text-xs text-slate-500 font-mono">{rx.patientCode}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateBn(rx.date)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                      {rx.diagnosis || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span className={rx.status === 'finalized' ? 'text-emerald-700' : 'text-amber-700'}>
                        {rx.status === 'finalized' ? 'চূড়ান্ত' : 'খসড়া'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex justify-end gap-2">
                        {rx.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => openEditDraft(rx)}
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title="খসড়া সম্পাদনা"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActivePrint(rx);
                            setMode('print');
                          }}
                          className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                          title="দেখুন ও প্রিন্ট PDF"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppointmentsView({
  user,
  notify,
}: {
  user: AuthUser;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Appointment | null>(null);
  const [form, setForm] = useState({
    patientName: '',
    mobile: '',
    date: todayInputValue(),
    time: '10:00',
    notes: '',
  });
  const [patient, setPatient] = useState<Patient | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = filterDate ? `?date=${encodeURIComponent(filterDate)}` : '';
      const res = await apiRequest<{ items: Appointment[] }>(`/api/appointments${qs}`);
      setItems(res.items);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterDate]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const patientName = patient?.fullName || form.patientName.trim();
    const mobile = patient?.mobile || form.mobile.trim();
    if (!patientName) {
      notify('error', 'রোগীর নাম লিখুন বা তালিকা থেকে নির্বাচন করুন।');
      return;
    }
    try {
      await apiRequest('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patientId: patient?.id || '',
          patientName,
          mobile,
          date: form.date,
          time: form.time,
          notes: form.notes,
        }),
      });
      notify('success', 'অ্যাপয়েন্টমেন্ট সংরক্ষিত হয়েছে।');
      setPatient(null);
      setForm({ patientName: '', mobile: '', date: todayInputValue(), time: '10:00', notes: '' });
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleStatusChange = async (id: string, status: AppointmentStatus) => {
    try {
      await apiRequest(`/api/appointments/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      notify('success', 'অ্যাপয়েন্টমেন্ট স্ট্যাটাস হালনাগাদ হয়েছে।');
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/appointments/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', 'অ্যাপয়েন্টমেন্ট মুছে ফেলা হয়েছে।');
      setDeleteTarget(null);
      load();
    } catch (err) {
      notify('error', (err as Error).message);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="অ্যাপয়েন্টমেন্ট ও ফলো-আপ"
        subtitle="রোগীদের সাক্ষাতের সময়সূচি ও ফলো-আপ ট্র্যাকিং"
      />

      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">নতুন অ্যাপয়েন্টমেন্ট যোগ করুন</h3>
        <Field label="নিবন্ধিত রোগী খুঁজুন (ঐচ্ছিক)">
          <PatientPicker
            selected={patient}
            onSelect={(p) => {
              setPatient(p);
              if (p) setForm((f) => ({ ...f, patientName: p.fullName, mobile: p.mobile }));
            }}
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {!patient && (
            <>
              <Field label="রোগীর নাম" required>
                <input
                  type="text"
                  required
                  value={form.patientName}
                  onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="মোবাইল নম্বর">
                <input
                  type="tel"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className={`${inputCls} font-mono`}
                />
              </Field>
            </>
          )}
          <Field label="তারিখ" required>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="সময়">
            <input
              type="time"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              className={inputCls}
            />
          </Field>
        </div>
        <Field label="নোট">
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="যেমন: রিপোর্ট দেখা / ফলো-আপ"
            className={inputCls}
          />
        </Field>
        <div className="flex justify-end">
          <button type="submit" className={btnPrimaryCls}>
            <CalendarClock className="w-4 h-4" />
            <span>অ্যাপয়েন্টমেন্ট সংরক্ষণ</span>
          </button>
        </div>
      </form>

      <div className="flex items-center gap-3">
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className={`${inputCls} max-w-[200px]`}
        />
        {filterDate && (
          <button type="button" onClick={() => setFilterDate('')} className={btnSecondaryCls}>
            সব তারিখ দেখুন
          </button>
        )}
      </div>

      {loading ? (
        <LoadingRows cols={5} rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="কোনো অ্যাপয়েন্টমেন্ট নেই"
          description="নির্বাচিত তারিখে কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।"
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">রোগী</th>
                  <th className="py-3 px-4">মোবাইল</th>
                  <th className="py-3 px-4">তারিখ ও সময়</th>
                  <th className="py-3 px-4">নোট</th>
                  <th className="py-3 px-4">স্ট্যাটাস</th>
                  {user.role === 'admin' && <th className="py-3 px-4 text-right">মুছুন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{a.patientName}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{a.mobile || '—'}</td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {formatDateBn(a.date)} · {toBengaliDigits(a.time)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{a.notes || '—'}</td>
                    <td className="py-3 px-4">
                      <select
                        value={a.status}
                        onChange={(e) => handleStatusChange(a.id, e.target.value as AppointmentStatus)}
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {APPOINTMENT_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    {user.role === 'admin' && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(a)}
                          className={btnDangerCls}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="অ্যাপয়েন্টমেন্ট মুছবেন?"
        message={`"${deleteTarget?.patientName}"-এর অ্যাপয়েন্টমেন্টটি মুছে ফেলতে চান?`}
        confirmLabel="মুছে ফেলুন"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

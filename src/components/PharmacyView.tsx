import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  Printer,
  ShoppingCart,
  PackagePlus,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../api';
import {
  AuthUser,
  ChamberSettings,
  Medicine,
  MedicineBatch,
  Sale,
} from '../types';
import {
  daysUntil,
  formatBDT,
  formatDateBn,
  formatNumberBn,
  todayInputValue,
} from '../utils/format';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmModal,
  EmptyState,
  Field,
  inputCls,
  LoadingRows,
  Modal,
  SectionHeader,
} from './UI';

const DEFAULT_LOGO = '/src/assets/images/janseba_medical_logo_1798462142387.jpg';

export function InventoryView({
  user,
  notify,
}: {
  user: AuthUser;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [batches, setBatches] = useState<MedicineBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'low' | 'exp30' | 'exp60' | 'exp90' | 'expired'>('all');
  const [showAddMed, setShowAddMed] = useState(false);
  const [editMed, setEditMed] = useState<Medicine | null>(null);
  const [batchMed, setBatchMed] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);

  const [medForm, setMedForm] = useState({
    brandName: '',
    genericName: '',
    manufacturer: '',
    category: 'সাধারণ',
    strength: '',
    dosageForm: 'Tablet',
    batchNumber: '',
    purchasePrice: '',
    sellingPrice: '',
    currentStock: '',
    minStockLevel: '10',
    expiryDate: '',
    supplierName: '',
    supplierContact: '',
  });

  const [batchForm, setBatchForm] = useState({
    batchNumber: '',
    quantity: '',
    purchasePrice: '',
    sellingPrice: '',
    expiryDate: '',
    supplierName: '',
  });

  const loadInventory = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: Medicine[]; batches: MedicineBatch[] }>(
        `/api/medicines?q=${encodeURIComponent(q)}`
      );
      setMedicines(res.items);
      setBatches(res.batches);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadInventory, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/medicines', {
        method: 'POST',
        body: JSON.stringify({
          ...medForm,
          purchasePrice: Number(medForm.purchasePrice || 0),
          sellingPrice: Number(medForm.sellingPrice || 0),
          currentStock: Number(medForm.currentStock || 0),
          minStockLevel: Number(medForm.minStockLevel || 10),
        }),
      });
      notify('success', 'নতুন ওষুধ ইনভেন্টরিতে যোগ করা হয়েছে।');
      setShowAddMed(false);
      setMedForm({
        brandName: '',
        genericName: '',
        manufacturer: '',
        category: 'সাধারণ',
        strength: '',
        dosageForm: 'Tablet',
        batchNumber: '',
        purchasePrice: '',
        sellingPrice: '',
        currentStock: '',
        minStockLevel: '10',
        expiryDate: '',
        supplierName: '',
        supplierContact: '',
      });
      loadInventory();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleUpdateMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMed) return;
    try {
      await apiRequest(`/api/medicines/${editMed.id}`, {
        method: 'PUT',
        body: JSON.stringify(editMed),
      });
      notify('success', 'ওষুধের তথ্য হালনাগাদ হয়েছে।');
      setEditMed(null);
      loadInventory();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchMed) return;
    try {
      await apiRequest('/api/medicine-batches', {
        method: 'POST',
        body: JSON.stringify({
          medicineId: batchMed.id,
          ...batchForm,
          quantity: Number(batchForm.quantity || 0),
          purchasePrice: Number(batchForm.purchasePrice || batchMed.purchasePrice),
          sellingPrice: Number(batchForm.sellingPrice || batchMed.sellingPrice),
        }),
      });
      notify('success', 'নতুন ব্যাচ সফলভাবে যোগ করা হয়েছে।');
      setBatchMed(null);
      setBatchForm({
        batchNumber: '',
        quantity: '',
        purchasePrice: '',
        sellingPrice: '',
        expiryDate: '',
        supplierName: '',
      });
      loadInventory();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleDeleteMedicine = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/medicines/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', 'ওষুধের রেকর্ড মুছে ফেলা হয়েছে।');
      setDeleteTarget(null);
      loadInventory();
    } catch (err) {
      notify('error', (err as Error).message);
      setDeleteTarget(null);
    }
  };

  const filteredMeds = useMemo(() => {
    if (tab === 'low') return medicines.filter((m) => m.currentStock <= m.minStockLevel);
    return medicines;
  }, [medicines, tab]);

  const filteredBatches = useMemo(() => {
    return batches
      .filter((b) => b.quantity > 0)
      .map((b) => ({ ...b, daysLeft: daysUntil(b.expiryDate) }))
      .filter((b) => {
        if (tab === 'expired') return b.daysLeft < 0;
        if (tab === 'exp30') return b.daysLeft >= 0 && b.daysLeft <= 30;
        if (tab === 'exp60') return b.daysLeft >= 0 && b.daysLeft <= 60;
        if (tab === 'exp90') return b.daysLeft >= 0 && b.daysLeft <= 90;
        return false;
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [batches, tab]);

  const tabs: Array<{ id: typeof tab; label: string }> = [
    { id: 'all', label: 'সকল ওষুধ' },
    { id: 'low', label: 'কম স্টক' },
    { id: 'expired', label: 'মেয়াদোত্তীর্ণ' },
    { id: 'exp30', label: '৩০ দিনে মেয়াদ' },
    { id: 'exp60', label: '৬০ দিনে মেয়াদ' },
    { id: 'exp90', label: '৯০ দিনে মেয়াদ' },
  ];

  const isBatchTab = ['expired', 'exp30', 'exp60', 'exp90'].includes(tab);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="ওষুধের ইনভেন্টরি ব্যবস্থাপনা"
        subtitle="স্টক, ব্যাচ নম্বর, মেয়াদোত্তীর্ণ সতর্কতা এবং রিকল ট্র্যাকিং"
        actions={
          <button type="button" onClick={() => setShowAddMed(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>নতুন ওষুধ যোগ করুন</span>
          </button>
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative max-w-md w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ব্র্যান্ড বা জেনেরিক নাম দিয়ে ওষুধ খুঁজুন..."
            className={`${inputCls} pl-10`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingRows cols={6} rows={4} />
      ) : isBatchTab ? (
        filteredBatches.length === 0 ? (
          <EmptyState
            title="এই বিভাগে কোনো ব্যাচ নেই"
            description="নির্বাচিত মেয়াদসীমার মধ্যে কোনো ওষুধের ব্যাচ পাওয়া যায়নি।"
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ওষুধ</th>
                    <th className="py-3 px-4">ব্যাচ নম্বর</th>
                    <th className="py-3 px-4">মেয়াদোত্তীর্ণ তারিখ</th>
                    <th className="py-3 px-4 text-right">মজুত</th>
                    <th className="py-3 px-4 text-right">অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{b.brandName}</p>
                        <p className="text-xs text-slate-500">{b.genericName}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{b.batchNumber}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{formatDateBn(b.expiryDate)}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatNumberBn(b.quantity)}</td>
                      <td className="py-3 px-4 text-right text-xs font-semibold">
                        <span className={b.daysLeft < 0 ? 'text-red-700' : 'text-amber-700'}>
                          {b.daysLeft < 0
                            ? 'মেয়াদোত্তীর্ণ (বিক্রয় নিষিদ্ধ)'
                            : `${formatNumberBn(b.daysLeft)} দিন বাকি`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredMeds.length === 0 ? (
        <EmptyState
          title="কোনো ওষুধ পাওয়া যায়নি"
          description="নতুন ওষুধ যোগ করতে উপরের বাটনে ক্লিক করুন।"
          actionLabel="নতুন ওষুধ যোগ করুন"
          onAction={() => setShowAddMed(true)}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">ওষুধের নাম</th>
                  <th className="py-3 px-4">কোম্পানি ও ধরন</th>
                  <th className="py-3 px-4 text-right">ক্রয় মূল্য</th>
                  <th className="py-3 px-4 text-right">বিক্রয় মূল্য</th>
                  <th className="py-3 px-4 text-right">বর্তমান স্টক</th>
                  <th className="py-3 px-4 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMeds.map((m) => {
                  const isLow = m.currentStock <= m.minStockLevel;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">
                          {m.brandName} {m.strength}
                          {m.recalled && (
                            <span className="ml-2 text-xs text-red-700 font-semibold">· রিকলকৃত</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {m.genericName || '—'} · <span className="font-mono">{m.medicineCode}</span>
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {m.manufacturer || '—'} · {m.dosageForm}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        {formatBDT(m.purchasePrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-900">
                        {formatBDT(m.sellingPrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span className={`font-bold ${isLow ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {formatNumberBn(m.currentStock)}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          ন্যূনতম: {formatNumberBn(m.minStockLevel)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setBatchMed(m);
                              setBatchForm({
                                batchNumber: '',
                                quantity: '',
                                purchasePrice: String(m.purchasePrice),
                                sellingPrice: String(m.sellingPrice),
                                expiryDate: '',
                                supplierName: m.supplierName,
                              });
                            }}
                            title="নতুন ব্যাচ যোগ"
                            className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                          >
                            <PackagePlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditMed({ ...m })}
                            title="সম্পাদনা"
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {user.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(m)}
                              title="মুছে ফেলুন"
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Medicine Modal */}
      <Modal open={showAddMed} title="নতুন ওষুধ যোগ করুন" onClose={() => setShowAddMed(false)}>
        <form onSubmit={handleAddMedicine} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ব্র্যান্ড নাম" required>
              <input type="text" required value={medForm.brandName} onChange={(e) => setMedForm({ ...medForm, brandName: e.target.value })} placeholder="যেমন: Napa" className={inputCls} />
            </Field>
            <Field label="জেনেরিক নাম">
              <input type="text" value={medForm.genericName} onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })} placeholder="Paracetamol" className={inputCls} />
            </Field>
            <Field label="শক্তি (Strength)">
              <input type="text" value={medForm.strength} onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })} placeholder="500mg" className={inputCls} />
            </Field>
            <Field label="ধরন (Dosage Form)">
              <select value={medForm.dosageForm} onChange={(e) => setMedForm({ ...medForm, dosageForm: e.target.value })} className={inputCls}>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
                <option value="Ointment/Cream">Ointment/Cream</option>
                <option value="Drops">Drops</option>
                <option value="Inhaler">Inhaler</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field label="কোম্পানি (Manufacturer)">
              <input type="text" value={medForm.manufacturer} onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })} className={inputCls} />
            </Field>
            <Field label="ক্যাটাগরি">
              <input type="text" value={medForm.category} onChange={(e) => setMedForm({ ...medForm, category: e.target.value })} className={inputCls} />
            </Field>
            <Field label="ক্রয় মূল্য (৳)">
              <input type="number" step="0.01" min={0} value={medForm.purchasePrice} onChange={(e) => setMedForm({ ...medForm, purchasePrice: e.target.value })} className={`${inputCls} tabular-nums`} />
            </Field>
            <Field label="বিক্রয় মূল্য (৳)" required>
              <input type="number" step="0.01" min={0} required value={medForm.sellingPrice} onChange={(e) => setMedForm({ ...medForm, sellingPrice: e.target.value })} className={`${inputCls} tabular-nums`} />
            </Field>
            <Field label="প্রাথমিক স্টক সংখ্যা">
              <input type="number" min={0} value={medForm.currentStock} onChange={(e) => setMedForm({ ...medForm, currentStock: e.target.value })} className={`${inputCls} tabular-nums`} />
            </Field>
            <Field label="ন্যূনতম স্টক সতর্কতা">
              <input type="number" min={0} value={medForm.minStockLevel} onChange={(e) => setMedForm({ ...medForm, minStockLevel: e.target.value })} className={`${inputCls} tabular-nums`} />
            </Field>
            <Field label="ব্যাচ নম্বর" hint="প্রাথমিক স্টক থাকলে আবশ্যক">
              <input type="text" value={medForm.batchNumber} onChange={(e) => setMedForm({ ...medForm, batchNumber: e.target.value })} className={`${inputCls} font-mono`} />
            </Field>
            <Field label="মেয়াদোত্তীর্ণের তারিখ" hint="প্রাথমিক স্টক থাকলে আবশ্যক">
              <input type="date" value={medForm.expiryDate} onChange={(e) => setMedForm({ ...medForm, expiryDate: e.target.value })} className={inputCls} />
            </Field>
            <Field label="সরবরাহকারীর নাম">
              <input type="text" value={medForm.supplierName} onChange={(e) => setMedForm({ ...medForm, supplierName: e.target.value })} className={inputCls} />
            </Field>
            <Field label="সরবরাহকারীর মোবাইল">
              <input type="tel" value={medForm.supplierContact} onChange={(e) => setMedForm({ ...medForm, supplierContact: e.target.value })} className={`${inputCls} font-mono`} />
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setShowAddMed(false)} className={btnSecondaryCls}>বাতিল</button>
            <button type="submit" className={btnPrimaryCls}>ওষুধ সংরক্ষণ করুন</button>
          </div>
        </form>
      </Modal>

      {/* Edit Medicine Modal */}
      <Modal open={Boolean(editMed)} title="ওষুধের তথ্য সম্পাদনা" onClose={() => setEditMed(null)}>
        {editMed && (
          <form onSubmit={handleUpdateMedicine} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="ব্র্যান্ড নাম" required>
                <input type="text" required value={editMed.brandName} onChange={(e) => setEditMed({ ...editMed, brandName: e.target.value })} className={inputCls} />
              </Field>
              <Field label="জেনেরিক নাম">
                <input type="text" value={editMed.genericName} onChange={(e) => setEditMed({ ...editMed, genericName: e.target.value })} className={inputCls} />
              </Field>
              <Field label="ক্রয় মূল্য (৳)">
                <input type="number" step="0.01" min={0} value={editMed.purchasePrice} onChange={(e) => setEditMed({ ...editMed, purchasePrice: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="বিক্রয় মূল্য (৳)">
                <input type="number" step="0.01" min={0} value={editMed.sellingPrice} onChange={(e) => setEditMed({ ...editMed, sellingPrice: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="ন্যূনতম স্টক">
                <input type="number" min={0} value={editMed.minStockLevel} onChange={(e) => setEditMed({ ...editMed, minStockLevel: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="রিকল স্ট্যাটাস">
                <label className="flex items-center gap-2 pt-2.5 text-sm text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMed.recalled}
                    onChange={(e) => setEditMed({ ...editMed, recalled: e.target.checked })}
                    className="w-4 h-4 accent-red-600"
                  />
                  <span>ওষুধটি রিকলকৃত (বিক্রয় নিষিদ্ধ)</span>
                </label>
              </Field>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" onClick={() => setEditMed(null)} className={btnSecondaryCls}>বাতিল</button>
              <button type="submit" className={btnPrimaryCls}>হালনাগাদ করুন</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Batch Modal */}
      <Modal open={Boolean(batchMed)} title={`নতুন ব্যাচ যোগ — ${batchMed?.brandName || ''}`} onClose={() => setBatchMed(null)}>
        <form onSubmit={handleAddBatch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ব্যাচ নম্বর" required>
              <input type="text" required value={batchForm.batchNumber} onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })} className={`${inputCls} font-mono`} />
            </Field>
            <Field label="পরিমাণ" required>
              <input type="number" min={1} required value={batchForm.quantity} onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })} className={`${inputCls} tabular-nums`} />
            </Field>
            <Field label="ক্রয় মূল্য (৳)">
              <input type="number" step="0.01" min={0} value={batchForm.purchasePrice} onChange={(e) => setBatchForm({ ...batchForm, purchasePrice: e.target.value })} className={inputCls} />
            </Field>
            <Field label="বিক্রয় মূল্য (৳)" required>
              <input type="number" step="0.01" min={0} required value={batchForm.sellingPrice} onChange={(e) => setBatchForm({ ...batchForm, sellingPrice: e.target.value })} className={inputCls} />
            </Field>
            <Field label="মেয়াদোত্তীর্ণের তারিখ" required>
              <input type="date" required value={batchForm.expiryDate} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} className={inputCls} />
            </Field>
            <Field label="সরবরাহকারী">
              <input type="text" value={batchForm.supplierName} onChange={(e) => setBatchForm({ ...batchForm, supplierName: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setBatchMed(null)} className={btnSecondaryCls}>বাতিল</button>
            <button type="submit" className={btnPrimaryCls}>ব্যাচ সংরক্ষণ করুন</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="ওষুধ মুছে ফেলবেন?"
        message={`"${deleteTarget?.brandName}" মুছে ফেলতে চান? স্টক থাকা বা বিক্রয়ের রেকর্ডযুক্ত ওষুধ মুছে ফেলা যাবে না।`}
        confirmLabel="হ্যাঁ, মুছুন"
        danger
        onConfirm={handleDeleteMedicine}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function SalesView({
  settings,
  notify,
}: {
  settings: ChamberSettings;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [batches, setBatches] = useState<MedicineBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeReceipt, setActiveReceipt] = useState<Sale | null>(null);
  const [searchMed, setSearchMed] = useState('');
  const [patientName, setPatientName] = useState('সাধারণ ক্রেতা');
  const [mobile, setMobile] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<Sale['paymentMethod']>('নগদ (Cash)');
  const [paidAmount, setPaidAmount] = useState('');
  const [cart, setCart] = useState<
    Array<{
      batchId: string;
      brandName: string;
      batchNumber: string;
      available: number;
      unitPrice: number;
      quantity: number;
      expiryDate: string;
    }>
  >([]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, mRes] = await Promise.all([
        apiRequest<{ items: Sale[] }>('/api/sales'),
        apiRequest<{ items: Medicine[]; batches: MedicineBatch[] }>('/api/medicines'),
      ]);
      setSales(sRes.items);
      setMedicines(mRes.items);
      setBatches(mRes.batches);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sellableBatches = useMemo(() => {
    const q = searchMed.trim().toLowerCase();
    return batches
      .filter((b) => {
        if (b.quantity <= 0 || b.recalled) return false;
        if (daysUntil(b.expiryDate) < 0) return false;
        const med = medicines.find((m) => m.id === b.medicineId);
        if (med?.recalled) return false;
        if (!q) return true;
        return (
          b.brandName.toLowerCase().includes(q) ||
          b.genericName.toLowerCase().includes(q) ||
          b.batchNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }, [batches, medicines, searchMed]);

  const addToCart = (b: MedicineBatch) => {
    const existing = cart.find((c) => c.batchId === b.id);
    if (existing) {
      if (existing.quantity >= b.quantity) {
        notify('error', `সর্বোচ্চ মজুত ${b.quantity} টি।`);
        return;
      }
      setCart(cart.map((c) => (c.batchId === b.id ? { ...c, quantity: c.quantity + 1 } : c)));
      return;
    }
    setCart([
      ...cart,
      {
        batchId: b.id,
        brandName: b.brandName,
        batchNumber: b.batchNumber,
        available: b.quantity,
        unitPrice: b.sellingPrice,
        quantity: 1,
        expiryDate: b.expiryDate,
      },
    ]);
  };

  const subtotal = cart.reduce((sum, c) => sum + c.unitPrice * c.quantity, 0);
  const discountNum = Math.min(subtotal, Math.max(0, Number(discount || 0)));
  const total = Math.max(0, subtotal - discountNum);

  const handleConfirmSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) {
      notify('error', 'কমপক্ষে একটি ওষুধ বিলে যোগ করুন।');
      return;
    }
    setSubmitting(true);
    try {
      const sale = await apiRequest<Sale>('/api/sales', {
        method: 'POST',
        body: JSON.stringify({
          patientName,
          mobile,
          date: todayInputValue(),
          discount: discountNum,
          paymentMethod,
          paidAmount: paymentMethod === 'বাকি (Due)' ? Number(paidAmount || 0) : total,
          items: cart.map((c) => ({ batchId: c.batchId, quantity: c.quantity })),
        }),
      });
      notify('success', `বিক্রয় সম্পন্ন হয়েছে (ইনভয়েস: ${sale.invoiceNo})।`);
      setCart([]);
      setDiscount('0');
      setPaidAmount('');
      setActiveReceipt(sale);
      loadData();
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (activeReceipt) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center no-print">
          <button type="button" onClick={() => setActiveReceipt(null)} className={btnSecondaryCls}>
            <ArrowLeft className="w-4 h-4" />
            <span>বিক্রয় পাতায় ফিরুন</span>
          </button>
          <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
            <Printer className="w-4 h-4" />
            <span>রসিদ প্রিন্ট / PDF</span>
          </button>
        </div>

        <div id="print-area" className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl mx-auto text-slate-900">
          <div className="flex items-start justify-between pb-4 border-b-2 border-emerald-800">
            <div className="flex items-center gap-3">
              <img
                src={settings.logoDataUrl || DEFAULT_LOGO}
                alt="লোগো"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 p-0.5"
              />
              <div>
                <h2 className="text-xl font-bold text-emerald-900">{settings.nameBn}</h2>
                <p className="text-xs text-slate-600">{settings.address || settings.nameEn}</p>
                {settings.mobile && <p className="text-xs text-slate-600">মোবাইল: {settings.mobile}</p>}
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-bold text-slate-900">বিক্রয় রসিদ</p>
              <p className="font-mono text-emerald-800 font-semibold">{activeReceipt.invoiceNo}</p>
              <p className="text-slate-600">{formatDateBn(activeReceipt.date)}</p>
            </div>
          </div>

          <div className="py-3 border-b border-slate-200 text-xs flex justify-between">
            <span>ক্রেতা: <strong>{activeReceipt.patientName}</strong></span>
            <span>মোবাইল: <strong className="font-mono">{activeReceipt.mobile || '—'}</strong></span>
          </div>

          <table className="w-full text-xs my-4">
            <thead>
              <tr className="border-b border-slate-300 text-left">
                <th className="py-2">ওষুধ (ব্যাচ)</th>
                <th className="py-2 text-right">পরিমাণ</th>
                <th className="py-2 text-right">দর</th>
                <th className="py-2 text-right">মোট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(activeReceipt.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="py-2">
                    <span className="font-medium">{item.brandName} {item.strength}</span>
                    <span className="block text-[11px] text-slate-500 font-mono">ব্যাচ: {item.batchNumber}</span>
                  </td>
                  <td className="py-2 text-right tabular-nums">{formatNumberBn(item.quantity)}</td>
                  <td className="py-2 text-right tabular-nums">{formatBDT(item.unitPrice)}</td>
                  <td className="py-2 text-right tabular-nums font-medium">{formatBDT(item.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-slate-300 pt-3 space-y-1 text-xs ml-auto max-w-xs">
            <div className="flex justify-between"><span>উপমোট:</span><span className="tabular-nums">{formatBDT(activeReceipt.subtotal)}</span></div>
            <div className="flex justify-between"><span>ছাড়:</span><span className="tabular-nums">{formatBDT(activeReceipt.discount)}</span></div>
            <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-200">
              <span>সর্বমোট:</span><span className="tabular-nums">{formatBDT(activeReceipt.total)}</span>
            </div>
            <div className="flex justify-between text-slate-600"><span>পরিশোধিত ({activeReceipt.paymentMethod}):</span><span className="tabular-nums">{formatBDT(activeReceipt.paidAmount)}</span></div>
            {activeReceipt.dueAmount > 0 && (
              <div className="flex justify-between text-red-700 font-semibold"><span>বকেয়া:</span><span className="tabular-nums">{formatBDT(activeReceipt.dueAmount)}</span></div>
            )}
          </div>
          <p className="mt-8 text-center text-[11px] text-slate-500">ধন্যবাদ — সুস্থ থাকুন | {settings.nameBn}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="ফার্মেসি বিক্রয় (POS)"
        subtitle="মেয়াদোত্তীর্ণ বা রিকলকৃত ওষুধ স্বয়ংক্রিয়ভাবে বিক্রয় তালিকা থেকে বাদ রাখা হয়"
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Select medicines */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchMed}
              onChange={(e) => setSearchMed(e.target.value)}
              placeholder="ওষুধের নাম, জেনেরিক বা ব্যাচ নম্বর খুঁজুন..."
              className={`${inputCls} pl-10`}
            />
          </div>

          {loading ? (
            <LoadingRows cols={4} rows={4} />
          ) : sellableBatches.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500 space-y-1">
              <AlertTriangle className="w-5 h-5 mx-auto text-amber-600" />
              <p>বিক্রয়যোগ্য কোনো স্টক পাওয়া যায়নি।</p>
              <p className="text-xs">ওষুধের ইনভেন্টরি থেকে সচল ও মেয়াদযুক্ত ব্যাচ যোগ করুন।</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {sellableBatches.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{b.brandName}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      ব্যাচ: {b.batchNumber} · মেয়াদ: {formatDateBn(b.expiryDate)} · মজুত:{' '}
                      {formatNumberBn(b.quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold tabular-nums text-slate-900">
                      {formatBDT(b.sellingPrice)}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(b)}
                      className={`${btnPrimaryCls} !py-1.5 !px-3 !min-h-[36px] text-xs`}
                    >
                      যোগ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cart & Checkout */}
        <form
          onSubmit={handleConfirmSale}
          className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            বর্তমান বিল ({formatNumberBn(cart.length)})
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="ক্রেতার নাম">
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="মোবাইল নম্বর">
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="ঐচ্ছিক"
                className={`${inputCls} font-mono`}
              />
            </Field>
          </div>

          {cart.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-lg">
              বাম পাশ থেকে ওষুধ নির্বাচন করে বিলে যোগ করুন।
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {cart.map((c) => (
                <div key={c.batchId} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 truncate">{c.brandName}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      {c.batchNumber} · {formatBDT(c.unitPrice)}
                    </p>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={c.available}
                    value={c.quantity}
                    onChange={(e) => {
                      const val = Math.min(c.available, Math.max(1, Number(e.target.value || 1)));
                      setCart(cart.map((x) => (x.batchId === c.batchId ? { ...x, quantity: val } : x)));
                    }}
                    className="w-16 px-2 py-1 text-center border border-slate-300 rounded-md tabular-nums"
                  />
                  <span className="w-20 text-right font-semibold tabular-nums">
                    {formatBDT(c.unitPrice * c.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCart(cart.filter((x) => x.batchId !== c.batchId))}
                    className="text-red-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
            <Field label="ছাড় (৳)">
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </Field>
            <Field label="পেমেন্ট মাধ্যম">
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as Sale['paymentMethod'])}
                className={inputCls}
              >
                <option value="নগদ (Cash)">নগদ (Cash)</option>
                <option value="বিকাশ (bKash)">বিকাশ (bKash)</option>
                <option value="নগদ অ্যাপ (Nagad)">নগদ অ্যাপ (Nagad)</option>
                <option value="কার্ড (Card)">কার্ড (Card)</option>
                <option value="ব্যাংক">ব্যাংক</option>
                <option value="বাকি (Due)">বাকি (Due)</option>
              </select>
            </Field>
          </div>

          {paymentMethod === 'বাকি (Due)' && (
            <Field label="নগদ পরিশোধিত টাকা (৳)">
              <input
                type="number"
                min={0}
                max={total}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </Field>
          )}

          <div className="bg-slate-50 rounded-lg p-4 space-y-1 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>উপমোট</span>
              <span className="tabular-nums">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>ছাড়</span>
              <span className="tabular-nums">{formatBDT(discountNum)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold text-emerald-900 pt-2 border-t border-slate-200">
              <span>সর্বমোট বিল</span>
              <span className="tabular-nums">{formatBDT(total)}</span>
            </div>
          </div>

          <button type="submit" disabled={submitting || !cart.length} className={`${btnPrimaryCls} w-full`}>
            <ShoppingCart className="w-4 h-4" />
            <span>{submitting ? 'সম্পন্ন হচ্ছে...' : 'বিক্রয় নিশ্চিত করুন ও রসিদ তৈরি'}</span>
          </button>
        </form>
      </div>

      {/* Sales History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">সাম্প্রতিক বিক্রয় ইতিহাস</h3>
        </div>
        {sales.length === 0 ? (
          <p className="text-sm text-slate-500 p-6 text-center">এখনও কোনো বিক্রয় রেকর্ড হয়নি।</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">ইনভয়েস</th>
                  <th className="py-3 px-4">ক্রেতা</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">পেমেন্ট</th>
                  <th className="py-3 px-4 text-right">মোট</th>
                  <th className="py-3 px-4 text-right">রসিদ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{s.invoiceNo}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{s.patientName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{formatDateBn(s.date)}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{s.paymentMethod}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">
                      {formatBDT(s.total)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(s)}
                        className="text-xs font-medium text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> রসিদ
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

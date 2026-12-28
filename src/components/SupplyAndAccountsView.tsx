import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Truck, ShoppingBag, Wallet } from 'lucide-react';
import { apiRequest } from '../api';
import {
  AuthUser,
  Expense,
  ExpenseCategory,
  Medicine,
  PaymentRecord,
  Purchase,
  Supplier,
} from '../types';
import {
  EXPENSE_CATEGORY_LABELS,
  formatBDT,
  formatDateBn,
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

export function SuppliersView({
  notify,
}: {
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [paying, setPaying] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [form, setForm] = useState({
    name: '',
    companyName: '',
    mobile: '',
    address: '',
    email: '',
    outstandingPayments: '0',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: Supplier[] }>('/api/suppliers');
      setSuppliers(res.items);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          outstandingPayments: Number(form.outstandingPayments || 0),
        }),
      });
      notify('success', 'সরবরাহকারী সংরক্ষিত হয়েছে।');
      setShowAdd(false);
      setForm({ name: '', companyName: '', mobile: '', address: '', email: '', outstandingPayments: '0', notes: '' });
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiRequest(`/api/suppliers/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(editing),
      });
      notify('success', 'সরবরাহকারীর তথ্য হালনাগাদ হয়েছে।');
      setEditing(null);
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handlePayDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paying) return;
    try {
      await apiRequest(`/api/suppliers/${paying.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(payAmount || 0), date: todayInputValue() }),
      });
      notify('success', 'বকেয়া পরিশোধ সম্পন্ন হয়েছে এবং খরচের খাতায় যুক্ত হয়েছে।');
      setPaying(null);
      setPayAmount('');
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="সরবরাহকারী ব্যবস্থাপনা"
        subtitle="ওষুধ সরবরাহকারী প্রতিষ্ঠান, মোট ক্রয় ও বকেয়া হিসাব"
        actions={
          <button type="button" onClick={() => setShowAdd(true)} className={btnPrimaryCls}>
            <Truck className="w-4 h-4" />
            <span>নতুন সরবরাহকারী</span>
          </button>
        }
      />

      {loading ? (
        <LoadingRows cols={5} rows={4} />
      ) : suppliers.length === 0 ? (
        <EmptyState
          title="কোনো সরবরাহকারী নেই"
          description="ওষুধ ক্রয় ও স্টক হালনাগাদের জন্য প্রথমে সরবরাহকারী যুক্ত করুন।"
          actionLabel="নতুন সরবরাহকারী যোগ করুন"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">নাম ও কোম্পানি</th>
                  <th className="py-3 px-4">যোগাযোগ</th>
                  <th className="py-3 px-4 text-right">মোট ক্রয়</th>
                  <th className="py-3 px-4 text-right">বকেয়া</th>
                  <th className="py-3 px-4 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.companyName || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <p className="font-mono">{s.mobile || '—'}</p>
                      <p>{s.email || s.address || ''}</p>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{formatBDT(s.totalPurchaseAmount)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-amber-700">
                      {formatBDT(s.outstandingPayments)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex justify-end gap-2">
                        {s.outstandingPayments > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaying(s);
                              setPayAmount(String(s.outstandingPayments));
                            }}
                            className={`${btnSecondaryCls} !py-1.5 !min-h-[34px] text-xs`}
                          >
                            বকেয়া পরিশোধ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditing({ ...s })}
                          className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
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

      <Modal open={showAdd} title="নতুন সরবরাহকারী" onClose={() => setShowAdd(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="নাম" required><input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></Field>
            <Field label="কোম্পানির নাম"><input type="text" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={inputCls} /></Field>
            <Field label="মোবাইল"><input type="tel" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className={`${inputCls} font-mono`} /></Field>
            <Field label="ইমেইল"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></Field>
            <Field label="পূর্ববর্তী বকেয়া (৳)"><input type="number" min={0} value={form.outstandingPayments} onChange={(e) => setForm({ ...form, outstandingPayments: e.target.value })} className={`${inputCls} tabular-nums`} /></Field>
          </div>
          <Field label="ঠিকানা"><input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} /></Field>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setShowAdd(false)} className={btnSecondaryCls}>বাতিল</button>
            <button type="submit" className={btnPrimaryCls}>সংরক্ষণ করুন</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(editing)} title="সরবরাহকারী সম্পাদনা" onClose={() => setEditing(null)}>
        {editing && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="নাম" required><input type="text" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={inputCls} /></Field>
              <Field label="কোম্পানির নাম"><input type="text" value={editing.companyName} onChange={(e) => setEditing({ ...editing, companyName: e.target.value })} className={inputCls} /></Field>
              <Field label="মোবাইল"><input type="tel" value={editing.mobile} onChange={(e) => setEditing({ ...editing, mobile: e.target.value })} className={`${inputCls} font-mono`} /></Field>
              <Field label="ইমেইল"><input type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className={inputCls} /></Field>
            </div>
            <Field label="ঠিকানা"><input type="text" value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} className={inputCls} /></Field>
            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>বাতিল</button>
              <button type="submit" className={btnPrimaryCls}>হালনাগাদ করুন</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(paying)} title={`বকেয়া পরিশোধ — ${paying?.name || ''}`} onClose={() => setPaying(null)}>
        <form onSubmit={handlePayDue} className="space-y-4">
          <p className="text-sm text-slate-600">মোট বকেয়া: <strong className="text-amber-700">{formatBDT(paying?.outstandingPayments)}</strong></p>
          <Field label="পরিশোধের পরিমাণ (৳)" required>
            <input type="number" step="0.01" min={1} max={paying?.outstandingPayments || 0} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={`${inputCls} tabular-nums`} />
          </Field>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setPaying(null)} className={btnSecondaryCls}>বাতিল</button>
            <button type="submit" className={btnPrimaryCls}>পরিশোধ নিশ্চিত করুন</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function PurchasesView({
  notify,
}: {
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(todayInputValue());
  const [paymentMethod, setPaymentMethod] = useState('নগদ (Cash)');
  const [paidAmount, setPaidAmount] = useState('');
  const [items, setItems] = useState([
    { medicineId: '', batchNumber: '', quantity: '', unitCost: '', sellingPrice: '', expiryDate: '' },
  ]);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, sRes, mRes] = await Promise.all([
        apiRequest<{ items: Purchase[] }>('/api/purchases'),
        apiRequest<{ items: Supplier[] }>('/api/suppliers'),
        apiRequest<{ items: Medicine[] }>('/api/medicines'),
      ]);
      setPurchases(pRes.items);
      setSuppliers(sRes.items);
      setMedicines(mRes.items);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalAmount = items.reduce(
    (sum, i) => sum + Number(i.quantity || 0) * Number(i.unitCost || 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      notify('error', 'একজন সরবরাহকারী নির্বাচন করুন।');
      return;
    }
    try {
      await apiRequest('/api/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplierId,
          date,
          paymentMethod,
          paidAmount: paidAmount === '' ? totalAmount : Number(paidAmount),
          items: items.map((i) => ({
            ...i,
            quantity: Number(i.quantity || 0),
            unitCost: Number(i.unitCost || 0),
            sellingPrice: Number(i.sellingPrice || 0),
          })),
        }),
      });
      notify('success', 'ক্রয় সংরক্ষিত হয়েছে এবং ওষুধের স্টক স্বয়ংক্রিয়ভাবে বৃদ্ধি পেয়েছে।');
      setItems([{ medicineId: '', batchNumber: '', quantity: '', unitCost: '', sellingPrice: '', expiryDate: '' }]);
      setPaidAmount('');
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="ক্রয় ব্যবস্থাপনা (Purchase)"
        subtitle="নতুন ওষুধ ক্রয় এন্ট্রি করলে ব্যাচ ও স্টক স্বয়ংক্রিয়ভাবে হালনাগাদ হয়"
      />

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="সরবরাহকারী" required>
            <select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputCls}>
              <option value="">নির্বাচন করুন</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.companyName || s.mobile})</option>
              ))}
            </select>
          </Field>
          <Field label="তারিখ" required>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="পেমেন্ট মাধ্যম">
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputCls}>
              <option value="নগদ (Cash)">নগদ (Cash)</option>
              <option value="ব্যাংক">ব্যাংক</option>
              <option value="বিকাশ (bKash)">বিকাশ (bKash)</option>
            </select>
          </Field>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800">ক্রয়কৃত ওষুধসমূহ</p>
            <button
              type="button"
              onClick={() =>
                setItems([...items, { medicineId: '', batchNumber: '', quantity: '', unitCost: '', sellingPrice: '', expiryDate: '' }])
              }
              className={`${btnSecondaryCls} !py-1.5 !min-h-[34px] text-xs`}
            >
              <Plus className="w-3.5 h-3.5" /> লাইন যোগ করুন
            </button>
          </div>
          {items.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <select
                required
                value={row.medicineId}
                onChange={(e) => {
                  const med = medicines.find((m) => m.id === e.target.value);
                  const next = [...items];
                  next[idx] = {
                    ...row,
                    medicineId: e.target.value,
                    unitCost: med ? String(med.purchasePrice) : row.unitCost,
                    sellingPrice: med ? String(med.sellingPrice) : row.sellingPrice,
                  };
                  setItems(next);
                }}
                className={inputCls}
              >
                <option value="">ওষুধ নির্বাচন</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>{m.brandName} {m.strength}</option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="ব্যাচ নম্বর"
                value={row.batchNumber}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...row, batchNumber: e.target.value };
                  setItems(next);
                }}
                className={`${inputCls} font-mono`}
              />
              <input
                type="number"
                required
                min={1}
                placeholder="পরিমাণ"
                value={row.quantity}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...row, quantity: e.target.value };
                  setItems(next);
                }}
                className={`${inputCls} tabular-nums`}
              />
              <input
                type="number"
                required
                step="0.01"
                min={0}
                placeholder="ক্রয় দর"
                value={row.unitCost}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...row, unitCost: e.target.value };
                  setItems(next);
                }}
                className={`${inputCls} tabular-nums`}
              />
              <input
                type="number"
                required
                step="0.01"
                min={0}
                placeholder="বিক্রয় দর"
                value={row.sellingPrice}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...row, sellingPrice: e.target.value };
                  setItems(next);
                }}
                className={`${inputCls} tabular-nums`}
              />
              <input
                type="date"
                required
                value={row.expiryDate}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...row, expiryDate: e.target.value };
                  setItems(next);
                }}
                className={inputCls}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <p className="text-xs text-slate-500">মোট ক্রয় মূল্য</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">{formatBDT(totalAmount)}</p>
            </div>
            <Field label="নগদ পরিশোধ (৳)">
              <input
                type="number"
                min={0}
                max={totalAmount}
                placeholder={String(totalAmount)}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className={`${inputCls} w-40 tabular-nums`}
              />
            </Field>
          </div>
          <button type="submit" className={btnPrimaryCls}>
            <ShoppingBag className="w-4 h-4" />
            <span>ক্রয় সংরক্ষণ করুন</span>
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingRows cols={5} rows={3} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">ক্রয় ইতিহাস</h3>
          </div>
          {purchases.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">কোনো ক্রয় রেকর্ড নেই।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ভাউচার</th>
                    <th className="py-3 px-4">সরবরাহকারী</th>
                    <th className="py-3 px-4">তারিখ</th>
                    <th className="py-3 px-4 text-right">মোট</th>
                    <th className="py-3 px-4 text-right">পরিশোধিত</th>
                    <th className="py-3 px-4 text-right">বকেয়া</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchases.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs">{p.purchaseNo}</td>
                      <td className="py-3 px-4 font-medium">{p.supplierName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{formatDateBn(p.date)}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">{formatBDT(p.totalAmount)}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700">{formatBDT(p.paidAmount)}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-amber-700">{formatBDT(p.dueAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AccountsView({
  user,
  notify,
}: {
  user: AuthUser;
  notify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [fromDate, setFromDate] = useState(todayInputValue().slice(0, 7) + '-01');
  const [toDate, setToDate] = useState(todayInputValue());
  const [data, setData] = useState<{
    consultationIncome: number;
    salesIncome: number;
    otherIncome: number;
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    supplierDueTotal: number;
    customerDueTotal: number;
    expenses: Expense[];
    otherIncomeItems: PaymentRecord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [expForm, setExpForm] = useState({
    date: todayInputValue(),
    category: 'rent' as ExpenseCategory,
    title: '',
    amount: '',
    paymentMethod: 'নগদ (Cash)',
    notes: '',
  });
  const [incForm, setIncForm] = useState({
    date: todayInputValue(),
    referenceLabel: '',
    amount: '',
    paymentMethod: 'নগদ (Cash)',
  });

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ fromDate, toDate });
      const res = await apiRequest<NonNullable<typeof data>>(`/api/accounts?${qs.toString()}`);
      setData(res);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({ ...expForm, amount: Number(expForm.amount || 0) }),
      });
      notify('success', 'খরচ সংরক্ষিত হয়েছে।');
      setExpForm({ ...expForm, title: '', amount: '', notes: '' });
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/payments/other-income', {
        method: 'POST',
        body: JSON.stringify({ ...incForm, amount: Number(incForm.amount || 0) }),
      });
      notify('success', 'অন্যান্য আয় সংরক্ষিত হয়েছে।');
      setIncForm({ ...incForm, referenceLabel: '', amount: '' });
      load();
    } catch (err) {
      notify('error', (err as Error).message);
    }
  };

  const handleDeleteExp = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/expenses/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', 'খরচের রেকর্ড মুছে ফেলা হয়েছে।');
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
        title="আয় ও ব্যয় হিসাব (Accounts)"
        subtitle="একই লেনদেন কখনো দুইবার গণনা করা হয় না — স্বয়ংক্রিয় লাভ-ক্ষতি ও বকেয়া হিসাব"
      />

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-4">
        <Field label="শুরু তারিখ">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={inputCls} />
        </Field>
        <Field label="শেষ তারিখ">
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={inputCls} />
        </Field>
      </div>

      {loading || !data ? (
        <LoadingRows cols={4} rows={3} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">মোট আয়</p>
              <p className="text-2xl font-bold tabular-nums text-emerald-700 mt-1">{formatBDT(data.totalRevenue)}</p>
              <p className="text-xs text-slate-500 mt-1">
                ফি: {formatBDT(data.consultationIncome)} · বিক্রয়: {formatBDT(data.salesIncome)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">মোট ব্যয়</p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 mt-1">{formatBDT(data.totalExpenses)}</p>
              <p className="text-xs text-slate-500 mt-1">অন্যান্য আয়: {formatBDT(data.otherIncome)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">নিট লাভ / ক্ষতি</p>
              <p className={`text-2xl font-bold tabular-nums mt-1 ${data.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatBDT(data.netProfit)}
              </p>
              <p className="text-xs text-slate-500 mt-1">{data.netProfit >= 0 ? 'লাভ' : 'ক্ষতি'}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">বকেয়া (সরবরাহকারী / ক্রেতা)</p>
              <p className="text-base font-bold tabular-nums text-amber-700 mt-1">
                দেনা: {formatBDT(data.supplierDueTotal)}
              </p>
              <p className="text-xs tabular-nums text-slate-600 mt-1">
                পাওনা: {formatBDT(data.customerDueTotal)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleAddExpense} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">নতুন খরচ এন্ট্রি</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="তারিখ" required><input type="date" required value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} className={inputCls} /></Field>
                <Field label="খরচের খাত" required>
                  <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })} className={inputCls}>
                    {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((k) => (
                      <option key={k} value={k}>{EXPENSE_CATEGORY_LABELS[k]}</option>
                    ))}
                  </select>
                </Field>
                <Field label="বিবরণ" required><input type="text" required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} placeholder="যেমন: দোকান ভাড়া" className={inputCls} /></Field>
                <Field label="টাকার পরিমাণ (৳)" required><input type="number" step="0.01" min={1} required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className={`${inputCls} tabular-nums`} /></Field>
              </div>
              <button type="submit" className={btnPrimaryCls}>
                <Wallet className="w-4 h-4" />
                <span>খরচ সংরক্ষণ করুন</span>
              </button>
            </form>

            <form onSubmit={handleAddIncome} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">অন্যান্য আয় এন্ট্রি</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="তারিখ" required><input type="date" required value={incForm.date} onChange={(e) => setIncForm({ ...incForm, date: e.target.value })} className={inputCls} /></Field>
                <Field label="আয়ের উৎস" required><input type="text" required value={incForm.referenceLabel} onChange={(e) => setIncForm({ ...incForm, referenceLabel: e.target.value })} placeholder="যেমন: নেবুলাইজার সেবা" className={inputCls} /></Field>
                <Field label="টাকার পরিমাণ (৳)" required><input type="number" step="0.01" min={1} required value={incForm.amount} onChange={(e) => setIncForm({ ...incForm, amount: e.target.value })} className={`${inputCls} tabular-nums`} /></Field>
                <Field label="মাধ্যম">
                  <select value={incForm.paymentMethod} onChange={(e) => setIncForm({ ...incForm, paymentMethod: e.target.value })} className={inputCls}>
                    <option value="নগদ (Cash)">নগদ (Cash)</option>
                    <option value="বিকাশ (bKash)">বিকাশ (bKash)</option>
                    <option value="ব্যাংক">ব্যাংক</option>
                  </select>
                </Field>
              </div>
              <button type="submit" className={btnSecondaryCls}>
                <Plus className="w-4 h-4" />
                <span>আয় যোগ করুন</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">খরচের তালিকা</h3>
            </div>
            {data.expenses.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">নির্বাচিত সময়সীমায় কোনো খরচ নেই।</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">তারিখ</th>
                      <th className="py-3 px-4">খাত</th>
                      <th className="py-3 px-4">বিবরণ</th>
                      <th className="py-3 px-4 text-right">পরিমাণ</th>
                      {user.role === 'admin' && <th className="py-3 px-4 text-right">মুছুন</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.expenses.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{formatDateBn(ex.date)}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{EXPENSE_CATEGORY_LABELS[ex.category]}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{ex.title}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{formatBDT(ex.amount)}</td>
                        {user.role === 'admin' && (
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(ex)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="খরচের রেকর্ড মুছবেন?"
        message={`"${deleteTarget?.title}" (${formatBDT(deleteTarget?.amount)}) মুছে ফেলতে চান?`}
        confirmLabel="মুছে ফেলুন"
        danger
        onConfirm={handleDeleteExp}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

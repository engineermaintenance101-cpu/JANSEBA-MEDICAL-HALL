import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Info,
  Camera,
  Upload,
  Trash2,
  ZoomIn,
  Download,
} from 'lucide-react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-50 flex flex-col gap-2 md:w-96 no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-3 px-4 py-3 rounded-lg border shadow-sm text-sm transition-all ${
            t.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : t.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />}
          {t.type === 'error' && <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />}
          {t.type === 'info' && <Info className="w-4 h-4 mt-0.5 shrink-0 text-sky-700" />}
          <p className="flex-1 leading-snug">{t.message}</p>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-current opacity-60 hover:opacity-100 p-0.5"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'নিশ্চিত করুন',
  cancelLabel = 'বাতিল',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4 no-print">
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-md w-full p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">{message}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors cursor-pointer ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200 mb-6 no-print">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
      <p className="text-base font-semibold text-slate-800">{title}</p>
      <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2.5 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
        {required && <span className="text-red-600 ml-0.5">*</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors min-h-[42px]';

export const btnPrimaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[42px]';

export const btnSecondaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 min-h-[42px]';

export const btnDangerCls =
  'inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4 overflow-y-auto no-print">
      <div className={`bg-white border border-slate-200 rounded-xl shadow-xl w-full ${maxWidth} my-auto max-h-[92vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function LoadingRows({ cols = 5, rows = 4 }: { cols?: number; rows?: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, j) => (
            <div key={j} className="h-4 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ))}
    </div>
  );
}

async function compressImageToDataUrl(file: File, maxWidth = 1400, quality = 0.74): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('সঠিক ইমেজ ফাইল নির্বাচন করুন।'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function PaperScanUploader({
  label,
  hint,
  images,
  onChange,
  maxFiles = 6,
  onError,
}: {
  label: string;
  hint?: string;
  images: string[];
  onChange: (next: string[]) => void;
  maxFiles?: number;
  onError?: (msg: string) => void;
}) {
  const [processing, setProcessing] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = maxFiles - images.length;
    if (remaining <= 0) {
      onError?.(`সর্বোচ্চ ${maxFiles} টি ছবি সংরক্ষণ করা যাবে।`);
      e.target.value = '';
      return;
    }
    setProcessing(true);
    try {
      const next = [...images];
      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith('image/')) {
          onError?.('শুধুমাত্র ছবির ফাইল (JPG, PNG, WEBP) আপলোড করুন।');
          continue;
        }
        const compressed = await compressImageToDataUrl(file);
        if (compressed.length > 1_900_000) {
          onError?.('ছবিটি অনেক বড়। দয়া করে ছোট বা পরিষ্কার ছবি নির্বাচন করুন।');
          continue;
        }
        next.push(compressed);
      }
      onChange(next);
    } catch (err) {
      onError?.((err as Error).message);
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-700">{label}</p>
          {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer min-h-[38px]">
            <Camera className="w-3.5 h-3.5" />
            <span>{processing ? 'প্রসেস হচ্ছে...' : 'ক্যামেরা দিয়ে স্ক্যান'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFiles}
              disabled={processing || images.length >= maxFiles}
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer min-h-[38px]">
            <Upload className="w-3.5 h-3.5" />
            <span>ছবি আপলোড</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFiles}
              disabled={processing || images.length >= maxFiles}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {images.map((src, idx) => (
            <div
              key={idx}
              className="relative group rounded-lg overflow-hidden border border-slate-200 bg-slate-50 aspect-[3/4]"
            >
              <img
                src={src}
                alt={`স্ক্যান পেপার ${idx + 1}`}
                onClick={() => setLightboxSrc(src)}
                className="w-full h-full object-cover cursor-pointer"
              />
              <button
                type="button"
                onClick={() => onChange(images.filter((_, i) => i !== idx))}
                aria-label="ছবি মুছুন"
                className="absolute top-1 right-1 p-1 rounded-md bg-red-600/90 text-white hover:bg-red-700 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxSrc(src)}
                aria-label="বড় করে দেখুন"
                className="absolute bottom-1 right-1 p-1 rounded-md bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {lightboxSrc && (
        <ImageLightboxModal src={lightboxSrc} title={label} onClose={() => setLightboxSrc(null)} />
      )}
    </div>
  );
}

export function ScanGallery({
  title,
  images,
}: {
  title: string;
  images?: string[];
}) {
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  if (!images || images.length === 0) return null;

  return (
    <div className="mt-2 space-y-1.5">
      <p className="text-[11px] font-medium text-slate-500">{title} ({images.length})</p>
      <div className="flex flex-wrap gap-2">
        {images.map((src, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setLightboxSrc(src)}
            className="relative w-16 h-20 sm:w-20 sm:h-24 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 hover:border-emerald-600 transition-colors cursor-pointer group"
          >
            <img
              src={src}
              alt={`${title} ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 flex items-center justify-center transition-colors">
              <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 drop-shadow" />
            </span>
          </button>
        ))}
      </div>
      {lightboxSrc && (
        <ImageLightboxModal src={lightboxSrc} title={title} onClose={() => setLightboxSrc(null)} />
      )}
    </div>
  );
}

export function ImageLightboxModal({
  src,
  title,
  onClose,
}: {
  src: string;
  title: string;
  onClose: () => void;
}) {
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = src;
    a.download = `janseba_scan_${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/85 flex flex-col p-3 sm:p-6 no-print"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between text-white pb-3 max-w-5xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-medium truncate pr-4">{title}</p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 bg-white/15 hover:bg-white/25 rounded-lg cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div
        className="flex-1 flex items-center justify-center overflow-auto max-w-5xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={title}
          className="max-h-[82vh] w-auto object-contain rounded-lg bg-white shadow-2xl"
        />
      </div>
    </div>
  );
}


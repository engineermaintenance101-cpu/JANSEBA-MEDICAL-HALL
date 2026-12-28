import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, User, Award, Hash, AlertCircle } from 'lucide-react';
import { apiRequest, setAuthToken } from '../api';
import { AuthUser, ChamberSettings } from '../types';
import { btnPrimaryCls, Field, inputCls } from './UI';

const DEFAULT_LOGO = '/src/assets/images/janseba_medical_logo_1798462142387.jpg';
const LOGIN_BANNER = '/src/assets/images/clinic_login_banner_1798462144879.jpg';

interface AuthScreenProps {
  needsSetup: boolean;
  chamberNameBn: string;
  chamberNameEn: string;
  sessionMessage?: string;
  onAuthenticated: (user: AuthUser, settings: ChamberSettings) => void;
}

export default function AuthScreen({
  needsSetup,
  chamberNameBn,
  chamberNameEn,
  sessionMessage,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [qualification, setQualification] = useState('Diploma in Medical Faculty');
  const [regNo, setRegNo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isRegistration = needsSetup || mode === 'signup';

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isRegistration) {
      if (!name.trim()) {
        setError('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।');
        return;
      }
      if (password.length < 6) {
        setError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (password !== confirmPassword) {
        setError('উভয় পাসওয়ার্ড মিলছে না।');
        return;
      }
    }
    setLoading(true);
    try {
      const endpoint = needsSetup
        ? '/api/auth/setup'
        : mode === 'signup'
        ? '/api/auth/signup'
        : '/api/auth/login';
      const payload = isRegistration
        ? { name, email, password, qualification, regNo }
        : { email, password };
      const res = await apiRequest<{
        token: string;
        user: AuthUser;
        settings: ChamberSettings;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res?.token || !res?.user || !res?.settings) {
        throw new Error('সার্ভার থেকে সঠিক ব্যবহারকারীর তথ্য পাওয়া যায়নি। সার্ভার সংযোগ যাচাই করুন।');
      }
      setAuthToken(res.token);
      onAuthenticated(res.user, res.settings);
    } catch (err) {
      setError(
        (err as Error).message ||
          (isRegistration ? 'অ্যাকাউন্ট তৈরি করা যায়নি।' : 'সাইন-ইন সম্পন্ন করা যায়নি।')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-stretch">
      {/* Left visual panel on desktop */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-emerald-900 overflow-hidden">
        <img
          src={LOGIN_BANNER}
          alt="জনসেবা মেডিকেল হল চেম্বার ও ফার্মেসি"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-emerald-950/45 to-slate-950/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3">
            <img
              src={DEFAULT_LOGO}
              alt="লোগো"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-cover bg-white p-0.5"
            />
            <div>
              <p className="text-lg font-bold tracking-tight leading-tight">{chamberNameBn}</p>
              <p className="text-xs text-sky-200">{chamberNameEn}</p>
            </div>
          </div>

          <div className="max-w-md space-y-4">
            <h1 className="text-3xl font-bold leading-snug">
              মেডিকেল চেম্বার ও ফার্মেসি ব্যবস্থাপনার নির্ভরযোগ্য সমাধান
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              রোগীর পূর্ণাঙ্গ চিকিৎসা ইতিহাস, পরামর্শ রেকর্ড, প্রেসক্রিপশন, ওষুধের স্টক ও মেয়াদোত্তীর্ণ সতর্কতা, বিক্রয় রসিদ এবং দৈনিক আয়-ব্যয় হিসাব — সবকিছু এক জায়গায় সুরক্ষিতভাবে সংরক্ষণ করুন।
            </p>
            <div className="pt-3 border-t border-white/20 text-xs text-sky-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>পাসওয়ার্ড এনক্রিপ্টেড ও রোল-ভিত্তিক প্রবেশাধিকার নিয়ন্ত্রণ</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <img
              src={DEFAULT_LOGO}
              alt="জনসেবা মেডিকেল হল"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-cover bg-white border border-slate-200 p-0.5"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">{chamberNameBn}</h1>
              <p className="text-xs text-slate-500">Medical &amp; Pharmacy Management System</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
            {!needsSetup && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 px-3 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  লগইন
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2 px-3 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  নতুন সাইন আপ
                </button>
              </div>
            )}

            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">
                {needsSetup
                  ? 'প্রাথমিক অ্যাডমিন অ্যাকাউন্ট তৈরি'
                  : mode === 'signup'
                  ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                  : 'সিস্টেমে লগইন করুন'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {needsSetup
                  ? 'প্রথমবার ব্যবহারের জন্য অ্যাডমিনিস্ট্রেটরের তথ্য ও নিরাপদ পাসওয়ার্ড সেট করুন।'
                  : mode === 'signup'
                  ? 'নতুন অ্যাকাউন্ট তৈরি করে সিস্টেমে প্রবেশ করুন। নতুন অ্যাকাউন্ট সাধারণত স্টাফ (Staff) সুবিধা নিয়ে তৈরি হবে।'
                  : 'রোগীর তথ্য ও ফার্মেসি পরিচালনা করতে আপনার ইমেইল ও পাসওয়ার্ড দিন।'}
              </p>
            </div>

            {sessionMessage && (
              <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
                <span>{sessionMessage}</span>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegistration && (
                <Field label={needsSetup ? 'অ্যাডমিন / চিকিৎসকের পূর্ণ নাম' : 'পূর্ণ নাম'} required>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="যেমন: ডা. মোঃ ..."
                      className={`${inputCls} pl-10`}
                    />
                  </div>
                </Field>
              )}

              <Field label="ইমেইল ঠিকানা" required>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@janseba.com"
                    className={`${inputCls} pl-10`}
                  />
                </div>
              </Field>

              <Field label="পাসওয়ার্ড" required>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={isRegistration ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${inputCls} pl-10`}
                  />
                </div>
              </Field>

              {isRegistration && (
                <>
                  <Field label="পাসওয়ার্ড নিশ্চিত করুন" required>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="পুনরায় পাসওয়ার্ড দিন"
                        className={`${inputCls} pl-10`}
                      />
                    </div>
                  </Field>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="যোগ্যতা (Qualification)">
                      <div className="relative">
                        <Award className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          value={qualification}
                          onChange={(e) => setQualification(e.target.value)}
                          className={`${inputCls} pl-10`}
                        />
                      </div>
                    </Field>
                    <Field label="রেজিস্ট্রেশন নম্বর">
                      <div className="relative">
                        <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          value={regNo}
                          onChange={(e) => setRegNo(e.target.value)}
                          placeholder="ঐচ্ছিক"
                          className={`${inputCls} pl-10`}
                        />
                      </div>
                    </Field>
                  </div>
                </>
              )}

              <button type="submit" disabled={loading} className={`${btnPrimaryCls} w-full mt-2`}>
                {loading
                  ? 'অপেক্ষা করুন...'
                  : needsSetup
                  ? 'অ্যাডমিন অ্যাকাউন্ট তৈরি ও প্রবেশ করুন'
                  : mode === 'signup'
                  ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                  : 'লগইন করুন'}
              </button>
            </form>

            {!needsSetup && (
              <div className="mt-5 text-center text-sm text-slate-600">
                {mode === 'login' ? (
                  <>
                    নতুন ব্যবহারকারী?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                    >
                      নতুন অ্যাকাউন্ট সাইন আপ করুন
                    </button>
                  </>
                ) : (
                  <>
                    ইতিমধ্যে অ্যাকাউন্ট আছে?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                    >
                      লগইন করুন
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  KeyRound,
  ArrowLeft,
  Sparkles,
  Lock,
  UserCheck,
  Phone,
  AlertCircle,
  GraduationCap
} from 'lucide-react';

export const LoginView: React.FC<{ onNavigate: (view: string) => void }> = ({ onNavigate }) => {
  const { loginStudent, verifyUnifiedCode, studentGatePassed, setStudentGatePassed } = useAuth();
  const { settings, toast } = usePlatform();

  // Unified Access Code State
  const [accessCode, setAccessCode] = useState('');
  const [gateLoading, setGateLoading] = useState(false);
  const [gateError, setGateError] = useState('');

  // Student Account Sign-in State (shown after student gate is unlocked)
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [studentLoading, setStudentLoading] = useState(false);

  // Handle Unified Single Code Entry
  const handleVerifyGate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) {
      setGateError('يرجى إدخال رمز الدخول');
      return;
    }
    setGateLoading(true);
    setGateError('');

    const res = await verifyUnifiedCode(accessCode.trim());
    setGateLoading(false);

    if (res.success) {
      if (res.role === 'admin') {
        onNavigate('admin-dashboard');
      }
    } else {
      setGateError(res.error || 'رمز الدخول المدخل غير صحيح');
    }
  };

  // Handle Student Account Sign In
  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !pin.trim()) {
      toast('يرجى كتابة رقم الهاتف وكلمة المرور', 'error');
      return;
    }
    setStudentLoading(true);
    const res = await loginStudent(identifier.trim(), pin.trim(), accessCode);
    setStudentLoading(false);
    if (res.success) {
      onNavigate('student-dashboard');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 bg-slate-900/95 border border-slate-800 p-8 rounded-3xl shadow-2xl backdrop-blur-xl">
        {/* Header Title */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 mb-4 shadow-lg shadow-indigo-500/10">
            <KeyRound className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">
            بوابة الدخول للمنصة
          </h2>
          <p className="mt-2 text-xs text-slate-400">
            {settings?.platform_name || 'منصة كود إديو التعليمية'}
          </p>
        </div>

        {!studentGatePassed ? (
          // Single Unified Input Gate
          <form onSubmit={handleVerifyGate} className="space-y-5">
            <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-900/50 text-xs text-indigo-200 leading-relaxed">
              <div className="flex items-center gap-2 font-bold text-indigo-300 mb-1">
                <Sparkles className="w-4 h-4" />
                <span>أدخل رمز الدخول للمنصة:</span>
              </div>
              أدخل رمز الوصول الخاص بك للدخول إلى حسابك أو لوحة التحكم.
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                رمز الدخول (Access Code):
              </label>
              <div className="relative">
                <input
                  type="password"
                  dir="ltr"
                  value={accessCode}
                  onChange={(e) => {
                    setAccessCode(e.target.value);
                    setGateError('');
                  }}
                  placeholder="••••••••••••"
                  autoFocus
                  className="w-full px-4 py-3.5 bg-slate-950 border border-slate-700 rounded-2xl text-white font-mono text-center tracking-widest text-lg focus:outline-none focus:border-indigo-500 transition-all shadow-inner"
                />
              </div>
              {gateError && (
                <div className="flex items-center gap-1.5 text-xs text-rose-400 mt-2 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{gateError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={gateLoading}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>{gateLoading ? 'جاري التحقق...' : 'دخول المنصة'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>
        ) : (
          // Student Account Sign In (Unlocked when student code is entered)
          <form onSubmit={handleStudentLogin} className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-xs text-emerald-300">
              <div className="flex items-center gap-2 font-medium">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>تم فتح بوابة الطلاب</span>
              </div>
              <button
                type="button"
                onClick={() => setStudentGatePassed(false)}
                className="text-[11px] underline text-slate-400 hover:text-white"
              >
                تغيير الرمز
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                رقم هاتف الطالب أو كود الطالب:
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-3.5" />
                <input
                  type="text"
                  dir="ltr"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="01012345678 أو STD-2026-001"
                  className="w-full pr-10 pl-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                كلمة المرور / الرمز السري:
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3.5" />
                <input
                  type="password"
                  dir="ltr"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••••"
                  className="w-full pr-10 pl-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={studentLoading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>{studentLoading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول إلى حسابي'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="text-center pt-2">
              <span className="text-xs text-slate-400">طالب جديد ليس لديك حساب؟ </span>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="text-xs font-bold text-indigo-400 hover:underline"
              >
                تسجيل حساب طالب جديد
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

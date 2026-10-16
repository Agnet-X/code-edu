import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  GraduationCap,
  User,
  Phone,
  Lock,
  Mail,
  CheckSquare,
  Square,
  ArrowLeft,
  KeyRound,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

const AVATAR_OPTIONS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&auto=format&fit=crop&q=80'
];

export const RegisterView: React.FC<{ onNavigate: (view: string) => void }> = ({ onNavigate }) => {
  const { registerStudent, storedStudentAccessCode } = useAuth();
  const { settings, toast } = usePlatform();

  const [accessCode, setAccessCode] = useState(storedStudentAccessCode || '');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0]);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accessCode.trim()) {
      toast('يرجى إدخال رمز الدخول المشترك للدفعة', 'error');
      return;
    }
    if (!fullName.trim() || fullName.trim().split(' ').length < 2) {
      toast('يرجى إدخال الاسم الثنائي أو الثلاثي للطالب بالكامل', 'error');
      return;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      toast('يرجى كتابة رقم هاتف صحيح للطالب', 'error');
      return;
    }
    if (!parentPhone.trim() || parentPhone.trim().length < 8) {
      toast('يرجى كتابة رقم هاتف ولي الأمر للمتابعة', 'error');
      return;
    }
    if (!pin.trim() || pin.trim().length < 4) {
      toast('كلمة المرور / الرمز السري يجب ألا يقل عن 4 خانات', 'error');
      return;
    }
    if (!agreeTerms) {
      toast('يجب الموافقة على شروط الاستخدام وسياسة الخصوصية للمنصة', 'error');
      return;
    }

    setLoading(true);
    const res = await registerStudent({
      access_code: accessCode.trim(),
      full_name: fullName.trim(),
      phone: phone.trim(),
      parent_phone: parentPhone.trim(),
      email: email ? email.trim() : undefined,
      pin: pin.trim(),
      avatar,
      agree_terms: agreeTerms
    });
    setLoading(false);

    if (res.success) {
      onNavigate('student-dashboard');
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-xl bg-slate-900/90 border border-slate-800 p-8 rounded-3xl shadow-2xl backdrop-blur-xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 mb-3 shadow-lg shadow-indigo-500/10">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">
            تسجيل حساب طالب جديد
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            انضم الآن إلى المنصة التعليمية لتعلم البرمجة وتطوير مهاراتك البرمجية
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Shared Access Code Field */}
          <div className="p-3.5 bg-indigo-950/40 border border-indigo-800/50 rounded-2xl">
            <label className="block text-xs font-bold text-indigo-300 mb-1 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
              <span>رمز الدخول الموحد للطلاب (Access Code):</span>
            </label>
            <input
              type="text"
              dir="ltr"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder="مثال: IP43421"
              className="w-full px-3 py-2 bg-slate-950 border border-indigo-500/30 rounded-xl text-white font-mono text-center tracking-widest text-sm focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                الاسم الثلاثي للطالب: <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: أحمد محمد علي"
                  className="w-full pr-9 pl-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Student Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                رقم هاتف الطالب: <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                <input
                  type="text"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full pr-9 pl-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Parent Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                رقم هاتف ولي الأمر: <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                <input
                  type="text"
                  dir="ltr"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="01098765432"
                  className="w-full pr-9 pl-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Optional Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                البريد الإلكتروني (اختياري):
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ahmed@example.com"
                  className="w-full pr-9 pl-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Individual PIN */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              كلمة المرور / الرمز السري الخاص بك: <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
              <input
                type="password"
                dir="ltr"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="اختر كلمة مرور من 4 خانات على الأقل (ستستخدمها لتسجيل الدخول لاحقاً)"
                className="w-full pr-9 pl-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Avatar selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              اختر الصورة الرمزية لحسابك:
            </label>
            <div className="flex items-center gap-3">
              {AVATAR_OPTIONS.map((img, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setAvatar(img)}
                  className={`w-11 h-11 rounded-full overflow-hidden border-2 transition-all ${
                    avatar === img
                      ? 'border-indigo-500 scale-110 shadow-md shadow-indigo-500/30 ring-2 ring-indigo-500/20'
                      : 'border-slate-800 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="Avatar" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Privacy & Terms checkbox */}
          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-400 select-none">
              <button
                type="button"
                onClick={() => setAgreeTerms(!agreeTerms)}
                className="mt-0.5 text-indigo-400 shrink-0"
              >
                {agreeTerms ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-600" />}
              </button>
              <span className="leading-relaxed">
                أوافق على{' '}
                <span className="text-indigo-300 font-semibold">شروط الاستخدام</span> و{' '}
                <span className="text-indigo-300 font-semibold">سياسة حماية البيانات والخصوصية</span> التابعة لمنصة{' '}
                {settings?.platform_name}.
              </span>
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-4 flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <span>{loading ? 'جاري إنشاء الحساب...' : 'إنشاء حساب الطالب والدخول'}</span>
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="text-center pt-2">
            <span className="text-xs text-slate-400">لديك حساب مسجل بالفعل؟ </span>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-xs font-bold text-indigo-400 hover:underline"
            >
              تسجيل الدخول
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

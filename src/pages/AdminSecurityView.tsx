import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  ShieldAlert,
  KeyRound,
  Lock,
  Radio,
  Trash2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';

export const AdminSecurityView: React.FC = () => {
  const [securityData, setSecurityData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = usePlatform();

  // Change Student Code Form
  const [newStudentCode, setNewStudentCode] = useState('');
  const [adminPasswordForStudent, setAdminPasswordForStudent] = useState('');
  const [savingStudentCode, setSavingStudentCode] = useState(false);

  // Change Admin Master Password Form
  const [currentAdminPass, setCurrentAdminPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [confirmAdminPass, setConfirmAdminPass] = useState('');
  const [savingAdminPass, setSavingAdminPass] = useState(false);

  const loadSecurity = async () => {
    setLoading(true);
    const res = await api.getSecuritySettings();
    if (res.success && res.data) {
      setSecurityData(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSecurity();
  }, []);

  const handleChangeStudentCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentCode.trim() || newStudentCode.length < 4) {
      toast('رمز الدخول الجديد يجب ألا يقل عن 4 خانات', 'error');
      return;
    }
    if (!adminPasswordForStudent.trim()) {
      toast('يرجى إدخال الرمز السري الحالي للإدارة لتأكيد العملية', 'error');
      return;
    }

    setSavingStudentCode(true);
    const res = await api.changeStudentAccessCode(newStudentCode.trim(), adminPasswordForStudent.trim());
    setSavingStudentCode(false);

    if (res.success) {
      toast('تم تحديث رمز الدخول المشترك للطلاب بنجاح!', 'success');
      setNewStudentCode('');
      setAdminPasswordForStudent('');
      loadSecurity();
    } else {
      toast(res.error || 'فشل تحديث رمز الطلاب', 'error');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdminPass.trim()) {
      toast('يرجى إدخال الرمز السري الحالي للإدارة', 'error');
      return;
    }
    if (!newAdminPass.trim() || newAdminPass.length < 6) {
      toast('الرمز السري الجديد يجب ألا يقل عن 6 خانات', 'error');
      return;
    }
    if (newAdminPass !== confirmAdminPass) {
      toast('تأكيد الرمز السري غير متطابق', 'error');
      return;
    }

    setSavingAdminPass(true);
    const res = await api.changeAdminPassword(currentAdminPass.trim(), newAdminPass.trim());
    setSavingAdminPass(false);

    if (res.success) {
      toast('تم تغيير الرمز السري للإدارة بنجاح!', 'success');
      setCurrentAdminPass('');
      setNewAdminPass('');
      setConfirmAdminPass('');
      loadSecurity();
    } else {
      toast(res.error || 'فشل تغيير الرمز السري للإدارة', 'error');
    }
  };

  const handleTerminateSession = async (sessionId: string) => {
    const res = await api.terminateSession(sessionId);
    if (res.success) {
      toast('تم إنهاء الجلسة بنجاح', 'success');
      loadSecurity();
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-4 border-b border-slate-800">
        <h1 className="text-2xl font-black text-white flex items-center gap-3">
          <ShieldAlert className="w-7 h-7 text-indigo-400" />
          <span>إدارة الأمان ورموز الدخول والجلسات النشطة</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          تغيير رمز دخول دفعة الطلاب، تحديث الرمز السري للمشرف، ومراقبة الجلسات المفتوحة.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* 1. Change Student Access Code */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-start gap-3">
            <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">تغيير رمز الدخول المشترك للطلاب</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                الرمز الذي يدخله الطلاب للوصول إلى بوابة التسجيل والدخول (افتراضياً: IP43421).
              </p>
            </div>
          </div>

          <form onSubmit={handleChangeStudentCode} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">
                رمز الدخول الجديد للطلاب (New Student Code):
              </label>
              <input
                type="text"
                dir="ltr"
                value={newStudentCode}
                onChange={(e) => setNewStudentCode(e.target.value)}
                placeholder="مثال: NEW_CODE_2026"
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-center tracking-widest text-sm focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">
                الرمز السري الحالي للإدارة (لتأكيد الصلاحية):
              </label>
              <input
                type="password"
                dir="ltr"
                value={adminPasswordForStudent}
                onChange={(e) => setAdminPasswordForStudent(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingStudentCode}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {savingStudentCode ? 'جاري التحديث...' : 'تحديث رمز دخول الطلاب'}
            </button>
          </form>

          {securityData?.student_code_updated_at && (
            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1 pt-2 border-t border-slate-800">
              <Clock className="w-3.5 h-3.5" />
              آخر تعديل للرمز: {new Date(securityData.student_code_updated_at).toLocaleString('ar-EG')}
            </div>
          )}
        </div>

        {/* 2. Change Admin Master Password */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-start gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-400">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">تغيير الرمز السري لمشرف المنصة</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                تحديث كلمة المرور الرئيسية للإدارة (افتراضياً: Abdullah2005###).
              </p>
            </div>
          </div>

          <form onSubmit={handleChangeAdminPassword} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">الرمز السري الحالي:</label>
              <input
                type="password"
                dir="ltr"
                value={currentAdminPass}
                onChange={(e) => setCurrentAdminPass(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">الرمز السري الجديد:</label>
              <input
                type="password"
                dir="ltr"
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">تأكيد الرمز السري الجديد:</label>
              <input
                type="password"
                dir="ltr"
                value={confirmAdminPass}
                onChange={(e) => setConfirmAdminPass(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingAdminPass}
              className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-indigo-600 hover:from-amber-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {savingAdminPass ? 'جاري الحفظ...' : 'تحديث الرمز السري للإدارة'}
            </button>
          </form>

          {securityData?.admin_code_updated_at && (
            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1 pt-2 border-t border-slate-800">
              <Clock className="w-3.5 h-3.5" />
              آخر تعديل للرمز: {new Date(securityData.admin_code_updated_at).toLocaleString('ar-EG')}
            </div>
          )}
        </div>
      </div>

      {/* 3. Active HTTP Sessions Monitor */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400" />
              <span>الجلسات النشطة حالياً على الخادم</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              مراقبة الجلسات المتصلة وإمكانية طرد أو إنهاء أي جلسة مشبوهة.
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
            {securityData?.active_sessions_count || 0} جلسات نشطة
          </span>
        </div>

        <div className="divide-y divide-slate-800 text-xs">
          {securityData?.sessions?.map((sess: any) => (
            <div key={sess.id} className="py-3 flex items-center justify-between">
              <div>
                <span className="font-bold text-white">
                  {sess.role === 'admin' ? 'جلسة المشرف العام' : `جلسة طالب (${sess.user_id})`}
                </span>
                <div className="text-[10px] text-slate-500 font-mono">
                  IP: {sess.ip} • بدأت في: {sess.created_at?.slice(0, 16)}
                </div>
              </div>

              <button
                onClick={() => handleTerminateSession(sess.id)}
                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800"
                title="إنهاء الجلسة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

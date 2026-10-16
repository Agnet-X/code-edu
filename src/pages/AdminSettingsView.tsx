import React, { useState } from 'react';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  Settings,
  Save,
  User,
  Shield,
  Mail,
  Phone,
  Power,
  Sparkles,
  Lock,
  Bot,
  Key,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const AdminSettingsView: React.FC = () => {
  const { settings, updateSettings } = usePlatform();

  const [form, setForm] = useState({
    platform_name: settings?.platform_name || '',
    platform_subtitle: settings?.platform_subtitle || '',
    instructor_name: settings?.instructor_name || '',
    instructor_title: settings?.instructor_title || '',
    instructor_bio: settings?.instructor_bio || '',
    contact_email: settings?.contact_email || '',
    contact_phone: settings?.contact_phone || '',
    theme_color: settings?.theme_color || 'indigo',
    maintenance_mode: settings?.maintenance_mode || false,
    allow_registrations: settings?.allow_registrations ?? true,
    privacy_policy_text: settings?.privacy_policy_text || '',
    gemini_api_key: settings?.gemini_api_key || ''
  });

  const [showKey, setShowKey] = useState(false);

  React.useEffect(() => {
    if (settings) {
      setForm({
        platform_name: settings.platform_name || '',
        platform_subtitle: settings.platform_subtitle || '',
        instructor_name: settings.instructor_name || '',
        instructor_title: settings.instructor_title || '',
        instructor_bio: settings.instructor_bio || '',
        contact_email: settings.contact_email || '',
        contact_phone: settings.contact_phone || '',
        theme_color: settings.theme_color || 'indigo',
        maintenance_mode: settings.maintenance_mode || false,
        allow_registrations: settings.allow_registrations ?? true,
        privacy_policy_text: settings.privacy_policy_text || '',
        gemini_api_key: settings.gemini_api_key || ''
      });
    }
  }, [settings]);

  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateSettings(form);
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-slate-800">
        <h1 className="text-2xl font-black text-white flex items-center gap-3">
          <Settings className="w-7 h-7 text-indigo-400" />
          <span>إعدادات المنصة وهوية المدرب</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          تخصيص الاسم، الشعار، بيانات التواصل، حالة التسجيل ووضع الصيانة.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Platform Identity */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>الهوية والعلامة التجارية للمنصة</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم المنصة التعليمية:</label>
              <input
                type="text"
                value={form.platform_name}
                onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">الوصف المختصر للمنصة:</label>
              <input
                type="text"
                value={form.platform_subtitle}
                onChange={(e) => setForm({ ...form, platform_subtitle: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
            </div>
          </div>
        </div>

        {/* Instructor Profile */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-400" />
            <span>بيانات المدرب والمشرف الأكاديمي</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم المدرب الكامل:</label>
              <input
                type="text"
                value={form.instructor_name}
                onChange={(e) => setForm({ ...form, instructor_name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">المسمى المهني واللقب:</label>
              <input
                type="text"
                value={form.instructor_title}
                onChange={(e) => setForm({ ...form, instructor_title: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-300 mb-1">نبذة عن المدرب والخبرات:</label>
              <textarea
                rows={3}
                value={form.instructor_bio}
                onChange={(e) => setForm({ ...form, instructor_bio: e.target.value })}
                className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">البريد الإلكتروني للتواصل:</label>
              <input
                type="email"
                dir="ltr"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">رقم الهاتف / الواتساب:</label>
              <input
                type="text"
                dir="ltr"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>
          </div>
        </div>

        {/* Access and Registration Rules */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            <span>خيارات التسجيل وحالة المنصة</span>
          </h2>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-4 bg-slate-950 rounded-2xl border border-slate-800 cursor-pointer">
              <div>
                <span className="font-bold text-white block mb-0.5">فتح باب تسجيل الطلاب الجدد:</span>
                <span className="text-slate-400 text-[11px]">السماح للطلاب الجدد بإنشاء حسابات باستخدام رمز الدخول المشترك.</span>
              </div>
              <input
                type="checkbox"
                checked={form.allow_registrations}
                onChange={(e) => setForm({ ...form, allow_registrations: e.target.checked })}
                className="accent-indigo-500 w-5 h-5"
              />
            </label>

            <label className="flex items-center justify-between p-4 bg-slate-950 rounded-2xl border border-slate-800 cursor-pointer">
              <div>
                <span className="font-bold text-white block mb-0.5">وضع الصيانة (Maintenance Mode):</span>
                <span className="text-slate-400 text-[11px]">إيقاف وصول الطلاب مؤقتاً لتحديث الخوادم أو المناهج.</span>
              </div>
              <input
                type="checkbox"
                checked={form.maintenance_mode}
                onChange={(e) => setForm({ ...form, maintenance_mode: e.target.checked })}
                className="accent-rose-500 w-5 h-5"
              />
            </label>
          </div>
        </div>

        {/* Gemini AI & Smart Features Configuration */}
        <div className="bg-slate-900/80 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-indigo-400" />
              <span>محرك الذكاء الاصطناعي (Gemini 3.8 Flash)</span>
            </h2>
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>نظام التوليد والتصحيح الذاتي نشط 100%</span>
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            تعتمد المنصة على الذكاء الاصطناعي لتوليد اختبارات برمجية كاملة وتصحيح حلول الطلاب وإبداء التغذية الراجعة فوراً.
            المنصة مزودة بـ <strong>محرك ذكي احتياطي (Fallback Engine)</strong> يعمل دائماً حتى بدون مفتاح خارجي، ولكن لإطلاق أقصى قدرات نموذج <code className="text-indigo-300 font-mono">gemini-3.8-flash</code>، يمكنك لصق مفتاحك المجاني هنا.
          </p>

          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
            <label className="block font-bold text-slate-300 text-xs">
              مفتاح واجهة برمجة التطبيقات (Gemini API Key):
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  dir="ltr"
                  value={form.gemini_api_key}
                  onChange={(e) => setForm({ ...form, gemini_api_key: e.target.value })}
                  placeholder="AIzaSy..."
                  className="w-full pl-10 pr-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs focus:border-indigo-500"
                />
                <Key className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
              </div>
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold shrink-0 transition-colors"
              >
                {showKey ? 'إخفاء' : 'إظهار'}
              </button>
            </div>
            <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-1">
              <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>
                يمكنك الحصول على مفتاح مجاني تماماً خلال 30 ثانية من <strong>Google AI Studio</strong> (مجاناً وبدون بطاقة بنكية)، ثم لصقه هنا والضغط على حفظ.
              </span>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center justify-center gap-2 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ كافة التغييرات'}</span>
        </button>
      </form>
    </div>
  );
};

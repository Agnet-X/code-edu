import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { AuditLog } from '../types.ts';
import {
  Database,
  Download,
  Upload,
  RotateCcw,
  Activity,
  Calendar,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  RefreshCw,
  Server
} from 'lucide-react';

export const AdminReportsBackupView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [firebaseStatus, setFirebaseStatus] = useState<{
    connected: boolean;
    project_id?: string;
    database_id?: string;
  } | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [adminPasswordForRestore, setAdminPasswordForRestore] = useState('');
  const [adminPasswordForReset, setAdminPasswordForReset] = useState('');
  const [backupJson, setBackupJson] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { toast } = usePlatform();

  const loadData = async () => {
    setLoading(true);
    const [logsRes, fbRes] = await Promise.all([
      api.getAuditLogs(),
      api.getFirebaseStatus()
    ]);
    if (logsRes.success && logsRes.data) {
      setLogs(logsRes.data);
    }
    if (fbRes.success && fbRes.data) {
      setFirebaseStatus(fbRes.data);
    }
    setLoading(false);
  };

  const loadLogs = loadData;

  useEffect(() => {
    loadData();
  }, []);

  const handleSyncCloud = async () => {
    setSyncingCloud(true);
    const res = await api.syncFirebaseCloud();
    setSyncingCloud(false);
    if (res.success) {
      toast('تمت مزامنة كافة بيانات المنصة مع Firebase Firestore بنجاح تام!', 'success');
      loadData();
    } else {
      toast(res.error || 'فشلت المزامنة مع السحابة', 'error');
    }
  };

  const handleDownloadBackup = () => {
    window.location.href = '/api/admin/backup/export';
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        setBackupJson(text);
        toast('تم قراءة ملف النسخة الاحتياطية بنجاح. يرجى إدخال الرمز السري لتأكيد الاستعادة.', 'info');
      } catch (err) {
        toast('فشل قراءة الملف', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupJson.trim()) {
      toast('يرجى تحديد أو لصق بيانات النسخة الاحتياطية', 'error');
      return;
    }
    if (!adminPasswordForRestore.trim()) {
      toast('الرمز السري للإدارة مطلوب لتأكيد عملية الاستعادة', 'error');
      return;
    }

    try {
      const parsed = JSON.parse(backupJson);
      setRestoring(true);
      const res = await api.restoreDatabaseBackup(parsed, adminPasswordForRestore.trim());
      setRestoring(false);

      if (res.success) {
        toast('تم استعادة قاعدة البيانات بنجاح تام!', 'success');
        setAdminPasswordForRestore('');
        setBackupJson('');
        loadLogs();
      } else {
        toast(res.error || 'فشلت عملية الاستعادة', 'error');
      }
    } catch (err) {
      toast('تنسيق ملف النسخة الاحتياطية غير صالح (Invalid JSON)', 'error');
    }
  };

  const handleResetDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPasswordForReset.trim()) {
      toast('يرجى إدخال الرمز السري للإدارة', 'error');
      return;
    }
    if (!confirm('تحذير: سيتم إعادة ضبط كافة البيانات إلى الحالة الافتراضية الأولية. هل أنت متأكد؟')) {
      return;
    }

    setResetting(true);
    const res = await api.resetDemoData(adminPasswordForReset.trim());
    setResetting(false);

    if (res.success) {
      toast('تمت إعادة تعيين البيانات النموذجية بنجاح!', 'success');
      setAdminPasswordForReset('');
      loadLogs();
    } else {
      toast(res.error || 'فشلت عملية إعادة الضبط', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-4 border-b border-slate-800">
        <h1 className="text-2xl font-black text-white flex items-center gap-3">
          <Database className="w-7 h-7 text-indigo-400" />
          <span>سجل العمليات والتقارير والنسخ الاحتياطي</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          تنزيل نسخ احتياطية كاملة، استعادة البيانات، ومراجعة سجل الأنشطة والعمليات الأمنية في المنصة.
        </p>
      </div>

      {/* Firebase Cloud Firestore Card */}
      <div className="bg-gradient-to-br from-indigo-950/40 via-slate-900/90 to-slate-900 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
              <Cloud className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-black text-white">قاعدة البيانات السحابية الدائمة (Firebase Cloud Firestore)</h2>
                {firebaseStatus?.connected ? (
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>متصل ونشط 24/7</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold">
                    <span>قيد الإعداد</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed max-w-2xl">
                تم ربط المنصة بسحابة Google Firebase Firestore لحفظ كافة بيانات الطلاب، المناهج، الشروحات، الكتب والدرجات تلقائياً.
                لن تفقد بياناتك بعد اليوم حتى لو أُعيد تشغيل الخادم السحابي أو تم تحديث المشروع.
              </p>
              {firebaseStatus?.project_id && (
                <div className="flex flex-wrap items-center gap-3 mt-3 text-[11px] font-mono text-slate-400">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">
                    مشروع جوجل: <strong className="text-indigo-300 font-bold">{firebaseStatus.project_id}</strong>
                  </span>
                  {firebaseStatus?.database_id && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">
                      قاعدة البيانات: <strong className="text-emerald-300 font-bold">{firebaseStatus.database_id}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <button
              onClick={handleSyncCloud}
              disabled={syncingCloud}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${syncingCloud ? 'animate-spin' : ''}`} />
              <span>{syncingCloud ? 'جاري المزامنة مع السحابة...' : 'مزامنة فورية مع السحابة'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Download Backup */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400">
              <Download className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">تنزيل نسخة احتياطية كاملة (JSON Snapshot)</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                تصدير كافة سجلات الطلاب، المناهج، الدروس، الاختبارات، الدرجات وسجل الأنشطة.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleDownloadBackup}
              className="flex items-center justify-center gap-2 w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تنزيل ملف النسخة الاحتياطية (.json)</span>
            </button>
          </div>
        </div>

        {/* Restore Backup */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-400">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">استعادة قاعدة البيانات من ملف نسخة</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                استرجاع بيانات المنصة السابقة من ملف .json موثوق.
              </p>
            </div>
          </div>

          <form onSubmit={handleRestore} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">اختر ملف النسخة الاحتياطية:</label>
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="w-full text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-950 file:text-indigo-400 hover:file:bg-slate-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">الرمز السري للإدارة (لتأكيد الاستعادة):</label>
              <input
                type="password"
                dir="ltr"
                value={adminPasswordForRestore}
                onChange={(e) => setAdminPasswordForRestore(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={restoring || !backupJson}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {restoring ? 'جاري الاستعادة...' : 'تأكيد واستعادة البيانات'}
            </button>
          </form>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-400" />
              <span>سجل التدقيق والأحداث الشامل (Audit Logs)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              توثيق دقيق لكافة عمليات الدخول، تصحيح الاختبارات، تعديل الدروس والرموز الأمنية.
            </p>
          </div>

          <button
            onClick={loadLogs}
            className="p-2 text-slate-400 hover:text-white rounded-xl bg-slate-950 border border-slate-800"
            title="تحديث السجل"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-bold uppercase">
              <tr>
                <th className="py-3 px-3">الوقت</th>
                <th className="py-3 px-3">الطرف الفاعل</th>
                <th className="py-3 px-3">نوع الإجراء</th>
                <th className="py-3 px-3">تفاصيل العملية</th>
                <th className="py-3 px-3 text-center">عنوان IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">جاري تحميل السجلات...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">لا توجد سجلات بعد</td>
                </tr>
              ) : (
                logs.slice(0, 100).map(log => (
                  <tr key={log.id} className="hover:bg-slate-800/40 font-mono text-[11px]">
                    <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('ar-EG')}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200 font-bold">
                      {log.actor_name} <span className="text-slate-500 text-[10px]">({log.actor_type})</span>
                    </td>
                    <td className="py-2.5 px-3 text-indigo-400 font-bold">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 font-sans text-xs">
                      {log.details}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-500">
                      {log.ip_address}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

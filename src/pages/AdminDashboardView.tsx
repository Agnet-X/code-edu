import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import {
  Users,
  BookOpen,
  FileCheck2,
  Trophy,
  GraduationCap,
  Clock,
  ShieldAlert,
  ArrowUpRight,
  TrendingUp,
  Activity
} from 'lucide-react';

export const AdminDashboardView: React.FC<{ onNavigateTab: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadOverview = async () => {
      setLoading(true);
      const res = await api.getAdminOverview();
      if (res.success && res.data) {
        setData(res.data);
      }
      setLoading(false);
    };
    loadOverview();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400">جاري تحميل لوحة المؤشرات الإدارية...</p>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const recentRegistrations = data?.recentRegistrations || [];
  const recentAudit = data?.recentAudit || [];

  return (
    <div className="space-y-8">
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div
          onClick={() => onNavigateTab('admin-students')}
          className="bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 p-5 rounded-2xl shadow-lg cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">إجمالي الطلاب</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-all">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">{metrics.totalStudents || 0}</div>
          <p className="text-[11px] text-emerald-400 mt-2 font-medium">
            {metrics.activeStudents || 0} حساب نشط
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('admin-courses')}
          className="bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 p-5 rounded-2xl shadow-lg cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">المحتوى التعليمي</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 group-hover:bg-cyan-600 group-hover:text-white transition-all">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">{metrics.totalLessons || 0}</div>
          <p className="text-[11px] text-slate-400 mt-2">
            موزعة على {metrics.totalCourses || 0} مسارات تعليمية
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('admin-grading')}
          className="bg-slate-900/80 border border-slate-800 hover:border-amber-500/50 p-5 rounded-2xl shadow-lg cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">بانتظار التصحيح اليدوي</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition-all">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-amber-400">{metrics.pendingGrading || 0}</div>
          <p className="text-[11px] text-slate-400 mt-2">إجابة مقالية/كود برمجية</p>
        </div>

        <div
          onClick={() => onNavigateTab('admin-exams')}
          className="bg-slate-900/80 border border-slate-800 hover:border-purple-500/50 p-5 rounded-2xl shadow-lg cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">نسبة الاجتياز العامة</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 group-hover:bg-purple-600 group-hover:text-white transition-all">
              <Trophy className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-purple-400">{metrics.passRate || 0}%</div>
          <p className="text-[11px] text-slate-400 mt-2">
            متوسط الدرجات: {metrics.averageScore || 0}%
          </p>
        </div>
      </div>

      {/* Two Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Registrations Table */}
        <div className="lg:col-span-6 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" />
              <span>أحدث الطلاب المسجلين</span>
            </h2>
            <button
              onClick={() => onNavigateTab('admin-students')}
              className="text-xs text-indigo-400 hover:underline"
            >
              عرض الكل
            </button>
          </div>

          <div className="divide-y divide-slate-800">
            {recentRegistrations.map((s: any) => (
              <div key={s.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-200">{s.full_name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">{s.phone}</div>
                </div>
                <div className="text-left">
                  <span className="font-mono px-2 py-0.5 rounded bg-slate-950 text-indigo-300 border border-slate-800 text-[10px]">
                    {s.student_id}
                  </span>
                  <div className="text-[10px] text-slate-500 mt-0.5">{s.created_at?.slice(0, 10)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Audit Log Stream */}
        <div className="lg:col-span-6 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>سجل الأنشطة والأحداث الأمنية</span>
            </h2>
            <button
              onClick={() => onNavigateTab('admin-reports-backup')}
              className="text-xs text-indigo-400 hover:underline"
            >
              السجل الكامل
            </button>
          </div>

          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {recentAudit.map((log: any) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-300">{log.action}</span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {new Date(log.timestamp).toLocaleTimeString('ar-EG')}
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">{log.details}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

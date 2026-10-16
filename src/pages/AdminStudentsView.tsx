import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { Modal } from '../components/Modal.tsx';
import {
  Users,
  Search,
  Download,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Phone,
  Mail,
  Calendar,
  CheckCircle2,
  XCircle,
  Eye,
  RotateCcw
} from 'lucide-react';

export const AdminStudentsView: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showResetPinModal, setShowResetPinModal] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [updating, setUpdating] = useState(false);
  const { toast } = usePlatform();

  const loadStudents = async () => {
    setLoading(true);
    const res = await api.getAdminStudents(search, statusFilter);
    if (res.success && res.data) {
      setStudents(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadStudents();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadStudents();
  };

  const handleToggleStatus = async (studentId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    const res = await api.updateStudentStatus(studentId, nextStatus);
    if (res.success) {
      toast(nextStatus === 'active' ? 'تم تنشيط حساب الطالب' : 'تم تعليق حساب الطالب', 'success');
      loadStudents();
    } else {
      toast(res.error || 'فشل تعديل حالة الطالب', 'error');
    }
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !newPin || newPin.length < 4) {
      toast('كلمة المرور يجب ألا تقل عن 4 خانات', 'error');
      return;
    }
    setUpdating(true);
    const res = await api.resetStudentPin(selectedStudent.id, newPin.trim());
    setUpdating(false);

    if (res.success) {
      toast('تم إعادة تعيين كلمة مرور الطالب بنجاح', 'success');
      setShowResetPinModal(false);
      setNewPin('');
    } else {
      toast(res.error || 'فشل إعادة التعيين', 'error');
    }
  };

  const handleExportCSV = () => {
    window.location.href = '/api/admin/students-export';
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <Users className="w-7 h-7 text-indigo-400" />
            <span>إدارة شؤون الطلاب والحسابات</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            متابعة الطلاب المسجلين، التقدم الدراسي، تعديل الصلاحيات وإعادة تعيين الرموز السرية.
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold rounded-xl shadow-md transition-all self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4 text-indigo-400" />
          <span>تصدير تقرير الطلاب (CSV)</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
        <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم، رقم الهاتف، أو كود الطالب..."
              className="w-full pr-9 pl-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            بحث
          </button>
        </form>

        <div className="flex items-center gap-2">
          {['all', 'active', 'suspended'].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {s === 'all' ? 'جميع الطلاب' : s === 'active' ? 'النشطون' : 'المعلقون'}
            </button>
          ))}
        </div>
      </div>

      {/* Students Data Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-bold uppercase">
              <tr>
                <th className="py-3.5 px-4">الطالب والرمز</th>
                <th className="py-3.5 px-4">أرقام التواصل</th>
                <th className="py-3.5 px-4 text-center">التقدم الدراسي</th>
                <th className="py-3.5 px-4 text-center">متوسط الاختبارات</th>
                <th className="py-3.5 px-4 text-center">الحالة</th>
                <th className="py-3.5 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    جاري تحميل سجلات الطلاب...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    لا يوجد طلاب مطابقون للبحث
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold">
                          {st.full_name?.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-slate-200 text-sm">{st.full_name}</div>
                          <div className="text-[11px] font-mono text-indigo-400">{st.student_id}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5 text-[11px] font-mono">
                        <div className="text-slate-300">الطالب: {st.phone}</div>
                        <div className="text-slate-500">ولي الأمر: {st.parent_phone}</div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="font-bold text-slate-200">
                        {st.completedLessons} / {st.totalLessons}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        ({st.completionRate}%)
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="font-bold text-emerald-400">
                        {st.examsCount > 0 ? `${st.averageExamScore}%` : '—'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          st.status === 'active'
                            ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                            : 'bg-rose-950 text-rose-400 border-rose-800'
                        }`}
                      >
                        {st.status === 'active' ? 'نشط' : 'معلق'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => { setSelectedStudent(st); setShowDetailModal(true); }}
                          title="عرض تفاصيل الطالب"
                          className="p-1.5 text-slate-400 hover:text-indigo-400 rounded-lg hover:bg-slate-800"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => { setSelectedStudent(st); setShowResetPinModal(true); }}
                          title="إعادة تعيين كلمة المرور"
                          className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-800"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleToggleStatus(st.id, st.status)}
                          title={st.status === 'active' ? 'تعليق الحساب' : 'تنشيط الحساب'}
                          className={`p-1.5 rounded-lg hover:bg-slate-800 ${
                            st.status === 'active' ? 'text-slate-400 hover:text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          <ShieldAlert className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Detail Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title="الملف التفصيلي للطالب"
        maxWidth="lg"
      >
        {selectedStudent && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white text-xl font-bold">
                {selectedStudent.full_name?.charAt(0)}
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{selectedStudent.full_name}</h3>
                <div className="text-indigo-400 font-mono">{selectedStudent.student_id}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-950 rounded-xl">
                <span className="text-slate-500 block mb-0.5">رقم هاتف الطالب</span>
                <span className="font-mono text-slate-200">{selectedStudent.phone}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-xl">
                <span className="text-slate-500 block mb-0.5">رقم ولي الأمر</span>
                <span className="font-mono text-slate-200">{selectedStudent.parent_phone}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-xl">
                <span className="text-slate-500 block mb-0.5">البريد الإلكتروني</span>
                <span className="text-slate-200">{selectedStudent.email || 'غير مسجل'}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-xl">
                <span className="text-slate-500 block mb-0.5">تاريخ التسجيل</span>
                <span className="text-slate-200">{selectedStudent.created_at?.slice(0, 10)}</span>
              </div>
            </div>

            <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
              <h4 className="font-bold text-white">إحصائيات الأداء الأكاديمي</h4>
              <div className="flex justify-between text-slate-400">
                <span>الدروس المكتملة:</span>
                <span className="text-white font-bold">{selectedStudent.completedLessons} درس</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>متوسط نتائج الاختبارات:</span>
                <span className="text-emerald-400 font-bold">{selectedStudent.averageExamScore}%</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reset PIN Modal */}
      <Modal
        isOpen={showResetPinModal}
        onClose={() => setShowResetPinModal(false)}
        title="إعادة تعيين كلمة مرور الطالب"
        maxWidth="md"
      >
        <form onSubmit={handleResetPin} className="space-y-4">
          <p className="text-xs text-slate-400">
            أدخل كلمة المرور الجديدة للطالب ({selectedStudent?.full_name}):
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              كلمة المرور الجديدة:
            </label>
            <input
              type="text"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="مثال: 123456"
              className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowResetPinModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={updating}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md disabled:opacity-50"
            >
              {updating ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

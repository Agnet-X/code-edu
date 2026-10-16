import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { Exam } from '../types.ts';
import {
  FileCheck2,
  Clock,
  Trophy,
  AlertCircle,
  CheckCircle2,
  PlayCircle,
  Eye,
  RotateCcw
} from 'lucide-react';

interface ExamsListViewProps {
  onNavigate: (view: string, param?: string) => void;
}

export const ExamsListView: React.FC<ExamsListViewProps> = ({ onNavigate }) => {
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadExams = async () => {
    setLoading(true);
    const res = await api.getStudentExams();
    if (res.success && res.data) {
      setExams(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadExams();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400">جاري تحميل الاختبارات والتقييمات...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3">
            <FileCheck2 className="w-8 h-8 text-amber-400" />
            <span>الاختبارات والتقييمات الدورية</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            اختبارات قياس المستوى والتطبيقات العملية والبرمجية المعتمدة من المدرب.
          </p>
        </div>
      </div>

      {exams.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/40 rounded-3xl border border-slate-800">
          <FileCheck2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">لا توجد اختبارات منشورة حالياً</h3>
          <p className="text-xs text-slate-400 mt-1">سيتم إشعارك فور إطلاق أي اختبار جديد من قبل المدرب</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {exams.map(exam => {
            const hasAttempts = exam.attempts?.length > 0;
            const latestAttempt = hasAttempts ? exam.attempts[exam.attempts.length - 1] : null;

            return (
              <div
                key={exam.id}
                className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-6 hover:border-slate-700 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-800">
                      {exam.course_title || 'عام'}
                    </span>

                    {exam.passed ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ناجح (اجتياز)
                      </span>
                    ) : hasAttempts ? (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-950 text-amber-400 border border-amber-800">
                        تمت التجربة ({exam.best_score}/{exam.total_points})
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        جديد (لم يُجرى)
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-white mb-2">{exam.title}</h2>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-4">
                    {exam.description}
                  </p>

                  <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-slate-950 border border-slate-800/80 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-slate-500 mb-0.5 flex items-center justify-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        المدة
                      </div>
                      <div className="font-bold text-slate-200">{exam.time_limit_minutes} دقيقة</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 mb-0.5">الدرجة الكلية</div>
                      <div className="font-bold text-indigo-400">{exam.total_points} درجة</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 mb-0.5">درجة النجاح</div>
                      <div className="font-bold text-emerald-400">{exam.passing_score} درجة</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>المحاولات المستهلكة:</span>
                    <span className="font-bold text-slate-200">
                      {exam.attempts_count} من {exam.max_attempts}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {latestAttempt && (
                      <button
                        onClick={() => onNavigate('exam-result', latestAttempt.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-all"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>عرض النتيجة</span>
                      </button>
                    )}

                    {exam.can_attempt ? (
                      <button
                        onClick={() => onNavigate('exam-attempt', exam.id)}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                      >
                        {hasAttempts ? <RotateCcw className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                        <span>{hasAttempts ? 'إعادة المحاولة' : 'بدء الاختبار الآن'}</span>
                      </button>
                    ) : (
                      <div className="flex-1 text-center py-2 text-xs text-slate-500 bg-slate-950 rounded-xl border border-slate-800">
                        استنفدت المحاولات المتاحة
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

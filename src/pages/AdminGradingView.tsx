import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { Modal } from '../components/Modal.tsx';
import {
  GraduationCap,
  Eye,
  CheckCircle2,
  Clock,
  Send,
  AlertCircle,
  FileCode2,
  User,
  Sparkles,
  Bot,
  Wand2
} from 'lucide-react';

export const AdminGradingView: React.FC = () => {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedAttempt, setSelectedAttempt] = useState<any | null>(null);
  const [showGradingModal, setShowGradingModal] = useState(false);
  const [gradeGrades, setGradeGrades] = useState<Record<string, { score_awarded: number; feedback: string }>>({});
  const [generalFeedback, setGeneralFeedback] = useState('');
  const [releaseNow, setReleaseNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [aiLoadingMap, setAiLoadingMap] = useState<Record<string, boolean>>({});
  const { toast } = usePlatform();

  const loadSubmissions = async () => {
    setLoading(true);
    const res = await api.getAdminSubmissions(statusFilter);
    if (res.success && res.data) {
      setSubmissions(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSubmissions();
  }, [statusFilter]);

  const openGrading = async (attempt: any) => {
    const res = await api.getSubmissionDetails(attempt.id);
    if (res.success && res.data) {
      setSelectedAttempt(res.data);
      const grades: any = {};
      res.data.attempt?.answers?.forEach((a: any) => {
        grades[a.question_id] = {
          score_awarded: a.score_awarded || 0,
          feedback: a.manual_feedback || ''
        };
      });
      setGradeGrades(grades);
      setGeneralFeedback(res.data.attempt?.feedback_general || '');
      setShowGradingModal(true);
    }
  };

  // AI Auto-Grading for individual question
  const handleAiGradeQuestion = async (qId: string, studentAnswer: string) => {
    setAiLoadingMap(prev => ({ ...prev, [qId]: true }));
    const res = await api.gradeSubmissionAI({
      question_id: qId,
      student_answer: studentAnswer,
      attempt_id: selectedAttempt?.attempt?.id
    });
    setAiLoadingMap(prev => ({ ...prev, [qId]: false }));

    if (res.success && res.data) {
      const aiData = res.data;
      setGradeGrades(prev => ({
        ...prev,
        [qId]: {
          score_awarded: aiData.score_awarded,
          feedback: aiData.feedback
        }
      }));
      toast('تم تحليل الإجابة وتعبئة الدرجة المقترحة والملاحظات بالذكاء الاصطناعي ✨', 'success');
    } else {
      toast(res.error || 'تعذر التقييم التلقائي بالذكاء الاصطناعي', 'error');
    }
  };

  const handleSaveGrades = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAttempt) return;

    setSubmitting(true);
    const formattedGrades = Object.keys(gradeGrades).map(qId => ({
      question_id: qId,
      score_awarded: gradeGrades[qId].score_awarded,
      feedback: gradeGrades[qId].feedback
    }));

    const res = await api.gradeSubmission(selectedAttempt.attempt.id, {
      answer_grades: formattedGrades,
      feedback_general: generalFeedback,
      release_now: releaseNow
    });
    setSubmitting(false);

    if (res.success) {
      toast('تم حفظ التصحيح واعتماد درجات الطالب بنجاح', 'success');
      setShowGradingModal(false);
      loadSubmissions();
    } else {
      toast(res.error || 'فشل حفظ التصحيح', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <GraduationCap className="w-7 h-7 text-indigo-400" />
            <span>طابور التصحيح والمساعد الذكي (AI Auto-Grader)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            تصحيح الإجابات المقالية والبرمجية مع ميزة التحليل الذكي للحلول وإبداء التغذية الراجعة فوراً.
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          {['all', 'submitted', 'graded'].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {s === 'all' ? 'جميع التسليمات' : s === 'submitted' ? 'بانتظار المراجعة' : 'المعتمدة'}
            </button>
          ))}
        </div>
      </div>

      {/* Submissions Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-bold uppercase">
              <tr>
                <th className="py-3.5 px-4">الطالب</th>
                <th className="py-3.5 px-4">الاختبار</th>
                <th className="py-3.5 px-4 text-center">المحاولة</th>
                <th className="py-3.5 px-4 text-center">الدرجة الحالية</th>
                <th className="py-3.5 px-4 text-center">الحالة</th>
                <th className="py-3.5 px-4 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    جاري تحميل التسليمات...
                  </td>
                </tr>
              ) : submissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    لا توجد تسليمات في هذا القسم حالياً
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white">
                      <div>{sub.student_name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{sub.student_id_code}</div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-300">
                      {sub.exam_title}
                    </td>

                    <td className="py-3.5 px-4 text-center text-slate-400 font-mono">
                      #{sub.attempt_number}
                    </td>

                    <td className="py-3.5 px-4 text-center font-bold text-sm">
                      <span className={sub.passed ? 'text-emerald-400' : 'text-amber-400'}>
                        {sub.total_score} / {sub.exam_total_points}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          sub.status === 'graded'
                            ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                            : 'bg-amber-950 text-amber-400 border-amber-800'
                        }`}
                      >
                        {sub.status === 'graded' ? 'تم الاعتماد' : 'بانتظار المراجعة'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => openGrading(sub)}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 mx-auto"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>{sub.status === 'graded' ? 'مراجعة الدرجات' : 'بدء التصحيح'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grading Detail Modal */}
      {selectedAttempt && (
        <Modal
          isOpen={showGradingModal}
          onClose={() => setShowGradingModal(false)}
          title={`مراجعة وتصحيح تسليم الطالب: ${selectedAttempt.student?.full_name}`}
          maxWidth="4xl"
        >
          <form onSubmit={handleSaveGrades} className="space-y-6 text-xs">
            {/* Header info */}
            <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-slate-400 block mb-0.5">الاختبار:</span>
                <span className="text-sm font-bold text-white">{selectedAttempt.exam?.title}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">الدرجة الكلية للاختبار:</span>
                <span className="text-sm font-bold text-indigo-400">{selectedAttempt.exam?.total_points} درجة</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">درجة النجاح:</span>
                <span className="text-sm font-bold text-emerald-400">{selectedAttempt.exam?.passing_score} درجة</span>
              </div>
            </div>

            {/* Questions list */}
            <div className="space-y-6 max-h-[50vh] overflow-y-auto pr-1">
              {selectedAttempt.attempt?.answers?.map((ans: any, idx: number) => {
                const q = ans.question;
                if (!q) return null;
                const currentGrade = gradeGrades[q.id] || { score_awarded: 0, feedback: '' };
                const isAiGrading = aiLoadingMap[q.id] || false;

                const studentAnsText = q.type === 'code' ? ans.code_submission : ans.answer_text || ans.selected_option_id;

                return (
                  <div key={ans.id || idx} className="p-5 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-800 gap-2">
                      <span className="font-bold text-indigo-400">
                        السؤال {idx + 1} ({q.type}): {q.question_text}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400 font-bold">الدرجة: {q.points}</span>

                        {/* AI Grading Button for Essay & Code Questions */}
                        {(q.type === 'essay' || q.type === 'code' || q.type === 'short_answer') && (
                          <button
                            type="button"
                            onClick={() => handleAiGradeQuestion(q.id, studentAnsText)}
                            disabled={isAiGrading}
                            className="flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-purple-600/30 to-indigo-600/30 hover:from-purple-600 hover:to-indigo-600 text-purple-200 hover:text-white border border-purple-500/40 rounded-lg text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Sparkles className={`w-3.5 h-3.5 text-amber-300 ${isAiGrading ? 'animate-spin' : ''}`} />
                            <span>{isAiGrading ? 'جاري التحليل...' : 'تصحيح ذكي (AI)'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Student Submitted Answer */}
                    <div className="p-3 bg-slate-900 rounded-xl space-y-1">
                      <span className="font-bold text-slate-400 block">إجابة الطالب:</span>
                      {q.type === 'code' ? (
                        <pre className="font-mono text-emerald-300 p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs overflow-x-auto" dir="ltr">
                          {ans.code_submission || 'لا يوجد كود مرسل'}
                        </pre>
                      ) : q.type === 'multiple_choice' || q.type === 'true_false' ? (
                        <span className="text-slate-200 font-bold">
                          {q.options?.find((o: any) => o.id === ans.selected_option_id)?.text || 'لم تتم الإجابة'}
                        </span>
                      ) : (
                        <p className="text-slate-200 font-medium whitespace-pre-wrap">{ans.answer_text || 'لا توجد إجابة'}</p>
                      )}
                    </div>

                    {/* Teacher grading inputs for this question */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">الدرجة الممنوحة:</label>
                        <input
                          type="number"
                          min="0"
                          max={q.points}
                          value={currentGrade.score_awarded}
                          onChange={(e) => {
                            setGradeGrades({
                              ...gradeGrades,
                              [q.id]: {
                                ...currentGrade,
                                score_awarded: Math.min(Math.max(0, Number(e.target.value)), q.points)
                              }
                            });
                          }}
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-bold text-sm"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-bold text-slate-300 mb-1">توجيهات وملاحظات للطالب:</label>
                        <input
                          type="text"
                          value={currentGrade.feedback}
                          onChange={(e) => {
                            setGradeGrades({
                              ...gradeGrades,
                              [q.id]: {
                                ...currentGrade,
                                feedback: e.target.value
                              }
                            });
                          }}
                          placeholder="ملاحظات وتوجيهات على إجابة السؤال..."
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* General Feedback & Release Switch */}
            <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">التقييم والملاحظات العامة للطالب:</label>
                <textarea
                  rows={2}
                  value={generalFeedback}
                  onChange={(e) => setGeneralFeedback(e.target.value)}
                  placeholder="كلمة تشجيعية أو ملاحظات عامة حول مستوى الطالب..."
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={releaseNow}
                  onChange={(e) => setReleaseNow(e.target.checked)}
                  className="accent-indigo-500 w-4 h-4"
                />
                <span className="font-bold">إعلان النتيجة ونموذج الإجابة للطالب فوراً</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowGradingModal(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'جاري الحفظ...' : 'اعتماد وحفظ الدرجات'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

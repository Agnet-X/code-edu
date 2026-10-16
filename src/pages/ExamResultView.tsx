import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { api } from '../services/api.ts';
import {
  Trophy,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  AlertCircle,
  FileText,
  RotateCcw,
  Sparkles
} from 'lucide-react';

interface ExamResultProps {
  attemptId: string;
  onNavigate: (view: string, param?: string) => void;
}

export const ExamResultView: React.FC<ExamResultProps> = ({ attemptId, onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadResult = async () => {
      setLoading(true);
      const res = await api.getExamResult(attemptId);
      if (res.success && res.data) {
        setData(res.data);
        if (res.data.attempt?.passed) {
          try {
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 }
            });
          } catch {}
        }
      }
      setLoading(false);
    };
    loadResult();
  }, [attemptId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400">جاري استخراج تقرير نتائج الاختبار...</p>
      </div>
    );
  }

  if (!data?.attempt) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center">
        <AlertCircle className="w-12 h-12 text-rose-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white">لم يتم العثور على نتيجة الاختبار</h3>
        <button
          onClick={() => onNavigate('exams-list')}
          className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold"
        >
          العودة لقائمة الاختبارات
        </button>
      </div>
    );
  }

  const { attempt, exam } = data;
  const isGraded = attempt.status === 'graded';
  const percentage = Math.round((attempt.total_score / (exam.total_points || 100)) * 100);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => onNavigate('exams-list')}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للاختبارات</span>
        </button>

        <span className="text-xs font-mono text-slate-500">
          تاريخ التسليم: {attempt.submitted_at?.slice(0, 10)}
        </span>
      </div>

      {/* Result Hero Card */}
      <div
        className={`rounded-3xl p-8 border text-center relative overflow-hidden shadow-2xl ${
          attempt.passed
            ? 'bg-gradient-to-b from-emerald-950/60 to-slate-900 border-emerald-500/40 shadow-emerald-950/50'
            : 'bg-gradient-to-b from-rose-950/60 to-slate-900 border-rose-500/40 shadow-rose-950/50'
        }`}
      >
        <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-4 shadow-xl border-2">
          {attempt.passed ? (
            <div className="w-full h-full rounded-full bg-emerald-500/20 border-emerald-400/40 flex items-center justify-center text-emerald-400">
              <Trophy className="w-10 h-10" />
            </div>
          ) : (
            <div className="w-full h-full rounded-full bg-rose-500/20 border-rose-400/40 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-10 h-10" />
            </div>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-white mb-1">{exam.title}</h1>
        <p className="text-xs text-slate-400 mb-6">المحاولة رقم {attempt.attempt_number}</p>

        <div className="flex items-center justify-center gap-6 my-6">
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[130px]">
            <div className="text-xs text-slate-400 mb-1">الدرجة المحققة</div>
            <div className={`text-3xl font-black ${attempt.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
              {attempt.total_score} <span className="text-sm font-normal text-slate-400">/ {exam.total_points}</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[130px]">
            <div className="text-xs text-slate-400 mb-1">النسبة المئوية</div>
            <div className="text-3xl font-black text-indigo-400">
              {percentage}%
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[130px]">
            <div className="text-xs text-slate-400 mb-1">الحالة</div>
            <div className={`text-xl font-bold mt-1 ${attempt.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
              {attempt.passed ? 'اجتياز بنجاح 🎉' : 'لم يجتز'}
            </div>
          </div>
        </div>

        {/* General Teacher Feedback if available */}
        {attempt.feedback_general && (
          <div className="mt-6 p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-right text-xs">
            <span className="font-bold text-indigo-300 block mb-1">ملاحظات المدرب:</span>
            <p className="text-slate-200 leading-relaxed">{attempt.feedback_general}</p>
          </div>
        )}
      </div>

      {/* Answers Breakdown / Review */}
      {attempt.is_released ? (
        <div className="space-y-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-400" />
            <span>مراجعة الإجابات والتغذية الراجعة</span>
          </h2>

          <div className="space-y-4">
            {attempt.answers?.map((ans: any, idx: number) => {
              const q = ans.question;
              if (!q) return null;

              return (
                <div
                  key={ans.id || idx}
                  className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <span className="text-xs font-bold text-slate-300">السؤال {idx + 1}</span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        ans.score_awarded > 0
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-rose-950 text-rose-400 border border-rose-800'
                      }`}
                    >
                      {ans.score_awarded} / {q.points} درجة
                    </span>
                  </div>

                  <div className="text-sm font-bold text-white">{q.question_text}</div>

                  {/* Student Answer */}
                  <div className="p-3 bg-slate-950 rounded-xl text-xs space-y-1">
                    <span className="text-slate-400 font-semibold">إجابتك: </span>
                    {q.type === 'multiple_choice' || q.type === 'true_false' ? (
                      <span className="text-slate-200 font-bold">
                        {q.options?.find((o: any) => o.id === ans.selected_option_id)?.text || 'لم تتم الإجابة'}
                      </span>
                    ) : q.type === 'code' ? (
                      <pre className="font-mono text-slate-300 p-2 bg-slate-900 rounded border border-slate-800 overflow-x-auto" dir="ltr">
                        {ans.code_submission || 'لا يوجد كود مرسل'}
                      </pre>
                    ) : (
                      <span className="text-slate-200 font-bold">{ans.answer_text || 'لا توجد إجابة'}</span>
                    )}
                  </div>

                  {/* Teacher Feedback / Correct Answer if available */}
                  {q.correct_answer && (
                    <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl text-xs text-emerald-300">
                      <span className="font-bold">الإجابة النموذجية: </span>
                      {q.options?.find((o: any) => o.id === q.correct_answer)?.text || q.correct_answer}
                    </div>
                  )}

                  {q.explanation && (
                    <div className="text-xs text-slate-400 bg-slate-950/40 p-2.5 rounded-lg border border-slate-850">
                      <span className="font-bold text-slate-300">الشرح والتوضيح: </span>
                      {q.explanation}
                    </div>
                  )}

                  {ans.manual_feedback && (
                    <div className="text-xs text-amber-300 bg-amber-950/20 p-2.5 rounded-lg border border-amber-900/40">
                      <span className="font-bold text-amber-400">تقييم المدرب: </span>
                      {ans.manual_feedback}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400 space-y-1">
          <Sparkles className="w-5 h-5 text-indigo-400 mx-auto mb-1" />
          <p className="font-bold text-slate-300">تم حفظ نتيجة محاولتك بنجاح</p>
          <p>سيتم إعلان نموذج الإجابة والمراجعة التفصيلية بعد اكتمال تقييم المدرب.</p>
        </div>
      )}
    </div>
  );
};

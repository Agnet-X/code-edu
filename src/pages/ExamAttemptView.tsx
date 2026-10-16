import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { CodeEditor } from '../components/CodeEditor.tsx';
import { Modal } from '../components/Modal.tsx';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Send,
  HelpCircle,
  Code2,
  FileCheck2
} from 'lucide-react';

interface ExamAttemptProps {
  examId: string;
  onNavigate: (view: string, param?: string) => void;
}

export const ExamAttemptView: React.FC<ExamAttemptProps> = ({ examId, onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { selected_option_id?: string; answer_text?: string; code_submission?: string }>>({});
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const { toast } = usePlatform();

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startOrResumeExam = async () => {
    setLoading(true);
    const res = await api.startExam(examId);
    if (res.success && res.data) {
      setData(res.data);
      const { attempt, time_limit_minutes, server_now } = res.data;

      // Calculate remaining time
      const startTime = new Date(attempt.started_at).getTime();
      const totalDurationMs = time_limit_minutes * 60 * 1000;
      const elapsedMs = Math.max(0, new Date(server_now).getTime() - startTime);
      const remainingMs = Math.max(0, totalDurationMs - elapsedMs);
      setTimeLeftSeconds(Math.floor(remainingMs / 1000));

      // Restore past answers if any
      const restored: any = {};
      attempt.answers?.forEach((a: any) => {
        restored[a.question_id] = {
          selected_option_id: a.selected_option_id,
          answer_text: a.answer_text,
          code_submission: a.code_submission
        };
      });
      setAnswers(restored);
    } else {
      toast(res.error || 'فشل بدء الاختبار', 'error');
      onNavigate('exams-list');
    }
    setLoading(false);
  };

  useEffect(() => {
    startOrResumeExam();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [examId]);

  // Countdown timer
  useEffect(() => {
    if (timeLeftSeconds <= 0 && data) {
      return;
    }
    timerRef.current = setInterval(() => {
      setTimeLeftSeconds(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timeLeftSeconds, data]);

  const handleAutoSubmit = async () => {
    toast('انتهى الوقت المحدد للاختبار! جاري تسليم إجاباتك تلقائياً...', 'info');
    await handleSubmit();
  };

  const handleAnswerChange = (qId: string, value: Partial<{ selected_option_id: string; answer_text: string; code_submission: string }>) => {
    setAnswers(prev => ({
      ...prev,
      [qId]: {
        ...(prev[qId] || {}),
        ...value
      }
    }));
  };

  const handleSubmit = async () => {
    if (submitting || !data?.attempt?.id) return;
    setSubmitting(true);

    const formattedAnswers = Object.keys(answers).map(qId => ({
      question_id: qId,
      selected_option_id: answers[qId].selected_option_id,
      answer_text: answers[qId].answer_text,
      code_submission: answers[qId].code_submission
    }));

    const res = await api.submitExam(examId, data.attempt.id, formattedAnswers);
    setSubmitting(false);
    setShowConfirmModal(false);

    if (res.success && res.data) {
      toast('تم تسليم الاختبار وتصحيحه بنجاح!', 'success');
      onNavigate('exam-result', data.attempt.id);
    } else {
      toast(res.error || 'فشل تسليم الاختبار', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs text-slate-400">جاري تهيئة أسئلة الاختبار والعداد التنازلي...</p>
      </div>
    );
  }

  const questions = data?.questions || [];
  const currentQ = questions[currentQIndex];
  const currentAnswer = currentQ ? answers[currentQ.id] : null;

  const minutes = Math.floor(timeLeftSeconds / 60);
  const seconds = timeLeftSeconds % 60;
  const timerDisplay = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const isTimerCritical = timeLeftSeconds < 300; // less than 5 min

  const answeredCount = Object.keys(answers).filter(k => {
    const a = answers[k];
    return a.selected_option_id || (a.answer_text && a.answer_text.trim()) || (a.code_submission && a.code_submission.trim());
  }).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Fixed Header with Timer */}
      <div className="sticky top-20 z-30 flex flex-wrap items-center justify-between p-4 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl backdrop-blur-lg gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-indigo-400">الاختبار قيد التقدم:</span>
            <span className="text-xs text-slate-400">
              السؤال {currentQIndex + 1} من {questions.length}
            </span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            تمت الإجابة على <span className="text-emerald-400 font-bold">{answeredCount}</span> من أصل{' '}
            <span className="text-white font-bold">{questions.length}</span> سؤال
          </div>
        </div>

        {/* Real Countdown Timer */}
        <div
          className={`flex items-center gap-2 px-4 py-2 rounded-xl border font-mono font-bold text-sm sm:text-base ${
            isTimerCritical
              ? 'bg-rose-950/80 border-rose-600 text-rose-300 animate-pulse'
              : 'bg-slate-950 border-slate-700 text-indigo-400'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span dir="ltr">{timerDisplay}</span>
        </div>

        {/* Submit Button */}
        <button
          onClick={() => setShowConfirmModal(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>إنهاء وتسليم الاختبار</span>
        </button>
      </div>

      {/* Main Examination Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Col (8 Cols): Active Question Display */}
        <div className="lg:col-span-8 space-y-6">
          {currentQ && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
              {/* Question Header */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center text-xs font-black">
                    {currentQIndex + 1}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {currentQ.type === 'multiple_choice'
                      ? 'اختيار من متعدد'
                      : currentQ.type === 'true_false'
                      ? 'صح أم خطأ'
                      : currentQ.type === 'short_answer'
                      ? 'إجابة قصيرة'
                      : currentQ.type === 'essay'
                      ? 'سؤال مقالي'
                      : 'سؤال تطبيقي وكتابة كود'}
                  </span>
                </div>

                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-950 text-indigo-400 border border-slate-800">
                  {currentQ.points} درجة
                </span>
              </div>

              {/* Question Text */}
              <div className="text-base sm:text-lg font-bold text-white leading-relaxed">
                {currentQ.question_text}
              </div>

              {/* Question Type Options */}
              {/* 1. Multiple Choice / True-False */}
              {(currentQ.type === 'multiple_choice' || currentQ.type === 'true_false') && (
                <div className="space-y-3 pt-2">
                  {currentQ.options?.map((opt: any) => {
                    const isSelected = currentAnswer?.selected_option_id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleAnswerChange(currentQ.id, { selected_option_id: opt.id })}
                        className={`w-full text-right p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-indigo-600/20 border-indigo-500 text-white font-bold shadow-md shadow-indigo-600/10'
                            : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:bg-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-sm leading-relaxed">{opt.text}</span>
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-indigo-400 bg-indigo-600' : 'border-slate-700'
                          }`}
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-white"></div>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 2. Short Answer */}
              {currentQ.type === 'short_answer' && (
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-2">
                    اكتب إجابتك الدقيقة هنا:
                  </label>
                  <input
                    type="text"
                    value={currentAnswer?.answer_text || ''}
                    onChange={(e) => handleAnswerChange(currentQ.id, { answer_text: e.target.value })}
                    placeholder="اكتب الإجابة..."
                    className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              {/* 3. Essay / Written Response */}
              {currentQ.type === 'essay' && (
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-2">
                    اكتب الشرح أو الإجابة بالتفصيل (سيتم تصحيحها يدوياً من قبل المدرب):
                  </label>
                  <textarea
                    rows={6}
                    value={currentAnswer?.answer_text || ''}
                    onChange={(e) => handleAnswerChange(currentQ.id, { answer_text: e.target.value })}
                    placeholder="اشرح إجابتك بوضوح..."
                    className="w-full p-4 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-indigo-500 leading-relaxed"
                  />
                </div>
              )}

              {/* 4. Live Coding Question */}
              {currentQ.type === 'code' && (
                <div className="pt-2 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>محرر الكود لحل المسألة البرمجية:</span>
                    <span className="font-mono text-emerald-400">{currentQ.code_language || 'python'}</span>
                  </div>
                  <CodeEditor
                    initialCode={currentAnswer?.code_submission || currentQ.code_template}
                    initialLanguage={currentQ.code_language || 'python'}
                    height="h-[450px]"
                    onCodeChange={(newCode) => handleAnswerChange(currentQ.id, { code_submission: newCode })}
                    allowSaveDraft={false}
                  />
                </div>
              )}

              {/* Navigation Prev / Next */}
              <div className="flex items-center justify-between pt-6 border-t border-slate-800">
                <button
                  type="button"
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex(prev => prev - 1)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 text-xs font-bold"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>السؤال السابق</span>
                </button>

                {currentQIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentQIndex(prev => prev + 1)}
                    className="flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/30"
                  >
                    <span>السؤال التالي</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowConfirmModal(true)}
                    className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30"
                  >
                    <Send className="w-4 h-4" />
                    <span>مراجعة وتسليم الاختبار</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Col (4 Cols): Question Grid Navigator */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-indigo-400" />
              <span>فهرس أسئلة الاختبار</span>
            </h3>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q: any, idx: number) => {
                const ans = answers[q.id];
                const isAnswered = ans && (ans.selected_option_id || (ans.answer_text && ans.answer_text.trim()) || (ans.code_submission && ans.code_submission.trim()));
                const isCurrent = currentQIndex === idx;

                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQIndex(idx)}
                    className={`h-11 rounded-xl font-bold text-xs transition-all flex flex-col items-center justify-center relative ${
                      isCurrent
                        ? 'ring-2 ring-indigo-400 bg-indigo-600 text-white shadow-lg'
                        : isAnswered
                        ? 'bg-emerald-950 border border-emerald-700 text-emerald-300 hover:bg-emerald-900'
                        : 'bg-slate-950 border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {isAnswered && !isCurrent && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute bottom-1"></span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-800 space-y-2 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-md bg-emerald-950 border border-emerald-700"></span>
                <span>تمت الإجابة</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-md bg-slate-950 border border-slate-800"></span>
                <span>لم تتم الإجابة بعد</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-md bg-indigo-600 ring-1 ring-indigo-400"></span>
                <span>السؤال الحالي المعروض</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="تأكيد تسليم الاختبار"
      >
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <h3 className="text-base font-bold text-white">هل أنت متأكد من رغبتك في تسليم الاختبار الآن؟</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            لقد قمت بالإجابة على <span className="text-emerald-400 font-bold">{answeredCount}</span> من أصل{' '}
            <span className="text-white font-bold">{questions.length}</span> سؤال.
            {answeredCount < questions.length && (
              <span className="block text-rose-400 font-bold mt-1">
                تنبيه: هناك {questions.length - answeredCount} أسئلة لم تقم بالإجابة عليها بعد!
              </span>
            )}
          </p>

          <div className="flex items-center gap-3 pt-4">
            <button
              onClick={() => setShowConfirmModal(false)}
              className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all"
            >
              العودة لمتابعة الحل
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'جاري التسليم...' : 'تأكيد التسليم النهائي'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

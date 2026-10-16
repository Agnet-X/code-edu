import React, { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { Exam, Question } from '../types.ts';
import { Modal } from '../components/Modal.tsx';
import {
  FileCheck2,
  Plus,
  Edit2,
  Trash2,
  Clock,
  HelpCircle,
  CheckCircle2,
  ListPlus,
  Code2,
  FileText,
  Sparkles,
  Bot,
  Wand2
} from 'lucide-react';

export const AdminExamsView: React.FC = () => {
  const [exams, setExams] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = usePlatform();

  // Standard Exam Modal
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examForm, setExamForm] = useState({
    title: '',
    description: '',
    course_id: '',
    instructions: '',
    time_limit_minutes: 30,
    passing_score: 60,
    total_points: 100,
    max_attempts: 1,
    randomize_questions: false,
    reveal_answers_policy: 'after_submission',
    is_published: true
  });

  // AI Exam Generator Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiForm, setAiForm] = useState({
    topic: '',
    course_id: '',
    difficulty: 'intermediate',
    question_count: 5,
    types: ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code']
  });

  // Question Bank Modal
  const [selectedExamForQuestions, setSelectedExamForQuestions] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [questionForm, setQuestionForm] = useState({
    type: 'multiple_choice',
    question_text: '',
    points: 10,
    explanation: '',
    code_template: '',
    code_language: 'python',
    correct_answer: 'opt_1',
    options: [
      { id: 'opt_1', text: '' },
      { id: 'opt_2', text: '' },
      { id: 'opt_3', text: '' },
      { id: 'opt_4', text: '' }
    ]
  });

  const loadData = async () => {
    setLoading(true);
    const [exRes, crRes] = await Promise.all([
      api.getAdminExams(),
      api.getAdminCourses()
    ]);
    if (exRes.success && exRes.data) setExams(exRes.data);
    if (crRes.success && crRes.data) {
      setCourses(crRes.data);
      if (crRes.data.length > 0 && !aiForm.course_id) {
        setAiForm(prev => ({ ...prev, course_id: crRes.data?.[0]?.id || '' }));
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Save Exam manually
  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examForm.title.trim()) {
      toast('عنوان الاختبار مطلوب', 'error');
      return;
    }

    if (editingExam) {
      const res = await api.updateExam(editingExam.id, examForm);
      if (res.success) {
        toast('تم تحديث الاختبار بنجاح', 'success');
        setShowExamModal(false);
        loadData();
      } else {
        toast(res.error || 'فشل تحديث الاختبار', 'error');
      }
    } else {
      const res = await api.createExam(examForm);
      if (res.success) {
        toast('تم إنشاء الاختبار بنجاح', 'success');
        setShowExamModal(false);
        loadData();
      } else {
        toast(res.error || 'فشل إنشاء الاختبار', 'error');
      }
    }
  };

  // Generate Exam with AI
  const handleAiGenerateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiForm.topic.trim()) {
      toast('يرجى كتابة موضوع أو فكرة الاختبار', 'error');
      return;
    }

    setAiGenerating(true);
    const res = await api.generateExamAI({
      topic: aiForm.topic.trim(),
      course_id: aiForm.course_id || undefined,
      difficulty: aiForm.difficulty,
      question_count: aiForm.question_count,
      types: aiForm.types,
      auto_create: true
    });
    setAiGenerating(false);

    if (res.success) {
      toast('تم توليد الاختبار والأسئلة وحفظها بنجاح بواسطة الذكاء الاصطناعي!', 'success');
      setShowAiModal(false);
      setAiForm({
        topic: '',
        course_id: courses[0]?.id || '',
        difficulty: 'intermediate',
        question_count: 5,
        types: ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code']
      });
      loadData();
    } else {
      toast(res.error || 'فشل توليد الاختبار بالذكاء الاصطناعي', 'error');
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا الاختبار وجميع أسئلته ومحاولات الطلاب؟')) return;
    const res = await api.deleteExam(id);
    if (res.success) {
      toast('تم حذف الاختبار بنجاح', 'success');
      loadData();
    }
  };

  // Manage Question Bank
  const openQuestionBank = async (exam: Exam) => {
    setSelectedExamForQuestions(exam);
    const res = await api.getAdminExamDetails(exam.id);
    if (res.success && res.data) {
      setQuestions(res.data.questions || []);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamForQuestions || !questionForm.question_text.trim()) {
      toast('نص السؤال مطلوب', 'error');
      return;
    }

    if (editingQuestion) {
      const res = await api.updateQuestion(editingQuestion.id, questionForm);
      if (res.success) {
        toast('تم تحديث السؤال بنجاح', 'success');
        setShowQuestionModal(false);
        openQuestionBank(selectedExamForQuestions);
      }
    } else {
      const res = await api.addQuestion(selectedExamForQuestions.id, questionForm);
      if (res.success) {
        toast('تمت إضافة السؤال بنجاح', 'success');
        setShowQuestionModal(false);
        openQuestionBank(selectedExamForQuestions);
      }
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا السؤال؟')) return;
    const res = await api.deleteQuestion(qId);
    if (res.success && selectedExamForQuestions) {
      toast('تم حذف السؤال', 'success');
      openQuestionBank(selectedExamForQuestions);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <FileCheck2 className="w-7 h-7 text-amber-400" />
            <span>إدارة الاختبارات والتوليد بالذكاء الاصطناعي</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            إنشاء الاختبارات يدوياً أو توليدها آلياً بواسطة الذكاء الاصطناعي مع نماذج الإجابات وتوزيع الدرجات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* AI Generator Button */}
          <button
            onClick={() => setShowAiModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 animate-spin text-amber-300" />
            <span>توليد اختبار بالذكاء الاصطناعي (AI)</span>
          </button>

          <button
            onClick={() => {
              setEditingExam(null);
              setExamForm({
                title: '',
                description: '',
                course_id: courses[0]?.id || '',
                instructions: '• مدة الاختبار محددة بالعداد التنازلي.\n• تأكد من تسليم الإجابات قبل انتهاء الوقت.',
                time_limit_minutes: 30,
                passing_score: 60,
                total_points: 100,
                max_attempts: 1,
                randomize_questions: false,
                reveal_answers_policy: 'after_submission',
                is_published: true
              });
              setShowExamModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة اختبار يدوي</span>
          </button>
        </div>
      </div>

      {/* Exams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {exams.map(exam => (
          <div
            key={exam.id}
            className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                  {exam.course_title || 'عام'}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${exam.is_published ? 'bg-emerald-950 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                  {exam.is_published ? 'منشور للطلاب' : 'مسودة مغلقة'}
                </span>
              </div>

              <h3 className="text-lg font-bold text-white mb-1">{exam.title}</h3>
              <p className="text-xs text-slate-400 line-clamp-2">{exam.description}</p>

              <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-slate-950 border border-slate-800/80 text-center text-xs mt-4">
                <div>
                  <span className="text-[10px] text-slate-500 block">المدة</span>
                  <span className="font-bold text-slate-200">{exam.time_limit_minutes} د</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">الأسئلة</span>
                  <span className="font-bold text-indigo-400">{exam.questions_count} أسئلة</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">المحاولات</span>
                  <span className="font-bold text-amber-400">{exam.attempts_count}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => openQuestionBank(exam)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-bold transition-all"
              >
                <ListPlus className="w-4 h-4" />
                <span>بنك الأسئلة ({exam.questions_count})</span>
              </button>

              <button
                onClick={() => {
                  setEditingExam(exam);
                  setExamForm({
                    title: exam.title,
                    description: exam.description,
                    course_id: exam.course_id,
                    instructions: exam.instructions,
                    time_limit_minutes: exam.time_limit_minutes,
                    passing_score: exam.passing_score,
                    total_points: exam.total_points,
                    max_attempts: exam.max_attempts,
                    randomize_questions: exam.randomize_questions,
                    reveal_answers_policy: exam.reveal_answers_policy,
                    is_published: exam.is_published
                  });
                  setShowExamModal(true);
                }}
                className="p-2 text-slate-400 hover:text-white rounded-xl bg-slate-950 border border-slate-800"
              >
                <Edit2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => handleDeleteExam(exam.id)}
                className="p-2 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-950 border border-slate-800"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* AI Exam Generator Modal */}
      <Modal
        isOpen={showAiModal}
        onClose={() => setShowAiModal(false)}
        title="🤖 توليد اختبار تقييمي احترافي بالذكاء الاصطناعي (Gemini AI)"
        maxWidth="xl"
      >
        <form onSubmit={handleAiGenerateExam} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 leading-relaxed">
            <div className="flex items-center gap-1.5 font-bold text-indigo-300 mb-1">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>ميزة التوليد التلقائي للامتحانات:</span>
            </div>
            اكتب موضوع الاختبار الذي تريده (مثلاً: "الشروط وحلقات بايثون" أو "المؤشرات وهياكل البيانات في ++C") وسيقوم نموذج الذكاء الاصطناعي بصياغة الأسئلة، الخيارات، الأكواد البرمجية ونماذج الحل آلياً وإضافتها للمنصة فوراً.
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">
              موضوع أو عنوان الاختبار المطلوب: <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={aiForm.topic}
              onChange={(e) => setAiForm({ ...aiForm, topic: e.target.value })}
              placeholder="مثال: أساسيات دوال بايثون ومفهوم Recursion والتعامل مع القوائم"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">المسار التدريبي:</label>
              <select
                value={aiForm.course_id}
                onChange={(e) => setAiForm({ ...aiForm, course_id: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">المستوى وصعوبة الأسئلة:</label>
              <select
                value={aiForm.difficulty}
                onChange={(e) => setAiForm({ ...aiForm, difficulty: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                <option value="beginner">مبتدئ (Beginner)</option>
                <option value="intermediate">متوسط (Intermediate)</option>
                <option value="advanced">متقدم وتنافسي (Advanced)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">عدد الأسئلة المراد توليدها:</label>
            <div className="flex items-center gap-3">
              {[3, 5, 8, 10].map(count => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setAiForm({ ...aiForm, question_count: count })}
                  className={`flex-1 py-2 rounded-xl font-bold border transition-all ${
                    aiForm.question_count === count
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {count} أسئلة
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowAiModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={aiGenerating}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Wand2 className={`w-4 h-4 ${aiGenerating ? 'animate-spin text-amber-300' : ''}`} />
              <span>{aiGenerating ? 'جاري التوليد بالذكاء الاصطناعي...' : 'توليد وحفظ الاختبار الآن'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Standard Manual Exam Modal */}
      <Modal
        isOpen={showExamModal}
        onClose={() => setShowExamModal(false)}
        title={editingExam ? 'تعديل الاختبار' : 'إضافة اختبار جديد'}
        maxWidth="xl"
      >
        <form onSubmit={handleSaveExam} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">عنوان الاختبار:</label>
            <input
              type="text"
              value={examForm.title}
              onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              placeholder="مثال: الاختبار النصفي لمسار بايثون"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">المسار التدريبي التابع له:</label>
              <select
                value={examForm.course_id}
                onChange={(e) => setExamForm({ ...examForm, course_id: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">المدة بالدقائق:</label>
              <input
                type="number"
                value={examForm.time_limit_minutes}
                onChange={(e) => setExamForm({ ...examForm, time_limit_minutes: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">الدرجة الكلية:</label>
              <input
                type="number"
                value={examForm.total_points}
                onChange={(e) => setExamForm({ ...examForm, total_points: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">درجة النجاح:</label>
              <input
                type="number"
                value={examForm.passing_score}
                onChange={(e) => setExamForm({ ...examForm, passing_score: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">الحد الأقصى للمحاولات:</label>
              <input
                type="number"
                value={examForm.max_attempts}
                onChange={(e) => setExamForm({ ...examForm, max_attempts: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">تعليمات وتوجيهات الاختبار:</label>
            <textarea
              rows={3}
              value={examForm.instructions}
              onChange={(e) => setExamForm({ ...examForm, instructions: e.target.value })}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowExamModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow-md"
            >
              حفظ الاختبار
            </button>
          </div>
        </form>
      </Modal>

      {/* Question Bank Modal */}
      {selectedExamForQuestions && (
        <Modal
          isOpen={!!selectedExamForQuestions}
          onClose={() => setSelectedExamForQuestions(null)}
          title={`بنك أسئلة: ${selectedExamForQuestions.title}`}
          maxWidth="4xl"
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                إجمالي الأسئلة: {questions.length} سؤال
              </span>
              <button
                onClick={() => {
                  setEditingQuestion(null);
                  setQuestionForm({
                    type: 'multiple_choice',
                    question_text: '',
                    points: 10,
                    explanation: '',
                    code_template: '',
                    code_language: 'python',
                    correct_answer: 'opt_1',
                    options: [
                      { id: 'opt_1', text: '' },
                      { id: 'opt_2', text: '' },
                      { id: 'opt_3', text: '' },
                      { id: 'opt_4', text: '' }
                    ]
                  });
                  setShowQuestionModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة سؤال جديد</span>
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {questions.map((q, idx) => (
                <div key={q.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-400">السؤال {idx + 1} ({q.type})</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-300">{q.points} درجة</span>
                      <button
                        onClick={() => {
                          setEditingQuestion(q);
                          setQuestionForm({
                            type: q.type,
                            question_text: q.question_text,
                            points: q.points,
                            explanation: q.explanation || '',
                            code_template: q.code_template || '',
                            code_language: q.code_language || 'python',
                            correct_answer: q.correct_answer || 'opt_1',
                            options: q.options || [
                              { id: 'opt_1', text: '' },
                              { id: 'opt_2', text: '' }
                            ]
                          });
                          setShowQuestionModal(true);
                        }}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="p-1 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="font-bold text-white text-sm">{q.question_text}</div>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {/* Add / Edit Question Sub-Modal */}
      <Modal
        isOpen={showQuestionModal}
        onClose={() => setShowQuestionModal(false)}
        title={editingQuestion ? 'تعديل السؤال' : 'إضافة سؤال جديد إلى الاختبار'}
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع السؤال:</label>
              <select
                value={questionForm.type}
                onChange={(e) => setQuestionForm({ ...questionForm, type: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                <option value="multiple_choice">اختيار من متعدد (Multiple Choice)</option>
                <option value="true_false">صح أم خطأ (True / False)</option>
                <option value="short_answer">إجابة قصيرة (Short Answer)</option>
                <option value="essay">سؤال مقالي (Essay - تصحيح يدوي)</option>
                <option value="code">سؤال كتابة كود برمجي (Coding Challenge)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">الدرجة المخصصة للسؤال:</label>
              <input
                type="number"
                value={questionForm.points}
                onChange={(e) => setQuestionForm({ ...questionForm, points: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">نص السؤال:</label>
            <textarea
              rows={3}
              value={questionForm.question_text}
              onChange={(e) => setQuestionForm({ ...questionForm, question_text: e.target.value })}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              placeholder="اكتب نص السؤال بوضوح..."
            />
          </div>

          {/* MCQ Options */}
          {questionForm.type === 'multiple_choice' && (
            <div className="space-y-2">
              <label className="block font-bold text-slate-300">خيارات الإجابة وحدد الخيار الصحيح:</label>
              {questionForm.options.map((opt, i) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correct_opt"
                    checked={questionForm.correct_answer === opt.id}
                    onChange={() => setQuestionForm({ ...questionForm, correct_answer: opt.id })}
                    className="accent-indigo-500 w-4 h-4"
                  />
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => {
                      const updated = [...questionForm.options];
                      updated[i].text = e.target.value;
                      setQuestionForm({ ...questionForm, options: updated });
                    }}
                    placeholder={`الخيار ${i + 1}`}
                    className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white"
                  />
                </div>
              ))}
            </div>
          )}

          {/* True / False */}
          {questionForm.type === 'true_false' && (
            <div>
              <label className="block font-bold text-slate-300 mb-1">الإجابة الصحيحة:</label>
              <select
                value={questionForm.correct_answer}
                onChange={(e) => setQuestionForm({ ...questionForm, correct_answer: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                <option value="tf_true">صواب (True)</option>
                <option value="tf_false">خطأ (False)</option>
              </select>
            </div>
          )}

          {/* Short Answer */}
          {questionForm.type === 'short_answer' && (
            <div>
              <label className="block font-bold text-slate-300 mb-1">الإجابة النموذجية الدقيقة:</label>
              <input
                type="text"
                value={questionForm.correct_answer}
                onChange={(e) => setQuestionForm({ ...questionForm, correct_answer: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>
          )}

          {/* Code Question Template */}
          {questionForm.type === 'code' && (
            <div>
              <label className="block font-bold text-slate-300 mb-1">كود القالب المبدئي للسؤال:</label>
              <textarea
                rows={3}
                dir="ltr"
                value={questionForm.code_template}
                onChange={(e) => setQuestionForm({ ...questionForm, code_template: e.target.value })}
                className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
                placeholder="# كود البداية للحل..."
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-300 mb-1">الشرح والتغذية الراجعة النموذجية:</label>
            <textarea
              rows={2}
              value={questionForm.explanation}
              onChange={(e) => setQuestionForm({ ...questionForm, explanation: e.target.value })}
              className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white"
              placeholder="تظهر للطالب بعد إعلان نتائج الاختبار لتوضيح سبب صحة الإجابة..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowQuestionModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow-md"
            >
              حفظ السؤال
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

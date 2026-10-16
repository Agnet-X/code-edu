import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { db, Course, Module, Lesson, Exam, Question, Announcement } from '../db.ts';
import { requireAdmin, getClientIp } from '../auth.ts';
import { generateExamWithAI, gradeSubmissionWithAI } from '../aiService.ts';

export const adminRouter = Router();

// Apply requireAdmin to all admin routes
adminRouter.use(requireAdmin);

// Admin Dashboard Overview Metrics
adminRouter.get('/overview', (req: Request, res: Response) => {
  const students = db.getStudents();
  const activeStudents = students.filter(s => s.status === 'active').length;
  const courses = db.getCourses();
  const lessons = db.getLessons();
  const exams = db.getExams();
  const attempts = db.getExamAttempts();
  const pendingGrading = attempts.filter(a => a.status === 'submitted').length;

  const totalAttempts = attempts.length;
  const passedAttempts = attempts.filter(a => a.passed).length;
  const averageScore = totalAttempts > 0
    ? Math.round(attempts.reduce((sum, a) => sum + (a.total_score || 0), 0) / totalAttempts)
    : 0;

  const recentAudit = db.getAuditLogs(8);
  const recentRegistrations = [...students]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5)
    .map(s => ({
      id: s.id,
      student_id: s.student_id,
      full_name: s.full_name,
      phone: s.phone,
      status: s.status,
      created_at: s.created_at
    }));

  res.json({
    success: true,
    data: {
      metrics: {
        totalStudents: students.length,
        activeStudents,
        totalCourses: courses.length,
        totalLessons: lessons.length,
        totalExams: exams.length,
        totalAttempts,
        pendingGrading,
        passedAttempts,
        passRate: totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0,
        averageScore
      },
      recentRegistrations,
      recentAudit
    }
  });
});

// ==================== STUDENTS MANAGEMENT ====================

adminRouter.get('/students', (req: Request, res: Response) => {
  const { search, status } = req.query;
  let list = db.getStudents();

  if (status && typeof status === 'string' && status !== 'all') {
    list = list.filter(s => s.status === status);
  }

  if (search && typeof search === 'string') {
    const q = search.trim().toLowerCase();
    list = list.filter(
      s =>
        s.full_name.toLowerCase().includes(q) ||
        s.student_id.toLowerCase().includes(q) ||
        s.phone.includes(q)
    );
  }

  const allProgress = db.getLessons();
  const totalLessonsCount = allProgress.length;

  const enriched = list.map(s => {
    const prog = db.getStudentProgress(s.id).filter(p => p.completed).length;
    const attempts = db.getExamAttempts(undefined, s.id);
    const { pin_hash, ...safe } = s;
    return {
      ...safe,
      completedLessons: prog,
      totalLessons: totalLessonsCount,
      completionRate: totalLessonsCount > 0 ? Math.round((prog / totalLessonsCount) * 100) : 0,
      examsCount: attempts.length,
      averageExamScore: attempts.length > 0 ? Math.round(attempts.reduce((a, b) => a + (b.total_score || 0), 0) / attempts.length) : 0
    };
  });

  res.json({ success: true, data: enriched });
});

adminRouter.get('/students/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const student = db.getStudentById(id);
  if (!student) {
    return res.status(404).json({ success: false, error: 'الطالب غير موجود' });
  }

  const progress = db.getStudentProgress(id);
  const attempts = db.getExamAttempts(undefined, id);
  const { pin_hash, ...safe } = student;

  res.json({
    success: true,
    data: {
      student: safe,
      progress,
      attempts
    }
  });
});

adminRouter.patch('/students/:id/status', (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['active', 'suspended', 'inactive'].includes(status)) {
    return res.status(400).json({ success: false, error: 'حالة الطالب غير صالحة' });
  }

  const updated = db.updateStudent(id, { status });
  if (!updated) return res.status(404).json({ success: false, error: 'الطالب غير موجود' });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'STUDENT_STATUS_CHANGED',
    details: `تغيير حالة الطالب (${updated.student_id} - ${updated.full_name}) إلى ${status}`,
    ip_address: getClientIp(req)
  });

  const { pin_hash, ...safe } = updated;
  res.json({ success: true, data: safe, message: 'تم تحديث حالة الطالب بنجاح' });
});

adminRouter.post('/students/:id/reset-pin', (req: Request, res: Response) => {
  const { id } = req.params;
  const { new_pin } = req.body;

  if (!new_pin || new_pin.length < 4) {
    return res.status(400).json({ success: false, error: 'كلمة المرور الجديدة يجب ألا تقل عن 4 خانات' });
  }

  const pinHash = bcrypt.hashSync(new_pin.trim(), 10);
  const updated = db.updateStudent(id, { pin_hash: pinHash });
  if (!updated) return res.status(404).json({ success: false, error: 'الطالب غير موجود' });

  // Invalidate previous sessions
  db.deleteUserSessions(id);

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'STUDENT_PIN_RESET',
    details: `إعادة تعيين كلمة مرور الطالب (${updated.student_id}) بواسطة المشرف`,
    ip_address: getClientIp(req)
  });

  res.json({ success: true, message: `تم إعادة تعيين كلمة مرور الطالب ${updated.full_name} بنجاح` });
});

// CSV Export for Students
adminRouter.get('/students-export', (req: Request, res: Response) => {
  const students = db.getStudents();
  const lessons = db.getLessons();

  let csv = 'الرقم التعريفي,الاسم الكامل,رقم الهاتف,رقم ولي الأمر,البريد الإلكتروني,الحالة,تاريخ التسجيل,الدروس المكتملة\n';
  students.forEach(s => {
    const done = db.getStudentProgress(s.id).filter(p => p.completed).length;
    csv += `"${s.student_id}","${s.full_name}","${s.phone}","${s.parent_phone}","${s.email || ''}","${s.status}","${s.created_at.slice(0, 10)}","${done}/${lessons.length}"\n`;
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'STUDENTS_EXPORTED_CSV',
    details: 'تصدير تقرير بيانات الطلاب إلى ملف CSV',
    ip_address: getClientIp(req)
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="students_report.csv"');
  res.send('\uFEFF' + csv); // Include UTF-8 BOM for Arabic Excel
});

// ==================== COURSE & LESSON MANAGEMENT ====================

adminRouter.get('/courses', (req: Request, res: Response) => {
  const courses = db.getCourses();
  const modules = db.getModules();
  const lessons = db.getLessons();

  const full = courses.map(c => {
    const cModules = modules.filter(m => m.course_id === c.id).map(m => {
      const mLessons = lessons.filter(l => l.module_id === m.id);
      return { ...m, lessons: mLessons };
    });
    const cLessons = lessons.filter(l => l.course_id === c.id);
    return {
      ...c,
      modules: cModules,
      total_lessons: cLessons.length
    };
  });

  res.json({ success: true, data: full });
});

adminRouter.post('/courses', (req: Request, res: Response) => {
  const { title, description, level, icon, thumbnail, is_published } = req.body;
  if (!title) return res.status(400).json({ success: false, error: 'عنوان المسار التدريبي مطلوب' });

  const courses = db.getCourses();
  const course = db.createCourse({
    title: title.trim(),
    description: description || '',
    level: level || 'beginner',
    order_index: courses.length + 1,
    is_published: is_published ?? true,
    icon: icon || 'Code',
    thumbnail
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'COURSE_CREATED',
    details: `إنشاء مسار تدريبي جديد: ${course.title}`,
    ip_address: getClientIp(req)
  });

  res.status(201).json({ success: true, data: course, message: 'تم إنشاء المسار التدريبي بنجاح' });
});

adminRouter.put('/courses/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updated = db.updateCourse(id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'المسار غير موجود' });

  res.json({ success: true, data: updated, message: 'تم تحديث المسار بنجاح' });
});

adminRouter.delete('/courses/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const deleted = db.deleteCourse(id);
  if (!deleted) return res.status(404).json({ success: false, error: 'المسار غير موجود' });

  res.json({ success: true, message: 'تم حذف المسار وكافة وحداته ودروسه بنجاح' });
});

// Modules
adminRouter.post('/modules', (req: Request, res: Response) => {
  const { course_id, title, description, is_published } = req.body;
  if (!course_id || !title) return res.status(400).json({ success: false, error: 'بيانات الوحدة غير مكتملة' });

  const modules = db.getModules(course_id);
  const mod = db.createModule({
    course_id,
    title: title.trim(),
    description: description || '',
    order_index: modules.length + 1,
    is_published: is_published ?? true
  });

  res.status(201).json({ success: true, data: mod, message: 'تم إضافة الوحدة بنجاح' });
});

adminRouter.put('/modules/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updated = db.updateModule(id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'الوحدة غير موجودة' });
  res.json({ success: true, data: updated });
});

adminRouter.delete('/modules/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  db.deleteModule(id);
  res.json({ success: true, message: 'تم حذف الوحدة ودروسها بنجاح' });
});

// Lessons
adminRouter.post('/lessons', (req: Request, res: Response) => {
  const {
    course_id,
    module_id,
    title,
    description,
    content_rich,
    video_url,
    video_type,
    duration_minutes,
    starter_code,
    code_language,
    is_published
  } = req.body;

  if (!course_id || !module_id || !title) {
    return res.status(400).json({ success: false, error: 'بيانات الدرس الأساسية مطلوبة' });
  }

  const existingLessons = db.getLessons(course_id, module_id);
  const lesson = db.createLesson({
    course_id,
    module_id,
    title: title.trim(),
    description: description || '',
    content_rich: content_rich || '',
    video_url: video_url || '',
    video_type: video_type || 'youtube',
    duration_minutes: Number(duration_minutes) || 15,
    order_index: existingLessons.length + 1,
    is_published: is_published ?? true,
    starter_code,
    code_language: code_language || 'python',
    resources: Array.isArray(req.body.resources) ? req.body.resources : []
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'LESSON_CREATED',
    details: `إنشاء درس جديد: ${lesson.title}`,
    ip_address: getClientIp(req)
  });

  res.status(201).json({ success: true, data: lesson, message: 'تم إنشاء الدرس بنجاح' });
});

adminRouter.put('/lessons/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updated = db.updateLesson(id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'الدرس غير موجود' });
  res.json({ success: true, data: updated, message: 'تم حفظ تعديلات الدرس بنجاح' });
});

adminRouter.delete('/lessons/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  db.deleteLesson(id);
  res.json({ success: true, message: 'تم حذف الدرس بنجاح' });
});

// ==================== EXAMS MANAGEMENT ====================

adminRouter.get('/exams', (req: Request, res: Response) => {
  const exams = db.getExams();
  const full = exams.map(e => {
    const questions = db.getQuestions(e.id);
    const attempts = db.getExamAttempts(e.id);
    const course = db.getCourseById(e.course_id);
    return {
      ...e,
      course_title: course?.title || 'عام',
      questions_count: questions.length,
      attempts_count: attempts.length,
      pending_grading: attempts.filter(a => a.status === 'submitted').length,
      average_score: attempts.length > 0 ? Math.round(attempts.reduce((acc, a) => acc + (a.total_score || 0), 0) / attempts.length) : 0
    };
  });

  res.json({ success: true, data: full });
});

adminRouter.get('/exams/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const exam = db.getExamById(id);
  if (!exam) return res.status(404).json({ success: false, error: 'الاختبار غير موجود' });

  const questions = db.getQuestions(id);
  const attempts = db.getExamAttempts(id);

  res.json({
    success: true,
    data: {
      exam,
      questions,
      attempts
    }
  });
});

adminRouter.post('/exams', (req: Request, res: Response) => {
  const {
    title,
    description,
    course_id,
    instructions,
    time_limit_minutes,
    passing_score,
    total_points,
    max_attempts,
    randomize_questions,
    reveal_answers_policy,
    reveal_answers,
    is_published
  } = req.body;

  if (!title) return res.status(400).json({ success: false, error: 'عنوان الاختبار مطلوب' });

  const exam = db.createExam({
    title: title.trim(),
    description: description || '',
    course_id: course_id || '',
    instructions: instructions || '',
    time_limit_minutes: Number(time_limit_minutes) || 30,
    passing_score: Number(passing_score) || 60,
    total_points: Number(total_points) || 100,
    max_attempts: Number(max_attempts) || 1,
    randomize_questions: Boolean(randomize_questions),
    reveal_answers_policy: reveal_answers_policy || 'after_submission',
    reveal_answers: Boolean(reveal_answers),
    is_published: is_published ?? true
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'EXAM_CREATED',
    details: `إنشاء اختبار جديد: ${exam.title}`,
    ip_address: getClientIp(req)
  });

  res.status(201).json({ success: true, data: exam, message: 'تم إنشاء الاختبار بنجاح' });
});

adminRouter.put('/exams/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updated = db.updateExam(id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'الاختبار غير موجود' });
  res.json({ success: true, data: updated, message: 'تم تحديث الاختبار بنجاح' });
});

adminRouter.delete('/exams/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  db.deleteExam(id);
  res.json({ success: true, message: 'تم حذف الاختبار بنجاح' });
});

// Questions in Exam
adminRouter.post('/exams/:id/questions', (req: Request, res: Response) => {
  const { id } = req.params;
  const { type, question_text, options, correct_answer, points, explanation, code_template, code_language } = req.body;

  if (!question_text) return res.status(400).json({ success: false, error: 'نص السؤال مطلوب' });

  const questions = db.getQuestions(id);
  const q = db.createQuestion({
    exam_id: id,
    type: type || 'multiple_choice',
    prompt: question_text.trim(),
    question_text: question_text.trim(),
    options,
    correct_answer,
    points: Number(points) || 10,
    order_index: questions.length + 1,
    explanation,
    code_template,
    code_language
  });

  res.status(201).json({ success: true, data: q, message: 'تمت إضافة السؤال بنجاح' });
});

adminRouter.put('/questions/:qId', (req: Request, res: Response) => {
  const { qId } = req.params;
  const updated = db.updateQuestion(qId, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'السؤال غير موجود' });
  res.json({ success: true, data: updated, message: 'تم تحديث السؤال بنجاح' });
});

adminRouter.delete('/questions/:qId', (req: Request, res: Response) => {
  const { qId } = req.params;
  db.deleteQuestion(qId);
  res.json({ success: true, message: 'تم حذف السؤال بنجاح' });
});

// ==================== MANUAL GRADING & SUBMISSIONS ====================

adminRouter.get('/submissions', (req: Request, res: Response) => {
  const { status, exam_id } = req.query;
  let attempts = db.getExamAttempts(
    typeof exam_id === 'string' ? exam_id : undefined
  );

  if (status && typeof status === 'string' && status !== 'all') {
    attempts = attempts.filter(a => a.status === status);
  }

  const enriched = attempts.map(a => {
    const student = db.getStudentById(a.student_id);
    const exam = db.getExamById(a.exam_id);
    return {
      ...a,
      student_name: student?.full_name || 'طالب غير مسجل',
      student_id_code: student?.student_id || '',
      exam_title: exam?.title || 'اختبار محذوف',
      exam_total_points: exam?.total_points || 100,
      exam_passing_score: exam?.passing_score || 60
    };
  });

  res.json({ success: true, data: enriched });
});

adminRouter.get('/submissions/:attemptId', (req: Request, res: Response) => {
  const { attemptId } = req.params;
  const attempt = db.getExamAttemptById(attemptId);
  if (!attempt) return res.status(404).json({ success: false, error: 'المحاولة غير موجودة' });

  const student = db.getStudentById(attempt.student_id);
  const exam = db.getExamById(attempt.exam_id);
  const questions = db.getQuestions(attempt.exam_id);

  const fullAnswers = attempt.answers.map(ans => {
    const question = questions.find(q => q.id === ans.question_id);
    return {
      ...ans,
      question
    };
  });

  res.json({
    success: true,
    data: {
      attempt: {
        ...attempt,
        answers: fullAnswers
      },
      student: student ? { id: student.id, student_id: student.student_id, full_name: student.full_name, phone: student.phone } : null,
      exam
    }
  });
});

// Submit Manual Grades for an Attempt
adminRouter.post('/submissions/:attemptId/grade', (req: Request, res: Response) => {
  const { attemptId } = req.params;
  const { answer_grades, feedback_general, release_now } = req.body;

  const attempt = db.getExamAttemptById(attemptId);
  if (!attempt) return res.status(404).json({ success: false, error: 'المحاولة غير موجودة' });

  const exam = db.getExamById(attempt.exam_id);
  if (!exam) return res.status(404).json({ success: false, error: 'الاختبار غير موجود' });

  let manualScoreTotal = 0;
  const updatedAnswers = attempt.answers.map(ans => {
    const gradeUpdate = (answer_grades || []).find((g: any) => g.question_id === ans.question_id);
    if (gradeUpdate) {
      const awarded = Number(gradeUpdate.score_awarded) || 0;
      manualScoreTotal += awarded;
      return {
        ...ans,
        score_awarded: awarded,
        manual_feedback: gradeUpdate.feedback || '',
        graded_at: new Date().toISOString(),
        graded_by: 'المشرف العام'
      };
    } else {
      if (ans.score_awarded) manualScoreTotal += ans.score_awarded;
      return ans;
    }
  });

  const totalScore = manualScoreTotal;
  const passed = totalScore >= exam.passing_score;

  const updatedAttempt = db.updateExamAttempt(attemptId, {
    status: 'graded',
    score_manual: manualScoreTotal,
    total_score: totalScore,
    passed,
    feedback_general: feedback_general || attempt.feedback_general,
    is_released: release_now !== undefined ? Boolean(release_now) : attempt.is_released,
    answers: updatedAnswers
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'EXAM_MANUALLY_GRADED',
    details: `تصحيح يدوي لمحاولة الاختبار (${attempt.id}) - الدرجة النهائية: ${totalScore}/${exam.total_points}`,
    ip_address: getClientIp(req)
  });

  res.json({
    success: true,
    message: 'تم حفظ التصحيح واعتماد الدرجات بنجاح',
    data: updatedAttempt
  });
});

// Release Exam Results to Students
adminRouter.post('/submissions/:attemptId/release', (req: Request, res: Response) => {
  const { attemptId } = req.params;
  const updated = db.updateExamAttempt(attemptId, { is_released: true });
  if (!updated) return res.status(404).json({ success: false, error: 'المحاولة غير موجودة' });

  res.json({ success: true, message: 'تم إعلان النتيجة للطالب بنجاح', data: updated });
});

// ==================== ANNOUNCEMENTS MANAGEMENT ====================

adminRouter.get('/announcements', (req: Request, res: Response) => {
  const announcements = db.getAnnouncements(false);
  res.json({ success: true, data: announcements });
});

adminRouter.post('/announcements', (req: Request, res: Response) => {
  const { title, content, category, is_pinned, is_published } = req.body;
  if (!title || !content) return res.status(400).json({ success: false, error: 'عنوان ومحتوى الإعلان مطلوبان' });

  const ann = db.createAnnouncement({
    title: title.trim(),
    content: content.trim(),
    category: category || 'general',
    is_pinned: Boolean(is_pinned),
    is_published: is_published ?? true,
    published_at: new Date().toISOString()
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'ANNOUNCEMENT_CREATED',
    details: `نشر إعلان جديد: ${ann.title}`,
    ip_address: getClientIp(req)
  });

  res.status(201).json({ success: true, data: ann, message: 'تم نشر الإعلان بنجاح' });
});

adminRouter.put('/announcements/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updated = db.updateAnnouncement(id, req.body);
  if (!updated) return res.status(404).json({ success: false, error: 'الإعلان غير موجود' });
  res.json({ success: true, data: updated, message: 'تم تحديث الإعلان بنجاح' });
});

adminRouter.delete('/announcements/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  db.deleteAnnouncement(id);
  res.json({ success: true, message: 'تم حذف الإعلان بنجاح' });
});

// ==================== PLATFORM SETTINGS ====================

adminRouter.get('/settings', (req: Request, res: Response) => {
  res.json({ success: true, data: db.getSettings() });
});

adminRouter.put('/settings', (req: Request, res: Response) => {
  const updated = db.updateSettings(req.body);

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'PLATFORM_SETTINGS_UPDATED',
    details: 'تحديث إعدادات المنصة وهوية المدرب',
    ip_address: getClientIp(req)
  });

  res.json({ success: true, data: updated, message: 'تم حفظ إعدادات المنصة بنجاح' });
});

// ==================== SECURITY & ACCESS CODES ====================

adminRouter.get('/security', (req: Request, res: Response) => {
  const sec = db.getSecurity();
  const sessions = db.getSessions();
  res.json({
    success: true,
    data: {
      admin_code_updated_at: sec.admin_code_updated_at,
      student_code_updated_at: sec.student_code_updated_at,
      active_sessions_count: sessions.length,
      sessions: sessions.map(s => ({
        id: s.id,
        role: s.role,
        user_id: s.user_id,
        created_at: s.created_at,
        expires_at: s.expires_at,
        ip: s.ip
      }))
    }
  });
});

// Change Student Access Code
adminRouter.post('/security/change-student-code', (req: Request, res: Response) => {
  const { new_code, current_admin_password } = req.body;

  if (!new_code || new_code.length < 4) {
    return res.status(400).json({ success: false, error: 'رمز الدخول الجديد يجب ألا يقل عن 4 أحرف أو أرقام' });
  }

  // Verify current admin password
  const sec = db.getSecurity();
  const isAuth = bcrypt.compareSync(current_admin_password || '', sec.admin_code_hash);
  if (!isAuth) {
    return res.status(401).json({ success: false, error: 'الرمز السري الحالي للإدارة غير صحيح' });
  }

  const newHash = bcrypt.hashSync(new_code.trim(), 10);
  db.updateSecurity({
    student_code_hash: newHash,
    student_code_updated_at: new Date().toISOString()
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'STUDENT_ACCESS_CODE_CHANGED',
    details: 'تم تغيير رمز الدخول المشترك للطلاب بنجاح وتحديثه في النظام',
    ip_address: getClientIp(req)
  });

  res.json({ success: true, message: 'تم تحديث رمز الدخول المشترك للطلاب بنجاح' });
});

// Change Admin Master Password
adminRouter.post('/security/change-admin-code', (req: Request, res: Response) => {
  const { current_code, new_code } = req.body;

  if (!new_code || new_code.length < 6) {
    return res.status(400).json({ success: false, error: 'الرمز السري الجديد يجب ألا يقل عن 6 خانات' });
  }

  const sec = db.getSecurity();
  const isCurrentValid = bcrypt.compareSync(current_code || '', sec.admin_code_hash);
  if (!isCurrentValid) {
    return res.status(401).json({ success: false, error: 'الرمز السري الحالي غير صحيح' });
  }

  const newHash = bcrypt.hashSync(new_code.trim(), 10);
  db.updateSecurity({
    admin_code_hash: newHash,
    admin_code_updated_at: new Date().toISOString()
  });

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'ADMIN_ACCESS_CODE_CHANGED',
    details: 'تم تغيير كلمة المرور والرمز السري للإدارة بنجاح',
    ip_address: getClientIp(req)
  });

  res.json({ success: true, message: 'تم تغيير الرمز السري للإدارة بنجاح' });
});

// Terminate Session
adminRouter.delete('/security/sessions/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  db.deleteSession(id);
  res.json({ success: true, message: 'تم إنهاء الجلسة بنجاح' });
});

// ==================== AUDIT LOGS & BACKUP ====================

adminRouter.get('/audit-logs', (req: Request, res: Response) => {
  const logs = db.getAuditLogs(300);
  res.json({ success: true, data: logs });
});

// Full JSON Backup Export
adminRouter.get('/backup/export', (req: Request, res: Response) => {
  const backup = db.exportFullBackup();

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'DATABASE_BACKUP_DOWNLOADED',
    details: 'تنزيل نسخة احتياطية كاملة من قاعدة البيانات',
    ip_address: getClientIp(req)
  });

  const filename = `codeedu_backup_${new Date().toISOString().slice(0, 10)}.json`;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(backup, null, 2));
});

// Restore from JSON Backup
adminRouter.post('/backup/restore', (req: Request, res: Response) => {
  const { backup_data, current_admin_password } = req.body;

  const sec = db.getSecurity();
  const isAuth = bcrypt.compareSync(current_admin_password || '', sec.admin_code_hash);
  if (!isAuth) {
    return res.status(401).json({ success: false, error: 'الرمز السري للإدارة غير صحيح' });
  }

  const success = db.restoreFromBackup(backup_data);
  if (!success) {
    return res.status(400).json({ success: false, error: 'فشل استرجاع النسخة الاحتياطية. تأكد من صحة تنسيق الملف.' });
  }

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'DATABASE_RESTORED',
    details: 'تم استعادة قاعدة البيانات بنجاح من ملف النسخة الاحتياطية',
    ip_address: getClientIp(req)
  });

  res.json({ success: true, message: 'تم استعادة قاعدة البيانات بنجاح' });
});

// Reset to Default Sample Data
adminRouter.post('/backup/reset-demo', (req: Request, res: Response) => {
  const { current_admin_password } = req.body;

  const sec = db.getSecurity();
  const isAuth = bcrypt.compareSync(current_admin_password || '', sec.admin_code_hash);
  if (!isAuth) {
    return res.status(401).json({ success: false, error: 'الرمز السري للإدارة غير صحيح' });
  }

  db.resetToSampleData();

  db.addAuditLog({
    actor_type: 'admin',
    actor_id: 'admin',
    actor_name: 'المشرف العام',
    action: 'DATABASE_RESET_DEMO',
    details: 'إعادة تعيين قاعدة البيانات إلى البيانات النموذجية الأولية',
    ip_address: getClientIp(req)
  });

  res.json({ success: true, message: 'تمت إعادة ضبط البيانات النموذجية بنجاح' });
});

// ==================== FIREBASE CLOUD SYNC & STATUS ====================

adminRouter.get('/firebase/status', (req: Request, res: Response) => {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const hasConfig = fs.existsSync(configPath);
    if (!hasConfig) {
      return res.json({ success: true, connected: false });
    }
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    res.json({
      success: true,
      connected: true,
      project_id: config.projectId,
      database_id: config.firestoreDatabaseId,
      storage_bucket: config.storageBucket
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

adminRouter.post('/firebase/sync', async (req: Request, res: Response) => {
  try {
    const success = await db.triggerCloudSync();
    if (success) {
      db.addAuditLog({
        actor_type: 'admin',
        actor_id: 'admin',
        actor_name: 'المشرف العام',
        action: 'FIREBASE_MANUAL_SYNC',
        details: 'مزامنة يدوية لكافة بيانات المنصة مع سحابة Firebase Firestore بنجاح',
        ip_address: getClientIp(req)
      });
      res.json({ success: true, message: 'تمت مزامنة كافة البيانات مع سحابة Firebase بنجاح تام!' });
    } else {
      res.status(500).json({ success: false, error: 'تعذرت المزامنة مع Firebase Firestore' });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== AI GENERATOR & AI GRADER ====================

// Generate Exam using Gemini AI
adminRouter.post('/ai/generate-exam', async (req: Request, res: Response) => {
  const { topic, course_id, difficulty, question_count, types, auto_create } = req.body;

  if (!topic || !topic.trim()) {
    return res.status(400).json({ success: false, error: 'يرجى تحديد موضوع الاختبار' });
  }

  try {
    const course = course_id ? db.getCourseById(course_id) : undefined;
    const generated = await generateExamWithAI({
      topic: topic.trim(),
      courseTitle: course?.title,
      difficulty,
      questionCount: Number(question_count) || 5,
      types
    });

    if (auto_create) {
      // Automatically persist to DB
      const newExam = db.createExam({
        title: generated.title,
        description: generated.description,
        course_id: course_id || '',
        instructions: generated.instructions,
        time_limit_minutes: generated.time_limit_minutes || 30,
        passing_score: generated.passing_score || 60,
        total_points: generated.total_points || 100,
        max_attempts: 1,
        randomize_questions: false,
        reveal_answers_policy: 'after_submission',
        reveal_answers: true,
        is_published: true
      });

      // Add generated questions
      generated.questions.forEach((q, idx) => {
        db.createQuestion({
          exam_id: newExam.id,
          type: q.type,
          prompt: q.question_text,
          question_text: q.question_text,
          points: q.points || 10,
          options: q.options,
          correct_answer: q.correct_answer,
          code_template: q.code_template,
          code_language: q.code_language || 'python',
          order_index: idx + 1,
          explanation: q.explanation
        });
      });

      db.addAuditLog({
        actor_type: 'admin',
        actor_id: 'admin',
        actor_name: 'المشرف العام (الذكاء الاصطناعي)',
        action: 'AI_EXAM_GENERATED_AND_CREATED',
        details: `توليد اختبار متكامل آلياً بواسطة Gemini: "${newExam.title}" (${generated.questions.length} أسئلة)`,
        ip_address: getClientIp(req)
      });

      return res.json({
        success: true,
        message: 'تم توليد الاختبار وحفظه في المنصة بنجاح بواسطة الذكاء الاصطناعي!',
        data: { exam: newExam, questions: generated.questions }
      });
    }

    res.json({
      success: true,
      message: 'تم توليد الاختبار بنجاح بواسطة الذكاء الاصطناعي',
      data: generated
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'فشل توليد الاختبار' });
  }
});

// AI Auto-Grade a Submission Question
adminRouter.post('/ai/grade-submission', async (req: Request, res: Response) => {
  const { question_id, student_answer, attempt_id } = req.body;

  if (!question_id) {
    return res.status(400).json({ success: false, error: 'معرف السؤال مطلوب' });
  }

  const question = db.getQuestionById(question_id);
  if (!question) {
    return res.status(404).json({ success: false, error: 'السؤال غير موجود' });
  }

  try {
    const result = await gradeSubmissionWithAI({
      questionText: question.question_text || question.prompt || '',
      questionType: question.type,
      maxPoints: question.points,
      studentAnswer: student_answer || '',
      expectedAnswer: question.correct_answer,
      explanation: question.explanation
    });

    res.json({
      success: true,
      message: 'تم تحليل الإجابة والتصحيح الذكي بنجاح',
      data: result
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'فشل التصحيح الذكي' });
  }
});

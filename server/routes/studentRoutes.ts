import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, ExamAttempt, ExamAnswer } from '../db.ts';
import { requireStudent, getClientIp } from '../auth.ts';

export const studentRouter = Router();

// Apply student auth to all student routes
studentRouter.use(requireStudent);

// Student Dashboard Overview
studentRouter.get('/dashboard', (req: Request, res: Response) => {
  const student = req.auth!.student!;
  const courses = db.getCourses().filter(c => c.is_published);
  const lessons = db.getLessons().filter(l => l.is_published);
  const progress = db.getStudentProgress(student.id);

  const completedLessonIds = new Set(progress.filter(p => p.completed).map(p => p.lesson_id));
  const completedCount = lessons.filter(l => completedLessonIds.has(l.id)).length;
  const totalLessons = lessons.length;
  const completionPercentage = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const exams = db.getExams().filter(e => e.is_published);
  const studentAttempts = db.getExamAttempts(undefined, student.id);

  const announcements = db.getAnnouncements(true).slice(0, 5);

  // Find next unfinished lesson
  let nextLesson = null;
  for (const l of lessons) {
    if (!completedLessonIds.has(l.id)) {
      const course = courses.find(c => c.id === l.course_id);
      nextLesson = {
        ...l,
        course_title: course?.title || ''
      };
      break;
    }
  }

  res.json({
    success: true,
    data: {
      student: {
        id: student.id,
        student_id: student.student_id,
        full_name: student.full_name,
        phone: student.phone,
        avatar: student.avatar,
        created_at: student.created_at
      },
      stats: {
        completedLessons: completedCount,
        totalLessons,
        completionPercentage,
        totalExams: exams.length,
        completedExams: studentAttempts.filter(a => a.status !== 'in_progress').length,
        averageScore: studentAttempts.length > 0
          ? Math.round(studentAttempts.reduce((acc, a) => acc + (a.total_score || 0), 0) / studentAttempts.length)
          : 0
      },
      nextLesson,
      courses: courses.map(c => {
        const cLessons = lessons.filter(l => l.course_id === c.id);
        const cDone = cLessons.filter(l => completedLessonIds.has(l.id)).length;
        return {
          ...c,
          lessonsCount: cLessons.length,
          completedCount: cDone,
          progressPercentage: cLessons.length > 0 ? Math.round((cDone / cLessons.length) * 100) : 0
        };
      }),
      recentAnnouncements: announcements,
      upcomingExams: exams.map(e => {
        const attempts = studentAttempts.filter(a => a.exam_id === e.id);
        return {
          id: e.id,
          title: e.title,
          description: e.description,
          time_limit_minutes: e.time_limit_minutes,
          total_points: e.total_points,
          passing_score: e.passing_score,
          max_attempts: e.max_attempts,
          attempts_used: attempts.length,
          best_score: attempts.length > 0 ? Math.max(...attempts.map(a => a.total_score || 0)) : null
        };
      })
    }
  });
});

// Get all curriculum courses with modules & lessons
studentRouter.get('/courses', (req: Request, res: Response) => {
  const student = req.auth!.student!;
  const courses = db.getCourses().filter(c => c.is_published);
  const modules = db.getModules().filter(m => m.is_published);
  const lessons = db.getLessons().filter(l => l.is_published);
  const progress = db.getStudentProgress(student.id);
  const completedSet = new Set(progress.filter(p => p.completed).map(p => p.lesson_id));

  const structured = courses.map(c => {
    const courseModules = modules.filter(m => m.course_id === c.id).map(m => {
      const moduleLessons = lessons.filter(l => l.module_id === m.id).map(l => ({
        id: l.id,
        title: l.title,
        description: l.description,
        duration_minutes: l.duration_minutes,
        order_index: l.order_index,
        is_completed: completedSet.has(l.id),
        has_video: !!l.video_url,
        has_code: !!l.starter_code
      }));

      return {
        ...m,
        lessons: moduleLessons
      };
    });

    const allCourseLessons = lessons.filter(l => l.course_id === c.id);
    const completedInCourse = allCourseLessons.filter(l => completedSet.has(l.id)).length;

    return {
      ...c,
      modules: courseModules,
      total_lessons: allCourseLessons.length,
      completed_lessons: completedInCourse,
      progress_percent: allCourseLessons.length > 0 ? Math.round((completedInCourse / allCourseLessons.length) * 100) : 0
    };
  });

  res.json({ success: true, data: structured });
});

// Get all downloadable study materials, books, and attachments
studentRouter.get('/materials', (req: Request, res: Response) => {
  const uploadedFiles = db.getUploadedFiles();
  const lessons = db.getLessons().filter(l => l.is_published);
  const courses = db.getCourses().filter(c => c.is_published);

  // Collect lesson resources
  const lessonResources: any[] = [];
  lessons.forEach(l => {
    if (Array.isArray(l.resources)) {
      const course = courses.find(c => c.id === l.course_id);
      l.resources.forEach(r => {
        lessonResources.push({
          id: r.id,
          title: r.title,
          file_url: r.file_url,
          file_type: r.file_type || 'file',
          file_size: r.file_size || 0,
          source_type: 'lesson',
          source_title: l.title,
          course_title: course?.title || 'عام',
          created_at: l.created_at || new Date().toISOString()
        });
      });
    }
  });

  // Collect directly uploaded files (PDFs, books, slides, etc.)
  const libraryFiles = uploadedFiles.map(f => {
    const ext = f.original_name.split('.').pop()?.toLowerCase() || 'file';
    return {
      id: f.id,
      title: f.original_name,
      file_url: `/api/files/download/${f.filename}`,
      file_type: ext,
      file_size: f.size,
      source_type: 'library',
      source_title: 'مكتبة الملفات العامة',
      course_title: 'المكتبة المركزية',
      created_at: f.created_at
    };
  });

  // Combine and sort by date descending
  const allMaterials = [...libraryFiles, ...lessonResources].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  res.json({ success: true, data: allMaterials });
});

// Get individual lesson
studentRouter.get('/lesson/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const student = req.auth!.student!;
  const lesson = db.getLessonById(id);

  if (!lesson || !lesson.is_published) {
    return res.status(404).json({ success: false, error: 'الدرس المطلوب غير موجود أو غير منشور' });
  }

  const course = db.getCourseById(lesson.course_id);
  const moduleItem = db.getModules().find(m => m.id === lesson.module_id);
  const allLessons = db.getLessons(lesson.course_id).filter(l => l.is_published);
  const currentIndex = allLessons.findIndex(l => l.id === lesson.id);

  const prevLesson = currentIndex > 0 ? { id: allLessons[currentIndex - 1].id, title: allLessons[currentIndex - 1].title } : null;
  const nextLesson = currentIndex < allLessons.length - 1 ? { id: allLessons[currentIndex + 1].id, title: allLessons[currentIndex + 1].title } : null;

  const progressList = db.getStudentProgress(student.id);
  const currentProgress = progressList.find(p => p.lesson_id === lesson.id);

  res.json({
    success: true,
    data: {
      lesson,
      course: course ? { id: course.id, title: course.title } : null,
      module: moduleItem ? { id: moduleItem.id, title: moduleItem.title } : null,
      progress: {
        completed: currentProgress?.completed || false,
        last_watched_seconds: currentProgress?.last_watched_seconds || 0,
        saved_code: currentProgress?.saved_code || lesson.starter_code || ''
      },
      navigation: {
        prevLesson,
        nextLesson
      }
    }
  });
});

// Update lesson progress (mark completed / timestamp)
studentRouter.post('/lesson/:id/progress', (req: Request, res: Response) => {
  const { id } = req.params;
  const student = req.auth!.student!;
  const { completed, last_watched_seconds, saved_code } = req.body;

  const lesson = db.getLessonById(id);
  if (!lesson) {
    return res.status(404).json({ success: false, error: 'الدرس غير موجود' });
  }

  const updated = db.setLessonProgress(student.id, id, {
    completed: completed !== undefined ? Boolean(completed) : undefined,
    last_watched_seconds: typeof last_watched_seconds === 'number' ? last_watched_seconds : undefined,
    saved_code: typeof saved_code === 'string' ? saved_code : undefined
  });

  if (completed) {
    db.addAuditLog({
      actor_type: 'student',
      actor_id: student.id,
      actor_name: student.full_name,
      action: 'LESSON_COMPLETED',
      details: `أتم الطالب دراسة الدرس (${lesson.title})`,
      ip_address: getClientIp(req)
    });
  }

  res.json({ success: true, data: updated });
});

// Available Exams List
studentRouter.get('/exams', (req: Request, res: Response) => {
  const student = req.auth!.student!;
  const exams = db.getExams().filter(e => e.is_published);
  const attempts = db.getExamAttempts(undefined, student.id);

  const list = exams.map(e => {
    const examAttempts = attempts.filter(a => a.exam_id === e.id);
    const course = db.getCourseById(e.course_id);
    const bestAttempt = examAttempts.length > 0
      ? examAttempts.reduce((prev, current) => (prev.total_score > current.total_score ? prev : current))
      : null;

    return {
      id: e.id,
      title: e.title,
      description: e.description,
      course_title: course?.title || 'عام',
      time_limit_minutes: e.time_limit_minutes,
      total_points: e.total_points,
      passing_score: e.passing_score,
      max_attempts: e.max_attempts,
      attempts_count: examAttempts.length,
      can_attempt: examAttempts.length < e.max_attempts,
      best_score: bestAttempt?.total_score ?? null,
      passed: bestAttempt?.passed ?? false,
      attempts: examAttempts.map(a => ({
        id: a.id,
        attempt_number: a.attempt_number,
        status: a.status,
        started_at: a.started_at,
        submitted_at: a.submitted_at,
        total_score: a.total_score,
        passed: a.passed,
        is_released: a.is_released
      }))
    };
  });

  res.json({ success: true, data: list });
});

// Get Exam Details for starting
studentRouter.get('/exam/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const student = req.auth!.student!;
  const exam = db.getExamById(id);

  if (!exam || !exam.is_published) {
    return res.status(404).json({ success: false, error: 'الاختبار غير متاح حالياً' });
  }

  const attempts = db.getExamAttempts(id, student.id);
  const questions = db.getQuestions(id);

  res.json({
    success: true,
    data: {
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        instructions: exam.instructions,
        time_limit_minutes: exam.time_limit_minutes,
        total_points: exam.total_points,
        passing_score: exam.passing_score,
        max_attempts: exam.max_attempts,
        questions_count: questions.length
      },
      attempts_used: attempts.length,
      can_start: attempts.length < exam.max_attempts,
      past_attempts: attempts.map(a => ({
        id: a.id,
        attempt_number: a.attempt_number,
        status: a.status,
        submitted_at: a.submitted_at,
        total_score: a.total_score,
        passed: a.passed,
        is_released: a.is_released
      }))
    }
  });
});

// Start Exam Attempt
studentRouter.post('/exam/:id/start', (req: Request, res: Response) => {
  const { id } = req.params;
  const student = req.auth!.student!;
  const exam = db.getExamById(id);

  if (!exam || !exam.is_published) {
    return res.status(404).json({ success: false, error: 'الاختبار غير متاح' });
  }

  const existingAttempts = db.getExamAttempts(id, student.id);

  // Check if there's already an active in_progress attempt
  const activeAttempt = existingAttempts.find(a => a.status === 'in_progress');
  if (activeAttempt) {
    // Check if time has expired
    const startTime = new Date(activeAttempt.started_at).getTime();
    const timeLimitMs = (exam.time_limit_minutes + 1) * 60 * 1000;
    if (Date.now() - startTime <= timeLimitMs) {
      // Safe questions without correct_answers
      const questions = db.getQuestions(id).map(q => {
        const { correct_answer, explanation, ...safeQ } = q;
        return {
          ...safeQ,
          options: q.options?.map(opt => ({ id: opt.id, text: opt.text }))
        };
      });

      return res.json({
        success: true,
        data: {
          attempt: activeAttempt,
          questions,
          time_limit_minutes: exam.time_limit_minutes,
          server_now: new Date().toISOString()
        }
      });
    } else {
      // Mark as submitted / timed out
      db.updateExamAttempt(activeAttempt.id, {
        status: 'submitted',
        submitted_at: new Date(startTime + timeLimitMs).toISOString()
      });
    }
  }

  if (existingAttempts.length >= exam.max_attempts) {
    return res.status(400).json({
      success: false,
      error: `لقد استنفدت جميع المحاولات المتاحة لهذا الاختبار (${exam.max_attempts} محاولات).`
    });
  }

  // Create new attempt
  const newAttempt = db.createExamAttempt({
    exam_id: exam.id,
    student_id: student.id,
    attempt_number: existingAttempts.length + 1,
    status: 'in_progress',
    started_at: new Date().toISOString(),
    score_auto: 0,
    score_manual: 0,
    total_score: 0,
    passed: false,
    is_released: exam.reveal_answers_policy === 'after_submission',
    answers: []
  });

  db.addAuditLog({
    actor_type: 'student',
    actor_id: student.id,
    actor_name: student.full_name,
    action: 'EXAM_STARTED',
    details: `بدأ الطالب محاولة جديدة في اختبار: ${exam.title}`,
    ip_address: getClientIp(req)
  });

  // Questions for student (randomized if enabled)
  let rawQuestions = db.getQuestions(id);
  if (exam.randomize_questions) {
    rawQuestions = [...rawQuestions].sort(() => Math.random() - 0.5);
  }

  const safeQuestions = rawQuestions.map(q => {
    const { correct_answer, explanation, ...safeQ } = q;
    return {
      ...safeQ,
      options: q.options?.map(opt => ({ id: opt.id, text: opt.text }))
    };
  });

  res.json({
    success: true,
    data: {
      attempt: newAttempt,
      questions: safeQuestions,
      time_limit_minutes: exam.time_limit_minutes,
      server_now: new Date().toISOString()
    }
  });
});

// Submit Exam Attempt & Server-side Auto Grading
studentRouter.post('/exam/:id/submit', (req: Request, res: Response) => {
  const { id } = req.params;
  const student = req.auth!.student!;
  const { attempt_id, answers } = req.body;

  const exam = db.getExamById(id);
  if (!exam) {
    return res.status(404).json({ success: false, error: 'الاختبار غير موجود' });
  }

  const attempt = db.getExamAttemptById(attempt_id);
  if (!attempt || attempt.student_id !== student.id) {
    return res.status(404).json({ success: false, error: 'محاولة الاختبار غير صالحة' });
  }

  if (attempt.status !== 'in_progress') {
    return res.status(400).json({ success: false, error: 'تم تسليم هذا الاختبار مسبقاً' });
  }

  const questions = db.getQuestions(id);
  const gradedAnswers: ExamAnswer[] = [];
  let autoScore = 0;
  let hasManualGradingPending = false;

  // Process answers
  for (const q of questions) {
    const submitted = (answers || []).find((a: any) => a.question_id === q.id) || {};
    let scoreAwarded = 0;
    let isCorrect = false;

    if (q.type === 'multiple_choice' || q.type === 'true_false') {
      const selected = submitted.selected_option_id;
      if (selected && selected === q.correct_answer) {
        scoreAwarded = q.points;
        isCorrect = true;
      }
      autoScore += scoreAwarded;
    } else if (q.type === 'short_answer') {
      const text = (submitted.answer_text || '').trim().toLowerCase();
      const expected = (q.correct_answer || '').trim().toLowerCase();
      if (text && text === expected) {
        scoreAwarded = q.points;
        isCorrect = true;
      }
      autoScore += scoreAwarded;
    } else if (q.type === 'essay' || q.type === 'code' || q.type === 'code_writing') {
      hasManualGradingPending = true;
      scoreAwarded = 0; // Requires admin grading
    }

    gradedAnswers.push({
      id: 'ans_' + Math.random().toString(36).substring(2, 9),
      attempt_id: attempt.id,
      question_id: q.id,
      student_id: student.id,
      answer_text: submitted.answer_text,
      selected_option_id: submitted.selected_option_id,
      code_submission: submitted.code_submission,
      score_awarded: scoreAwarded,
      is_correct: isCorrect
    });
  }

  const finalStatus = hasManualGradingPending ? 'submitted' : 'graded';
  const totalScore = autoScore;
  const passed = totalScore >= exam.passing_score;

  const isReleased = exam.reveal_answers_policy === 'after_submission' || (!hasManualGradingPending && exam.reveal_answers);

  const updatedAttempt = db.updateExamAttempt(attempt.id, {
    status: finalStatus,
    submitted_at: new Date().toISOString(),
    score_auto: autoScore,
    total_score: totalScore,
    passed,
    is_released: isReleased,
    answers: gradedAnswers
  });

  db.addAuditLog({
    actor_type: 'student',
    actor_id: student.id,
    actor_name: student.full_name,
    action: 'EXAM_SUBMITTED',
    details: `سلم الطالب إجابات اختبار: ${exam.title} بنتيجة تلقائية ${autoScore}/${exam.total_points}`,
    ip_address: getClientIp(req)
  });

  res.json({
    success: true,
    message: 'تم تسليم الاختبار وتصحيحه بنجاح',
    data: {
      attempt: updatedAttempt,
      autoScore,
      totalPoints: exam.total_points,
      hasManualPending: hasManualGradingPending,
      passed
    }
  });
});

// View Exam Result
studentRouter.get('/exam/result/:attemptId', (req: Request, res: Response) => {
  const { attemptId } = req.params;
  const student = req.auth!.student!;

  const attempt = db.getExamAttemptById(attemptId);
  if (!attempt || attempt.student_id !== student.id) {
    return res.status(404).json({ success: false, error: 'النتيجة غير موجودة' });
  }

  const exam = db.getExamById(attempt.exam_id);
  if (!exam) {
    return res.status(404).json({ success: false, error: 'الاختبار غير موجود' });
  }

  const questions = db.getQuestions(exam.id);

  // If results are released, include explanations and correct answers
  const formattedAnswers = attempt.answers.map(ans => {
    const question = questions.find(q => q.id === ans.question_id);
    const shouldReveal = attempt.is_released;

    return {
      ...ans,
      question: question ? {
        id: question.id,
        type: question.type,
        question_text: question.question_text || question.prompt || '',
        points: question.points,
        options: question.options,
        correct_answer: shouldReveal ? question.correct_answer : undefined,
        explanation: shouldReveal ? question.explanation : undefined
      } : null
    };
  });

  res.json({
    success: true,
    data: {
      attempt: {
        ...attempt,
        answers: formattedAnswers
      },
      exam: {
        id: exam.id,
        title: exam.title,
        passing_score: exam.passing_score,
        total_points: exam.total_points
      }
    }
  });
});

// Student Profile update
studentRouter.post('/profile/update', (req: Request, res: Response) => {
  const student = req.auth!.student!;
  const { full_name, phone, parent_phone, email, avatar, current_pin, new_pin } = req.body;

  // Validate PIN change if requested
  if (new_pin) {
    if (!current_pin) {
      return res.status(400).json({ success: false, error: 'يرجى إدخال كلمة المرور / الرمز السري الحالي' });
    }
    const isCurrentValid = bcrypt.compareSync(current_pin.trim(), student.pin_hash);
    if (!isCurrentValid) {
      return res.status(401).json({ success: false, error: 'كلمة المرور الحالية غير صحيحة' });
    }
  }

  const updates: any = {};
  if (full_name) updates.full_name = full_name.trim();
  if (phone) updates.phone = phone.trim();
  if (parent_phone) updates.parent_phone = parent_phone.trim();
  if (email !== undefined) updates.email = email.trim();
  if (avatar) updates.avatar = avatar.trim();
  if (new_pin) updates.pin_hash = bcrypt.hashSync(new_pin.trim(), 10);

  const updated = db.updateStudent(student.id, updates);

  db.addAuditLog({
    actor_type: 'student',
    actor_id: student.id,
    actor_name: student.full_name,
    action: 'STUDENT_PROFILE_UPDATED',
    details: 'تحديث بيانات الملف الشخصي للطالب',
    ip_address: getClientIp(req)
  });

  const { pin_hash, ...safeStudent } = updated!;
  res.json({
    success: true,
    message: 'تم تحديث البيانات بنجاح',
    data: safeStudent
  });
});

// Student Code Drafts (Save / Load for Online Code Editor)
studentRouter.get('/code-drafts', (req: Request, res: Response) => {
  const student = req.auth!.student!;
  const drafts = db.getCodeDrafts(student.id);
  res.json({ success: true, data: drafts });
});

studentRouter.post('/code-drafts', (req: Request, res: Response) => {
  const student = req.auth!.student!;
  const { title, language, code } = req.body;

  if (!code && code !== '') {
    return res.status(400).json({ success: false, error: 'محتوى الكود مطلوب' });
  }

  const draft = db.saveCodeDraft(student.id, title || 'مشروع بدون عنوان', language || 'python', code);
  res.json({ success: true, data: draft, message: 'تم حفظ المسودة بنجاح' });
});

// Announcements
studentRouter.get('/announcements', (req: Request, res: Response) => {
  const announcements = db.getAnnouncements(true);
  res.json({ success: true, data: announcements });
});

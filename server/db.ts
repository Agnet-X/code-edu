import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import {
  syncDatabaseToCloud,
  pullDatabaseFromCloud,
  syncEntityToCloud,
  deleteEntityFromCloud
} from './firestoreSync.ts';

const isVercel = Boolean(process.env.VERCEL || process.env.NOW_REGION);
export const DATA_DIR = isVercel ? path.resolve('/tmp', 'data') : path.resolve(process.cwd(), 'data');
export const DB_FILE = path.resolve(DATA_DIR, 'db.json');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

// Ensure directories exist safely
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('Directory creation notice:', e);
}

export interface PlatformSettings {
  platform_name: string;
  platform_subtitle: string;
  instructor_name: string;
  instructor_title: string;
  instructor_bio: string;
  instructor_avatar: string;
  contact_email: string;
  contact_phone: string;
  theme_color: string;
  maintenance_mode: boolean;
  allow_registrations: boolean;
  privacy_policy_text: string;
  gemini_api_key?: string;
}

export interface SecurityConfig {
  admin_code_hash: string;
  student_code_hash: string;
  admin_code_updated_at: string;
  student_code_updated_at: string;
}

export interface Student {
  id: string;
  student_id: string;
  full_name: string;
  phone: string;
  parent_phone: string;
  email?: string;
  avatar?: string;
  pin_hash: string;
  status: 'active' | 'suspended' | 'inactive';
  created_at: string;
  last_login_at?: string;
}

export interface Session {
  id: string;
  user_id: string;
  role: 'student' | 'admin';
  created_at: string;
  expires_at: string;
  ip: string;
  user_agent: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  order_index: number;
  is_published: boolean;
  icon?: string;
  thumbnail?: string;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  description: string;
  order_index: number;
  is_published: boolean;
}

export interface Resource {
  id: string;
  lesson_id: string;
  title: string;
  file_url: string;
  file_type: string;
  file_size?: number;
}

export interface Lesson {
  id: string;
  course_id: string;
  module_id: string;
  title: string;
  description: string;
  content_rich: string;
  video_url?: string;
  video_type?: 'youtube' | 'drive' | 'direct' | 'vimeo';
  duration_minutes: number;
  order_index: number;
  is_published: boolean;
  starter_code?: string;
  code_language?: 'python' | 'javascript' | 'cpp' | 'html' | 'css';
  resources?: Resource[];
  created_at?: string;
  updated_at?: string;
}

export interface LessonProgress {
  id: string;
  student_id: string;
  lesson_id: string;
  completed: boolean;
  completed_at?: string;
  last_watched_seconds: number;
  saved_code?: string;
  updated_at: string;
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface TestCase {
  input: string;
  expected_output: string;
  is_hidden: boolean;
}

export interface Question {
  id: string;
  exam_id: string;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'code_writing' | 'code' | 'essay';
  prompt?: string;
  question_text?: string;
  code_template?: string;
  code_language?: string;
  options?: QuestionOption[];
  correct_answer?: string;
  test_cases?: TestCase[];
  points: number;
  order_index: number;
  explanation?: string;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  course_id: string;
  instructions: string;
  time_limit_minutes: number;
  passing_score: number;
  total_points: number;
  max_attempts: number;
  is_published: boolean;
  randomize_questions: boolean;
  reveal_answers_policy: 'after_submission' | 'after_grading' | 'never';
  reveal_answers: boolean;
  start_date?: string;
  end_date?: string;
  created_at: string;
}

export interface ExamAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  student_id: string;
  answer_text?: string;
  selected_option_id?: string;
  code_submission?: string;
  code_output?: string;
  score_awarded: number;
  is_correct?: boolean;
  manual_feedback?: string;
  graded_at?: string;
  graded_by?: string;
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  student_id: string;
  attempt_number: number;
  status: 'in_progress' | 'submitted' | 'graded';
  started_at: string;
  submitted_at?: string;
  score_auto: number;
  score_manual: number;
  total_score: number;
  passed: boolean;
  feedback_general?: string;
  is_released: boolean;
  answers: ExamAnswer[];
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: 'general' | 'exam' | 'lesson' | 'urgent';
  is_pinned: boolean;
  is_published: boolean;
  published_at: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_type: 'admin' | 'student' | 'system';
  actor_id: string;
  actor_name: string;
  action: string;
  details: string;
  ip_address: string;
  timestamp: string;
}

export interface CodeDraft {
  id: string;
  student_id: string;
  title: string;
  language: string;
  code: string;
  updated_at: string;
}

export interface UploadedFile {
  id: string;
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  uploaded_by: string;
  created_at: string;
  file_base64?: string;
}

export interface DatabaseSchema {
  settings: PlatformSettings;
  security: SecurityConfig;
  students: Student[];
  sessions: Session[];
  courses: Course[];
  modules: Module[];
  lessons: Lesson[];
  resources: Resource[];
  lesson_progress: LessonProgress[];
  exams: Exam[];
  questions: Question[];
  exam_attempts: ExamAttempt[];
  announcements: Announcement[];
  audit_logs: AuditLog[];
  code_drafts: CodeDraft[];
  uploaded_files: UploadedFile[];
}

const INITIAL_ADMIN_CODE = 'Abdullah2005###';
const INITIAL_STUDENT_CODE = 'IP43421';

export function getInitialDatabase(): DatabaseSchema {
  const adminHash = bcrypt.hashSync(INITIAL_ADMIN_CODE, 10);
  const studentCodeHash = bcrypt.hashSync(INITIAL_STUDENT_CODE, 10);

  return {
    settings: {
      platform_name: 'منصة كود إديو للبرمجة | CodeEdu',
      platform_subtitle: 'المنصة المتكاملة لتعليم البرمجة واحتراف الخوارزميات وتطوير الحلول البرمجية',
      instructor_name: 'المهندس عبدالله إسماعيل',
      instructor_title: 'مدرب ومطور برمجيات معتمد',
      instructor_bio: 'مهندس برمجيات ومحاضر في علوم الحاسوب وتطوير الأنظمة والتطبيقات البرمجية.',
      instructor_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      contact_email: 'abdullahesmaeal@gmail.com',
      contact_phone: '+201012345678',
      theme_color: 'indigo',
      maintenance_mode: false,
      allow_registrations: true,
      privacy_policy_text: 'نلتزم بحماية خصوصية بيانات الطلاب وأولياء الأمور وعدم مشاركتها مع أي طرف ثالث. تُستخدم البيانات حصراً لأغراض المتابعة التعليمية والتقييم الأكاديمي.',
      gemini_api_key: 'AQ.Ab8RN6IzSAlLYaRFmJuZNxM_pNOt-euIIhSABkyUSA2tlFBDkg'
    },
    security: {
      admin_code_hash: adminHash,
      student_code_hash: studentCodeHash,
      admin_code_updated_at: new Date().toISOString(),
      student_code_updated_at: new Date().toISOString()
    },
    students: [],
    sessions: [],
    courses: [],
    modules: [],
    lessons: [],
    resources: [],
    lesson_progress: [],
    exams: [],
    questions: [],
    exam_attempts: [],
    announcements: [],
    audit_logs: [
      {
        id: 'log_init',
        actor_type: 'system',
        actor_id: 'system',
        actor_name: 'النظام',
        action: 'PLATFORM_INITIALIZED',
        details: 'تم تهيئة المنصة بحالة نظيفة ومخصصة للمدرب.',
        ip_address: '127.0.0.1',
        timestamp: new Date().toISOString()
      }
    ],
    code_drafts: [],
    uploaded_files: []
  };
}

class Database {
  private data: DatabaseSchema;
  private saveTimeout: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        const initial = getInitialDatabase();
        return {
          ...initial,
          ...parsed,
          settings: { ...initial.settings, ...(parsed.settings || {}) },
          security: { ...initial.security, ...(parsed.security || {}) },
          students: parsed.students || [],
          sessions: parsed.sessions || [],
          courses: parsed.courses || [],
          modules: parsed.modules || [],
          lessons: parsed.lessons || [],
          resources: parsed.resources || [],
          lesson_progress: parsed.lesson_progress || [],
          exams: parsed.exams || [],
          questions: parsed.questions || [],
          exam_attempts: parsed.exam_attempts || [],
          announcements: parsed.announcements || [],
          audit_logs: parsed.audit_logs || initial.audit_logs,
          code_drafts: parsed.code_drafts || [],
          uploaded_files: parsed.uploaded_files || []
        };
      }
    } catch (err) {
      console.error('Error loading DB file, creating fresh database:', err);
    }
    const fresh = getInitialDatabase();
    this.saveDirect(fresh);
    return fresh;
  }

  private saveDirect(dataToSave: DatabaseSchema) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(dataToSave, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to write database file:', err);
    }
  }

  public save() {
    this.saveDirect(this.data);
    // Debounced full snapshot sync
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      syncDatabaseToCloud(this.data).catch((err) => {
        console.warn('[Database] Full sync to Firebase warning:', err);
      });
    }, 1500);
  }

  public forceSaveSync() {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
    this.saveDirect(this.data);
    syncDatabaseToCloud(this.data).catch((err) => {
      console.warn('[Database] Direct sync to Firebase warning:', err);
    });
  }

  public async initFromCloud() {
    try {
      const cloudData = await pullDatabaseFromCloud();
      if (cloudData) {
        // Keep local sessions intact (sessions are ephemeral and not stored in Firebase)
        const localSessions = this.data.sessions || [];

        this.data = {
          ...this.data,
          ...cloudData,
          // Merge settings carefully: local defaults first, then cloud overrides
          settings: { ...this.data.settings, ...(cloudData.settings || {}) },
          // Merge security carefully: local defaults first, then cloud overrides
          security: { ...this.data.security, ...(cloudData.security || {}) },
          // Restore local sessions (not stored in Firebase)
          sessions: localSessions,
          students: cloudData.students || [],
          courses: cloudData.courses || [],
          modules: cloudData.modules || [],
          lessons: cloudData.lessons || [],
          // resources are stored nested inside lessons, keep local copy
          resources: this.data.resources || [],
          lesson_progress: cloudData.lesson_progress || [],
          exams: cloudData.exams || [],
          questions: cloudData.questions || [],
          exam_attempts: cloudData.exam_attempts || [],
          announcements: cloudData.announcements || [],
          code_drafts: cloudData.code_drafts || [],
          uploaded_files: cloudData.uploaded_files || []
        };
        this.saveDirect(this.data);
        console.log(
          `[Database] ✅ Synchronized from Firebase: ` +
          `${this.data.students.length} students, ` +
          `${this.data.courses.length} courses, ` +
          `${this.data.modules.length} modules, ` +
          `${this.data.lessons.length} lessons, ` +
          `${this.data.exams.length} exams`
        );
      } else {
        console.log('[Database] No cloud data found — using local database.');
      }
    } catch (err) {
      console.warn('[Database] Cloud init notice:', err);
    }
  }

  public async triggerCloudSync(): Promise<boolean> {
    return await syncDatabaseToCloud(this.data);
  }

  // Getters & Mutators with Immediate Cloud Sync
  public getSettings(): PlatformSettings {
    return this.data.settings;
  }

  public updateSettings(updates: Partial<PlatformSettings>): PlatformSettings {
    this.data.settings = { ...this.data.settings, ...updates };
    this.save();
    syncEntityToCloud('settings', 'config', this.data.settings).catch(() => {});
    return this.data.settings;
  }

  public getSecurity(): SecurityConfig {
    return this.data.security;
  }

  public updateSecurity(updates: Partial<SecurityConfig>): SecurityConfig {
    this.data.security = { ...this.data.security, ...updates };
    this.save();
    syncEntityToCloud('security', 'config', this.data.security).catch(() => {});
    return this.data.security;
  }

  // Students
  public getStudents(search?: string): Student[] {
    let list = this.data.students;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        s =>
          s.full_name.toLowerCase().includes(q) ||
          s.student_id.toLowerCase().includes(q) ||
          s.phone.includes(q)
      );
    }
    return list;
  }

  public getStudentById(id: string): Student | undefined {
    return this.data.students.find(s => s.id === id);
  }

  public getStudentByPhone(phone: string): Student | undefined {
    const cleanPhone = phone.replace(/\s+/g, '');
    return this.data.students.find(s => s.phone.replace(/\s+/g, '') === cleanPhone);
  }

  public getStudentByStudentId(studentId: string): Student | undefined {
    return this.data.students.find(s => s.student_id.toLowerCase() === studentId.trim().toLowerCase());
  }

  public createStudent(student: Omit<Student, 'id' | 'created_at'>): Student {
    const newStudent: Student = {
      ...student,
      id: 'std_' + crypto.randomBytes(6).toString('hex'),
      created_at: new Date().toISOString()
    };
    this.data.students.push(newStudent);
    this.save();
    syncEntityToCloud('students', newStudent.id, newStudent).catch(() => {});
    return newStudent;
  }

  public updateStudent(id: string, updates: Partial<Student>): Student | null {
    const index = this.data.students.findIndex(s => s.id === id);
    if (index === -1) return null;
    this.data.students[index] = { ...this.data.students[index], ...updates };
    this.save();
    syncEntityToCloud('students', id, this.data.students[index]).catch(() => {});
    return this.data.students[index];
  }

  // Sessions
  public getSessions(): Session[] {
    return this.data.sessions;
  }

  public createSession(session: Omit<Session, 'id'>): Session {
    const AUTH_SECRET = process.env.SESSION_SECRET || 'codeedu_secret_key_2026_super_safe_auth_platform_99182';
    const payload = {
      uid: session.user_id,
      rol: session.role,
      exp: new Date(session.expires_at).getTime(),
      rnd: crypto.randomBytes(8).toString('hex')
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payloadB64).digest('hex');
    const token = `st_${payloadB64}.${sig}`;

    const newSession: Session = {
      ...session,
      id: token
    };
    this.data.sessions.push(newSession);
    this.save();
    return newSession;
  }

  public getSession(id: string): Session | undefined {
    if (!id) return undefined;

    // 1. Check in-memory session list
    const session = this.data.sessions.find(s => s.id === id);
    if (session) {
      if (new Date(session.expires_at).getTime() < Date.now()) {
        this.deleteSession(id);
        return undefined;
      }
      return session;
    }

    // 2. Verify stateless signed session token (for Vercel serverless multi-instance support)
    if (id.startsWith('st_')) {
      try {
        const AUTH_SECRET = process.env.SESSION_SECRET || 'codeedu_secret_key_2026_super_safe_auth_platform_99182';
        const parts = id.slice(3).split('.');
        if (parts.length === 2) {
          const [payloadB64, sig] = parts;
          const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payloadB64).digest('hex');
          if (sig === expectedSig) {
            const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
            if (payload.exp && payload.exp > Date.now()) {
              const verifiedSession: Session = {
                id,
                user_id: payload.uid,
                role: payload.rol,
                created_at: new Date().toISOString(),
                expires_at: new Date(payload.exp).toISOString(),
                ip: 'serverless',
                user_agent: 'serverless'
              };
              this.data.sessions.push(verifiedSession);
              return verifiedSession;
            }
          }
        }
      } catch (err) {
        console.warn('[Session] Failed to verify stateless token:', err);
      }
    }

    return undefined;
  }

  public deleteSession(id: string) {
    this.data.sessions = this.data.sessions.filter(s => s.id !== id);
    this.save();
  }

  public deleteUserSessions(userId: string) {
    this.data.sessions = this.data.sessions.filter(s => s.user_id !== userId);
    this.save();
  }

  // Courses & Content
  public getCourses(): Course[] {
    return [...this.data.courses].sort((a, b) => a.order_index - b.order_index);
  }

  public getCourseById(id: string): Course | undefined {
    return this.data.courses.find(c => c.id === id);
  }

  public createCourse(course: Omit<Course, 'id' | 'created_at' | 'updated_at'>): Course {
    const newCourse: Course = {
      ...course,
      id: 'crs_' + crypto.randomBytes(6).toString('hex'),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.data.courses.push(newCourse);
    this.save();
    syncEntityToCloud('courses', newCourse.id, newCourse).catch(() => {});
    return newCourse;
  }

  public updateCourse(id: string, updates: Partial<Course>): Course | null {
    const index = this.data.courses.findIndex(c => c.id === id);
    if (index === -1) return null;
    this.data.courses[index] = { ...this.data.courses[index], ...updates, updated_at: new Date().toISOString() };
    this.save();
    syncEntityToCloud('courses', id, this.data.courses[index]).catch(() => {});
    return this.data.courses[index];
  }

  public deleteCourse(id: string): boolean {
    const exists = this.data.courses.some(c => c.id === id);
    if (!exists) return false;
    this.data.courses = this.data.courses.filter(c => c.id !== id);
    this.data.modules = this.data.modules.filter(m => m.course_id !== id);
    this.data.lessons = this.data.lessons.filter(l => l.course_id !== id);
    this.save();
    deleteEntityFromCloud('courses', id).catch(() => {});
    return true;
  }

  // Modules
  public getModules(courseId?: string): Module[] {
    let mods = this.data.modules;
    if (courseId) {
      mods = mods.filter(m => m.course_id === courseId);
    }
    return [...mods].sort((a, b) => a.order_index - b.order_index);
  }

  public createModule(mod: Omit<Module, 'id'>): Module {
    const newModule: Module = {
      ...mod,
      id: 'mod_' + crypto.randomBytes(6).toString('hex')
    };
    this.data.modules.push(newModule);
    this.save();
    syncEntityToCloud('modules', newModule.id, newModule).catch(() => {});
    return newModule;
  }

  public updateModule(id: string, updates: Partial<Module>): Module | null {
    const index = this.data.modules.findIndex(m => m.id === id);
    if (index === -1) return null;
    this.data.modules[index] = { ...this.data.modules[index], ...updates };
    this.save();
    syncEntityToCloud('modules', id, this.data.modules[index]).catch(() => {});
    return this.data.modules[index];
  }

  public deleteModule(id: string): boolean {
    const exists = this.data.modules.some(m => m.id === id);
    if (!exists) return false;
    this.data.modules = this.data.modules.filter(m => m.id !== id);
    this.data.lessons = this.data.lessons.filter(l => l.module_id !== id);
    this.save();
    deleteEntityFromCloud('modules', id).catch(() => {});
    return true;
  }

  // Lessons
  public getLessons(courseId?: string, moduleId?: string): Lesson[] {
    let list = this.data.lessons;
    if (courseId) {
      list = list.filter(l => l.course_id === courseId);
    }
    if (moduleId) {
      list = list.filter(l => l.module_id === moduleId);
    }
    return [...list].sort((a, b) => a.order_index - b.order_index);
  }

  public getLessonById(id: string): Lesson | undefined {
    return this.data.lessons.find(l => l.id === id);
  }

  public createLesson(lesson: Omit<Lesson, 'id' | 'created_at' | 'updated_at'>): Lesson {
    const newLesson: Lesson = {
      ...lesson,
      id: 'les_' + crypto.randomBytes(6).toString('hex'),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.data.lessons.push(newLesson);
    this.save();
    syncEntityToCloud('lessons', newLesson.id, newLesson).catch(() => {});
    return newLesson;
  }

  public updateLesson(id: string, updates: Partial<Lesson>): Lesson | null {
    const index = this.data.lessons.findIndex(l => l.id === id);
    if (index === -1) return null;
    this.data.lessons[index] = { ...this.data.lessons[index], ...updates, updated_at: new Date().toISOString() };
    this.save();
    syncEntityToCloud('lessons', id, this.data.lessons[index]).catch(() => {});
    return this.data.lessons[index];
  }

  public deleteLesson(id: string): boolean {
    const exists = this.data.lessons.some(l => l.id === id);
    if (!exists) return false;
    this.data.lessons = this.data.lessons.filter(l => l.id !== id);
    this.save();
    deleteEntityFromCloud('lessons', id).catch(() => {});
    return true;
  }

  // Progress
  public getStudentProgress(studentId: string): LessonProgress[] {
    return this.data.lesson_progress.filter(p => p.student_id === studentId);
  }

  public updateLessonProgress(studentId: string, lessonId: string, updates: Partial<LessonProgress>): LessonProgress {
    let prog = this.data.lesson_progress.find(p => p.student_id === studentId && p.lesson_id === lessonId);
    if (!prog) {
      prog = {
        id: 'prog_' + crypto.randomBytes(6).toString('hex'),
        student_id: studentId,
        lesson_id: lessonId,
        completed: false,
        last_watched_seconds: 0,
        saved_code: '',
        updated_at: new Date().toISOString()
      };
      this.data.lesson_progress.push(prog);
    }
    Object.assign(prog, updates, { updated_at: new Date().toISOString() });
    if (updates.completed && !prog.completed_at) {
      prog.completed_at = new Date().toISOString();
    }
    this.save();
    syncEntityToCloud('lesson_progress', prog.id, prog).catch(() => {});
    return prog;
  }

  public setLessonProgress(studentId: string, lessonId: string, updates: Partial<LessonProgress>): LessonProgress {
    return this.updateLessonProgress(studentId, lessonId, updates);
  }

  // Exams
  public getExams(courseId?: string): Exam[] {
    let list = this.data.exams;
    if (courseId) {
      list = list.filter(e => e.course_id === courseId);
    }
    return list;
  }

  public getExamById(id: string): Exam | undefined {
    return this.data.exams.find(e => e.id === id);
  }

  public createExam(exam: Omit<Exam, 'id' | 'created_at'>): Exam {
    const newExam: Exam = {
      ...exam,
      id: 'ex_' + crypto.randomBytes(6).toString('hex'),
      created_at: new Date().toISOString()
    };
    this.data.exams.push(newExam);
    this.save();
    syncEntityToCloud('exams', newExam.id, newExam).catch(() => {});
    return newExam;
  }

  public updateExam(id: string, updates: Partial<Exam>): Exam | null {
    const index = this.data.exams.findIndex(e => e.id === id);
    if (index === -1) return null;
    this.data.exams[index] = { ...this.data.exams[index], ...updates };
    this.save();
    syncEntityToCloud('exams', id, this.data.exams[index]).catch(() => {});
    return this.data.exams[index];
  }

  public deleteExam(id: string): boolean {
    const exists = this.data.exams.some(e => e.id === id);
    if (!exists) return false;
    this.data.exams = this.data.exams.filter(e => e.id !== id);
    this.data.questions = this.data.questions.filter(q => q.exam_id !== id);
    this.save();
    deleteEntityFromCloud('exams', id).catch(() => {});
    return true;
  }

  // Questions
  public getQuestions(examId: string): Question[] {
    return this.data.questions
      .filter(q => q.exam_id === examId)
      .sort((a, b) => a.order_index - b.order_index);
  }

  public getQuestionById(id: string): Question | undefined {
    return this.data.questions.find(q => q.id === id);
  }

  public createQuestion(question: Omit<Question, 'id'>): Question {
    const newQ: Question = {
      ...question,
      id: 'q_' + crypto.randomBytes(6).toString('hex')
    };
    this.data.questions.push(newQ);
    this.save();
    syncEntityToCloud('questions', newQ.id, newQ).catch(() => {});
    return newQ;
  }

  public updateQuestion(id: string, updates: Partial<Question>): Question | null {
    const index = this.data.questions.findIndex(q => q.id === id);
    if (index === -1) return null;
    this.data.questions[index] = { ...this.data.questions[index], ...updates };
    this.save();
    syncEntityToCloud('questions', id, this.data.questions[index]).catch(() => {});
    return this.data.questions[index];
  }

  public deleteQuestion(id: string): boolean {
    const exists = this.data.questions.some(q => q.id === id);
    if (!exists) return false;
    this.data.questions = this.data.questions.filter(q => q.id !== id);
    this.save();
    deleteEntityFromCloud('questions', id).catch(() => {});
    return true;
  }

  // Exam Attempts & Answers
  public getExamAttempts(examId?: string, studentId?: string): ExamAttempt[] {
    let list = this.data.exam_attempts;
    if (examId) list = list.filter(a => a.exam_id === examId);
    if (studentId) list = list.filter(a => a.student_id === studentId);
    return list;
  }

  public getExamAttemptById(id: string): ExamAttempt | undefined {
    return this.data.exam_attempts.find(a => a.id === id);
  }

  public createExamAttempt(attempt: Omit<ExamAttempt, 'id'>): ExamAttempt {
    const newAttempt: ExamAttempt = {
      ...attempt,
      id: 'att_' + crypto.randomBytes(6).toString('hex')
    };
    this.data.exam_attempts.push(newAttempt);
    this.save();
    syncEntityToCloud('exam_attempts', newAttempt.id, newAttempt).catch(() => {});
    return newAttempt;
  }

  public updateExamAttempt(id: string, updates: Partial<ExamAttempt>): ExamAttempt | null {
    const index = this.data.exam_attempts.findIndex(a => a.id === id);
    if (index === -1) return null;
    this.data.exam_attempts[index] = { ...this.data.exam_attempts[index], ...updates };
    this.save();
    syncEntityToCloud('exam_attempts', id, this.data.exam_attempts[index]).catch(() => {});
    return this.data.exam_attempts[index];
  }

  // Announcements
  public getAnnouncements(publishedOnly = true): Announcement[] {
    let list = this.data.announcements;
    if (publishedOnly) {
      list = list.filter(a => a.is_published);
    }
    return [...list].sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }

  public createAnnouncement(ann: Omit<Announcement, 'id' | 'created_at'>): Announcement {
    const newAnn: Announcement = {
      ...ann,
      id: 'ann_' + crypto.randomBytes(6).toString('hex'),
      created_at: new Date().toISOString()
    };
    this.data.announcements.push(newAnn);
    this.save();
    syncEntityToCloud('announcements', newAnn.id, newAnn).catch(() => {});
    return newAnn;
  }

  public updateAnnouncement(id: string, updates: Partial<Announcement>): Announcement | null {
    const index = this.data.announcements.findIndex(a => a.id === id);
    if (index === -1) return null;
    this.data.announcements[index] = { ...this.data.announcements[index], ...updates };
    this.save();
    syncEntityToCloud('announcements', id, this.data.announcements[index]).catch(() => {});
    return this.data.announcements[index];
  }

  public deleteAnnouncement(id: string): boolean {
    const exists = this.data.announcements.some(a => a.id === id);
    if (!exists) return false;
    this.data.announcements = this.data.announcements.filter(a => a.id !== id);
    this.save();
    deleteEntityFromCloud('announcements', id).catch(() => {});
    return true;
  }

  // Audit Logs
  public getAuditLogs(limit?: number): AuditLog[] {
    const list = [...this.data.audit_logs].reverse();
    return limit ? list.slice(0, limit) : list;
  }

  public addAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
    const newLog: AuditLog = {
      ...log,
      id: 'log_' + crypto.randomBytes(6).toString('hex'),
      timestamp: new Date().toISOString()
    };
    this.data.audit_logs.push(newLog);
    if (this.data.audit_logs.length > 500) {
      this.data.audit_logs = this.data.audit_logs.slice(-500);
    }
    this.save();
    return newLog;
  }

  // Code Drafts
  public getCodeDrafts(studentId: string): CodeDraft[] {
    return this.data.code_drafts.filter(d => d.student_id === studentId);
  }

  public saveCodeDraft(studentId: string, title: string, language: string, code: string): CodeDraft {
    let draft = this.data.code_drafts.find(d => d.student_id === studentId && d.title === title);
    if (!draft) {
      draft = {
        id: 'draft_' + crypto.randomBytes(6).toString('hex'),
        student_id: studentId,
        title,
        language,
        code,
        updated_at: new Date().toISOString()
      };
      this.data.code_drafts.push(draft);
    } else {
      draft.code = code;
      draft.updated_at = new Date().toISOString();
    }
    this.save();
    return draft;
  }

  // Uploaded Files
  public getUploadedFiles(): UploadedFile[] {
    return [...this.data.uploaded_files].reverse();
  }

  public addUploadedFile(file: Omit<UploadedFile, 'id' | 'created_at'>): UploadedFile {
    const newFile: UploadedFile = {
      ...file,
      id: 'file_' + crypto.randomBytes(6).toString('hex'),
      created_at: new Date().toISOString()
    };
    this.data.uploaded_files.push(newFile);
    this.save();
    syncEntityToCloud('uploaded_files', newFile.id, newFile).catch(() => {});
    return newFile;
  }

  public deleteUploadedFile(id: string): boolean {
    const file = this.data.uploaded_files.find(f => f.id === id);
    if (!file) return false;
    const filePath = path.resolve(UPLOADS_DIR, file.filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Error deleting file:', err);
      }
    }
    this.data.uploaded_files = this.data.uploaded_files.filter(f => f.id !== id);
    this.save();
    deleteEntityFromCloud('uploaded_files', id).catch(() => {});
    return true;
  }

  // Full Database Export & Restore
  public exportFullBackup(): DatabaseSchema {
    return JSON.parse(JSON.stringify(this.data));
  }

  public restoreFromBackup(backupData: DatabaseSchema): boolean {
    try {
      if (!backupData || typeof backupData !== 'object') return false;
      this.data = {
        ...getInitialDatabase(),
        ...backupData
      };
      this.forceSaveSync();
      return true;
    } catch (err) {
      console.error('Failed to restore backup:', err);
      return false;
    }
  }

  public resetToSampleData(): void {
    this.data = getInitialDatabase();
    this.forceSaveSync();
  }
}

export const db = new Database();

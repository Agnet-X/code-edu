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

export interface StudentUser {
  id: string;
  student_id: string;
  full_name: string;
  phone: string;
  parent_phone: string;
  email?: string;
  avatar?: string;
  status: 'active' | 'suspended' | 'inactive';
  created_at: string;
  last_login_at?: string;
}

export interface AdminUser {
  id: 'admin';
  full_name: string;
  email: string;
}

export type CurrentUser = StudentUser | AdminUser;

export interface Course {
  id: string;
  title: string;
  description: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  order_index: number;
  is_published: boolean;
  icon: string;
  thumbnail?: string;
  created_at: string;
  updated_at: string;
  modules?: Module[];
  total_lessons?: number;
  completed_lessons?: number;
  progress_percent?: number;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  description: string;
  order_index: number;
  is_published: boolean;
  lessons?: LessonItem[];
}

export interface Resource {
  id: string;
  lesson_id: string;
  title: string;
  file_url: string;
  file_type: string;
  file_size: number;
  created_at: string;
}

export interface LessonItem {
  id: string;
  course_id?: string;
  module_id?: string;
  title: string;
  description: string;
  content_rich?: string;
  video_url?: string;
  video_type?: 'youtube' | 'mp4' | 'vimeo' | 'storage';
  duration_minutes: number;
  order_index: number;
  is_published: boolean;
  starter_code?: string;
  code_language?: string;
  resources?: Resource[];
  is_completed?: boolean;
  has_video?: boolean;
  has_code?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface QuestionOption {
  id: string;
  text: string;
  is_correct?: boolean;
}

export interface Question {
  id: string;
  exam_id: string;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay' | 'code';
  question_text: string;
  code_template?: string;
  code_language?: string;
  options?: QuestionOption[];
  correct_answer?: string;
  points: number;
  order_index: number;
  explanation?: string;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  course_id: string;
  course_title?: string;
  instructions: string;
  time_limit_minutes: number;
  passing_score: number;
  total_points: number;
  max_attempts: number;
  is_published: boolean;
  randomize_questions: boolean;
  reveal_answers_policy: 'after_submission' | 'after_grading' | 'never';
  reveal_answers: boolean;
  questions_count?: number;
  attempts_count?: number;
  can_attempt?: boolean;
  best_score?: number | null;
  passed?: boolean;
  created_at: string;
}

export interface ExamAnswer {
  id?: string;
  attempt_id?: string;
  question_id: string;
  student_id?: string;
  answer_text?: string;
  selected_option_id?: string;
  code_submission?: string;
  score_awarded?: number;
  is_correct?: boolean;
  manual_feedback?: string;
  question?: Question;
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  student_id: string;
  student_name?: string;
  student_id_code?: string;
  exam_title?: string;
  exam_total_points?: number;
  exam_passing_score?: number;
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

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executionTimeMs: number;
  status: 'success' | 'runtime_error' | 'compile_error' | 'timeout' | 'system_error';
}

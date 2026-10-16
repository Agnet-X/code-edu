import { PlatformSettings, CurrentUser, StudentUser, Course, Exam, ExamAttempt, Announcement, AuditLog, CodeDraft, CodeExecutionResult } from '../types.ts';

class ApiClient {
  public getToken(): string | null {
    try {
      return localStorage.getItem('edu_session_token');
    } catch {
      return null;
    }
  }

  public setToken(token: string | null) {
    try {
      if (token) {
        localStorage.setItem('edu_session_token', token);
      } else {
        localStorage.removeItem('edu_session_token');
      }
    } catch {}
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<{ success: boolean; data?: T; message?: string; error?: string }> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> || {})
      };

      const token = this.getToken();
      if (token && !headers['Authorization']) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // If FormData is sent, don't set Content-Type header manually
      if (options.body instanceof FormData) {
        delete headers['Content-Type'];
      }

      const response = await fetch(endpoint, {
        ...options,
        headers,
        credentials: 'include' // send HttpOnly cookies
      });

      const json = await response.json();
      if (!response.ok) {
        return {
          success: false,
          error: json.error || `خطأ في الخادم (${response.status})`
        };
      }
      return json;
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'تعذر الاتصال بالخادم. تأكد من اتصال الإنترنت.'
      };
    }
  }

  // Settings
  public async getSettings() {
    return this.request<PlatformSettings>('/api/auth/settings');
  }

  // Auth
  public async getMe() {
    return this.request<{ authenticated: boolean; role: 'admin' | 'student' | null; user?: CurrentUser }>('/api/auth/me');
  }

  public async verifyStudentGate(accessCode: string) {
    return this.request<{ passed?: boolean; role?: 'admin' | 'student_gate'; user?: any; token?: string }>('/api/auth/student-gate', {
      method: 'POST',
      body: JSON.stringify({ access_code: accessCode })
    });
  }

  public async loginStudent(identifier: string, pin: string, accessCode?: string) {
    return this.request<{ token: string; role: string; user: StudentUser }>('/api/auth/student-login', {
      method: 'POST',
      body: JSON.stringify({ identifier, pin, access_code: accessCode })
    });
  }

  public async registerStudent(data: {
    access_code: string;
    full_name: string;
    phone: string;
    parent_phone: string;
    email?: string;
    pin: string;
    avatar?: string;
    agree_terms: boolean;
  }) {
    return this.request<{ token: string; role: string; user: StudentUser }>('/api/auth/student-register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async loginAdmin(adminCode: string) {
    return this.request<{ token: string; role: string; user: any }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ admin_code: adminCode })
    });
  }

  public async logout() {
    return this.request('/api/auth/logout', { method: 'POST' });
  }

  // Student API
  public async getStudentDashboard() {
    return this.request<any>('/api/student/dashboard');
  }

  public async getStudentCourses() {
    return this.request<Course[]>('/api/student/courses');
  }

  public async getStudentLesson(id: string) {
    return this.request<any>(`/api/student/lesson/${id}`);
  }

  public async updateLessonProgress(id: string, data: { completed?: boolean; last_watched_seconds?: number; saved_code?: string }) {
    return this.request(`/api/student/lesson/${id}/progress`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getStudentExams() {
    return this.request<Exam[]>('/api/student/exams');
  }

  public async getStudentMaterials() {
    return this.request<Array<{
      id: string;
      title: string;
      file_url: string;
      file_type: string;
      file_size: number;
      source_type: string;
      source_title: string;
      course_title: string;
      created_at: string;
    }>>('/api/student/materials');
  }

  public async getStudentExamDetails(id: string) {
    return this.request<any>(`/api/student/exam/${id}`);
  }

  public async startExam(id: string) {
    return this.request<any>(`/api/student/exam/${id}/start`, { method: 'POST' });
  }

  public async submitExam(id: string, attemptId: string, answers: any[]) {
    return this.request<any>(`/api/student/exam/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ attempt_id: attemptId, answers })
    });
  }

  public async getExamResult(attemptId: string) {
    return this.request<any>(`/api/student/exam/result/${attemptId}`);
  }

  public async updateStudentProfile(data: any) {
    return this.request<StudentUser>('/api/student/profile/update', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async getCodeDrafts() {
    return this.request<CodeDraft[]>('/api/student/code-drafts');
  }

  public async saveCodeDraft(title: string, language: string, code: string) {
    return this.request<CodeDraft>('/api/student/code-drafts', {
      method: 'POST',
      body: JSON.stringify({ title, language, code })
    });
  }

  // Code Execution Sandbox
  public async executeCode(language: string, code: string, stdin?: string) {
    return this.request<CodeExecutionResult>('/api/code/execute', {
      method: 'POST',
      body: JSON.stringify({ language, code, stdin })
    });
  }

  // Public / Shared
  public async getAnnouncements() {
    return this.request<Announcement[]>('/api/student/announcements');
  }

  // Admin APIs
  public async getAdminOverview() {
    return this.request<any>('/api/admin/overview');
  }

  public async getAdminStudents(search?: string, status?: string) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status) params.append('status', status);
    return this.request<any[]>(`/api/admin/students?${params.toString()}`);
  }

  public async updateStudentStatus(id: string, status: string) {
    return this.request(`/api/admin/students/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  public async resetStudentPin(id: string, newPin: string) {
    return this.request(`/api/admin/students/${id}/reset-pin`, {
      method: 'POST',
      body: JSON.stringify({ new_pin: newPin })
    });
  }

  public async getAdminCourses() {
    return this.request<Course[]>('/api/admin/courses');
  }

  public async createCourse(data: any) {
    return this.request<Course>('/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateCourse(id: string, data: any) {
    return this.request<Course>(`/api/admin/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async deleteCourse(id: string) {
    return this.request(`/api/admin/courses/${id}`, { method: 'DELETE' });
  }

  public async createModule(data: any) {
    return this.request('/api/admin/modules', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateModule(id: string, data: any) {
    return this.request(`/api/admin/modules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async deleteModule(id: string) {
    return this.request(`/api/admin/modules/${id}`, { method: 'DELETE' });
  }

  public async createLesson(data: any) {
    return this.request('/api/admin/lessons', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateLesson(id: string, data: any) {
    return this.request(`/api/admin/lessons/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async deleteLesson(id: string) {
    return this.request(`/api/admin/lessons/${id}`, { method: 'DELETE' });
  }

  public async getAdminExams() {
    return this.request<Exam[]>('/api/admin/exams');
  }

  public async getAdminExamDetails(id: string) {
    return this.request<any>(`/api/admin/exams/${id}`);
  }

  public async createExam(data: any) {
    return this.request<Exam>('/api/admin/exams', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateExam(id: string, data: any) {
    return this.request<Exam>(`/api/admin/exams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async deleteExam(id: string) {
    return this.request(`/api/admin/exams/${id}`, { method: 'DELETE' });
  }

  public async addQuestion(examId: string, data: any) {
    return this.request(`/api/admin/exams/${examId}/questions`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateQuestion(qId: string, data: any) {
    return this.request(`/api/admin/questions/${qId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async deleteQuestion(qId: string) {
    return this.request(`/api/admin/questions/${qId}`, { method: 'DELETE' });
  }

  public async getAdminSubmissions(status?: string, examId?: string) {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (examId) params.append('exam_id', examId);
    return this.request<any[]>(`/api/admin/submissions?${params.toString()}`);
  }

  public async getSubmissionDetails(attemptId: string) {
    return this.request<any>(`/api/admin/submissions/${attemptId}`);
  }

  public async gradeSubmission(attemptId: string, data: { answer_grades: any[]; feedback_general?: string; release_now?: boolean }) {
    return this.request(`/api/admin/submissions/${attemptId}/grade`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async releaseSubmission(attemptId: string) {
    return this.request(`/api/admin/submissions/${attemptId}/release`, { method: 'POST' });
  }

  public async getAdminAnnouncements() {
    return this.request<Announcement[]>('/api/admin/announcements');
  }

  public async createAnnouncement(data: any) {
    return this.request<Announcement>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async updateAnnouncement(id: string, data: any) {
    return this.request<Announcement>(`/api/admin/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async deleteAnnouncement(id: string) {
    return this.request(`/api/admin/announcements/${id}`, { method: 'DELETE' });
  }

  public async updatePlatformSettings(data: Partial<PlatformSettings>) {
    return this.request<PlatformSettings>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  public async getSecuritySettings() {
    return this.request<any>('/api/admin/security');
  }

  public async changeStudentAccessCode(newCode: string, currentAdminPassword: string) {
    return this.request('/api/admin/security/change-student-code', {
      method: 'POST',
      body: JSON.stringify({ new_code: newCode, current_admin_password: currentAdminPassword })
    });
  }

  public async changeAdminPassword(currentCode: string, newCode: string) {
    return this.request('/api/admin/security/change-admin-code', {
      method: 'POST',
      body: JSON.stringify({ current_code: currentCode, new_code: newCode })
    });
  }

  public async terminateSession(sessionId: string) {
    return this.request(`/api/admin/security/sessions/${sessionId}`, { method: 'DELETE' });
  }

  public async getAuditLogs() {
    return this.request<AuditLog[]>('/api/admin/audit-logs');
  }

  public async restoreDatabaseBackup(backupData: any, currentAdminPassword: string) {
    return this.request('/api/admin/backup/restore', {
      method: 'POST',
      body: JSON.stringify({ backup_data: backupData, current_admin_password: currentAdminPassword })
    });
  }

  public async resetDemoData(currentAdminPassword: string) {
    return this.request('/api/admin/backup/reset-demo', {
      method: 'POST',
      body: JSON.stringify({ current_admin_password: currentAdminPassword })
    });
  }

  public async uploadFile(formData: FormData) {
    return this.request<any>('/api/files/upload', {
      method: 'POST',
      body: formData
    });
  }

  public async getAdminFiles() {
    return this.request<any[]>('/api/files');
  }

  public async deleteFile(id: string) {
    return this.request(`/api/files/${id}`, { method: 'DELETE' });
  }

  public async bulkDeleteFiles(ids: string[]) {
    return this.request<{ deleted_count: number }>('/api/files/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids })
    });
  }

  // AI Methods
  public async generateExamAI(data: {
    topic: string;
    course_id?: string;
    difficulty?: string;
    question_count?: number;
    types?: string[];
    auto_create?: boolean;
  }) {
    return this.request<any>('/api/admin/ai/generate-exam', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  public async gradeSubmissionAI(data: {
    question_id: string;
    student_answer: string;
    attempt_id?: string;
  }) {
    return this.request<{ score_awarded: number; feedback: string; analysis: string }>('/api/admin/ai/grade-submission', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // Firebase Cloud Methods
  public async getFirebaseStatus() {
    return this.request<{
      connected: boolean;
      project_id?: string;
      database_id?: string;
      storage_bucket?: string;
    }>('/api/admin/firebase/status');
  }

  public async syncFirebaseCloud() {
    return this.request<{ success: boolean; message: string }>('/api/admin/firebase/sync', {
      method: 'POST'
    });
  }
}

export const api = new ApiClient();
